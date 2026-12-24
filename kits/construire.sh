#!/bin/bash
# Assemble les deux kits à partir des fichiers du dépôt. Usage : kits/construire.sh <dossier de sortie>
set -euo pipefail
mkdir -p "$1"; sortie="$(cd "$1" && pwd)"
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
demo="$tmp/kit-demo-locale"; base="$tmp/kit-supabase"
mkdir -p "$demo/site" "$base/site" "$base/sql"

site=(index.html package.json package-lock.json tsconfig.json vite.config.ts .gitignore public src)
cp -R "${site[@]}" "$demo/site/"
cp kits/demo-locale/* "$demo/"

cp -R "${site[@]}" .env.example .github README.md docs kits supabase tests "$base/site/"
cp kits/supabase/LISEZ-MOI.txt kits/supabase/construire.command "$base/"
cp supabase/schema.sql "$base/sql/1_schema.sql"
cp kits/supabase/2_super_admin.sql kits/supabase/3_verification.sql "$base/sql/"
cp supabase/mises-a-jour/1_mise_a_jour_base.sql "$base/sql/mise_a_jour_base.sql"
cp supabase/mises-a-jour/2_ajouter_ecoles_demo.sql "$base/sql/option_ajouter_ecoles_demo.sql"
cp supabase/mises-a-jour/3_retirer_ecoles_demo.sql "$base/sql/option_retirer_ecoles_demo.sql"

chmod +x "$demo/demarrer.command" "$base/construire.command"
for kit in kit-demo-locale kit-supabase; do
  # un dossier de sortie déjà rempli ne doit pas mélanger deux versions
  [ ! -e "$sortie/$kit.zip" ] || { echo "$sortie/$kit.zip existe déjà" >&2; exit 1; }
  (cd "$tmp" && zip -qrX "$sortie/$kit.zip" "$kit")
done
echo "Kits prêts dans $sortie"
