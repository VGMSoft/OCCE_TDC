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

revoke execute on function public.is_super_admin, public.super_set_admin from public, anon;
grant execute on function public.is_super_admin, public.super_set_admin to authenticated;
