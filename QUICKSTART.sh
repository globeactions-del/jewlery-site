#!/bin/bash
# QUICKSTART.sh - Démarrer la boutique NOX en 30 secondes

echo "🚀 Démarrage de NOX Jewellery..."
echo ""
echo "1️⃣  Vérification de Node.js..."
node --version || (echo "❌ Node.js n'est pas installé"; exit 1)
echo "✅ Node.js OK"
echo ""

echo "2️⃣  Vérification de la configuration PayPal..."
if grep -q "replace_with\|colle_ici\|your_\|remplace" noxjewlery/.env 2>/dev/null; then
  echo "⚠️  ATTENTION : Identifiants PayPal non configurés !"
  echo "   Modifiez noxjewlery/.env avec vos vraies identifiants"
  echo "   depuis https://developer.paypal.com/dashboard/"
  echo ""
  echo "   Copiez ceci dans .env :"
  echo "   PAYPAL_CLIENT_ID=..."
  echo "   PAYPAL_CLIENT_SECRET=..."
else
  echo "✅ Configuration PayPal détectée"
fi
echo ""

echo "3️⃣  Lancement du serveur..."
cd noxjewlery
npm start

# Une fois lancé, le serveur affichera :
# NOX store running at http://127.0.0.1:4173
