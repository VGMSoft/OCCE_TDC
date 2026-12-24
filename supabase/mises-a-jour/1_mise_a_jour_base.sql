-- Met à jour la base Supabase existante : réglage des espaces affichés, contrôle des
-- fiches, nouvelle validation après modification, limite de stockage par école.
-- À coller en entier dans Supabase → SQL Editor. Relançable, ne supprime aucune donnée.

begin;

do $$
begin
  if to_regclass('public.regions') is null or to_regprocedure('private.require_super()') is null then
    raise exception 'Cette base ne vient pas du schéma actuel : ce script ne suffit pas, rien n''a été modifié.';
  end if;
end;
$$;

alter table public.regions add column if not exists visible boolean not null default true;
-- villages d'exemple fournis avec le site que le super administrateur a retirés d'un espace
alter table public.regions add column if not exists removed_demo_villages text[] not null default '{}';
grant update (show_demo_schools, removed_demo_villages) on public.regions to authenticated;

create or replace function public.super_set_region_visible(region text, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_super();
  update public.regions set visible = value where id = region;
  if not found then raise exception 'Espace introuvable'; end if;
end;
$$;

revoke execute on function public.super_set_region_visible(text, boolean) from public, anon, authenticated;
grant execute on function public.super_set_region_visible(text, boolean) to authenticated;
grant select (id, visible) on public.regions to anon;

drop policy if exists "espaces visibles" on public.regions;
drop policy if exists "liste des espaces" on public.regions;
create policy "liste des espaces" on public.regions for select to anon, authenticated using (true);

-- Refuse une fiche mal formée : elle ferait planter la lecture de toutes les fiches de l'espace.
create or replace function private.check_content() returns trigger
language plpgsql set search_path = '' as $$
declare
  d jsonb;
  x jsonb;
begin
  for d in select jsonb_array_elements(new.documents) loop
    if jsonb_typeof(d) is distinct from 'object'
      or jsonb_typeof(d -> 'id') is distinct from 'string' or length(d ->> 'id') not between 1 and 100
      or (d ->> 'kind') is null
      or d ->> 'kind' not in ('histoire', 'geographie', 'ecole', 'particularite', 'langue-corse', 'autre')
      or jsonb_typeof(d -> 'title') is distinct from 'string'
      or jsonb_typeof(d -> 'lang') is distinct from 'string'
      or jsonb_typeof(d -> 'paragraphs') is distinct from 'array'
      or coalesce(jsonb_typeof(d -> 'images'), 'array') <> 'array'
      or coalesce(jsonb_typeof(d -> 'files'), 'array') <> 'array'
      or coalesce(jsonb_typeof(d -> 'media'), 'object') <> 'object'
    then raise exception 'Document mal formé'; end if;
    for x in select jsonb_array_elements(d -> 'paragraphs') loop
      if jsonb_typeof(x) <> 'string' then raise exception 'Document mal formé'; end if;
    end loop;
    -- photos et PDF : seulement des fichiers déposés sur ce serveur, jamais une adresse extérieure
    for x in select jsonb_array_elements(coalesce(d -> 'images', '[]') || coalesce(d -> 'files', '[]')) loop
      if jsonb_typeof(x) <> 'object' or coalesce(x ->> 'src', '') !~ '^stockage:'
        or coalesce(jsonb_typeof(x -> 'caption'), 'string') <> 'string'
        or coalesce(jsonb_typeof(x -> 'name'), 'string') <> 'string'
      then raise exception 'Fichier joint mal formé'; end if;
    end loop;
    x := d -> 'media';
    if x is not null and (
      coalesce(x ->> 'type', '') not in ('audio', 'video')
      or coalesce(x ->> 'src', 'stockage:') !~ '^(stockage:|https?://)'
      or coalesce(jsonb_typeof(x -> 'transcript'), 'string') <> 'string'
      or coalesce(jsonb_typeof(x -> 'translation'), 'string') <> 'string'
    ) then raise exception 'Enregistrement mal formé'; end if;
  end loop;

  for d in select jsonb_array_elements(new.quiz) loop
    if jsonb_typeof(d) is distinct from 'object'
      or jsonb_typeof(d -> 'question') is distinct from 'string'
      or jsonb_typeof(d -> 'choices') is distinct from 'array'
      or jsonb_typeof(d -> 'answer') is distinct from 'number'
    then raise exception 'Question mal formée'; end if;
    for x in select jsonb_array_elements(d -> 'choices') loop
      if jsonb_typeof(x) <> 'string' then raise exception 'Question mal formée'; end if;
    end loop;
  end loop;
  return new;
end;
$$;

drop trigger if exists check_content on public.villages;
create trigger check_content before insert or update of documents, quiz on public.villages
  for each row execute function private.check_content();

-- Une fiche modifiée par l'école repasse « à valider » : le public est fait d'enfants.
create or replace function private.review_again() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) = new.school_id
    and (new.name, new.name_regional, new.lng, new.lat, new.documents, new.quiz)
      is distinct from (old.name, old.name_regional, old.lng, old.lat, old.documents, old.quiz)
  then new.approved := false; end if;
  return new;
end;
$$;

drop trigger if exists review_again on public.villages;
create trigger review_again before update on public.villages
  for each row execute function private.review_again();

-- Limite par école : 100 fichiers et 50 Mo, pour qu'un seul compte ne remplisse pas le stockage.
create or replace function private.has_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 100 and coalesce(sum((metadata ->> 'size')::bigint), 0) < 50000000
  from storage.objects
  where bucket_id = 'fiches' and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;

revoke execute on function private.check_content(), private.review_again(), private.has_room()
  from public, anon, authenticated;
grant execute on function private.has_room() to authenticated;

drop policy if exists "lire les fichiers des fiches lisibles" on storage.objects;
create policy "lire les fichiers des fiches lisibles" on storage.objects for select to authenticated
  using (bucket_id = 'fiches' and ((select private.is_super()) or exists (
    select 1 from public.villages v where v.school_id::text = (storage.foldername(objects.name))[1]
  )));
drop policy if exists "déposer dans son dossier" on storage.objects;
create policy "déposer dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'fiches' and (storage.foldername(name))[1] = (select private.author())::text
    and private.has_room());

commit;

notify pgrst, 'reload schema';

-- Contrôle de l'installation. Ne modifie rien. Chaque ligne doit afficher « OK ».
with c (ordre, controle, ok) as (
  select 1, '3 espaces (corse, pays-basque, bretagne)',
    (select count(*) = 3 from public.regions where id in ('corse', 'pays-basque', 'bretagne'))
  union all select 2, 'Réglage des espaces affichés et des écoles démo retirées',
    (select count(*) = 2 from information_schema.columns where table_schema = 'public' and table_name = 'regions'
      and column_name in ('visible', 'removed_demo_villages'))
  union all select 3, '9 actions du site',
    (select count(*) = 9 from pg_proc where pronamespace = 'public'::regnamespace and proname in (
      'create_my_village', 'admin_set_school', 'admin_set_school_info', 'admin_set_approved', 'admin_set_email',
      'super_add_admin', 'super_set_admin_active', 'super_set_region_visible', 'super_delete_account'))
  union all select 4, 'Protection des lignes active sur les 6 tables',
    (select count(*) = 6 and bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace
      and relname in ('regions', 'admins', 'schools', 'villages', 'document_reads', 'quiz_attempts'))
  union all select 5, 'Écoles illisibles sans compte', not has_table_privilege('anon', 'public.schools', 'select')
  union all select 6, 'Création automatique de l''école à l''inscription',
    exists (select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'on_account_created')
  union all select 7, 'Espace de fichiers privé « fiches »',
    exists (select 1 from storage.buckets where id = 'fiches' and not public)
  union all select 8, 'Contrôle des fiches et nouvelle validation',
    (select count(*) = 2 from pg_trigger where tgrelid = 'public.villages'::regclass and tgname in ('check_content', 'review_again'))
  union all select 9, 'Limite de stockage par école', to_regprocedure('private.has_room()') is not null
  union all select 10, 'Un super administrateur actif',
    exists (select 1 from public.admins where region_id is null and active)
)
select controle, case when ok then 'OK' else 'À CORRIGER' end as resultat from c order by ordre;
