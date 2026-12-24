#!/bin/bash
# Prépare le site branché sur Supabase, à déposer sur un hébergement (Mac et Linux). Le travail est fait par kit.mjs.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "ARRÊT : Node.js n'est pas installé. Installez la version LTS depuis https://nodejs.org puis relancez."
  code=1
elif [ ! -f kit.mjs ]; then
  echo "ARRÊT : le fichier kit.mjs est introuvable. Décompressez tout le kit puis relancez."
  code=1
else
  trap : INT # Ctrl+C arrête le site, pas ce lanceur
  node kit.mjs supabase
  code=$?
fi
echo
[ ! -t 0 ] || read -r -p "Appuyez sur Entrée pour fermer. " _
exit $code
