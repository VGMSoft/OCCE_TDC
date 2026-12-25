-- Ramène la base de test à la première version du schéma, pour vérifier que 1_schema.sql la met à jour.
-- Pour les tests seulement : ne jamais exécuter sur la vraie base.
delete from public.regions where id in ('alsace', 'occitanie');
alter table public.regions drop column visible, drop column removed_demo_villages;
drop policy "liste des espaces" on public.regions;
create policy "espaces visibles" on public.regions for select to authenticated using (true);
drop policy "déposer dans son dossier" on storage.objects;
create policy "déposer dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'fiches' and (storage.foldername(name))[1] = (select private.author())::text);
drop trigger check_content on public.villages;
drop trigger review_again on public.villages;
drop function private.check_content(), private.review_again(), private.has_room(),
  public.super_set_region_visible(text, boolean);
