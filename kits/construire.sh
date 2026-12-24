#!/bin/bash
# Assemble les deux kits à partir des fichiers du dépôt. Usage : kits/construire.sh <dossier de sortie>
# Demande zip et Chrome ou Chromium (CHROME=/chemin s'il n'est pas trouvé), pour les modes d'emploi en PDF.
set -euo pipefail
mkdir -p "$1"; sortie="$(cd "$1" && pwd)"
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
demo="$tmp/kit-demo-locale"; base="$tmp/kit-supabase"
mkdir -p "$demo/site" "$base/site" "$base/sql"

site=(index.html package.json package-lock.json tsconfig.json vite.config.ts .gitignore public src)
cp -R "${site[@]}" "$demo/site/"
cp kits/kit.mjs kits/demo-locale/* "$demo/"

cp -R "${site[@]}" .env.example .github README.md docs kits supabase tests "$base/site/"
cp kits/kit.mjs kits/supabase/* "$base/"
cp supabase/*.sql "$base/sql/"

# le même lanceur sert à Linux (.sh) et au Mac, où .command s'ouvre dans le Terminal
cp "$demo/demarrer.sh" "$demo/demarrer.command"; cp "$base/construire.sh" "$base/construire.command"
chrome="${CHROME:-$(command -v google-chrome chromium chromium-browser | head -1 || true)}"
[ -n "$chrome" ] || { echo "Chrome ou Chromium est nécessaire pour créer les modes d'emploi." >&2; exit 1; }
# mode d'emploi : kits/guides/<nom>.html devient LISEZ-MOI.pdf
guide() {
  "$chrome" --headless --no-sandbox --disable-gpu --user-data-dir="$tmp/chrome" --no-pdf-header-footer \
    --print-to-pdf="$2/LISEZ-MOI.pdf" "file://$PWD/kits/guides/$1.html" 2> "$tmp/chrome.log" || true
  [ -s "$2/LISEZ-MOI.pdf" ] || { cat "$tmp/chrome.log" >&2; echo "Le mode d'emploi $1 n'a pas été créé." >&2; exit 1; }
}
guide demo-locale "$demo"
guide supabase "$base"

chmod +x "$demo"/demarrer.{sh,command} "$base"/construire.{sh,command}
for kit in kit-demo-locale kit-supabase; do
  # un dossier de sortie déjà rempli ne doit pas mélanger deux versions
  [ ! -e "$sortie/$kit.zip" ] || { echo "$sortie/$kit.zip existe déjà" >&2; exit 1; }
  (cd "$tmp" && zip -qrX "$sortie/$kit.zip" "$kit")
done
echo "Kits prêts dans $sortie"
