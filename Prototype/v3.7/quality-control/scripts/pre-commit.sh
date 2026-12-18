#!/usr/bin/env sh
# Vérification avant commit : à installer comme .git/hooks/pre-commit (ou via un gestionnaire de hooks).
# Ne bloque le commit que si les vérifications statiques échouent ; les tests navigateur restent lancés manuellement ou en CI.
cd "$(dirname "$0")/.." || exit 1
npm run check --silent || { echo "Commit refusé : vérifications statiques en échec."; exit 1; }
