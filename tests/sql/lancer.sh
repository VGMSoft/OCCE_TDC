#!/bin/bash
# Joue le schéma, la mise à jour (deux fois), les règles et les écoles démo sur une base PostgreSQL vide.
# Connexion par les variables habituelles : PGHOST, PGPORT, PGUSER, PGPASSWORD.
set -euo pipefail
cd "$(dirname "$0")/../.."
p() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }
p -f tests/sql/supabase_minimal.sql
p -1 -f supabase/schema.sql
for _ in 1 2; do p -f supabase/mises-a-jour/1_mise_a_jour_base.sql > /dev/null; done
p -f tests/sql/regles.sql > /dev/null
p -f supabase/mises-a-jour/2_ajouter_ecoles_demo.sql
[ "$(p -At -c "select count(*) from public.villages v join public.schools s on s.id = v.school_id where s.email like '%@demo.example' and v.approved")" = 18 ]
p -f supabase/mises-a-jour/3_retirer_ecoles_demo.sql
[ "$(p -At -c "select count(*) from public.schools where email like '%@demo.example'")" = 0 ]
echo "Base : tout est conforme."
