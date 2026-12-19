#!/usr/bin/env bash
# Déploie la branche des nouveaux développements (« harmonisation ») : canal Expo Go séparé de la version stable.
# Usage : ./frontend/scripts/deploy-dev.sh [expo|local|both|build|dev]   (sans argument : le menu de deploy.sh)
exec "$(dirname "$0")/deploy.sh" "${1:-}" harmonisation
