-- 001: schemas, extensions and deny-by-default privileges.
-- Plan: docs/database/migrations-seeds.md. Synthetic data only until release gates pass.

create schema app;
create schema private;
create schema api;

comment on schema app is 'Listing content. Not exposed over the Data API.';
comment on schema private is 'Identity, review and operational data. Not exposed.';
comment on schema api is 'Bounded RPCs. The only schema exposed over the Data API.';

create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- The app never uses GraphQL, so that path is removed rather than reviewed.
drop extension if exists pg_graphql;

-- A new function is callable by nobody until a migration grants it.
alter default privileges revoke execute on functions from public;

revoke all on schema app, private, api from public;
grant usage on schema api to anon, authenticated, service_role;
-- Invoker reads and policy helpers resolve names here. Every object inside
-- still needs its own grant and passes row level security.
grant usage on schema app, private to anon, authenticated, service_role;
