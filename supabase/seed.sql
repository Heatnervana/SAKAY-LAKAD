-- Synthetic content for local development. It mirrors the app's bundled Demo
-- places (src/features/places/data/demo-places.ts) and routes
-- (src/features/routes/data/demo-routes.ts), so the app shows the same seven
-- places whether it reads its own samples or this database.
--
-- Nothing here is real. Every name says Demo, the coordinates sit in open
-- ocean, and no route is marked verified. `supabase db reset` loads this file
-- into the local database only; it is never part of a migration.

do $$
begin
  if exists (select 1 from app.places) then
    raise exception 'seed.sql only fills an empty database';
  end if;
end $$;

-- Helpers live in pg_temp, so they disappear when the seed session ends.
create function pg_temp.id(n integer) returns uuid language sql immutable
as $$ select ('5eed0000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

create function pg_temp.point(lat double precision, lng double precision)
returns extensions.geography language sql immutable
as $$ select extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography $$;

-- Opening hours: seven days from Monday, each closed or with up to two
-- intervals in minutes after midnight, Manila time.
create function pg_temp.daily(opens integer, closes integer) returns jsonb language sql immutable
as $$
  select jsonb_build_object('timezone', 'Asia/Manila', 'days', (
    select jsonb_agg(jsonb_build_object('closed', false, 'intervals',
      jsonb_build_array(jsonb_build_object('opens', opens, 'closes', closes))))
    from generate_series(1, 7)))
$$;

-- One listed place with its first, published revision.
create function pg_temp.place(
  n integer, name text, category text, kind text, barangay_code text, barangay_name text,
  lat double precision, lng double precision, hours jsonb, description text
) returns void language sql as $$
  insert into app.places (id) values (pg_temp.id(100 + n));
  insert into app.place_revisions (
    id, place_id, revision_no, name, category, kind, description,
    province_code, province_name, municipality_code, municipality_name,
    barangay_code, barangay_name, location, hours, source_label)
  values (
    pg_temp.id(200 + n), pg_temp.id(100 + n), 1, name, category, kind, description,
    'DEMO-PROV', 'Demo Province', 'DEMO-TOWN', 'Demo Town',
    barangay_code, barangay_name, pg_temp.point(lat, lng), hours, 'Demo sample');
  update app.places
  set status = 'listed', published_revision_id = pg_temp.id(200 + n), first_published_at = now()
  where id = pg_temp.id(100 + n);
$$;

-- One route to a place. Unverified on purpose: verified_at stays empty.
create function pg_temp.route(
  n integer, place integer, variant text, origin_name text,
  origin_lat double precision, origin_lng double precision
) returns void language sql as $$
  insert into app.routes (id, place_id) values (pg_temp.id(300 + n), pg_temp.id(100 + place));
  insert into app.route_versions (
    revision_id, route_id, place_id, direction, variant, origin_name, destination_name,
    origin_point, destination_point, source_label)
  select r.id, pg_temp.id(300 + n), r.place_id, 'to_place', variant, origin_name, r.name,
    pg_temp.point(origin_lat, origin_lng), r.location, 'Demo sample'
  from app.place_revisions r
  where r.id = pg_temp.id(200 + place);
$$;

-- One leg. A fare of zero is free and an empty fare is unknown. Walking and
-- driving legs carry an explicit zero so they never read as a missing fare.
create function pg_temp.leg(
  route integer, sequence integer, mode text, from_name text, to_name text,
  travel integer, wait integer, effort integer, fare integer, basis text,
  signboard text default null, meters integer default null, notes text default null
) returns void language sql as $$
  insert into app.route_legs (
    revision_id, route_id, sequence, mode, from_name, to_name, signboard, meters,
    travel_minutes, wait_minutes, effort, fare_min_centavos, fare_max_centavos, fare_basis,
    transfer_notes)
  select v.revision_id, v.route_id, sequence, mode, from_name, to_name, signboard, meters,
    travel, wait, effort, fare, fare, case when fare is not null then basis end, notes
  from app.route_versions v
  where v.route_id = pg_temp.id(300 + route);
$$;

-- One price. Without a route it belongs to the place; with one, to that drive.
create function pg_temp.price(
  n integer, place integer, kind text, label text, amount integer, basis text,
  optional boolean default false, route integer default null, notes text default null
) returns void language sql as $$
  insert into app.prices (
    id, revision_id, route_id, kind, label, amount_min_centavos, amount_max_centavos, basis,
    is_optional, notes)
  values (
    pg_temp.id(400 + n), pg_temp.id(200 + place), pg_temp.id(300 + route), kind, label, amount,
    amount, case when amount is not null then basis end, optional, notes);
$$;

-- Places --------------------------------------------------------------------

select pg_temp.place(1, 'Demo Falls', 'waterfall', 'public_attraction', 'DEMO-UNO',
  'Barangay Demo Uno', -1.9570, 2.0300, pg_temp.daily(420, 1020),
  'Imagine a shaded path, the sound of falling water, and a quiet spot to pause. This fictional waterfall is a first look at how you’ll discover a destination in Sakay Lakad.');
select pg_temp.place(2, 'Demo Shore', 'beach', 'public_attraction', 'DEMO-DOS',
  'Barangay Demo Dos', -2.0600, 2.0900, pg_temp.daily(360, 1080),
  'Imagine a short ride out of town and a walk toward an open stretch of coast. This fictional beach is here to help you explore the app; it is not a real destination.');
select pg_temp.place(3, 'Demo Ridge', 'viewpoint', 'public_attraction', 'DEMO-TRES',
  'Barangay Demo Tres', -1.9100, 1.9600, pg_temp.daily(300, 1050),
  'Imagine a steep climb that ends at a wide view of the valley. This fictional viewpoint shows how a tougher trip, with a missing wait time, appears in the app.');
select pg_temp.place(4, 'Demo Kapihan', 'cafe', 'business', 'DEMO-PLAZA',
  'Demo Plaza', -1.9970, 2.0050, pg_temp.daily(480, 1200),
  'Imagine a small coffee shop a few minutes on foot from the plaza. This fictional café shows a walk-only trip from a different starting point.');
select pg_temp.place(5, 'Demo Ihawan', 'restaurant', 'business', 'DEMO-DOS',
  'Barangay Demo Dos', -2.0100, 2.0200, pg_temp.daily(600, 1260),
  'Imagine a roadside grill with long tables and a smoky kitchen. This fictional restaurant shows a short tricycle ride and a drive with free parking.');
select pg_temp.place(6, 'Demo Cove Resort', 'resort', 'business', 'DEMO-ISLAND',
  'Demo Island', -2.1500, 2.2500, pg_temp.daily(480, 1020),
  'Imagine a van ride to the port and a short boat crossing to a quiet cove. This fictional resort shows a trip whose boat fare has not been documented.');
select pg_temp.place(7, 'Demo Heritage House', 'attraction', 'public_attraction', 'DEMO-PLAZA',
  'Demo Plaza', -1.9975, 2.0020, null,
  'Imagine an old family home turned into a small museum. This fictional attraction has no documented directions, hours or prices yet, so you can see how missing details appear.');

-- Routes and legs -----------------------------------------------------------
-- Fares, times and landmarks are illustrative only.

select pg_temp.route(1, 1, 'commute', 'Demo Terminal', -2.0000, 2.0000);
select pg_temp.leg(1, 1, 'jeepney', 'Demo Terminal · Bay 2', 'Main entrance of Demo Market',
  15, 4, 1, 2000, 'person', 'DEMO PLAZA');
select pg_temp.leg(1, 2, 'tricycle', 'Tricycle stand beside the Demo Market entrance',
  'Demo Trail parking area', 8, 2, 1, 10000, 'vehicle', 'DEMO TRAIL');
select pg_temp.leg(1, 3, 'walk', 'Demo Trail parking area', 'Demo Falls gate',
  6, 0, 2, 0, 'person', null, 350);

select pg_temp.route(2, 1, 'own_vehicle', 'Demo Terminal', -2.0000, 2.0000);
select pg_temp.leg(2, 1, 'car', 'Demo Terminal exit', 'Demo Trail parking area',
  18, null, 1, 0, 'vehicle', null, null,
  'Follow the “DEMO TRAIL” sign at the Demo Market junction and park at the lot by the trail.');
select pg_temp.leg(2, 2, 'walk', 'Demo Trail parking area', 'Demo Falls gate',
  6, 0, 2, 0, 'person', null, 350);

select pg_temp.route(3, 2, 'commute', 'Demo Terminal', -2.0000, 2.0000);
select pg_temp.leg(3, 1, 'bus', 'Demo Terminal · Bay 5', 'Waiting shed at the Demo Shore junction',
  40, 10, 1, 3500, 'person', 'DEMO COAST');
select pg_temp.leg(3, 2, 'walk', 'Waiting shed at the Demo Shore junction', 'Demo Shore gate',
  9, 0, 1, 0, 'person', null, 600);

select pg_temp.route(4, 3, 'commute', 'Demo Terminal', -2.0000, 2.0000);
select pg_temp.leg(4, 1, 'jeepney', 'Demo Terminal · Bay 3', 'Demo Tres barangay hall',
  30, 5, 1, 2500, 'person', 'DEMO UPLAND');
select pg_temp.leg(4, 2, 'habal_habal', 'Motorcycle stand beside the Demo Tres barangay hall',
  'Demo Ridge trailhead', 20, null, 3, 8000, 'person', 'DEMO RIDGE');
select pg_temp.leg(4, 3, 'walk', 'Demo Ridge trailhead', 'Demo Ridge view deck',
  25, 0, 4, 0, 'person', null, 900);

select pg_temp.route(5, 3, 'own_vehicle', 'Demo Terminal', -2.0000, 2.0000);
select pg_temp.leg(5, 1, 'car', 'Demo Terminal exit', 'Demo Ridge trailhead',
  45, 0, 2, 0, 'vehicle', null, null,
  'Take the upland road past the Demo Tres barangay hall. The last stretch is steep and unpaved; park at the trailhead.');
select pg_temp.leg(5, 2, 'walk', 'Demo Ridge trailhead', 'Demo Ridge view deck',
  25, 0, 4, 0, 'person', null, 900);

select pg_temp.route(6, 4, 'commute', 'Demo Plaza', -1.9980, 2.0030);
select pg_temp.leg(6, 1, 'walk', 'Demo Plaza fountain', 'Demo Kapihan entrance',
  6, 0, 1, 0, 'person', null, 400);

select pg_temp.route(7, 5, 'commute', 'Demo Terminal', -2.0000, 2.0000);
select pg_temp.leg(7, 1, 'tricycle', 'Tricycle stand at the Demo Terminal exit',
  'Demo Ihawan roadside sign', 10, 3, 1, 6000, 'vehicle', 'DEMO DOS');

select pg_temp.route(8, 5, 'own_vehicle', 'Demo Terminal', -2.0000, 2.0000);
select pg_temp.leg(8, 1, 'car', 'Demo Terminal exit', 'Demo Ihawan parking area',
  8, 0, 1, 0, 'vehicle', null, null,
  'Turn right out of the terminal and follow the coast road. Demo Ihawan is on the left, with parking in front.');

select pg_temp.route(9, 6, 'commute', 'Demo Terminal', -2.0000, 2.0000);
select pg_temp.leg(9, 1, 'van', 'Demo Terminal · Bay 1', 'Demo Port ticket booth',
  50, 15, 1, 7000, 'person', 'DEMO PORT');
select pg_temp.leg(9, 2, 'boat', 'Demo Port · Pier 1', 'Demo Cove jetty',
  20, null, 2, null, null, 'DEMO ISLAND');
select pg_temp.leg(9, 3, 'walk', 'Demo Cove jetty', 'Demo Cove Resort front desk',
  3, 0, 1, 0, 'person', null, 150);

-- Prices --------------------------------------------------------------------
-- A place with no entrance row has an unknown entrance fee, never a free one.

select pg_temp.price(1, 1, 'entrance', 'Entrance', 3000, 'person');
select pg_temp.price(2, 1, 'guide', 'Trail guide', 20000, 'group', true);
select pg_temp.price(3, 2, 'entrance', 'Entrance', 5000, 'person');
select pg_temp.price(4, 2, 'rental', 'Cottage rental', 30000, 'group', true);
select pg_temp.price(5, 3, 'entrance', 'Entrance', null, null);
select pg_temp.price(6, 3, 'other', 'Environmental fee', 2000, 'person');
select pg_temp.price(7, 4, 'entrance', 'Entrance', 0, 'person');
select pg_temp.price(8, 5, 'entrance', 'Entrance', 0, 'person');
select pg_temp.price(9, 6, 'entrance', 'Day-use entrance', 15000, 'person');
select pg_temp.price(10, 6, 'rental', 'Kayak rental', 25000, 'item', true);

-- Every drive names its fuel, toll and parking, even when the amount is unknown.
select pg_temp.price(11, 1, 'fuel', 'Fuel', null, null, false, 2, 'Depends on your vehicle.');
select pg_temp.price(12, 1, 'toll', 'Toll', 0, 'vehicle', false, 2, 'No toll on this fictional road.');
select pg_temp.price(13, 1, 'parking', 'Parking', null, null, false, 2);
select pg_temp.price(14, 3, 'fuel', 'Fuel', null, null, false, 5, 'Depends on your vehicle.');
select pg_temp.price(15, 3, 'toll', 'Toll', 0, 'vehicle', false, 5, 'No toll on this fictional road.');
select pg_temp.price(16, 3, 'parking', 'Parking', 2000, 'vehicle', false, 5);
select pg_temp.price(17, 5, 'fuel', 'Fuel', null, null, false, 8, 'Depends on your vehicle.');
select pg_temp.price(18, 5, 'toll', 'Toll', 0, 'vehicle', false, 8, 'No toll on this fictional road.');
select pg_temp.price(19, 5, 'parking', 'Parking', 0, 'vehicle', false, 8);

-- Offers --------------------------------------------------------------------
-- Informational only. An offer never enters a total.

insert into app.offers (id, revision_id, title, description) values
  (pg_temp.id(501), pg_temp.id(201), 'Picnic hut bundle',
    'A shaded hut and a table for up to six people. Ask at the gate; nothing is booked through the app.'),
  (pg_temp.id(502), pg_temp.id(204), 'Merienda set',
    'A drink and a local snack at a set price on weekdays. Ask at the counter; the app takes no orders.'),
  (pg_temp.id(503), pg_temp.id(206), 'Day-use bundle',
    'Entrance, a shared cottage and lunch for four. Ask the front desk for the current price.');

-- With no area in a search, the app looks in the pilot area.
update private.settings set pilot_municipality_code = 'DEMO-TOWN';
