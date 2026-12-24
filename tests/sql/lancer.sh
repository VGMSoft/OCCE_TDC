#!/bin/bash
# Joue les scripts de supabase/ sur une base PostgreSQL vide : création, relance, règles, mise à jour d'une base
# ancienne, contrôle, écoles démo. Connexion par les variables habituelles : PGHOST, PGPORT, PGUSER, PGPASSWORD.
set -euo pipefail
cd "$(dirname "$0")/../.."
p() { PGOPTIONS='-c client_min_messages=warning' psql -X -q -v ON_ERROR_STOP=1 "$@"; }
egal() { [ "$1" = "$2" ] || { echo "ÉCHEC, $3 : « $1 » au lieu de « $2 »" >&2; exit 1; }; }
fiches() { p -At -c "select md5(string_agg(v::text, '' order by school_id)) from public.villages v"; }
# structure et droits : règles, fonctions, déclencheurs, colonnes, droits
structure() {
  p -At -c "
    select 'règle', schemaname || '.' || tablename, policyname, cmd, roles::text, qual, with_check from pg_policies
    union all select 'fonction', p.oid::regprocedure::text, prosrc, prosecdef::text, proacl::text, null, null
      from pg_proc p where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
    union all select 'déclencheur', tgrelid::regclass::text, pg_get_triggerdef(oid), null, null, null, null from pg_trigger where not tgisinternal
    union all select 'colonne', attrelid::regclass::text, attname, atttypid::regtype::text, attnotnull::text, attacl::text, null
      from pg_attribute a join pg_class c on c.oid = attrelid
      where relnamespace = 'public'::regnamespace and relkind in ('r', 'v') and attnum > 0 and not attisdropped
    union all select 'table', relname, relrowsecurity::text, relacl::text, null, null, null from pg_class
      where relnamespace = 'public'::regnamespace and relkind in ('r', 'v')
    order by 1, 2, 3"
}

p -f tests/sql/supabase_minimal.sql
p -f supabase/1_schema.sql
neuve="$(structure)"
p -f supabase/1_schema.sql
egal "$(structure)" "$neuve" "relancer le schéma ne change rien"
p -f tests/sql/regles.sql > /dev/null

avant="$(fiches)"
p -f tests/sql/base_ancienne.sql
p -f supabase/1_schema.sql
egal "$(structure)" "$neuve" "une base ancienne devient identique à une base neuve"
egal "$(fiches)" "$avant" "les fiches sont conservées"
egal "$(p -At -f supabase/3_verification.sql | grep -vc '|OK$' || true)" 0 "lignes à corriger dans le contrôle"

p -f supabase/option_ajouter_ecoles_demo.sql > /dev/null
egal "$(p -At -c "select count(*) from public.villages v join public.schools s on s.id = v.school_id where s.email like '%@demo.example' and v.approved")" 18 "écoles démo ajoutées"
p -f supabase/option_retirer_ecoles_demo.sql > /dev/null
egal "$(p -At -c "select count(*) from public.schools where email like '%@demo.example'")" 0 "écoles démo restantes"
echo "Base : tout est conforme."
