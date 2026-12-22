-- Super administrateur : gère les comptes administrateurs de l'OCCE.
-- À exécuter une seule fois dans Supabase → SQL Editor, après admin.sql.

alter table public.schools
  add column super_admin boolean not null default false,
  -- un super administrateur a aussi tous les droits d'administrateur
  add constraint super_admin_is_admin check (admin or not super_admin);

create function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.schools where id = (select auth.uid()) and active and admin and super_admin
  );
$$;

-- Fait d'un compte sans fiche un administrateur, et l'active ou le désactive.
create function public.super_set_admin(account_id uuid, new_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Réservé au super administrateur'; end if;
  update public.schools set admin = true, active = new_active
  where id = account_id and not super_admin
    and not exists (select 1 from public.villages v where v.owner = account_id);
  if not found then raise exception 'Compte introuvable'; end if;
end;
$$;

-- Change l'e-mail d'un administrateur, qui est aussi son identifiant de connexion.
create function public.super_set_admin_email(account_id uuid, new_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  clean text := lower(trim(new_email));
begin
  if not public.is_super_admin() then raise exception 'Réservé au super administrateur'; end if;
  if clean !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Adresse e-mail invalide'; end if;
  update public.schools set email = clean where id = account_id and admin and not super_admin;
  if not found then raise exception 'Compte introuvable'; end if;
  update auth.users set email = clean, updated_at = now() where id = account_id;
  update auth.identities
  set identity_data = identity_data || jsonb_build_object('email', clean), updated_at = now()
  where user_id = account_id and provider = 'email';
end;
$$;

-- Supprime définitivement une école ou un administrateur ; fiche et progression suivent en cascade.
-- Le site efface les fichiers de l'école juste avant (le stockage ne se vide pas en SQL).
create function public.super_delete_account(account_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Réservé au super administrateur'; end if;
  if not exists (select 1 from public.schools where id = account_id and not super_admin) then
    raise exception 'Compte introuvable';
  end if;
  delete from auth.users where id = account_id;
end;
$$;

revoke execute on function public.is_super_admin, public.super_set_admin, public.super_set_admin_email,
  public.super_delete_account from public, anon;
grant execute on function public.is_super_admin, public.super_set_admin, public.super_set_admin_email,
  public.super_delete_account to authenticated;

drop policy "supprimer dans son dossier" on storage.objects;
create policy "supprimer dans son dossier, ou le super administrateur" on storage.objects
  for delete to authenticated using (
    bucket_id = 'fiches'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_super_admin()))
  );
