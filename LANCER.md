# Lancer FretStudio en local (macOS)

Projet : application Expo (expo-router), 100 % locale. Il n'y a ni backend ni base de données :
les réglages et les records sont enregistrés sur l'appareil (stockage local).

Chemin : `/Users/mbp-yoanncharpiot/Dev/fretboard-trainer`

## Lancement

Un seul terminal :

```bash
cd /Users/mbp-yoanncharpiot/Dev/fretboard-trainer/frontend
yarn expo start --port 3000
```

Puis appuyer sur `w` pour ouvrir la version web, ou scanner le QR code avec Expo Go.

## Tester sur téléphone (Expo Go)

1. Mettre à jour Expo Go depuis l'App Store.
2. Téléphone et Mac sur le même Wi-Fi.
3. `yarn expo start --port 3000` puis scanner le QR code.

## Version de développement (moteur audio, depuis 1.146.0)

Depuis 1.146.0, la rythmique boucle sur **react-native-audio-api**, un moteur audio natif qui enchaîne les tours
sans aucune coupure (FS-97). **Expo Go ne le contient pas** : dans Expo Go, l'appli marche toujours, mais la boucle
garde un très léger blanc à chaque reprise. Pour le moteur, il faut une version de développement de l'appli,
compilée une fois (puis à chaque ajout de module natif) ; le code se recharge ensuite comme avec Expo Go.

### Le plus simple : le script

```bash
./frontend/scripts/deploy-dev.sh build   # compile et installe (menu : iPhone ou Android, appareil, développement ou autonome)
./frontend/scripts/deploy-dev.sh dev     # ensuite, au quotidien : le serveur pour l'appli installée
```

**Faut-il recompiler ?** `deploy-dev.sh dev` le dit au démarrage. Non pour une simple nouvelle version du code ; oui
quand une dépendance, `app.json` (hors numéro de version), l'icône ou l'image de lancement a changé.

Le menu de `deploy.sh` propose aussi ces deux choix (4 et 5). Sans menu : `TARGET_OS=ios|android`,
`DEVICE="iPhone de Yoann"` (ou `DEVICE=simulator`), `RELEASE=1` pour une version autonome (le code embarqué,
utilisable sans le Mac, à recompiler à chaque nouvelle version).

### Sur l'iPhone, depuis le Mac, à la main (Xcode installé, gratuit)

```bash
cd /Users/mbp-yoanncharpiot/Dev/fretboard-trainer/frontend
yarn install
npx expo run:ios --device
```

Choisir l'iPhone branché en USB dans la liste. La première fois : Xcode › Settings › Accounts (ton identifiant
Apple), puis sur l'iPhone, Réglages › Général › VPN et gestion de l'appareil › faire confiance au développeur.
Avec un identifiant Apple gratuit, l'appli installée ainsi expire au bout de 7 jours : relancer la commande.

### Ou dans le cloud, avec EAS (compte Apple Developer payant pour l'iPhone)

```bash
npx eas build --profile development --platform ios
```

Installer l'appli depuis le lien donné à la fin, puis lancer `yarn expo start --port 3000 --dev-client` et
scanner le QR code.

### Ensuite, au quotidien

```bash
yarn expo start --port 3000 --dev-client
```

Ouvrir l'appli « FretStudio » (version de développement) sur l'iPhone : elle se connecte au Mac comme Expo Go.

## Dépannage

- Utiliser `yarn` (pas `npm install`) : le script `preinstall` du projet peut le bloquer.
- Après une mise à jour des dépendances (`package.json`) : `yarn install`, puis `yarn expo start --clear`.

## Anciennes versions (backend + MongoDB)

Les versions précédentes contenaient un backend FastAPI et une base MongoDB, jamais utilisés par
l'application. Ils ont été supprimés en 1.30.5. S'ils tournent encore sur le Mac, on peut les arrêter :

```bash
brew services stop mongodb-community
```

Le fichier `frontend/.env` (`EXPO_PUBLIC_BACKEND_URL=…`) n'est plus utilisé et peut être supprimé.
