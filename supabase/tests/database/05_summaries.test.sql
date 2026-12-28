-- AC03 trip summaries: the worked examples in docs/backend/summaries.md,
-- computed from one published revision as a visitor would read it.
begin;
\ir fixtures.psql
select plan(44);

select tests.make_users();
select tests.make_listings();

-- One summary as a visitor. Keys: route number, party size, unit overrides.
create function tests.summary(route integer, party integer default 1, units jsonb default '{}')
returns jsonb language sql as $$
  select private.route_summary(v.revision_id, v.route_id, party, units)
  from app.published_routes v where v.route_id = tests.id(route)
$$;
create function tests.leg_key(route integer, sequence integer) returns text language sql
as $$ select 'leg:' || tests.id(route) || ':' || sequence $$;
create function tests.price_key(price integer) returns text language sql
as $$ select 'price:' || tests.id(price) $$;
grant execute on all functions in schema tests to anon, authenticated;

select tests.sign_out();

-- One traveler: ₱20 per person plus ₱100 per vehicle is ₱120. Entrance stays separate.
select is(tests.summary(301) #> '{cost,transport}', jsonb_build_object(
    'knownSubtotalMin', 12000, 'knownSubtotalMax', 12000, 'totalMin', 12000, 'totalMax', 12000,
    'complete', true, 'missing', '[]'::jsonb,
    'assumptions', jsonb_build_array(jsonb_build_object(
      'chargeKey', tests.leg_key(301, 2), 'assumption', 'one_unit_assumed'))),
  'one traveler pays the person fare plus one assumed vehicle');
select is(tests.summary(301) #> '{cost,otherFees}', jsonb_build_object(
    'knownSubtotalMin', 3000, 'knownSubtotalMax', 3000, 'totalMin', 3000, 'totalMax', 3000,
    'complete', true, 'missing', '[]'::jsonb, 'assumptions', '[]'::jsonb),
  'the entrance fee is its own total');
select is(tests.summary(301) #>> '{cost,optionalCharges,totalMin}', '20000',
  'an optional charge is itemized apart from required totals');
select is(tests.summary(301) ->> 'startingFareCentavos', '12000',
  'the starting fare is the complete one-traveler transport minimum');
select is(tests.summary(301) -> 'calculationVersion', '1'::jsonb, 'the calculation is versioned');
select is(tests.summary(301, 2) -> 'partySize', '2'::jsonb, 'the summary states its party size');

-- Two travelers
select is(
  tests.summary(301, 2, jsonb_build_object(tests.leg_key(301, 2), 1)) #> '{cost,transport}',
  jsonb_build_object(
    'knownSubtotalMin', 14000, 'knownSubtotalMax', 14000, 'totalMin', 14000, 'totalMax', 14000,
    'complete', true, 'missing', '[]'::jsonb,
    'assumptions', jsonb_build_array(jsonb_build_object(
      'chargeKey', tests.leg_key(301, 2), 'assumption', 'capacity_unchecked'))),
  'two travelers with one chosen vehicle pay ₱140, capacity unchecked');
select is(tests.summary(301, 2) #> '{cost,transport}', jsonb_build_object(
    'knownSubtotalMin', 4000, 'knownSubtotalMax', 4000, 'totalMin', null, 'totalMax', null,
    'complete', false, 'missing', jsonb_build_array(tests.leg_key(301, 2)),
    'assumptions', '[]'::jsonb),
  'a larger party needs a vehicle count before the total is known');
select is(tests.summary(301, 2) ->> 'startingFareCentavos', '12000',
  'the starting fare stays a one-traveler figure');
select is(tests.summary(301, 2) #>> '{cost,otherFees,totalMin}', '6000',
  'a per-person fee is multiplied by the party size');

-- Time, modes and effort
select is(tests.summary(301) -> 'time',
  '{"totalMinutes": 35, "knownMinutes": 35, "missing": []}'::jsonb,
  'travel 10+15+5 plus waits 5+0+0 is 35 minutes');
select is(tests.summary(301) -> 'modes',
  '[{"mode": "walk", "percent": 17}, {"mode": "jeepney", "percent": 33}, {"mode": "tricycle", "percent": 50}]'::jsonb,
  'travel shares 10, 15 and 5 round to 33, 50 and 17 percent');
select is(tests.summary(301) -> 'effort', '{"score": 3, "label": "moderate"}'::jsonb,
  'efforts 1, 3 and 2 make a moderate trip');
select is(tests.summary(301) #>> '{freshness,fare}', 'current', 'a recent fare date is current');
select is(tests.summary(301) #>> '{freshness,verification}', 'current',
  'a recent verification is current');
select ok((tests.summary(301) #>> '{freshness,verifiedAt}') is not null,
  'the summary carries the verification date');

-- Own vehicle: fuel is explicitly unknown
select is(tests.summary(302) #> '{cost,transport}', jsonb_build_object(
    'knownSubtotalMin', 2000, 'knownSubtotalMax', 2000, 'totalMin', null, 'totalMax', null,
    'complete', false, 'missing', jsonb_build_array(tests.price_key(403)),
    'assumptions', jsonb_build_array(jsonb_build_object(
      'chargeKey', tests.price_key(405), 'assumption', 'one_unit_assumed'))),
  'an unknown fuel price keeps the drive total unknown, and free entries need no assumption');
select is(tests.summary(302) -> 'startingFareCentavos', 'null'::jsonb,
  'an incomplete route advertises no starting fare');
select is(tests.summary(302, 2) #> '{cost,transport,missing}',
  jsonb_build_array(tests.price_key(403), tests.price_key(405)),
  'for a larger party a free charge needs no vehicle count, and a paid one does');
select is(tests.summary(302) -> 'effort', '{"score": 2, "label": "easy"}'::jsonb,
  'efforts 1 and 2 make an easy trip');
select is(tests.summary(302) -> 'freshness',
  '{"fareUpdatedAt": null, "verifiedAt": null, "fare": "unverified", "verification": "unverified"}'::jsonb,
  'missing dates mean unverified');

-- An incomplete, long-unchecked route
select is(tests.summary(305) -> 'time', jsonb_build_object(
    'totalMinutes', null, 'knownMinutes', 9,
    'missing', jsonb_build_array(tests.leg_key(305, 1) || ':wait')),
  'an unknown wait makes the total time unknown');
select is(tests.summary(305) -> 'effort', '{"score": null, "label": null}'::jsonb,
  'a missing effort makes the summary unknown');
select is(tests.summary(305) #> '{cost,transport,missing}',
  jsonb_build_array(tests.leg_key(305, 1)), 'an unknown fare is listed as missing');
select is(tests.summary(305) #> '{cost,otherFees}', jsonb_build_object(
    'knownSubtotalMin', 0, 'knownSubtotalMax', 0, 'totalMin', null, 'totalMax', null,
    'complete', false, 'missing', '["required:entrance"]'::jsonb, 'assumptions', '[]'::jsonb),
  'a place with no entrance price has an unknown fee, not a free one');
select is(tests.summary(305) #>> '{freshness,fare}', 'outdated',
  'a fare dated over 90 days ago is outdated');
select is(tests.summary(305) #>> '{freshness,verification}', 'outdated',
  'a verification over 180 days old is outdated');
select is(tests.summary(305) -> 'modes', '[{"mode": "walk", "percent": 100}]'::jsonb,
  'one mode takes the whole bar');

-- Variations on the published commute
reset role;
update app.route_legs set fare_min_centavos = null, fare_max_centavos = null, fare_basis = null
where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 2;
select tests.sign_out();
select is(tests.summary(301) #> '{cost,transport}', jsonb_build_object(
    'knownSubtotalMin', 2000, 'knownSubtotalMax', 2000, 'totalMin', null, 'totalMax', null,
    'complete', false, 'missing', jsonb_build_array(tests.leg_key(301, 2)),
    'assumptions', '[]'::jsonb),
  'an unknown second fare leaves a ₱20 known subtotal and no total');

reset role;
update app.route_legs set wait_minutes = null, effort = null
where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 2;
select tests.sign_out();
select is(tests.summary(301) -> 'time', jsonb_build_object(
    'totalMinutes', null, 'knownMinutes', 35,
    'missing', jsonb_build_array(tests.leg_key(301, 2) || ':wait')),
  'one unknown wait among several legs makes the total unknown');
select is(tests.summary(301) -> 'effort', '{"score": null, "label": null}'::jsonb,
  'one unrated leg among several makes the effort unknown');
reset role;
update app.route_legs set wait_minutes = 0, effort = 3
where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 2;
select tests.sign_out();

reset role;
update app.route_legs set fare_min_centavos = 9000, fare_max_centavos = 10000,
  fare_basis = 'vehicle', fare_covers_people = 3
where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 2;
update app.route_legs set travel_minutes = null
where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 3;
select tests.sign_out();
select is(tests.summary(301, 7) #> '{cost,transport}', jsonb_build_object(
    'knownSubtotalMin', 41000, 'knownSubtotalMax', 44000, 'totalMin', 41000, 'totalMax', 44000,
    'complete', true, 'missing', '[]'::jsonb,
    'assumptions', jsonb_build_array(jsonb_build_object(
      'chargeKey', tests.leg_key(301, 2), 'assumption', 'capacity_needs_confirmation'))),
  'seven travelers need three vehicles of three, and a range stays a range');
select is(
  tests.summary(301, 7, jsonb_build_object(tests.leg_key(301, 2), 4)) #>> '{cost,transport,totalMax}',
  '54000', 'a traveler may choose more vehicles than the minimum');
select is(
  tests.summary(301, 7, jsonb_build_object(tests.leg_key(301, 2), 1)) #>> '{cost,transport,totalMax}',
  '44000', 'a chosen count below the known capacity is never used');
select is(tests.summary(301) -> 'time', jsonb_build_object(
    'totalMinutes', null, 'knownMinutes', 30,
    'missing', jsonb_build_array(tests.leg_key(301, 3) || ':travel')),
  'an unknown travel time makes the total unknown');
select is(tests.summary(301) -> 'modes',
  '[{"mode": "walk", "percent": null}, {"mode": "jeepney", "percent": null}, {"mode": "tricycle", "percent": null}]'::jsonb,
  'modes are listed without shares when a duration is missing');

reset role;
update app.route_legs set effort = 4
where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 1;
update app.route_versions
set verified_at = now() - interval '120 days', fare_updated_at = now() - interval '120 days'
where revision_id = tests.id(201) and route_id = tests.id(301);
select tests.sign_out();
select is(tests.summary(301) -> 'effort', '{"score": 4, "label": "tough"}'::jsonb,
  'one steep leg makes a tough trip');
select is(tests.summary(301) #>> '{freshness,fare}', 'outdated',
  'a fare dated 120 days ago is already outdated');
select is(tests.summary(301) #>> '{freshness,verification}', 'current',
  'a verification 120 days old is still current');

-- Items, free entries and required vehicle expenses
reset role;
update app.prices set basis = 'item' where id = tests.id(402);
update app.prices set amount_min_centavos = 0, amount_max_centavos = 0 where id = tests.id(401);
delete from app.prices where id = tests.id(404);
select tests.sign_out();
select is(tests.summary(301) #> '{cost,optionalCharges,missing}',
  jsonb_build_array(tests.price_key(402)), 'an item charge needs a quantity');
select is(
  tests.summary(301, 1, jsonb_build_object(tests.price_key(402), 2)) #>> '{cost,optionalCharges,totalMin}',
  '40000', 'an item charge is multiplied by its quantity');
select is(tests.summary(301, 4) #> '{cost,otherFees}', jsonb_build_object(
    'knownSubtotalMin', 0, 'knownSubtotalMax', 0, 'totalMin', 0, 'totalMax', 0,
    'complete', true, 'missing', '[]'::jsonb, 'assumptions', '[]'::jsonb),
  'an explicit zero is a known, free entrance');
select is(tests.summary(302) #> '{cost,transport,missing}',
  jsonb_build_array(tests.price_key(403), 'required:toll'),
  'an own-vehicle route without a toll entry has an unknown toll');

reset role;
insert into app.routes (id, place_id) values (tests.id(307), tests.id(101));
select tests.make_route_version(201, 307, 101, 'own_vehicle');
select tests.sign_out();
select is(tests.summary(307) #> '{cost,transport,missing}',
  '["required:fuel", "required:toll", "required:parking"]'::jsonb,
  'another route''s fuel and parking entries do not cover this drive');

select * from finish();
rollback;
