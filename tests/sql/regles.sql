-- Règles de la base : chaque bloc échoue si la règle n'est plus respectée.
\set ON_ERROR_STOP 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'super@x.fr', '{}'),
  ('00000000-0000-0000-0000-000000000002', 'auteur@x.fr', '{"region":"corse","name":"École A","commune":"Corte","teacher":"T","role":"auteur","place":{"name":"Corte","code":"2B096","coords":[9.15,42.3]}}'),
  ('00000000-0000-0000-0000-000000000003', 'lectrice@x.fr', '{"region":"corse","name":"École B","commune":"Corte","teacher":"T","role":"lectrice"}'),
  ('00000000-0000-0000-0000-000000000004', 'bretonne@x.fr', '{"region":"bretagne","name":"École C","commune":"Rennes","teacher":"T","role":"lectrice"}');
insert into public.admins (id, name, email) select id, 'Super', email from auth.users where email = 'super@x.fr';

create function pg_temp.verifie(ok boolean, regle text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'RÈGLE NON RESPECTÉE : %', regle; end if;
  raise notice 'ok - %', regle;
end $$;
-- Vrai si la commande est refusée par la base (droit ou contrôle).
create function pg_temp.refuse(commande text) returns boolean language plpgsql as $$
begin
  execute commande;
  return false;
exception when insufficient_privilege or raise_exception or check_violation then return true;
end $$;

set role anon;
select pg_temp.verifie(pg_temp.refuse('select * from public.schools'), 'sans compte, les écoles sont illisibles');
select pg_temp.verifie((select count(*) = 3 from (select id, visible from public.regions) r), 'sans compte, la liste des espaces est lisible');

reset role; set role authenticated;
set request.jwt.sub = '00000000-0000-0000-0000-000000000002';
select pg_temp.verifie(pg_temp.refuse('update public.villages set documents = ' || quote_literal(d)), 'fiche refusée : ' || d)
from unnest(array['[null]', '[{"id":"a","kind":"histoire"}]', '[{"id":"a","kind":"x","title":"","lang":"fr","paragraphs":[]}]',
  '[{"id":"a","kind":"autre","title":"","lang":"fr","paragraphs":[null]}]',
  '[{"id":"a","kind":"autre","title":"","lang":"fr","paragraphs":[],"images":[{"src":"https://ailleurs.example/x.jpg"}]}]',
  '[{"id":"a","kind":"autre","title":"","lang":"fr","paragraphs":[],"media":{"type":"audio","src":"javascript:1"}}]']) d;
select pg_temp.verifie(pg_temp.refuse('update public.villages set quiz = ' || quote_literal(q)), 'QCM refusé : ' || q)
from unnest(array['[null]', '[{"question":"q","choices":["a",1],"answer":0}]', '[{"question":"q","choices":["a"]}]']) q;
update public.villages set
  documents = '[{"id":"histoire","kind":"histoire","title":"Titre","lang":"fr","paragraphs":["Texte"],"images":[{"src":"stockage:a/b","caption":"c"}],"files":[{"src":"stockage:a/c","name":"n"}]},{"id":"lingua","kind":"langue-corse","title":"","lang":"co","paragraphs":[],"media":{"type":"video","src":"https://x.fr/v.mp4","transcript":"t"}}]',
  quiz = '[{"question":"q","choices":["a","b"],"answer":-1}]';
select pg_temp.verifie(jsonb_array_length(documents) = 2, 'une fiche normale est enregistrée') from public.villages;
select pg_temp.verifie(pg_temp.refuse('update public.villages set approved = true'), 'une école ne valide pas sa fiche');

set request.jwt.sub = '00000000-0000-0000-0000-000000000001';
select public.admin_set_approved('00000000-0000-0000-0000-000000000002', true);
select pg_temp.verifie(approved, 'le super administrateur valide une fiche') from public.villages;
with u as (update public.regions set show_demo_schools = false where id = 'bretagne' returning 1)
select pg_temp.verifie(count(*) = 1, 'le super administrateur règle les écoles démo') from u;

set request.jwt.sub = '00000000-0000-0000-0000-000000000003';
select pg_temp.verifie(count(*) = 1, 'une fiche validée est visible des autres écoles') from public.villages;
select pg_temp.verifie(count(*) = 2, 'une école ne voit que son espace') from public.schools;

set request.jwt.sub = '00000000-0000-0000-0000-000000000002';
update public.villages set name = name;
select pg_temp.verifie(approved, 'enregistrer sans changement garde la validation') from public.villages;
update public.villages set name = 'Corti';
select pg_temp.verifie(not approved, 'une fiche modifiée repasse à valider') from public.villages;
set request.jwt.sub = '00000000-0000-0000-0000-000000000003';
select pg_temp.verifie(count(*) = 0, 'une fiche à revalider est masquée aux autres écoles') from public.villages;
select pg_temp.verifie(pg_temp.refuse($q$insert into storage.objects (bucket_id, name) values ('fiches', '00000000-0000-0000-0000-000000000003/f')$q$), 'une école lectrice ne dépose pas de fichier');

set request.jwt.sub = '00000000-0000-0000-0000-000000000002';
insert into storage.objects (bucket_id, name, metadata) values ('fiches', '00000000-0000-0000-0000-000000000002/f', '{"size": 49999999}');
insert into storage.objects (bucket_id, name, metadata) values ('fiches', '00000000-0000-0000-0000-000000000002/g', '{"size": 10}');
select pg_temp.verifie(pg_temp.refuse($q$insert into storage.objects (bucket_id, name) values ('fiches', '00000000-0000-0000-0000-000000000002/h')$q$), 'le stockage est limité par école');
set request.jwt.sub = '00000000-0000-0000-0000-000000000001';
select pg_temp.verifie(count(*) = 2, 'le super administrateur voit les fichiers à effacer') from storage.objects;
