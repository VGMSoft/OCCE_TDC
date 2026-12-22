-- Espace d'administration de l'OCCE.
-- À exécuter une seule fois dans Supabase → SQL Editor, après schema.sql.

alter table public.schools
  add column admin boolean not null default false,
  add column active boolean not null default true,
  -- vrai quand l'OCCE a fixé le rôle : l'école ne peut plus redevenir auteur seule
  add column role_locked boolean not null default false;

-- ------------------------------------------------- qui est l'école connectée ?

create function public.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.schools where id = (select auth.uid()) and active);
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.schools where id = (select auth.uid()) and active and admin);
$$;

-- École active et auteur : sa fiche peut être modifiée et montrée.
create function public.is_author(school_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.schools where id = school_id and active and role = 'auteur');
$$;

revoke execute on function public.is_active, public.is_admin, public.is_author from public, anon;
grant execute on function public.is_active, public.is_admin, public.is_author to authenticated;

-- ------------------------------------------------------------ actions de l'OCCE

create function public.admin_set_school(school_id uuid, new_role text, new_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l''OCCE'; end if;
  update public.schools
  set role_locked = role_locked or role <> new_role, role = new_role, active = new_active
  where id = school_id and not admin;
  if not found then raise exception 'École introuvable'; end if;
end;
$$;

create function public.admin_set_approved(village_id text, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l''OCCE'; end if;
  update public.villages set approved = value where id = village_id;
  if not found then raise exception 'Fiche introuvable'; end if;
end;
$$;

-- Change l'e-mail d'une école, qui est aussi son identifiant de connexion.
create function public.admin_set_school_email(account_id uuid, new_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  clean text := lower(trim(new_email));
begin
  if not public.is_admin() then raise exception 'Réservé à l''OCCE'; end if;
  if clean !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Adresse e-mail invalide'; end if;
  update public.schools set email = clean where id = account_id and not admin;
  if not found then raise exception 'École introuvable'; end if;
  update auth.users set email = clean, updated_at = now() where id = account_id;
  update auth.identities
  set identity_data = identity_data || jsonb_build_object('email', clean), updated_at = now()
  where user_id = account_id and provider = 'email';
end;
$$;

revoke execute on function public.admin_set_school, public.admin_set_approved, public.admin_set_school_email
  from public, anon;
grant execute on function public.admin_set_school, public.admin_set_approved, public.admin_set_school_email
  to authenticated;

create or replace function public.create_my_village(place jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active() then raise exception 'Connexion requise'; end if;
  update public.schools set role = 'auteur', commune = place ->> 'name', commune_code = place ->> 'code'
  where id = (select auth.uid()) and not admin and (role = 'auteur' or not role_locked);
  if not found then raise exception 'Droit auteur retiré par l''OCCE'; end if;
  perform public.add_village((select auth.uid()), place);
end;
$$;

-- ------------------------------------------- droits : comptes inactifs et admin

drop policy "écoles visibles des écoles" on public.schools;
create policy "écoles actives visibles des écoles" on public.schools
  for select to authenticated
  using (id = (select auth.uid()) or (active and (select public.is_active())) or (select public.is_admin()));

drop policy "fiches validées, ou la sienne" on public.villages;
create policy "fiches validées, ou la sienne" on public.villages
  for select to authenticated using (
    (select public.is_admin())
    or ((select public.is_active()) and public.is_author(owner) and (approved or owner = (select auth.uid())))
  );

drop policy "seule l'école modifie sa fiche" on public.villages;
create policy "seule l'école modifie sa fiche" on public.villages
  for update to authenticated
  using (owner = (select auth.uid()) and public.is_author(owner))
  with check (owner = (select auth.uid()) and public.is_author(owner));

drop policy "progression visible des écoles" on public.progress;
create policy "progression visible des écoles" on public.progress
  for select to authenticated using ((select public.is_active()));
drop policy "créer sa progression" on public.progress;
create policy "créer sa progression" on public.progress
  for insert to authenticated with check (school = (select auth.uid()) and (select public.is_active()));
drop policy "modifier sa progression" on public.progress;
create policy "modifier sa progression" on public.progress
  for update to authenticated
  using (school = (select auth.uid()) and (select public.is_active()))
  with check (school = (select auth.uid()) and (select public.is_active()));

-- La liste des fiches lisibles (règle ci-dessus) décide aussi des médias lisibles.
drop policy "lire les médias des fiches validées, ou les siens" on storage.objects;
create policy "lire les médias des fiches lisibles" on storage.objects
  for select to authenticated using (
    bucket_id = 'fiches'
    and exists (select 1 from public.villages v where v.owner::text = (storage.foldername(objects.name))[1])
  );
drop policy "déposer dans son dossier" on storage.objects;
create policy "déposer dans son dossier" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'fiches'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_author((select auth.uid()))
  );