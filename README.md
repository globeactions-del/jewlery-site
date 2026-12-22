# NOX Jewellery - Boutique E-commerce avec Paiement PayPal

## 🎯 Qu'est-ce que c'est ?

NOX est une boutique en ligne de bijoux sculpturaux. Elle offre une expérience d'achat complète avec :

- 📱 Interface responsive moderne
- 🛒 Panier persistant (sauvegardé localement)
- 💳 Paiement sécurisé via PayPal
- 📦 Gestion de la livraison
- 🎨 Design premium avec animations

## 🚀 Démarrage rapide

### Prérequis
- Node.js >= 20
- NPM (inclus avec Node.js)
- Un compte PayPal (créez-le gratuitement)

### Installation

```bash
cd noxjewlery
npm install  # (devrait être déjà fait)
```

### Configuration PayPal

1. **Modifier le fichier `.env`** dans le dossier `noxjewlery/` :

```env
PAYPAL_ENV=sandbox
PAYPAL_CLIENT_ID=votre_client_id_sandbox
PAYPAL_CLIENT_SECRET=votre_client_secret_sandbox
HOST=127.0.0.1
PORT=4173
ADMIN_PASSWORD=votre_mot_de_passe_admin
```

> Obtenez vos identifiants sur [PayPal Developer](https://developer.paypal.com/dashboard/)

2. **Lancer le serveur** :

```bash
npm start
```

3. **Accéder à la boutique** :

Ouvrez votre navigateur et allez à : `http://localhost:4173`

## 📖 Utilisation

### Client (Acheteur)

1. **Parcourir les produits**
   - Filtrer par catégorie (Boucles d'oreilles, Bagues)
   - Trier par prix
   - Rechercher une pièce

2. **Gérer le panier**
   - Ajouter/retirer des articles
   - Modifier les quantités
   - Les données sont sauvegardées automatiquement

3. **Passer commande**
   - Renseigner l'adresse de livraison
   - Vérifier le montant (avec frais de livraison)
   - Payer via PayPal
   - Recevoir une confirmation

### Admin (Gérant)

#### Accéder au panel admin

Allez à : `http://localhost:4173/boutique.html`

Authentifiez-vous avec :
- **Mot de passe** : Ce qui est défini dans votre `.env` (ADMIN_PASSWORD)

#### Fonctionnalités admin

- 📊 Modifier les prix des produits
- 📦 Voir l'état des commandes (via PayPal)
- 🎨 Gérer l'affichage des produits

## 🧪 Tester le paiement

**Accédez à la page de test** : `http://localhost:4173/payment-test.html`

**Utilisez les identifiants de test PayPal** :
- Email: `sb-noxtest@personal.example.com`
- Mot de passe: `Test123!`

> ⚠️ Ces comptes sont pour le mode **Sandbox** (test) uniquement

## 📁 Structure du projet

```
noxjewlery/
├── index.html              # Page d'accueil (boutique)
├── boutique.html           # Page admin
├── payment-test.html       # Page de test des paiements
├── server.js              # Serveur Node.js
├── package.json           # Dépendances
├── .env                   # Configuration (⚠️ pas de git)
├── .env.example          # Exemple de configuration
└── noxjewlery/           # Ressources
    ├── products.json     # Données persistantes des produits
    └── images/          # Images des bijoux
```

## 🔌 API

### Endpoints disponibles

#### Publics

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/health` | Vérifier l'état du serveur |
| GET | `/api/products` | Récupérer tous les produits |
| GET | `/api/paypal-config` | Récupérer la config PayPal |
| POST | `/api/orders` | Créer une commande |
| POST | `/api/orders/{id}/capture` | Finaliser un paiement |

#### Admin (authentification requise)

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| POST | `/api/admin/login` | Se connecter en tant qu'admin |
| PUT | `/api/admin/products` | Mettre à jour les prix |

### Exemple : Créer une commande

```javascript
const response = await fetch('/api/orders', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    cart: [
      { id: 'gouttes-or', quantity: 1 }
    ],
    shipping: {
      email: 'client@example.com',
      firstName: 'Jean',
      lastName: 'Dupont',
      address: '123 Rue de Rivoli',
      postalCode: '75001',
      city: 'Paris',
      country: 'FR',
      phone: '+33 1 23 45 67 89'
    }
  })
});

const { id } = await response.json();
// id = identifiant de la commande PayPal
```

## 🔐 Sécurité

✅ **Validation côté serveur** des prix (prévient les manipulations)  
✅ **Tokens PayPal** vérifiés à chaque transaction  
✅ **Pas de données sensibles** stockées côté client  
✅ **Cache de tokens** avec expiration  
✅ **HTTPS recommandé** en production  

## 🌐 Passage en production

### Avant de lancer en production

1. **Changer les identifiants** :
   ```env
   PAYPAL_ENV=live
   PAYPAL_CLIENT_ID=votre_id_live
   PAYPAL_CLIENT_SECRET=votre_secret_live
   ```

2. **Changer le mot de passe admin** :
   ```env
   ADMIN_PASSWORD=un_mot_de_passe_très_sécurisé
   ```

3. **Configurer l'URL** :
   ```env
   HOST=0.0.0.0        # Écouter sur toutes les interfaces
   PORT=443            # Port HTTPS
   ```

4. **Mettre en place HTTPS** :
   - Utilisez un reverse proxy (Nginx, Apache)
   - Ou utilisez un service comme Vercel, Heroku, AWS

5. **Sauvegarder les données** :
   - Utiliser une base de données au lieu de JSON
   - Mettre en place des backups

6. **Monitoring** :
   - Surveiller les erreurs PayPal
   - Vérifier les transactions
   - Analyser les abandons de panier

## 🐛 Dépannage

### Le serveur ne démarre pas
```bash
# Vérifiez le port 4173
# Ou changez le PORT dans .env
```

### "PayPal ne répond pas"
- Vérifiez votre connexion internet
- Vérifiez les identifiants dans `.env`
- Visitez le [statut PayPal](https://status.paypal.com/)

### Le paiement échoue
- Vérifiez que le compte de test PayPal a du crédit
- Essayez un autre navigateur
- Videz le cache (Ctrl+Maj+Suppr)

## 📱 Responsive Design

La boutique s'adapte à tous les écrans :
- 📱 Mobile (< 620px)
- 📱 Tablette (620px - 900px)
- 🖥️ Desktop (> 900px)

## 🎨 Personnalisation

Modifiez les fichiers CSS en haut des fichiers `.html` pour :
- Changer les couleurs (variables CSS)
- Ajuster l'espacement
- Modifier les polices

## 📞 Support

En cas de problème :
1. Consultez la section **Dépannage**
2. Vérifiez les logs du serveur (console)
3. Vérifiez la console du navigateur (F12)
4. Réferez-vous à la [documentation PayPal](https://developer.paypal.com/docs/)

---

**Made with ❤️ for NOX Jewellery**
