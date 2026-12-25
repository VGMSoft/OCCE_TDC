-- Contrôle de l'installation. Ne modifie rien. Chaque ligne doit afficher « OK ».
with c (ordre, controle, ok) as (
  select 1, '5 espaces (corse, pays-basque, bretagne, alsace, occitanie)',
    (select count(*) = 5 from public.regions where id in ('corse', 'pays-basque', 'bretagne', 'alsace', 'occitanie'))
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
