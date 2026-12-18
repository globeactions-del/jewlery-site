# NOX Jewellery

## Tester PayPal en sandbox

Le paiement utilise PayPal Checkout. Le serveur crée et capture les commandes; le navigateur ne reçoit jamais le secret PayPal. Les prix et frais de livraison sont recalculés côté serveur.

1. Dans [PayPal Developer](https://developer.paypal.com/dashboard/), ouvre **Apps & Credentials**, sélectionne **Sandbox**, puis crée une application REST. Copie son Client ID et son Secret sandbox.
2. Dans PowerShell, depuis le dossier `noxjewlery`, exécute `Copy-Item .env.example .env`.
3. Ouvre `.env` et remplace les deux valeurs d’exemple par les identifiants sandbox. Ne partage pas le Secret et ne le publie pas.
4. Lance `npm start`, puis ouvre `http://127.0.0.1:4173`.
5. Teste le paiement avec un compte acheteur sandbox PayPal. La boutique indique le mode test; aucun paiement réel n’est effectué.

Le bouton de paiement par carte n’apparaît que si PayPal considère ce moyen éligible pour le compte marchand et le pays concernés. La disponibilité peut nécessiter l’activation des paiements par carte dans PayPal.

## Avant la mise en ligne

Cette intégration est un prototype local. Avant d’accepter de vrais paiements, héberge le serveur derrière HTTPS, utilise les identifiants live dans des variables d’environnement protégées, et ajoute une base de données ainsi que des webhooks PayPal vérifiés pour enregistrer les commandes et confirmer leur état. N’envoie jamais les identifiants live dans une conversation ni dans un fichier versionné.

La livraison est fixée à 4,90 € sous 90 € d’achat et offerte à partir de 90 €. Modifie la même règle dans `server.js` si tu changes les tarifs.

## Mettre le site en ligne chez IONOS

La page seule peut être hébergée sur un hébergement web IONOS classique, mais les paiements PayPal ne fonctionneront pas sans serveur Node.js. Le domaine IONOS peut pointer vers un serveur VPS IONOS ou vers un hébergeur Node compatible.

Pour un serveur VPS IONOS Linux :

1. Dépose le dossier du projet sur le serveur avec un logiciel FTP/SFTP ou Git.
2. Installe Node.js 20 ou une version supérieure.
3. Place les fichiers dans un dossier permanent, par exemple `/var/www/noxjewellery`.
4. Depuis ce dossier, exécute `npm start` une première fois pour tester.
5. Configure le processus avec PM2 : `npm install -g pm2`, puis `pm2 start server.js --name nox-store` et `pm2 save`.
6. Configure un domaine via HTTPS avec Caddy, Nginx ou Apache.
7. Dans `.env`, passe à `PAYPAL_ENV=live` et remplace les identifiants sandbox par les identifiants live PayPal.
8. Dans IONOS, ouvre la gestion DNS du domaine et ajoute un enregistrement `A` vers l’adresse IP publique du VPS.
9. Attache HTTPS au domaine et redémarre le serveur.

Ne publie jamais `.env` ou les identifiants PayPal sur GitHub, par FTP public ou dans une conversation. Garde uniquement `.env.example` sous Git.