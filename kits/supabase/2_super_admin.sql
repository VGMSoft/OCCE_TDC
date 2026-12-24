-- Donne les droits de super administrateur à un compte déjà créé dans
-- Supabase → Authentication → Users → Add user (avec un mot de passe solide).
-- Remplacer l'adresse ci-dessous avant d'exécuter.

do $$
declare
  adresse text := lower(trim('adresse@exemple.fr'));
begin
  insert into public.admins (id, name, email)
  select id, 'Super administrateur', email from auth.users where email = adresse
  on conflict (id) do nothing;
  if not exists (select 1 from public.admins where email = adresse and region_id is null and active) then
    raise exception 'Aucun super administrateur pour % : créez d''abord ce compte dans Authentication → Users, ou vérifiez qu''il n''est pas déjà administrateur d''un espace.', adresse;
  end if;
end;
$$;

select name, email from public.admins where region_id is null;
