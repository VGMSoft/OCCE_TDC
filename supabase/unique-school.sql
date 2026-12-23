-- Une école est identifiée par son nom et sa commune : deux écoles d'une même commune
-- doivent porter des noms différents. À exécuter une seule fois, après super-admin.sql.
-- Comparaison sans majuscules, accents, ponctuation ni espaces en trop ; les comptes de l'OCCE
-- ne sont pas concernés. Échoue si des doublons existent déjà : les corriger d'abord
-- (Table Editor → schools), puis relancer.

create extension if not exists unaccent with schema extensions;

create function public.school_key(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select trim(lower(regexp_replace(extensions.unaccent('extensions.unaccent'::regdictionary, t), '[^[:alnum:]]+', ' ', 'g')))
$$;

create unique index schools_name_commune_key on public.schools
  (public.school_key(name), coalesce(commune_code, public.school_key(commune)))
  where not admin;
