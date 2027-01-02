#!/usr/bin/env bash
# Récupère la dernière version du code d'une branche (git pull) puis la déploie :
#   expo   → publication dans Expo Go (EAS Update), message = numéro de version de l'appli
#   local  → serveur Expo sur cette machine (simulateur, Expo Go sur le même réseau, ou la VM avec son nom DNS)
#   both   → les deux : publication puis serveur local
#   build  → version compilée (react-native-audio-api, la boucle sans coupure — 1.146.0) : compile et installe l'appli
#            sur un iPhone, un simulateur, un téléphone ou un émulateur Android (Xcode / Android Studio requis)
#   dev    → serveur local pour la version compilée (au lieu d'Expo Go) : ouvrir l'appli FretStudio installée
#   web    → la version web en local, ouverte dans le navigateur de cette machine (http://localhost:<port>)
#
# Usage, depuis n'importe quel dossier :
#   ./frontend/scripts/deploy.sh [expo|local|both] [branche]   (sans argument : un menu demande le choix)
#   yarn deploy [expo|local|both|build|dev|web] [branche]       (depuis frontend/)
#   ./frontend/scripts/deploy-dev.sh [expo|local|both]          (= la branche des évolutions « harmonisation »)
#   yarn deploy:dev [expo|local|both]
#
# Branches :
#   main           la version stable : canal Expo Go « main » et site web (GitHub Pages).
#   harmonisation  les nouveaux développements (audit) : canal Expo Go « harmonisation », séparé de main —
#                  publier ici ne change rien pour la version stable. Le script affiche l'adresse à ouvrir
#                  dans Expo Go pour ce canal (à faire une fois ; ensuite Expo Go la garde dans « Récents »).
#   Sans branche donnée, le script reste sur la branche en cours.
#
# Connexion GitHub : le git pull passe par la CLI « gh ». La première fois sur une machine (Mac ou VM),
# le script lance github-login.sh qui connecte gh et le déclare à git ; ensuite plus aucun mot de passe.
#
# Options (variables d'environnement) :
#   CHANNEL=…  PLATFORM=all|ios|android                 publication Expo Go (canal par défaut : le nom de la
#                                                        branche ; plateforme : all = iPhone + Android)
#   SKIP_PULL=1                                          ne pas faire de git pull (ni de connexion GitHub)
#   GH_TOKEN=ghp_…                                       première connexion GitHub sans interaction
#   HOST=fretstudio.<région>.cloudapp.azure.com         local : adresse que l'iPhone utilisera (VM Azure)
#   PORT=8081                                            local : port du serveur
#   OPEN=ios|android|web                                 local : ouvrir directement le simulateur / le navigateur
#   OFFLINE=1                                            local : sans compte Expo (évite l'erreur « codesigning »)
#   KEEP_CACHE=1                                         local : ne pas vider le cache de Metro
#   TARGET_OS=ios|android                                build : la plateforme (sinon demandée)
#   DEVICE="iPhone de Yoann" | DEVICE=simulator          build : l'appareil (sinon la liste est proposée)
#   FORCE_PREBUILD=1                                     build : régénérer le projet natif même sans changement
#   RELEASE=1                                            build : version autonome (le code embarqué, sans le Mac ;
#                                                        à recompiler à chaque nouvelle version) — sinon version de
#                                                        développement, qui charge le code depuis ce Mac
set -euo pipefail

FRONT="$(cd "$(dirname "$0")/.." && pwd)"
ROOT="$(cd "$FRONT/.." && pwd)"
PROJECT_ID="3609c71f-c800-4b1e-95d6-955bf824af69"
PLATFORM="${PLATFORM:-all}"
PORT="${PORT:-8081}"

say() { printf '\n▸ %s\n' "$*"; }
fail() { printf '\n✖ %s\n' "$*" >&2; exit 1; }

# 0. Où déployer
MODE="${1:-}"
if [ -z "$MODE" ]; then
  if [ -t 0 ]; then
    printf 'Où déployer ?\n  1) Expo Go (publication EAS Update, iPhone + Android, organisation yolepros-team)\n  2) En local (serveur Expo sur cette machine, pour Expo Go)\n  3) Les deux\n  4) Version compilée : compiler et installer l’appli sur un appareil (boucle audio sans coupure)\n  5) En local pour la version compilée (ouvrir l’appli FretStudio installée)\n  6) Web en local (ouvre le navigateur de cette machine)\n'
    read -r -p 'Choix [1-6] : ' c
    case "$c" in 1) MODE=expo ;; 2) MODE=local ;; 3) MODE=both ;; 4) MODE=build ;; 5) MODE=dev ;; 6) MODE=web ;; *) fail "Choix inconnu : $c" ;; esac
  else
    MODE=expo
  fi
fi
case "$MODE" in
  expo | go | expo-go) MODE=expo ;;
  local) ;;
  both | les-deux | all) MODE=both ;;
  build | compile | natif | native) MODE=build ;;
  dev | dev-client) MODE=dev ;;
  web | navigateur) MODE=web ;;
  *) fail "Mode inconnu : $MODE (expo, local, both, build, dev ou web)." ;;
esac
TARGET="${2:-${BRANCH:-}}"
PUBLISH=0
LOCAL=0
BUILD=0
DEV_CLIENT=0
case "$MODE" in
  expo) PUBLISH=1 ;;
  local) LOCAL=1 ;;
  both) PUBLISH=1; LOCAL=1 ;;
  build) BUILD=1 ;;
  dev) LOCAL=1; DEV_CLIENT=1 ;;
  web) LOCAL=1; OPEN=web ;;
esac

# 1. Prérequis
command -v git >/dev/null || fail "git est introuvable."
command -v yarn >/dev/null || fail "yarn est introuvable : lance « corepack enable »."
if [ "$PUBLISH" = 1 ]; then
  command -v eas >/dev/null || fail "eas-cli est introuvable : lance « npm install -g eas-cli »."
  eas whoami >/dev/null 2>&1 || fail "Tu n'es pas connecté à Expo : lance « eas login »."
fi

cd "$ROOT"
if [ "$PUBLISH" = 1 ] && [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  git status --short --untracked-files=no
  fail "Des fichiers suivis par git ont été modifiés (ci-dessus). Enregistre-les (commit) ou annule-les (git restore <fichier>) avant de publier."
fi
# La branche demandée : on s'y place (créée depuis GitHub si elle n'existe pas encore sur cette machine).
if [ -n "$TARGET" ] && [ "$TARGET" != "$(git rev-parse --abbrev-ref HEAD)" ]; then
  if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
    git status --short --untracked-files=no
    fail "Des fichiers suivis par git ont été modifiés (ci-dessus) : impossible de changer de branche. Enregistre-les ou annule-les."
  fi
  say "Passage sur la branche $TARGET"
  if ! git rev-parse --verify -q "refs/heads/$TARGET" >/dev/null; then
    git fetch origin "$TARGET" || fail "La branche « $TARGET » est introuvable sur GitHub."
    git checkout -b "$TARGET" --track "origin/$TARGET" || fail "Impossible de créer la branche « $TARGET »."
  else
    git checkout "$TARGET" || fail "Impossible de passer sur « $TARGET » (voir ci-dessus)."
  fi
fi
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
# Chaque branche a son canal Expo Go : main reste la version stable, les autres branches ne la touchent pas.
CHANNEL="${CHANNEL:-$BRANCH}"

# 2. Connexion GitHub (gh) puis git pull
BEFORE="$(git rev-parse HEAD)"
if [ "${SKIP_PULL:-0}" != "1" ]; then
  # Ne fait rien si gh est déjà connecté et configuré pour git ; sinon lance la connexion (une seule fois).
  "$FRONT/scripts/github-login.sh" \
    || fail "Connexion GitHub impossible (voir ci-dessus). Pour publier sans récupérer le code : SKIP_PULL=1."
  say "Récupération du code (branche $BRANCH)"
  git pull --ff-only || fail "git pull a échoué (voir ci-dessus)."
fi
AFTER="$(git rev-parse HEAD)"

# 3. Dépendances : installées si yarn.lock ne correspond plus à ce qui est installé — y compris quand le code a été
#    récupéré avant ce script (un git pull à la main) : on compare au yarn.lock de la dernière installation
#    (node_modules/.fretstudio-lock), pas seulement à ce que ce git pull a changé.
cd "$FRONT"
LOCK_HASH="$(git hash-object yarn.lock)"
STAMP=node_modules/.fretstudio-lock
if [ ! -d node_modules ] || [ "$(cat "$STAMP" 2>/dev/null)" != "$LOCK_HASH" ] || ! git diff --quiet "$BEFORE" "$AFTER" -- package.json yarn.lock; then
  say "Installation des dépendances"
  yarn install --frozen-lockfile || fail "yarn install a échoué (voir ci-dessus)."
  echo "$LOCK_HASH" > "$STAMP"
fi

# 4. Numéro de version
VERSION="$(sed -n 's/^export const APP_VERSION = "\(.*\)";.*/\1/p' src/version.ts)"
[ -n "$VERSION" ] || fail "Numéro de version introuvable dans src/version.ts."
APP_JSON_VERSION="$(node -p "require('./app.json').expo.version")"
[ "$VERSION" = "$APP_JSON_VERSION" ] || printf '⚠ Attention : version.ts dit %s, app.json dit %s.\n' "$VERSION" "$APP_JSON_VERSION"
COMMIT="$(git rev-parse --short HEAD)"

# 5. Publication dans Expo Go
if [ "$PUBLISH" = 1 ]; then
  say "Publication de la v$VERSION ($BRANCH, $COMMIT) sur le canal « $CHANNEL » ($PLATFORM)"
  eas update \
    --channel "$CHANNEL" \
    --platform "$PLATFORM" \
    --environment production \
    --message "v$VERSION ($BRANCH, $COMMIT)" \
    --non-interactive || fail "eas update a échoué (voir ci-dessus)."
  printf '\n✔ v%s publiée sur le canal « %s ». Dans Expo Go : ferme complètement l’appli puis rouvre le projet (parfois deux fois).\n' "$VERSION" "$CHANNEL"
  if [ "$CHANNEL" != "main" ]; then
    printf '  Première fois sur ce canal : dans Expo Go, ouvre l’adresse\n    exp://u.expo.dev/%s?channel-name=%s\n  (ou scanne-la en QR code). La version stable reste sur le canal main.\n' "$PROJECT_ID" "$CHANNEL"
  fi
fi

# 6. Version compilée : compile et installe l'appli (expo run). En version de développement, le serveur démarre
#    ensuite tout seul : l'appli se recharge à chaque modification, comme Expo Go.
if [ "$BUILD" = 1 ]; then
  OS="${TARGET_OS:-}"
  if [ -z "$OS" ]; then
    if [ -t 0 ]; then
      printf '\nPlateforme ?\n  1) iPhone / iPad (Xcode)\n  2) Android (Android Studio)\n'
      read -r -p 'Choix [1-2] : ' c
      case "$c" in 1) OS=ios ;; 2) OS=android ;; *) fail "Choix inconnu : $c" ;; esac
    else
      OS=ios
    fi
  fi
  case "$OS" in ios | iphone) OS=ios ;; android) ;; *) fail "Plateforme inconnue : $OS (ios ou android)." ;; esac
  if [ "$OS" = ios ]; then
    [ "$(uname)" = Darwin ] || fail "La compilation iPhone demande un Mac avec Xcode (ou : npx eas build --profile development --platform ios)."
    command -v xcodebuild >/dev/null || fail "Xcode est introuvable : installe-le depuis l’App Store, puis lance-le une fois."
  else
    [ -n "${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}" ] || [ -d "$HOME/Library/Android/sdk" ] \
      || fail "Le SDK Android est introuvable : installe Android Studio (ou : npx eas build --profile development --platform android)."
  fi
  REL="${RELEASE:-}"
  if [ -z "$REL" ] && [ -t 0 ]; then
    printf '\nQuelle version ?\n  1) Développement : le code chargé depuis ce Mac, rechargé à chaque modification\n  2) Autonome : le code embarqué, utilisable sans le Mac (à recompiler à chaque nouvelle version)\n'
    read -r -p 'Choix [1-2] : ' c
    case "$c" in 1) REL=0 ;; 2) REL=1 ;; *) fail "Choix inconnu : $c" ;; esac
  fi
  RUN=()
  if [ "$OS" = ios ]; then
    RUN=(npx expo run:ios)
    # Sans nom : la liste des iPhone branchés et des simulateurs est proposée. « simulator » : le simulateur par défaut.
    case "${DEVICE:-}" in
      "") RUN+=(--device) ;;
      simulator | simulateur) ;;
      *) RUN+=(--device "$DEVICE") ;;
    esac
    [ "$REL" = 1 ] && RUN+=(--configuration Release)
  else
    RUN=(npx expo run:android)
    case "${DEVICE:-}" in
      "") RUN+=(--device) ;;
      simulator | simulateur | emulator | emulateur) ;;
      *) RUN+=(--device "$DEVICE") ;;
    esac
    [ "$REL" = 1 ] && RUN+=(--variant release)
  fi
  RUN+=(--port "$PORT")
  # Le dossier natif (ios/ ou android/) est généré depuis app.json et les dépendances : régénéré à neuf quand ils
  # ont changé depuis la dernière compilation (sinon Expo et React Native ne se correspondent plus et l'appli plante
  # au lancement : « Symbol not found … RCTStatusBarAppearance »). Un nouveau numéro de version ne compte pas : la
  # compilation reprend là où elle en était (native-key.js). FORCE_PREBUILD=1 : le régénérer dans tous les cas.
  if [ "${FORCE_PREBUILD:-0}" = 1 ] || [ "$(node scripts/native-key.js status "$OS")" != ok ]; then
    say "Régénération du projet natif ($OS) : première compilation, ou dépendances / app.json modifiés"
    npx expo prebuild --clean --platform "$OS" || fail "expo prebuild a échoué (voir ci-dessus)."
    node scripts/native-key.js stamp "$OS"
  else
    say "Projet natif ($OS) déjà à jour : pas de régénération, seul ce qui a changé est recompilé"
  fi
  say "Compilation de la v$VERSION ($BRANCH, $COMMIT) pour $OS — la première fois, compter plusieurs minutes"
  printf '  %s\n' "${RUN[*]}"
  [ "$REL" = 1 ] || printf '  Ensuite, au quotidien : ./frontend/scripts/deploy.sh dev (sans recompiler, tant qu’aucun module natif n’est ajouté).\n'
  exec "${RUN[@]}"
fi

# 7. Serveur local (reste ouvert : Ctrl-C pour l'arrêter)
if [ "$LOCAL" = 1 ]; then
  # Version compilée : dire s'il faut recompiler avant de s'en servir.
  if [ "$DEV_CLIENT" = 1 ]; then
    for os in ios android; do
      case "$(node scripts/native-key.js status "$os")" in
        ok) printf '\n✔ %s : pas besoin de recompiler.\n' "$os" ;;
        stale) printf '\n⚠ %s : RECOMPILE avant de tester, une partie native a changé → ./frontend/scripts/deploy-dev.sh build\n' "$os" ;;
      esac
    done
  fi
  ARGS=(--port "$PORT")
  [ "$DEV_CLIENT" = 1 ] && ARGS+=(--dev-client)
  [ "${KEEP_CACHE:-0}" = "1" ] || ARGS+=(-c)
  [ "${OFFLINE:-0}" = "1" ] && ARGS+=(--offline)
  case "${OPEN:-}" in
    ios) ARGS+=(--ios) ;;
    android) ARGS+=(--android) ;;
    web) ARGS+=(--web) ;;
    "") ;;
    *) fail "OPEN inconnu : $OPEN (ios, android ou web)." ;;
  esac
  if [ -n "${HOST:-}" ]; then
    # VM : l'iPhone se connecte par ce nom (le port doit être ouvert dans Azure).
    export REACT_NATIVE_PACKAGER_HOSTNAME="$HOST"
    ARGS+=(--lan)
    printf '\nAdresse pour Expo Go : exp://%s:%s\n' "$HOST" "$PORT"
  fi
  if [ "$MODE" = web ]; then
    say "Version web v$VERSION ($BRANCH, $COMMIT) : le navigateur s’ouvre sur http://localhost:$PORT (sinon, ouvre cette adresse, ou appuie sur « w »). Ctrl-C pour l’arrêter"
  elif [ "$DEV_CLIENT" = 1 ]; then
    say "Serveur local de la v$VERSION ($BRANCH, $COMMIT) pour la version compilée — ouvre l’appli FretStudio (pas Expo Go). Ctrl-C pour l’arrêter"
  else
    say "Serveur local de la v$VERSION ($BRANCH, $COMMIT) — Ctrl-C pour l’arrêter"
  fi
  exec npx expo start "${ARGS[@]}"
fi
