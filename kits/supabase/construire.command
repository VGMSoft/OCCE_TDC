#!/bin/bash
# Prépare le site branché sur Supabase, à déposer sur un hébergement.
stop() { echo; echo "ARRÊT : $1"; echo; read -r -p "Appuyez sur Entrée pour fermer. " _; exit 1; }

cd "$(dirname "$0")/site" || stop "le dossier « site » est introuvable à côté de ce fichier."
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"

command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 ||
  stop "Node.js n'est pas installé. Installez la version LTS depuis https://nodejs.org puis relancez."
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit((a===20&&b>=19)||(a===22&&b>=12)||a>22?0:1)' ||
  stop "Node.js $(node -v) est trop ancien. Installez la version LTS depuis https://nodejs.org puis relancez."

unset VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY VITE_MAPTILER_KEY

if [ -f .env ]; then
  echo "Réglages déjà enregistrés dans site/.env (supprimez ce fichier pour les changer)."
else
  read -r -p "URL du projet Supabase (https://….supabase.co) : " url
  url="${url%/}"
  [[ "$url" =~ ^https://[A-Za-z0-9.-]+$ ]] || stop "cette URL n'a pas la forme https://xxxx.supabase.co"
  read -r -p "Clé publishable (sb_publishable_…) : " cle
  # Le site est public : une clé secrète y donnerait accès à toute la base.
  [[ "$cle" =~ ^sb_publishable_[A-Za-z0-9_-]+$ ]] || stop "il faut la clé qui commence par sb_publishable_, jamais la clé secrète."
  read -r -p "Clé MapTiler (Entrée pour s'en passer) : " carte
  case "$carte" in *[!A-Za-z0-9_-]*) stop "la clé MapTiler contient un caractère inattendu." ;; esac
  printf 'VITE_MAPTILER_KEY=%s\nVITE_SUPABASE_URL=%s\nVITE_SUPABASE_PUBLISHABLE_KEY=%s\n' "$carte" "$url" "$cle" > .env
fi

echo "Installation des composants…"
npm ci --no-audit --no-fund || stop "l'installation a échoué. Vérifiez la connexion internet et relancez."
echo "Préparation du site…"
npm run build || stop "la préparation du site a échoué. Le message ci-dessus indique la cause."

rm -rf ../site-a-publier
cp -R dist ../site-a-publier || stop "la copie du site a échoué."
echo
echo "Terminé. Déposez tout le contenu du dossier « site-a-publier » sur votre hébergement."
read -r -p "Appuyez sur Entrée pour fermer. " _
