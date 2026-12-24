#!/bin/bash
# Démo locale du Tour des écoles : données JSON fournies, aucun serveur.
stop() { echo; echo "ARRÊT : $1"; echo; read -r -p "Appuyez sur Entrée pour fermer. " _; exit 1; }

cd "$(dirname "$0")/site" || stop "le dossier « site » est introuvable à côté de ce fichier."
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"

command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 ||
  stop "Node.js n'est pas installé. Installez la version LTS depuis https://nodejs.org puis relancez."
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit((a===20&&b>=19)||(a===22&&b>=12)||a>22?0:1)' ||
  stop "Node.js $(node -v) est trop ancien. Installez la version LTS depuis https://nodejs.org puis relancez."

# Une variable déjà définie sur l'ordinateur ne doit pas brancher la démo sur un vrai serveur.
unset VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY VITE_MAPTILER_KEY

if [ ! -f .env ]; then
  echo "Clé MapTiler pour le fond de carte (Entrée pour s'en passer : la liste des villages suffit pour jouer)."
  read -r -p "Clé : " cle
  case "$cle" in *[!A-Za-z0-9_-]*) stop "cette clé contient un caractère inattendu. Relancez et recollez-la." ;; esac
  printf 'VITE_MAPTILER_KEY=%s\nVITE_SUPABASE_URL=\nVITE_SUPABASE_PUBLISHABLE_KEY=\n' "$cle" > .env
  rm -rf dist
fi

if [ ! -f node_modules/.installe ]; then
  echo "Première utilisation : installation (internet nécessaire)…"
  npm ci --no-audit --no-fund || stop "l'installation a échoué. Vérifiez la connexion internet et relancez."
  touch node_modules/.installe
fi

if [ ! -f dist/index.html ] || [ -n "$(find src public .env index.html -newer dist/index.html 2>/dev/null)" ]; then
  echo "Préparation du site…"
  npm run build || stop "la préparation du site a échoué. Le message ci-dessus indique la cause."
fi

echo
echo "Démo ouverte sur http://localhost:4173 – laissez cette fenêtre ouverte. Ctrl+C pour arrêter."
# Port fixe : les comptes de démo sont enregistrés par le navigateur pour cette adresse précise.
npm run preview -- --host localhost --port 4173 --strictPort --open ||
  stop "le site n'a pas pu démarrer. Il est peut-être déjà ouvert dans une autre fenêtre."
