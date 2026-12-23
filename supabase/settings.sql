-- Paramètres de l'espace, réglés par l'OCCE dans la page Administration.
-- À exécuter une seule fois dans Supabase → SQL Editor, après unique-school.sql.

create table public.settings (
  key text primary key check (key in ('show_demo_schools')),
  value jsonb not null,
  constraint show_demo_is_boolean check (key <> 'show_demo_schools' or jsonb_typeof(value) = 'boolean')
);

insert into public.settings (key, value) values ('show_demo_schools', 'true');

alter table public.settings enable row level security;
revoke all on public.settings from anon, authenticated;
grant select, insert, update on public.settings to authenticated;

create policy "paramètres visibles des écoles" on public.settings
  for select to authenticated using (true);
create policy "l'OCCE ajoute un paramètre" on public.settings
  for insert to authenticated with check ((select public.is_admin()));
create policy "l'OCCE règle les paramètres" on public.settings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
