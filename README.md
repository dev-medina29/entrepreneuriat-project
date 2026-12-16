# Dar & Talib

Dar & Talib est une application web de logement étudiant au Maroc. Elle utilise React et Vite pour l’interface, Express et Node.js pour l’API, et SQLite pour conserver les données localement. Elle ne dépend ni de MongoDB ni d’un hébergement distant pour sa base de données.

## Démarrer en développement

```powershell
npm.cmd install
npm.cmd install --prefix client
npm.cmd run dev
```

Dans PowerShell, utilisez `npm.cmd` : cela évite le blocage de `npm.ps1` par la stratégie d’exécution Windows, sans modifier cette stratégie. Ouvrez `http://localhost:5000`. En développement, cette adresse redirige vers le site Vite (`http://localhost:5173`) ; Vite transmet les appels API au serveur Express (`http://localhost:5000`). Si le serveur était déjà en cours d’exécution avant une mise à jour, arrêtez-le puis relancez `npm.cmd run dev`.

Pour servir la version compilée :

```powershell
npm.cmd run build
npm.cmd start
```

Le site compilé et l’API sont alors servis sur `http://localhost:5000`.

## Fonctionnalités

- Comptes étudiants et propriétaires, sessions par cookie HttpOnly et mots de passe hachés.
- Annonces en DH, recherche par ville/quartier, budget et type de logement.
- Publication réservée aux propriétaires ; les nouvelles annonces attendent la validation d’un administrateur.
- Import local de photos JPEG, PNG et WebP (5 Mo maximum).
- Fiches détaillées avec équipements, transports et commerces proches ; carte OpenStreetMap si le propriétaire fournit les coordonnées.
- Messagerie privée entre comptes étudiants et propriétaires, avec boîte de réception.
- Signalement d’annonces et espace administrateur de modération.
- Aperçu 3D indicatif d’une pièce.
- Alertes de recherche enregistrées localement. L’envoi réel d’e-mails ou de notifications nécessite un service de messagerie qui n’est pas configuré dans ce MVP.

Les quatre annonces de démonstration sont créées au premier démarrage. Elles illustrent la recherche, les détails et la carte ; elles ne sont pas rattachées à un compte propriétaire et leur messagerie n’est donc pas activée. Pour tester une conversation, inscrivez un propriétaire, publiez une annonce, approuvez-la avec un compte administrateur, puis contactez-la depuis un compte étudiant.

## Configuration du compte administrateur

La première personne connectée qui fournit la clé serveur peut activer le premier compte administrateur depuis le menu de compte. Configurez la clé avant de démarrer le serveur et ne l’ajoutez pas au dépôt :

```powershell
$env:ADMIN_SETUP_KEY = "choisir-une-cle-secrete"
npm.cmd run dev
```

La clé n’est utilisable que pour initialiser le premier administrateur. Les mots de passe doivent contenir au moins 12 caractères. En production, utilisez HTTPS afin que le cookie de session sécurisé soit transmis correctement.

## Données locales

- Base SQLite : `server/data/toit-et-moi.sqlite`
- Photos importées : `server/uploads/`

Le schéma ajoute automatiquement les nouvelles colonnes nécessaires aux bases locales existantes. Pour réinitialiser les données de démonstration, arrêtez le serveur, puis supprimez uniquement `server/data/toit-et-moi.sqlite` et les fichiers associés `server/data/toit-et-moi.sqlite-shm` et `server/data/toit-et-moi.sqlite-wal`.

## API principale

- `GET /api/health` : état de l’API et de SQLite.
- `GET /api/listings?city=Rabat&type=Chambre&maxRent=3000` : annonces publiées et filtres.
- `GET /api/listings?mine=true` : annonces du propriétaire connecté.
- `POST /api/listings` : soumettre une annonce (propriétaire connecté).
- `POST /api/uploads` : importer une photo (propriétaire connecté).
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` : comptes et sessions.
- `GET /api/chats/inbox` et `/api/chats/:listingId/messages` : conversations privées.
- `POST /api/reports` : signaler une annonce (compte connecté).
- `/api/admin/listings` et `/api/admin/reports` : modération réservée à l’administrateur.

## Faisabilité et évolution

Cette version web utilise des technologies disponibles localement et peut servir de MVP pour tester la recherche, la gestion des comptes, la publication, la modération et les échanges. La carte nécessite une connexion Internet. Avant un déploiement public, il faudra ajouter des sauvegardes automatisées, un suivi des erreurs, un hébergement adapté, des tests sur plusieurs appareils et un service réel pour les notifications. La validation des annonces et la fiabilité des informations de quartier restent des tâches opérationnelles importantes.
