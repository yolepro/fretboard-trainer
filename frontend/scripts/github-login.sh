#!/usr/bin/env bash
# Connexion à GitHub avec la CLI « gh », pour que git pull / push ne demandent plus de mot de passe.
# À lancer une fois par machine (Mac ou VM) ; deploy.sh l'appelle tout seul si besoin.
# Sans danger si on le relance : il ne refait que ce qui manque.
#
#   ./frontend/scripts/github-login.sh            connexion interactive (navigateur ou code à usage unique)
#   GH_TOKEN=ghp_xxx ./frontend/scripts/github-login.sh   connexion sans interaction, avec un token
#
# Où c'est gardé (persiste après redémarrage et déconnexion SSH) :
#   macOS : token dans le trousseau, configuration dans ~/.config/gh
#   Linux (VM) : token dans ~/.config/gh/hosts.yml (droits 600). Sur une VM sans session graphique,
#                le trousseau Linux est verrouillé à chaque connexion : le fichier est la seule
#                façon de rester connecté.
#   git : « gh » est déclaré comme gestionnaire d'identifiants dans ~/.gitconfig (gh auth setup-git).
set -euo pipefail

HOSTNAME_GH="github.com"
say() { printf '\n▸ %s\n' "$*"; }
fail() { printf '\n✖ %s\n' "$*" >&2; exit 1; }

# 1. gh installé ?
if ! command -v gh >/dev/null; then
  case "$(uname -s)" in
    Darwin) fail "gh est introuvable : lance « brew install gh »." ;;
    Linux) fail "gh est introuvable. Sur Ubuntu/Debian : « sudo apt update && sudo apt install gh » (voir https://github.com/cli/cli/blob/trunk/docs/install_linux.md si le paquet n'existe pas)." ;;
    *) fail "gh est introuvable : voir https://cli.github.com." ;;
  esac
fi

# 2. Connecté ?
if env -u GH_TOKEN -u GITHUB_TOKEN gh auth status --hostname "$HOSTNAME_GH" >/dev/null 2>&1; then
  say "Déjà connecté à GitHub ($(gh api user --jq .login 2>/dev/null || echo '?'))"
else
  # Linux sans session graphique (VM) : stockage dans un fichier, sinon la connexion ne survit pas.
  STORAGE=()
  if [ "$(uname -s)" = "Linux" ] && [ -z "${DISPLAY:-}" ] && [ -z "${WAYLAND_DISPLAY:-}" ]; then
    STORAGE=(--insecure-storage)
  fi

  if [ -n "${GH_TOKEN:-}" ]; then
    # Connexion sans interaction : le token est enregistré, puis on n'a plus besoin de GH_TOKEN.
    say "Connexion à GitHub avec le token fourni"
    TOKEN="$GH_TOKEN"
    unset GH_TOKEN
    printf '%s' "$TOKEN" | gh auth login --hostname "$HOSTNAME_GH" --git-protocol https --with-token ${STORAGE[@]+"${STORAGE[@]}"} \
      || fail "La connexion avec le token a échoué."
  elif [ -t 0 ]; then
    say "Connexion à GitHub"
    printf 'Sur la VM, gh affiche un code et une adresse : ouvre-la sur ton Mac ou ton téléphone et saisis le code.\n'
    gh auth login --hostname "$HOSTNAME_GH" --git-protocol https --web ${STORAGE[@]+"${STORAGE[@]}"} \
      || fail "La connexion à GitHub a échoué."
  else
    fail "Pas connecté à GitHub et pas de terminal pour le faire : lance « ./frontend/scripts/github-login.sh » une fois, ou fournis GH_TOKEN."
  fi
fi

# 3. git utilise gh pour s'identifier (une seule fois, dans ~/.gitconfig)
if ! git config --global --get-all "credential.https://$HOSTNAME_GH.helper" 2>/dev/null | grep -q 'gh auth git-credential'; then
  say "Configuration de git pour qu'il utilise gh"
  gh auth setup-git --hostname "$HOSTNAME_GH" || fail "gh auth setup-git a échoué."
fi

# 4. Le dépôt doit être en HTTPS (en SSH, gh ne sert pas)
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
REMOTE="$(git -C "$ROOT" remote get-url origin 2>/dev/null || true)"
case "$REMOTE" in
  https://github.com/*) ;;
  git@github.com:* | ssh://git@github.com/*)
    HTTPS_URL="https://github.com/$(printf '%s' "$REMOTE" | sed -E 's#^(git@github\.com:|ssh://git@github\.com/)##')"
    printf '\n⚠ Le dépôt utilise SSH (%s) : gh ne gère pas ce cas.\n' "$REMOTE"
    printf '  Pour passer en HTTPS : git -C "%s" remote set-url origin %s\n' "$ROOT" "$HTTPS_URL"
    ;;
  "") printf '\n⚠ Pas de remote « origin » trouvé.\n' ;;
esac

say "GitHub prêt : git pull ne demandera plus de mot de passe."
