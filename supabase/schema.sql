-- U giru di e scole : base de données partagée.
-- À exécuter une seule fois dans Supabase → SQL Editor (projet vide).

-- ------------------------------------------------------------------- tables

create table public.schools (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  commune text not null check (length(commune) between 1 and 200),
  commune_code text,
  teacher text not null check (length(teacher) <= 200),
  email text not null,
  role text not null default 'lectrice' check (role in ('lectrice', 'auteur')),
  created_at timestamptz not null default now()
);

create table public.villages (
  id text primary key,
  -- unique : une seule fiche par école
  owner uuid not null unique references public.schools (id) on delete cascade,
  position integer generated always as identity (start with 101),
  name text not null check (length(name) between 1 and 200),
  name_co text not null default '' check (length(name_co) <= 200),
  -- emprise de la Corse
  lng double precision not null check (lng between 8.4 and 9.7),
  lat double precision not null check (lat between 41.3 and 43.1),
  commune_code text,
  author_school text not null,
  documents jsonb not null default '[]' check (jsonb_typeof(documents) = 'array' and length(documents::text) < 300000),
  quiz jsonb not null default '[]' check (jsonb_typeof(quiz) = 'array' and length(quiz::text) < 100000),
  -- L'inscription est ouverte à tous et le public est fait d'enfants : l'OCCE
  -- coche cette case (Table Editor) avant que la fiche soit visible des autres.
  approved boolean not null default false
);

create table public.progress (
  school uuid primary key references public.schools (id) on delete cascade,
  consulted jsonb not null default '{}',
  completed jsonb not null default '{}',
  attempts jsonb not null default '{}'
);

-- ------------------------------------------------- inscription d'une école

create function public.add_village(school_id uuid, place jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.villages (id, owner, name, lng, lat, commune_code, author_school)
  select 'ecole-' || s.id, s.id, place ->> 'name',
         (place -> 'coords' ->> 0)::float8, (place -> 'coords' ->> 1)::float8,
         place ->> 'code', s.name
  from public.schools s where s.id = school_id
  on conflict (owner) do nothing;
$$;
revoke execute on function public.add_village from public, anon, authenticated;

-- Crée la ligne de l'école (et son village) en même temps que le compte.
create function public.handle_new_school() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := new.raw_user_meta_data;
  has_place boolean := jsonb_typeof(m -> 'place') = 'object';
begin
  insert into public.schools (id, name, commune, commune_code, teacher, email, role)
  values (new.id, m ->> 'name', m ->> 'commune', m -> 'place' ->> 'code', m ->> 'teacher', new.email, m ->> 'role');
  if m ->> 'role' = 'auteur' and has_place then
    perform public.add_village(new.id, m -> 'place');
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_school from public, anon, authenticated;

create trigger on_school_created after insert on auth.users
  for each row execute function public.handle_new_school();

-- Une école lectrice devient auteur.
create function public.create_my_village(place jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Connexion requise'; end if;
  update public.schools set role = 'auteur', commune = place ->> 'name', commune_code = place ->> 'code'
  where id = (select auth.uid());
  perform public.add_village((select auth.uid()), place);
end;
$$;
revoke execute on function public.create_my_village from public, anon;
grant execute on function public.create_my_village to authenticated;

-- ------------------------------------------------------------------- droits
-- Rien n'est lisible sans compte. Les droits de colonnes empêchent une école de
-- changer le propriétaire de sa fiche ou de la valider elle-même.

alter table public.schools enable row level security;
alter table public.villages enable row level security;
alter table public.progress enable row level security;

revoke all on public.schools, public.villages, public.progress from anon, authenticated;
grant select on public.schools, public.villages, public.progress to authenticated;
grant update (name, name_co, lng, lat, documents, quiz) on public.villages to authenticated;
grant insert, update on public.progress to authenticated;

create policy "écoles visibles des écoles" on public.schools
  for select to authenticated using (true);

create policy "fiches validées, ou la sienne" on public.villages
  for select to authenticated using (approved or owner = (select auth.uid()));
create policy "seule l'école modifie sa fiche" on public.villages
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

create policy "progression visible des écoles" on public.progress
  for select to authenticated using (true);
create policy "créer sa progression" on public.progress
  for insert to authenticated with check (school = (select auth.uid()));
create policy "modifier sa progression" on public.progress
  for update to authenticated using (school = (select auth.uid())) with check (school = (select auth.uid()));

-- ------------------------------------------ photos et enregistrements (privés)
-- Chaque école dépose dans un dossier qui porte son identifiant.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fiches', 'fiches', false, 10485760, array['image/jpeg', 'application/pdf', 'audio/*']);

create policy "lire les médias des fiches validées, ou les siens" on storage.objects
  for select to authenticated using (
    bucket_id = 'fiches' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.villages v
        where v.approved and v.owner::text = (storage.foldername(objects.name))[1]
      )
    )
  );
create policy "déposer dans son dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fiches' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "supprimer dans son dossier" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fiches' and (storage.foldername(name))[1] = (select auth.uid())::text);
