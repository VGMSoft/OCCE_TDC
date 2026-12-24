-- Retire les écoles démo créées par option_ajouter_ecoles_demo.sql (comptes, fiches et progression), et rien d'autre.
-- Les villages d'exemple fournis avec le site sont de nouveau affichés dans tous les espaces.

begin;
delete from auth.users where email like '%@demo.example';
update public.regions set show_demo_schools = true;
commit;

select count(*) as ecoles_demo_restantes from public.schools where email like '%@demo.example';
