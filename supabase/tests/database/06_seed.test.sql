-- The local seed, read as a visitor would read it. It must stay fictional,
-- unverified and in step with the app's bundled Demo samples.
-- This file expects the database that `supabase db reset` leaves behind.
begin;
\ir fixtures.psql
select plan(12);

select tests.sign_out();

create temp table cards as
select item
from jsonb_array_elements(api.search_places_v1('{"limit": 50}') #> '{data,items}') item;
grant select on cards to anon, authenticated;

create function pg_temp.card(place text, path text[]) returns text language sql
as $$ select item #>> path from cards where item ->> 'name' = place $$;

select is(
  (select string_agg(item ->> 'name', ', ' order by item ->> 'name') from cards),
  'Demo Cove Resort, Demo Falls, Demo Heritage House, Demo Ihawan, Demo Kapihan, Demo Ridge, Demo Shore',
  'a search with no area lists the seven Demo places of the pilot area');
select is(
  (select count(*) from app.published_places
   where name not like 'Demo %' or source_label <> 'Demo sample'
     or municipality_name <> 'Demo Town'),
  0::bigint, 'every seeded place says it is a demo');
select is(
  (select count(*) from app.published_places
   where extensions.st_x(location::extensions.geometry) not between 1.9 and 2.3
     or extensions.st_y(location::extensions.geometry) not between -2.2 and -1.9),
  0::bigint, 'every seeded place sits in open ocean, far from any real town');
select is((select count(*) from app.published_routes), 9::bigint, 'the seed documents nine routes');
select is(
  (select count(*) from app.published_routes
   where verified_at is not null or fare_updated_at is not null),
  0::bigint, 'no seeded route claims a verification or a fare date');

-- The same figures the app shows from its bundled samples.
select is(pg_temp.card('Demo Falls', '{route,summary,startingFareCentavos}'), '12000',
  'Demo Falls starts at ₱120: ₱20 per person plus one ₱100 tricycle');
select is(pg_temp.card('Demo Falls', '{route,summary,time,totalMinutes}'), '35',
  'Demo Falls takes 35 minutes with waits');
select is(pg_temp.card('Demo Ridge', '{route,summary,effort,label}'), 'tough',
  'Demo Ridge is a tough trip');
select is(pg_temp.card('Demo Ridge', '{route,summary,time,totalMinutes}'), null,
  'Demo Ridge has an unknown wait, so no total time');
select is(pg_temp.card('Demo Cove Resort', '{route,summary,startingFareCentavos}'), null,
  'Demo Cove Resort has an undocumented boat fare, so no starting fare');
select is(pg_temp.card('Demo Heritage House', '{route}'), null,
  'Demo Heritage House has no documented directions');
select is_empty(
  $$ select route_id from app.published_routes r
     where r.variant = 'own_vehicle'
       and (private.route_summary(r.revision_id, r.route_id) #>> '{cost,transport,missing}')
         like '%required:%' $$,
  'every seeded drive names its fuel, toll and parking, even when unknown');

select * from finish();
rollback;
