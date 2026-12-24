-- Imite le minimum de Supabase (rôles, auth, stockage) sur un PostgreSQL ordinaire, pour les tests seulement.
create role anon; create role authenticated; create role service_role;
create schema extensions; create schema auth; create schema storage;
grant usage on schema public, auth, storage, extensions to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb default '{}', updated_at timestamptz);
create table auth.identities(user_id uuid references auth.users on delete cascade, provider text, identity_data jsonb, updated_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security; grant all on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:cardinality(string_to_array(name,'/'))-1]$$;
create extension pgcrypto schema extensions;
alter table auth.users add instance_id uuid, add aud text, add role text, add encrypted_password text, add email_confirmed_at timestamptz, add confirmation_token text, add recovery_token text, add email_change text, add email_change_token_new text, add raw_app_meta_data jsonb, add created_at timestamptz;
alter table auth.identities add id uuid primary key, add provider_id text not null, add created_at timestamptz, add unique(provider_id,provider);
alter table storage.objects add metadata jsonb;
