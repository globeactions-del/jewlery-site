# 🛒 Configuration du Système de Paiement PayPal - NOX Jewellery

## ✅ État actuel
- ✓ Serveur Node.js configuré
- ✓ Identifiants PayPal sandbox présents
- ✓ Frontend intégré avec PayPal SDK
- ✓ Endpoints API backend prêts

## 🚀 Démarrage rapide

### 1. Vérifier les identifiants PayPal
Votre `.env` doit contenir :
```
PAYPAL_ENV=sandbox
PAYPAL_CLIENT_ID=<votre_client_id>
PAYPAL_CLIENT_SECRET=<votre_client_secret>
HOST=127.0.0.1
PORT=4173
ADMIN_PASSWORD=<votre_mot_de_passe>
```

### 2. Lancer le serveur
```bash
cd noxjewlery
npm start
```
Le serveur démarre sur `http://localhost:4173`

### 3. Accéder à la boutique
Ouvrez votre navigateur : `http://localhost:4173`

## 🧪 Tester le paiement

### Avec le compte de test PayPal
**Email de test :** sb-noxtest@personal.example.com  
**Mot de passe de test :** Test123!

### Flux de paiement :
1. **Ajouter des produits** au panier (minimum 1 article)
2. **Renseigner l'adresse de livraison** via "Modifier"
3. **Cliquer sur "Payer maintenant"**
4. **Choisir PayPal ou Carte** (selon votre configuration)
5. **Se connecter** avec le compte de test
6. **Confirmer le paiement**

## 📊 Endpoints API disponibles

| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/api/health` | GET | Vérifier l'état du serveur |
| `/api/products` | GET | Récupérer la liste des produits |
| `/api/paypal-config` | GET | Vérifier la config PayPal |
| `/api/orders` | POST | Créer une commande |
| `/api/orders/{id}/capture` | POST | Finaliser un paiement |
| `/api/admin/login` | POST | Authentifier un admin |
| `/api/admin/products` | PUT | Mettre à jour les prix |

## 🔐 Sécurité

✓ Validation côté serveur des prix  
✓ Vérification des commandes avec PayPal  
✓ Pas de données sensibles côté client  
✓ Cache token PayPal avec expiration  

## 🛠️ Troubleshooting

### "Connexion à PayPal…" et rien ne se passe
→ Vérifier les identifiants dans `.env`  
→ Redémarrer le serveur  
→ Ouvrir la console (F12) pour voir les erreurs  

### "Le paiement n'a pas abouti"
→ Vérifier sur [PayPal Sandbox](https://sandbox.paypal.com)  
→ S'assurer que le compte de test a du solde  
→ Réessayer avec un autre navigateur  

### Mode Production
Pour passer en production :
1. Remplacer par vos identifiants **live** PayPal
2. Changer `PAYPAL_ENV=live` dans `.env`
3. ⚠️ Vérifier que les URLs de retour sont sécurisées (HTTPS)
4. Tester avec de vrais montants

## 📈 Évolutions futures
- Webhooks PayPal pour suivi des commandes
- Emails de confirmation automatiques
- Dashboard d'administration
- Support d'autres moyens de paiement (Stripe, etc.)
