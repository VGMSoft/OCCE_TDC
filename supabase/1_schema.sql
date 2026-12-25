-- Le tour des écoles (OCCE) : base partagée par tous les espaces.
-- À coller et exécuter en entier dans Supabase → SQL Editor.
--
-- Un seul script pour créer la base et pour la mettre à jour : il crée ce qui manque, remplace les
-- fonctions, les règles et les droits, et ne supprime aucune donnée. Relançable à chaque nouvelle
-- version du site. En cas d'erreur, rien n'est modifié.
--
-- Pour le modifier : une nouvelle colonne s'ajoute dans « create table » et, pour les bases déjà
-- créées, par un « alter table … add column if not exists » juste après la table.

begin;

do $$
begin
  if to_regclass('public.schools') is not null and to_regprocedure('private.require_super()') is null then
    raise exception 'Cette base ne vient pas de ce projet, ou d''une version trop ancienne : rien n''a été modifié.';
  end if;
end;
$$;

create extension if not exists unaccent with schema extensions;

-- Fonctions internes : ce schéma n'est pas exposé par l'API.
create schema if not exists private;

-- ==================================================================== tables

-- Un espace du jeu. Les identifiants sont ceux de src/lib/regions.ts.
create table if not exists public.regions (
  id text primary key,
  name text not null,
  -- limites acceptées pour la position d'un village (maxBounds dans regions.ts)
  west double precision not null,
  south double precision not null,
  east double precision not null,
  north double precision not null,
  -- paramètre réglé par l'OCCE dans la page Administration
  show_demo_schools boolean not null default true,
  -- villages d'exemple fournis avec le site que le super administrateur a retirés de cet espace
  removed_demo_villages text[] not null default '{}',
  -- réglé par le super administrateur : espace proposé sur la page d'accueil
  visible boolean not null default true
);
alter table public.regions add column if not exists removed_demo_villages text[] not null default '{}';
alter table public.regions add column if not exists visible boolean not null default true;

insert into public.regions (id, name, west, south, east, north) values
  ('corse', 'Corse', 6.5, 40.5, 11.5, 43.9),
  ('pays-basque', 'Pays basque', -3.6, 42.2, 1.0, 44.4),
  ('bretagne', 'Bretagne', -7.5, 46.3, 1.2, 49.8),
  ('alsace', 'Alsace', 4.8, 46.4, 10.4, 50.1),
  ('occitanie', 'Occitanie', -2.8, 41.0, 7.3, 46.4)
on conflict (id) do nothing;

-- Comptes de l'OCCE. Sans espace (region_id vide) : super administrateur, qui gère tout.
create table if not exists public.admins (
  id uuid primary key references auth.users (id) on delete cascade,
  region_id text references public.regions (id),
  name text not null check (length(name) between 1 and 200),
  email text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.schools (
  id uuid primary key references auth.users (id) on delete cascade,
  region_id text not null references public.regions (id),
  name text not null check (length(trim(name)) between 1 and 200),
  commune text not null check (length(commune) between 1 and 200),
  -- code Insee ; vide si le service des communes ne répondait pas à l'inscription
  commune_code text check (length(commune_code) <= 5),
  teacher text not null check (length(teacher) <= 200),
  email text not null,
  role text not null default 'lectrice' check (role in ('lectrice', 'auteur')),
  -- vrai quand l'OCCE a changé le rôle : l'école ne peut plus redevenir auteur seule
  role_locked boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Fiche d'une école auteur (une seule par école). Documents et QCM se lisent et
-- s'enregistrent toujours d'un bloc : ils restent en JSON.
create table if not exists public.villages (
  school_id uuid primary key references public.schools (id) on delete cascade,
  -- ordre d'entrée dans le jeu, après les villages fournis avec le site
  position integer generated always as identity (start with 101),
  name text not null check (length(name) between 1 and 200),
  name_regional text not null default '' check (length(name_regional) <= 200),
  lng double precision not null,
  lat double precision not null,
  documents jsonb not null default '[]' check (jsonb_typeof(documents) = 'array' and length(documents::text) < 300000),
  quiz jsonb not null default '[]' check (jsonb_typeof(quiz) = 'array' and length(quiz::text) < 100000),
  -- l'inscription est ouverte à tous et le public est fait d'enfants : l'OCCE relit avant publication
  approved boolean not null default false
);

-- Progression : on ne fait qu'ajouter des lignes, donc plusieurs appareils d'une même
-- classe peuvent jouer en même temps sans s'effacer. village_id n'est pas une clé
-- étrangère : les villages fournis avec le site ne sont pas dans la base.
create table if not exists public.document_reads (
  school_id uuid not null references public.schools (id) on delete cascade,
  village_id text not null check (length(village_id) between 1 and 100),
  document_id text not null check (length(document_id) between 1 and 100),
  read_at timestamptz not null default now(),
  primary key (school_id, village_id, document_id)
);

create table if not exists public.quiz_attempts (
  id bigint generated always as identity primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  village_id text not null check (length(village_id) between 1 and 100),
  score integer not null,
  total integer not null check (total > 0),
  created_at timestamptz not null default now(),
  check (score between 0 and total)
);
create index if not exists quiz_attempts_school on public.quiz_attempts (school_id, village_id);

-- Résultats par école et par village, pour le tableau de bord. Un village est réussi
-- à la première tentative sans faute. Les droits de quiz_attempts s'appliquent.
create or replace view public.school_results with (security_invoker = true) as
  select school_id, village_id, count(*)::integer as tries,
         min(created_at) filter (where score = total) as completed_at
  from public.quiz_attempts
  group by school_id, village_id;

-- Une école est identifiée par son nom et sa commune (sans majuscules, accents ni ponctuation).
create or replace function private.name_key(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select trim(lower(regexp_replace(extensions.unaccent('extensions.unaccent'::regdictionary, t), '[^[:alnum:]]+', ' ', 'g')))
$$;

create unique index if not exists schools_unique_name on public.schools
  (region_id, private.name_key(name), coalesce(commune_code, private.name_key(commune)));

-- ================================================ qui est le compte connecté ?

-- Identifiant de l'école connectée, si elle est active.
create or replace function private.school() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.schools where id = (select auth.uid()) and active;
$$;

-- Idem, seulement si elle est auteur.
create or replace function private.author() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.schools where id = (select auth.uid()) and active and role = 'auteur';
$$;

create or replace function private.is_super() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where id = (select auth.uid()) and active and region_id is null);
$$;

-- Espaces que le compte administre.
create or replace function private.managed_regions() returns setof text
language sql stable security definer set search_path = '' as $$
  select r.id from public.regions r
  join public.admins a on a.region_id is null or a.region_id = r.id
  where a.id = (select auth.uid()) and a.active;
$$;

-- Espaces que le compte peut consulter : le sien, ou ceux qu'il administre.
create or replace function private.visible_regions() returns setof text
language sql stable security definer set search_path = '' as $$
  select region_id from public.schools where id = (select auth.uid()) and active
  union
  select private.managed_regions();
$$;

-- Refuse l'action si le compte n'administre pas l'espace de cette école.
create or replace function private.require_manager(target uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.schools where id = target and region_id in (select private.managed_regions())
  ) then raise exception 'Réservé à l''OCCE de cet espace'; end if;
end;
$$;

create or replace function private.require_super() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_super() then raise exception 'Réservé au super administrateur'; end if;
end;
$$;

-- ================================================================ déclencheurs

create or replace function private.add_village(school uuid, place jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.villages (school_id, name, lng, lat)
  values (school, place ->> 'name', (place -> 'coords' ->> 0)::float8, (place -> 'coords' ->> 1)::float8)
  on conflict (school_id) do nothing;
$$;

-- À la création d'un compte par la page d'inscription, crée l'école (et son village).
-- Un compte créé autrement, pour l'OCCE, n'a pas d'espace dans ses données : rien à faire.
create or replace function private.on_account_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := new.raw_user_meta_data;
begin
  if m ->> 'region' is null then return new; end if;
  insert into public.schools (id, region_id, name, commune, commune_code, teacher, email, role)
  values (new.id, m ->> 'region', trim(m ->> 'name'), m ->> 'commune', m -> 'place' ->> 'code',
          m ->> 'teacher', new.email, m ->> 'role');
  if m ->> 'role' = 'auteur' and jsonb_typeof(m -> 'place') = 'object' then
    perform private.add_village(new.id, m -> 'place');
  end if;
  return new;
end;
$$;

create or replace trigger on_account_created after insert on auth.users
  for each row execute function private.on_account_created();

-- L'e-mail de connexion fait foi : sa copie suit.
create or replace function private.on_email_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.schools set email = new.email where id = new.id;
  update public.admins set email = new.email where id = new.id;
  return new;
end;
$$;

create or replace trigger on_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function private.on_email_changed();

-- Un village reste sur la carte de son espace.
create or replace function private.check_position() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.schools s join public.regions r on r.id = s.region_id
    where s.id = new.school_id and new.lng between r.west and r.east and new.lat between r.south and r.north
  ) then raise exception 'Position hors de l''espace'; end if;
  return new;
end;
$$;

create or replace trigger check_position before insert or update of lng, lat on public.villages
  for each row execute function private.check_position();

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

create or replace trigger check_content before insert or update of documents, quiz on public.villages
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

create or replace trigger review_again before update on public.villages
  for each row execute function private.review_again();

-- ============================================================ actions du site

-- Une école lectrice devient auteur.
create or replace function public.create_my_village(place jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.schools set role = 'auteur', commune = place ->> 'name', commune_code = place ->> 'code'
  where id = (select private.school()) and (role = 'auteur' or not role_locked);
  if not found then raise exception 'Droit auteur non disponible'; end if;
  perform private.add_village((select auth.uid()), place);
end;
$$;

create or replace function public.admin_set_school(school uuid, new_role text, new_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_manager(school);
  update public.schools
  set role_locked = role_locked or role <> new_role, role = new_role, active = new_active
  where id = school;
end;
$$;

create or replace function public.admin_set_school_info(school uuid, new_name text, new_teacher text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_manager(school);
  update public.schools set name = trim(new_name), teacher = trim(new_teacher) where id = school;
end;
$$;

create or replace function public.admin_set_approved(school uuid, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_manager(school);
  update public.villages set approved = value where school_id = school;
  if not found then raise exception 'Fiche introuvable'; end if;
end;
$$;

-- Change l'e-mail (donc l'identifiant) d'une école de son espace ; d'un administrateur, pour le super.
create or replace function public.admin_set_email(account uuid, new_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  clean text := lower(trim(new_email));
begin
  if exists (select 1 from public.admins where id = account and region_id is not null) then
    perform private.require_super();
  else
    perform private.require_manager(account);
  end if;
  if clean !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Adresse e-mail invalide'; end if;
  update auth.users set email = clean, updated_at = now() where id = account;
  update auth.identities
  set identity_data = identity_data || jsonb_build_object('email', clean), updated_at = now()
  where user_id = account and provider = 'email';
end;
$$;

-- Donne à un compte sans école les droits d'administrateur d'un espace.
create or replace function public.super_add_admin(account_email text, admin_name text, region text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_super();
  if region is null then raise exception 'Espace obligatoire'; end if;
  insert into public.admins (id, region_id, name, email)
  select u.id, region, trim(admin_name), u.email from auth.users u
  where u.email = lower(trim(account_email)) and not exists (select 1 from public.schools s where s.id = u.id);
  if not found then raise exception 'Compte introuvable'; end if;
end;
$$;

create or replace function public.super_set_admin_active(account uuid, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_super();
  update public.admins set active = value where id = account and region_id is not null;
  if not found then raise exception 'Compte introuvable'; end if;
end;
$$;

-- Affiche ou masque un espace sur la page d'accueil.
create or replace function public.super_set_region_visible(region text, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_super();
  update public.regions set visible = value where id = region;
  if not found then raise exception 'Espace introuvable'; end if;
end;
$$;

-- Supprime une école ou un administrateur ; fiche et progression suivent en cascade.
-- Le site efface les fichiers juste avant (le stockage ne se vide pas en SQL).
create or replace function public.super_delete_account(account uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_super();
  delete from auth.users u where u.id = account and (
    exists (select 1 from public.schools s where s.id = u.id)
    or exists (select 1 from public.admins a where a.id = u.id and a.region_id is not null)
  );
  if not found then raise exception 'Compte introuvable'; end if;
end;
$$;

-- Limite par école : 100 fichiers et 50 Mo, pour qu'un seul compte ne remplisse pas le stockage.
create or replace function private.has_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 100 and coalesce(sum((metadata ->> 'size')::bigint), 0) < 50000000
  from storage.objects
  where bucket_id = 'fiches' and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;

-- ==================================================================== droits
-- Sans compte, on ne lit que la liste des espaces, affichés ou masqués. Tout le reste est cloisonné par espace.

revoke execute on all functions in schema public, private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.school, private.author, private.is_super, private.managed_regions,
  private.visible_regions, private.has_room to authenticated;
grant execute on function public.create_my_village, public.admin_set_school, public.admin_set_school_info,
  public.admin_set_approved, public.admin_set_email, public.super_add_admin, public.super_set_admin_active,
  public.super_set_region_visible, public.super_delete_account to authenticated;

alter table public.regions enable row level security;
alter table public.admins enable row level security;
alter table public.schools enable row level security;
alter table public.villages enable row level security;
alter table public.document_reads enable row level security;
alter table public.quiz_attempts enable row level security;

revoke all on public.regions, public.admins, public.schools, public.villages, public.document_reads,
  public.quiz_attempts, public.school_results from anon, authenticated;
grant select on public.regions, public.admins, public.schools, public.villages, public.document_reads,
  public.quiz_attempts, public.school_results to authenticated;
grant select (id, visible) on public.regions to anon;
-- droits par colonne : une école ne peut ni valider sa fiche, ni dater elle-même ses résultats
grant update (show_demo_schools, removed_demo_villages) on public.regions to authenticated;
grant update (name, name_regional, lng, lat, documents, quiz) on public.villages to authenticated;
grant insert (school_id, village_id, document_id) on public.document_reads to authenticated;
grant insert (school_id, village_id, score, total) on public.quiz_attempts to authenticated;

drop policy if exists "espaces visibles" on public.regions; -- ancien nom de la règle suivante
drop policy if exists "liste des espaces" on public.regions;
create policy "liste des espaces" on public.regions for select to anon, authenticated using (true);
drop policy if exists "l'OCCE règle son espace" on public.regions;
create policy "l'OCCE règle son espace" on public.regions for update to authenticated
  using (id in (select private.managed_regions())) with check (id in (select private.managed_regions()));

drop policy if exists "son compte, ou tous pour le super administrateur" on public.admins;
create policy "son compte, ou tous pour le super administrateur" on public.admins for select to authenticated
  using (id = (select auth.uid()) or (select private.is_super()));

drop policy if exists "la sienne, les actives de l'espace, ou toutes pour l'OCCE" on public.schools;
create policy "la sienne, les actives de l'espace, ou toutes pour l'OCCE" on public.schools
  for select to authenticated using (
    id = (select auth.uid())
    or (active and region_id in (select private.visible_regions()))
    or region_id in (select private.managed_regions())
  );

-- La règle de lecture de schools s'applique dans la sous-requête : on reste dans l'espace.
drop policy if exists "la sienne, les validées de l'espace, ou toutes pour l'OCCE" on public.villages;
create policy "la sienne, les validées de l'espace, ou toutes pour l'OCCE" on public.villages
  for select to authenticated using (
    school_id = (select private.author())
    or exists (
      select 1 from public.schools s where s.id = school_id and (
        (s.active and s.role = 'auteur' and approved and s.region_id in (select private.visible_regions()))
        or s.region_id in (select private.managed_regions())
      )
    )
  );
drop policy if exists "seule l'école modifie sa fiche" on public.villages;
create policy "seule l'école modifie sa fiche" on public.villages for update to authenticated
  using (school_id = (select private.author())) with check (school_id = (select private.author()));

drop policy if exists "ses lectures" on public.document_reads;
create policy "ses lectures" on public.document_reads for select to authenticated
  using (school_id = (select private.school()));
drop policy if exists "ajouter ses lectures" on public.document_reads;
create policy "ajouter ses lectures" on public.document_reads for insert to authenticated
  with check (school_id = (select private.school()));

drop policy if exists "résultats des écoles visibles" on public.quiz_attempts;
create policy "résultats des écoles visibles" on public.quiz_attempts for select to authenticated
  using (exists (
    select 1 from public.schools s where s.id = school_id and s.region_id in (select private.visible_regions())
  ));
drop policy if exists "ajouter ses résultats" on public.quiz_attempts;
create policy "ajouter ses résultats" on public.quiz_attempts for insert to authenticated
  with check (school_id = (select private.school()));

-- ================================================ photos, PDF et sons (privés)
-- Chaque école dépose dans un dossier qui porte son identifiant.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fiches', 'fiches', false, 10485760, array['image/jpeg', 'application/pdf', 'audio/*'])
on conflict (id) do nothing;

drop policy if exists "lire les fichiers des fiches lisibles" on storage.objects;
create policy "lire les fichiers des fiches lisibles" on storage.objects for select to authenticated
  using (bucket_id = 'fiches' and ((select private.is_super()) or exists (
    select 1 from public.villages v where v.school_id::text = (storage.foldername(objects.name))[1]
  )));
drop policy if exists "déposer dans son dossier" on storage.objects;
create policy "déposer dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'fiches' and (storage.foldername(name))[1] = (select private.author())::text
    and private.has_room());
drop policy if exists "supprimer dans son dossier, ou le super administrateur" on storage.objects;
create policy "supprimer dans son dossier, ou le super administrateur" on storage.objects for delete to authenticated
  using (bucket_id = 'fiches' and (
    (storage.foldername(name))[1] = (select private.author())::text or (select private.is_super())
  ));

commit;

-- Fait connaître les nouveautés à l'API sans attendre.
notify pgrst, 'reload schema';

-- Contrôler ensuite l'installation avec 3_verification.sql.
