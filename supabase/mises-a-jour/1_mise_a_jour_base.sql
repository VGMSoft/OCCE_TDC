-- Met à jour la base Supabase existante : réglage des espaces affichés (page Paramètres en erreur 400).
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

commit;

notify pgrst, 'reload schema';

-- Contrôle de l'installation. Ne modifie rien. Chaque ligne doit afficher « OK ».
with c (ordre, controle, ok) as (
  select 1, '3 espaces (corse, pays-basque, bretagne)',
    (select count(*) = 3 from public.regions where id in ('corse', 'pays-basque', 'bretagne'))
  union all select 2, 'Réglage des espaces affichés',
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'regions' and column_name = 'visible')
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
  union all select 8, 'Un super administrateur actif',
    exists (select 1 from public.admins where region_id is null and active)
)
select controle, case when ok then 'OK' else 'À CORRIGER' end as resultat from c order by ordre;
