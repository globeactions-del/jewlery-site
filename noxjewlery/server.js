import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const CURRENCY = 'EUR';
const SHIPPING_FEE = 4.9;
const FREE_SHIPPING_THRESHOLD = 90;
const MAX_REQUEST_BYTES = 16 * 1024;
const pendingOrders = new Map();
const adminSessions = new Set();
const PRODUCTS_FILE = process.env.PERSISTENT_DIR
  ? resolve(process.env.PERSISTENT_DIR, 'products.json')
  : resolve(ROOT, 'products.json');
const products = new Map([
  ['gouttes-or', { name: 'Gouttes miroir', price: 68 }],
  ['bague-sculpture-or', { name: 'Bague Sculpture', price: 74 }],
  ['boucles-argent', { name: 'Gouttes argent', price: 34.90 }],
  ['bague-onde-argent', { name: 'Bague Onde', price: 72 }],
  ['duo-solaire', { name: 'Duo Solaire', price: 78 }],
  ['bague-sculpture-argent', { name: 'Bague Sculpture argent', price: 74 }],
  ['signature-nox', { name: 'Signature NOX', price: 68 }],
  ['gouttes-aube', { name: 'Gouttes Aube', price: 82 }],
  ['creoles-perle-or', { name: 'Créoles Perle', price: 49.9 }],
  ['creoles-aube', { name: 'Créoles Aube', price: 45.99 }],
  ['creoles-lumiere', { name: 'Créoles Lumière', price: 49.99 }],
  ['creoles-soir', { name: 'Créoles Soir', price: 49.99 }]
]);

async function loadEnvFile() {
  try {
    const contents = await readFile(resolve(ROOT, '.env'), 'utf8');
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function loadProducts() {
  try {
    const saved = JSON.parse(await readFile(PRODUCTS_FILE, 'utf8'));
    if (!Array.isArray(saved)) return;
    for (const entry of saved) {
      if (!entry || typeof entry.id !== 'string' || !products.has(entry.id)) continue;
      const price = Number(entry.price);
      if (!Number.isFinite(price) || price < 0) continue;
      products.set(entry.id, { ...products.get(entry.id), price });
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function isAdmin(request) {
  const authorization = request.headers.authorization || '';
  const match = authorization.match(/^Bearer (.+)$/);
  return Boolean(match && adminSessions.has(match[1]));
}

function paypalConfig() {
  const mode = process.env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox';
  const clientId = process.env.PAYPAL_CLIENT_ID || '';
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET || '';
  const placeholders = ['replace_with', 'colle_ici', 'your_', 'remplace'];
  const hasPlaceholder = value => placeholders.some(marker => value.toLowerCase().includes(marker));
  const apiBase = mode === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
  return { mode, clientId, clientSecret, apiBase, configured: Boolean(clientId && clientSecret && !hasPlaceholder(clientId) && !hasPlaceholder(clientSecret)) };
}

let tokenCache = { value: '', expiresAt: 0 };

async function getAccessToken(config) {
  if (tokenCache.value && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.value;
  const authorization = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');
  const response = await fetch(`${config.apiBase}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authorization}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error('PayPal authentication failed. Check the API credentials.');
  tokenCache = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return tokenCache.value;
}

async function paypalRequest(config, endpoint, { method = 'GET', body, requestId } = {}) {
  const accessToken = await getAccessToken(config);
  const headers = { Authorization: `Bearer ${accessToken}` };
  if (body) headers['Content-Type'] = 'application/json';
  if (requestId) headers['PayPal-Request-Id'] = requestId;
  const response = await fetch(`${config.apiBase}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`PayPal request failed (${response.status}).`);
  return data;
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_REQUEST_BYTES) throw Object.assign(new Error('Request is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body.'), { status: 400 });
  }
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(JSON.stringify(value));
}

function createOrderBody(cart, shippingDetails) {
  if (!Array.isArray(cart) || cart.length < 1 || cart.length > 20) {
    throw Object.assign(new Error('Le panier est vide ou invalide.'), { status: 400 });
  }

  const items = [];
  let subtotal = 0;
  for (const entry of cart) {
    const product = products.get(entry?.id);
    const quantity = Number(entry?.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw Object.assign(new Error('Un article du panier est invalide.'), { status: 400 });
    }
    subtotal += product.price * quantity;
    items.push({
      name: product.name,
      quantity: String(quantity),
      category: 'PHYSICAL_GOODS',
      unit_amount: { currency_code: CURRENCY, value: product.price.toFixed(2) }
    });
  }

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = subtotal + shipping;
  const purchaseUnit = {
    reference_id: randomUUID(),
    description: 'Commande NOX Jewellery',
    amount: {
      currency_code: CURRENCY,
      value: total.toFixed(2),
      breakdown: {
        item_total: { currency_code: CURRENCY, value: subtotal.toFixed(2) },
        shipping: { currency_code: CURRENCY, value: shipping.toFixed(2) }
      }
    },
    items
  };
  if (shippingDetails && typeof shippingDetails === 'object') {
    const required = ['email','firstName','lastName','address','postalCode','city','country','phone'];
    if (required.every(key => typeof shippingDetails[key] === 'string' && shippingDetails[key].trim())) {
      purchaseUnit.shipping = {
        name: { full_name: `${shippingDetails.firstName.trim()} ${shippingDetails.lastName.trim()}` },
        address: {
          address_line_1: shippingDetails.address.trim(),
          address_line_2: typeof shippingDetails.address2 === 'string' ? shippingDetails.address2.trim() : '',
          admin_area_1: '',
          admin_area_2: shippingDetails.city.trim(),
          postal_code: shippingDetails.postalCode.trim(),
          country_code: shippingDetails.country.trim()
        }
      };
    }
  }
  return {
    intent: 'CAPTURE',
    purchase_units: [purchaseUnit],
    application_context: {
      brand_name: 'NOX Jewellery',
      user_action: 'PAY_NOW',
      shipping_preference: 'GET_FROM_FILE'
    }
  };
}

async function handleApi(request, response, url) {
  const config = paypalConfig();
  if (request.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(response, 200, { status: 'ok' });
  }

  if (request.method === 'GET' && url.pathname === '/api/products') {
    return sendJson(response, 200, {
      products: [...products.entries()].map(([id, product]) => ({ id, ...product }))
    });
  }

  if (request.method === 'POST' && url.pathname === '/api/admin/login') {
    try {
      const { password } = await readJson(request);
      const expected = process.env.ADMIN_PASSWORD || '';
      if (!expected || password !== expected) {
        return sendJson(response, 401, { error: 'Mot de passe incorrect.' });
      }
      const token = randomUUID();
      adminSessions.add(token);
      return sendJson(response, 200, { token });
    } catch (error) {
      return sendJson(response, error.status || 400, { error: error.message });
    }
  }

  if (request.method === 'PUT' && url.pathname === '/api/admin/products') {
    if (!isAdmin(request)) return sendJson(response, 401, { error: 'Session administrateur invalide.' });
    try {
      const body = await readJson(request);
      if (!body || typeof body !== 'object' || !body.products || !Array.isArray(body.products)) {
        return sendJson(response, 400, { error: 'Liste de produits invalide.' });
      }
      const updated = [];
      for (const entry of body.products) {
        if (!entry || typeof entry.id !== 'string' || !products.has(entry.id)) continue;
        const price = Number(entry.price);
        if (!Number.isFinite(price) || price < 0 || price > 100000) {
          return sendJson(response, 400, { error: 'Chaque prix doit etre un nombre positif.' });
        }
        const product = products.get(entry.id);
        products.set(entry.id, { ...product, price });
        updated.push({ id: entry.id, price });
      }
      await writeFile(
        PRODUCTS_FILE,
        `${JSON.stringify(updated.map(({ id, price }) => ({ id, price })), null, 2)}\n`,
        'utf8'
      );
      return sendJson(response, 200, {
        products: [...products.entries()].map(([id, product]) => ({ id, ...product }))
      });
    } catch (error) {
      return sendJson(response, error.status || 500, { error: error.message || 'Impossible d’enregistrer les prix.' });
    }
  }

  if (request.method === 'GET' && url.pathname === '/api/paypal-config') {
    return sendJson(response, 200, {
      configured: config.configured,
      clientId: config.clientId,
      currency: CURRENCY,
      mode: config.mode
    });
  }

  if (request.method === 'POST' && url.pathname === '/api/orders') {
    if (!config.configured) return sendJson(response, 503, { error: 'Le paiement PayPal doit encore etre configure.' });
    try {
      const { cart, shipping } = await readJson(request);
      const order = await paypalRequest(config, '/v2/checkout/orders', {
        method: 'POST',
        body: createOrderBody(cart, shipping),
        requestId: randomUUID()
      });
      pendingOrders.set(order.id, {
        createdAt: Date.now(),
        captureRequestId: randomUUID()
      });
      for (const [id, pending] of pendingOrders) {
        if (Date.now() - pending.createdAt > 30 * 60 * 1000) pendingOrders.delete(id);
      }
      return sendJson(response, 201, { id: order.id });
    } catch (error) {
      return sendJson(response, error.status || 502, { error: error.status ? error.message : 'Impossible de creer la commande PayPal.' });
    }
  }

  const captureMatch = url.pathname.match(/^\/api\/orders\/([A-Z0-9]+)\/capture$/i);
  if (request.method === 'POST' && captureMatch) {
    if (!config.configured) return sendJson(response, 503, { error: 'Le paiement PayPal doit encore etre configure.' });
    const orderId = captureMatch[1];
    const pending = pendingOrders.get(orderId);
    if (!pending || Date.now() - pending.createdAt > 30 * 60 * 1000) {
      return sendJson(response, 404, { error: 'Cette commande est introuvable ou a expire.' });
    }
    try {
      const order = await paypalRequest(config, `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
        method: 'POST',
        body: {},
        requestId: pending.captureRequestId
      });
      const capture = order.purchase_units?.[0]?.payments?.captures?.[0];
      if (capture?.status !== 'COMPLETED') return sendJson(response, 409, { error: 'Le paiement n’a pas ete confirme.' });
      pending.captured = true;
      return sendJson(response, 200, { status: capture.status, captureId: capture.id });
    } catch {
      return sendJson(response, 502, { error: 'PayPal n’a pas pu finaliser le paiement. Verifie le tableau de bord PayPal.' });
    }
  }

  return sendJson(response, 404, { error: 'Route introuvable.' });
}

const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.svg', 'image/svg+xml']
]);

async function serveStatic(response, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }
  const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.slice(1);
  const filePath = resolve(ROOT, relativePath);
  if (!filePath.startsWith(`${ROOT}${sep}`) || relativePath.startsWith('.') || relativePath === 'server.js') {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) throw new Error('Not a file.');
    const contents = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': contentTypes.get(extname(filePath).toLowerCase()) || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    });
    response.end(contents);
  } catch {
    response.writeHead(404).end('Not found');
  }
}

await loadEnvFile();
await loadProducts();
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${host}:${port}`);
  if (url.pathname.startsWith('/api/')) return handleApi(request, response, url);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }
  return serveStatic(response, url.pathname);
});

server.listen(port, host, () => {
  console.log(`NOX store running at http://${host}:${port}`);
  if (!paypalConfig().configured) console.log('PayPal is not configured. Copy .env.example to .env and add sandbox credentials.');
});
