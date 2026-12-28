-- B01 structure: rules every table, column, function and grant must meet,
-- whatever a later migration adds. A new object that breaks a rule fails here
-- by name. Lists are allowlists: extend one only with the review it stands for.
-- See docs/database/access-policies.md and docs/database/control-model.md.
begin;
\ir fixtures.psql
select plan(24);

create view tests.relations as
select c.oid, n.nspname || '.' || c.relname as name, c.relkind, c.relrowsecurity,
  c.reloptions, c.relacl, c.relowner
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('app', 'private', 'api') and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S');

create view tests.columns as
select r.name as relation, r.oid as relation_id, r.name || '.' || a.attname as name, a.attname,
  a.attnum, a.atttypid, a.attgenerated, a.attacl
from tests.relations r
join pg_attribute a on a.attrelid = r.oid
where r.relkind = 'r' and a.attnum > 0 and not a.attisdropped;

create view tests.functions as
select p.oid, n.nspname as schema, n.nspname || '.' || p.proname as name, p.prosecdef,
  p.proconfig, pg_get_function_identity_arguments(p.oid) as arguments,
  pg_get_function_result(p.oid) as result
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('app', 'private', 'api');

-- What each client role may read. Visitors read listing content only.
create function tests.readable(role text) returns setof text language sql as $$
  select unnest(array[
    'app.offers', 'app.photos', 'app.place_revisions', 'app.places', 'app.prices',
    'app.published_places', 'app.published_routes', 'app.route_legs', 'app.route_tombstones',
    'app.route_versions', 'app.routes'])
  union all
  select unnest(array[
    'private.audit_events', 'private.management_claims', 'private.media_assets',
    'private.moderation_notes', 'private.place_intakes', 'private.place_members',
    'private.privacy_consents', 'private.privacy_requests', 'private.profiles',
    'private.reports', 'private.revision_workflows', 'private.user_roles'])
  where role = 'authenticated'
$$;

-- Tables, views and grants
select is_empty(
  $$ select name from tests.relations where relkind in ('r', 'p') and not relrowsecurity $$,
  'every table has row level security on');
select is_empty(
  $$ select name from tests.relations where relkind = 'v'
       and not coalesce(reloptions, '{}') @> array['security_invoker=true'] $$,
  'every view runs with the rights of its caller');
select set_eq(
  $$ select coalesce(g.rolname, 'PUBLIC') || ' ' || a.privilege_type || ' ' || r.name
     from tests.relations r
     cross join aclexplode(r.relacl) a
     left join pg_roles g on g.oid = a.grantee
     where a.grantee <> r.relowner $$,
  $$ select 'anon SELECT ' || tests.readable('anon')
     union all select 'authenticated SELECT ' || tests.readable('authenticated') $$,
  'clients hold SELECT only, on exactly these tables and views');
select is_empty(
  $$ select name from tests.columns where attacl is not null $$,
  'no column carries a grant of its own');
select is_empty(
  $$ select r.name || ': ' || p.polname
     from pg_policy p join tests.relations r on r.oid = p.polrelid
     where p.polcmd <> 'r' $$,
  'every policy is a read policy; writes go through reviewed functions');
select set_eq(
  $$ select r.name from tests.relations r
     where r.relkind = 'r' and not exists (select 1 from pg_policy p where p.polrelid = r.oid) $$,
  $$ values ('private.rate_buckets'), ('private.request_dedup'), ('private.settings') $$,
  'only server-side tables have no policy at all');
select is_empty(
  $$ select n.nspname || ' ' || r.rolname
     from pg_namespace n cross join pg_roles r
     where n.nspname in ('app', 'private', 'api', 'public')
       and r.rolname in ('anon', 'authenticated', 'service_role')
       and has_schema_privilege(r.oid, n.oid, 'create') $$,
  'no client role can create objects');

-- Functions
select is_empty(
  $$ select name from tests.functions
     where not coalesce(proconfig, '{}') @> array['search_path=""'] $$,
  'every function pins an empty search path');
select is_empty(
  $$ select name from tests.functions where has_function_privilege('public', oid, 'execute') $$,
  'nothing is executable by PUBLIC');
select set_eq(
  $$ select name from tests.functions
     where prosecdef and (has_function_privilege('anon', oid, 'execute')
       or has_function_privilege('authenticated', oid, 'execute')) $$,
  $$ values ('private.can_manage_place'), ('private.can_read_revision'), ('private.can_read_route'),
       ('private.charge_public_read'), ('private.is_admin'), ('private.is_moderator'),
       ('private.live_user_id'), ('private.pilot_municipality_code'),
       ('private.can_contribute'), ('private.charge_private_read'),
       ('api.create_claim_v1'), ('api.create_place_v1'), ('api.update_profile_v1'),
       ('api.withdraw_claim_v1'), ('api.discard_draft_v1'), ('api.open_draft_v1'),
       ('api.save_draft_v1'), ('api.submit_revision_v1') $$,
  'clients can call only these functions that run with elevated rights');
select set_eq(
  $$ select name from tests.functions
     where schema = 'api' and has_function_privilege('anon', oid, 'execute') $$,
  $$ values ('api.get_place_v1'), ('api.get_route_snapshot_v1'), ('api.get_route_statuses_v1'),
       ('api.search_places_v1') $$,
  'visitors can call only the public read operations');
select set_eq(
  $$ select name from tests.functions
     where schema = 'api' and has_function_privilege('authenticated', oid, 'execute')
       and not has_function_privilege('anon', oid, 'execute') $$,
  $$ values ('api.create_claim_v1'), ('api.create_place_v1'), ('api.get_my_profile_v1'),
       ('api.list_my_places_v1'), ('api.list_my_requests_v1'), ('api.update_profile_v1'),
       ('api.withdraw_claim_v1'), ('api.discard_draft_v1'), ('api.get_draft_v1'),
       ('api.open_draft_v1'), ('api.save_draft_v1'), ('api.submit_revision_v1') $$,
  'members can call only these operations besides the public ones');
select is_empty(
  $$ select name from tests.functions
     where schema = 'api' and (arguments <> 'jsonb' or result <> 'jsonb') $$,
  'every API operation takes one JSON body and returns one JSON envelope');
select is_empty(
  $$ select name from tests.functions where has_function_privilege('service_role', oid, 'execute') $$,
  'the service role has no function rights until an operation needs one');

-- Columns
select is_empty(
  $$ select c.name from tests.columns c
     where c.attgenerated = '' and c.atttypid in ('text'::regtype, 'jsonb'::regtype)
       and not exists (
         select 1 from pg_constraint k
         where k.conrelid = c.relation_id and k.contype = 'c' and c.attnum = any (k.conkey)) $$,
  'every text and JSON column has a length, format or value rule');
select is_empty(
  $$ select c.name from tests.columns c
     where c.atttypid not in ('text'::regtype, 'jsonb'::regtype, 'uuid'::regtype,
       'timestamptz'::regtype, 'date'::regtype, 'boolean'::regtype, 'integer'::regtype,
       'smallint'::regtype, 'bigint'::regtype, 'extensions.geography'::regtype) $$,
  'columns use only the reviewed types, with timestamps in UTC');
select is_empty(
  $$ select name from tests.columns where attname like '%centavos' and atttypid <> 'integer'::regtype $$,
  'money is whole centavos');
select set_eq(
  $$ select c.name from tests.columns c
     where c.atttypid = 'uuid'::regtype and not exists (
       select 1 from pg_constraint k
       where k.conrelid = c.relation_id and k.contype in ('p', 'f') and c.attnum = any (k.conkey)) $$,
  $$ values ('private.audit_events.correlation_id'), ('private.audit_events.resource_id'),
       ('private.media_assets.lease_token'), ('private.privacy_consents.resource_id') $$,
  'every ID column is a key or a checked reference, except these opaque ones');

-- Constraints: checks, foreign keys and unique keys per table. A dropped or
-- added rule changes a count here, so it cannot pass unnoticed.
select set_eq(
  $$ select r.name, count(*) filter (where k.contype = 'c')::integer as checks,
       count(*) filter (where k.contype = 'f')::integer as foreign_keys,
       count(*) filter (where k.contype = 'u')::integer as unique_keys
     from tests.relations r join pg_constraint k on k.conrelid = r.oid
     group by r.name $$,
  $$ values
    ('app.offers', 9, 1, 0),
    ('app.photos', 3, 2, 1),
    ('app.place_revisions', 14, 1, 2),
    ('app.places', 2, 1, 0),
    ('app.prices', 8, 2, 0),
    ('app.route_legs', 14, 1, 0),
    ('app.route_tombstones', 1, 2, 0),
    ('app.route_versions', 9, 2, 0),
    ('app.routes', 0, 1, 1),
    ('private.audit_events', 4, 1, 0),
    ('private.management_claims', 4, 3, 0),
    ('private.media_assets', 12, 2, 1),
    ('private.moderation_notes', 2, 4, 0),
    ('private.place_intakes', 0, 2, 0),
    ('private.place_members', 1, 3, 0),
    ('private.privacy_consents', 3, 1, 0),
    ('private.privacy_requests', 4, 1, 0),
    ('private.profiles', 2, 1, 0),
    ('private.rate_buckets', 4, 0, 0),
    ('private.reports', 3, 4, 0),
    ('private.request_dedup', 3, 1, 0),
    ('private.revision_workflows', 3, 4, 0),
    ('private.settings', 2, 0, 0),
    ('private.user_roles', 1, 2, 0) $$,
  'each table keeps its checks, foreign keys and unique keys');
select set_eq(
  $$ select i.indexrelid::regclass::text
     from pg_index i join tests.relations r on r.oid = i.indrelid
     where i.indisunique and not i.indisprimary
       and not exists (select 1 from pg_constraint k where k.conindid = i.indexrelid) $$,
  $$ values ('private.management_claims_one_pending_idx'),
       ('private.media_assets_derivative_path_idx'), ('private.media_assets_original_path_idx'),
       ('private.revision_workflows_one_open_idx') $$,
  'the unique indexes that carry a rule are in place');
select is_empty(
  $$ select r.name from tests.relations r
     where r.relkind = 'r' and not exists (
       select 1 from pg_constraint k where k.conrelid = r.oid and k.contype = 'p') $$,
  'every table has a primary key');
-- A foreign key is looked up from the referenced side on every delete there.
-- Two are left to an existing key: a place ID is unique on its own, and the
-- route-version key leads with the revision, which belongs to one place.
select set_eq(
  $$ select k.conname::text
     from pg_constraint k join tests.relations r on r.oid = k.conrelid
     where k.contype = 'f' and not exists (
       select 1 from pg_index i
       where i.indrelid = k.conrelid and i.indisvalid
         and (string_to_array(i.indkey::text, ' ')::smallint[])[1:cardinality(k.conkey)] = k.conkey) $$,
  $$ values ('places_published_revision_fkey'), ('route_versions_place_id_revision_id_fkey') $$,
  'every foreign key has an index that leads with its columns, except these two');

-- The rest of the database
select is_empty(
  $$ select extname::text from pg_extension where extname = 'pg_graphql' $$,
  'the GraphQL API is not installed');
select is_empty(
  $$ select relname::text from pg_class where relnamespace = 'public'::regnamespace
     union all select proname::text from pg_proc where pronamespace = 'public'::regnamespace $$,
  'the public schema is empty');

select * from finish();
rollback;
