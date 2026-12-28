-- B04 read boundary: the public RPCs return current publications only, bound
-- every input, and charge a shared budget. See docs/backend/read-contracts.md.
begin;
\ir fixtures.psql
select plan(148);

select tests.make_users();
select tests.make_listings();
update private.settings set pilot_municipality_code = 'TEST-TOWN';
delete from private.rate_buckets;

create function tests.names(result jsonb) returns text language sql as $$
  select coalesce(string_agg(item ->> 'name', ', ' order by position), '')
  from jsonb_array_elements(result #> '{data,items}') with ordinality as t (item, position)
$$;
create function tests.search(request jsonb default '{}') returns text language sql
as $$ select tests.names(api.search_places_v1(request)) $$;
-- Every page of one search, as place numbers.
create function tests.walk(request jsonb) returns text language plpgsql as $$
declare
  result jsonb;
  token text;
  seen text[] := '{}';
begin
  loop
    result := api.search_places_v1(
      request || case when token is null then '{}'::jsonb else jsonb_build_object('cursor', token) end);
    if not (result -> 'ok')::boolean then
      return tests.error(result);
    end if;
    seen := seen || array(
      select tests.n((item ->> 'placeId')::uuid)::text
      from jsonb_array_elements(result #> '{data,items}') with ordinality as t (item, position)
      order by position);
    token := result #>> '{data,nextCursor}';
    exit when token is null or array_length(seen, 1) > 10;
  end loop;
  return array_to_string(seen, ', ');
end $$;
-- The route shown on the card of place 101.
create function tests.card_route() returns integer language sql as $$
  select tests.n((item #>> '{route,routeId}')::uuid)
  from jsonb_array_elements(api.search_places_v1('{}') #> '{data,items}') item
  where item ->> 'placeId' = tests.id(101)::text
$$;
-- A cursor with some of its fields replaced, as a hand-made one would be.
create function tests.recode(token text, patch jsonb) returns text language sql as $$
  select translate(replace(encode(convert_to((convert_from(decode(
    rpad(translate(token, '-_', '+/'), 4 * ceil(length(token) / 4.0)::integer, '='), 'base64'),
    'UTF8')::jsonb || patch)::text, 'UTF8'), 'base64'), E'\n', ''), '+/=', '-_')
$$;
-- Whether a map box in open ocean near 14°N 135°E lists a place put at a point.
-- The move runs with the owner's rights; the search runs as the caller.
create function tests.move_ihawan(lng double precision, lat double precision) returns void
language sql security definer
as $$ update app.place_revisions set location = tests.point(lng, lat) where id = tests.id(207) $$;
create function tests.in_box(lng double precision, lat double precision) returns boolean
language plpgsql as $$
begin
  perform tests.move_ihawan(lng, lat);
  return tests.search('{"bbox": {"west": 135, "south": 14, "east": 135.5, "north": 14.5}}')
    = 'Test Ihawan';
end $$;
grant execute on all functions in schema tests to anon, authenticated;

select tests.sign_out();

-- Search
select is(tests.search(), 'Test Falls, Test Shore',
  'search defaults to the pilot area and lists current publications by name');
select is(tests.search('{"categories": ["beach"]}'), 'Test Shore', 'search filters by category');
select is(tests.search('{"query": "  FALLS "}'), 'Test Falls', 'search ignores case and outer spaces');
select is(tests.search('{"query": "uno"}'), 'Test Falls, Test Shore', 'search matches the area name');
select is(tests.search('{"query": "%"}'), '', 'a wildcard character is matched literally');
select is(tests.search('{"query": "kapihan"}'), '', 'an unpublished place is not searchable');
select is(tests.search('{"query": "ridge"}'), '', 'a withdrawn place is not searchable');
select is(tests.search('{"areaCode": "OTHER-TOWN"}'), 'Test Ihawan', 'search can name another area');
select is(
  tests.search('{"center": {"latitude": 0.05, "longitude": 0.05}, "radiusMeters": 1000}'),
  'Test Shore', 'near-me search keeps to its radius');
select is(
  tests.search('{"center": {"latitude": 0.05, "longitude": 0.05}, "radiusMeters": 10000}'),
  'Test Shore, Test Falls', 'near-me search orders by distance');
select is(
  tests.search('{"bbox": {"west": 0, "south": 0, "east": 0.02, "north": 0.02}}'),
  'Test Falls', 'search can be bounded by a box');
select is(
  tests.search('{"center": {"latitude": 0.5, "longitude": 1}, "radiusMeters": 100}'),
  'Test Ihawan', 'latitude and longitude are not swapped');
select is(
  tests.search('{"bbox": {"west": 0.99, "south": 0.49, "east": 1.01, "north": 0.51}}'),
  'Test Ihawan', 'a box reads west and east as longitudes');
select is(
  api.search_places_v1('{"areaCode": "OTHER-TOWN"}') #> '{data,items,0,location}',
  '{"latitude": 0.5, "longitude": 1}'::jsonb, 'a location names its latitude and longitude');
select is(tests.search('{"query": "   "}'), 'Test Falls, Test Shore', 'a blank query is no filter');
select is(tests.search('{"areaCode": " "}'), 'Test Falls, Test Shore',
  'a blank area code falls back to the pilot area');

-- Search text is matched literally, whatever characters it holds.
reset role;
update app.place_revisions set name = 'Test 50%_off\Shore' where id = tests.id(206);
select tests.sign_out();
select is(tests.search('{"query": "50%"}'), 'Test 50%_off\Shore', 'a percent sign is matched literally');
select is(tests.search('{"query": "f\\s"}'), 'Test 50%_off\Shore', 'a backslash is matched literally');
select is(tests.search('{"query": "t_st"}'), '', 'an underscore is matched literally');
reset role;
update app.place_revisions set name = 'Test Shore' where id = tests.id(206);
select tests.sign_out();

-- A box means its longitudes and latitudes at any place on the globe. Away from
-- 0°N 0°E the database's own geography box test reaches past the edges.
select is(tests.in_box(135.53, 14.25), false, 'a place 3 km east of a box is outside it');
select is(tests.in_box(134.97, 14.25), false, 'a place 3 km west of a box is outside it');
select is(tests.in_box(135.25, 14.5001), false, 'a place 11 m north of a box is outside it');
select is(tests.in_box(135.25, 13.9999), false, 'a place 11 m south of a box is outside it');
select is(tests.in_box(135.25, 14.0001), true, 'a place 11 m inside the south edge is in the box');
select is(tests.in_box(135.5, 14.5), true, 'a place on one corner of a box is in it');
select is(tests.in_box(135, 14), true, 'a place on the opposite corner is in it');
select tests.move_ihawan(1, 0.5);

create temp table page1 as select api.search_places_v1('{"limit": 1}') as result;
grant select on page1 to anon, authenticated;
select is(tests.names(result), 'Test Falls', 'the first page holds the first item') from page1;
select is(result #> '{data,hasMore}', 'true'::jsonb, 'the first page says more follow') from page1;
select is(
  tests.search(jsonb_build_object('limit', 1, 'cursor', result #>> '{data,nextCursor}')),
  'Test Shore', 'the cursor continues after the last item') from page1;
select is(
  (api.search_places_v1(jsonb_build_object('limit', 1, 'cursor', result #>> '{data,nextCursor}'))
    #> '{data}') - 'items',
  '{"hasMore": false, "nextCursor": null}'::jsonb, 'the last page ends the list') from page1;
select is(
  tests.error(api.search_places_v1(jsonb_build_object(
    'categories', '["beach"]'::jsonb, 'cursor', result #>> '{data,nextCursor}'))),
  'false VALIDATION_FAILED {"cursor": "filter_changed"}',
  'a cursor cannot be reused with other filters') from page1;
select is(tests.error(api.search_places_v1('{"cursor": "not-a-cursor"}')),
  'false VALIDATION_FAILED {"cursor": "format"}', 'a malformed cursor is rejected');
select is(tests.error(api.search_places_v1(jsonb_build_object('cursor', repeat('a', 1025)))),
  'false VALIDATION_FAILED {"cursor": "length"}', 'a cursor over 1 KiB is rejected');

-- Paging: by name, then by distance, with the place ID breaking ties.
select is(tests.walk('{"limit": 1}'), '101, 104', 'paging by name visits every place once');
create temp table near as select
  '{"center": {"latitude": 0.05, "longitude": 0.05}, "radiusMeters": 10000, "limit": 1}'::jsonb as request;
grant select on near to anon, authenticated;
select is(tests.walk(request), '104, 101', 'paging by distance visits every place once') from near;
select is(
  tests.walk('{"center": {"latitude": 0.03, "longitude": 0.03}, "radiusMeters": 10000, "limit": 1}'),
  '101, 104', 'places at the same distance are paged in a stable order');
reset role;
update app.place_revisions set name = 'Test Falls' where id = tests.id(206);
select tests.sign_out();
select is(tests.walk('{"limit": 1}'), '101, 104', 'places with the same name are paged in a stable order');
reset role;
update app.place_revisions set name = 'Test Shore' where id = tests.id(206);
select tests.sign_out();

-- A hand-made cursor is checked like any other input.
create temp table near_page as
select request, api.search_places_v1(request) #>> '{data,nextCursor}' as token from near;
grant select on near_page to anon, authenticated;
select is(
  tests.error(api.search_places_v1(request || jsonb_build_object('cursor', tests.recode(token, '{"k": 1e400}')))),
  'false VALIDATION_FAILED {"cursor": "format"}', 'an impossible distance in a cursor is rejected') from near_page;
select is(
  tests.error(api.search_places_v1(request || jsonb_build_object('cursor', tests.recode(token, '{"k": "near"}')))),
  'false VALIDATION_FAILED {"cursor": "format"}', 'a name in a distance cursor is rejected') from near_page;
select is(
  tests.error(api.search_places_v1(request || jsonb_build_object('cursor', tests.recode(token, '{"id": "101"}')))),
  'false VALIDATION_FAILED {"cursor": "format"}', 'a cursor with a malformed ID is rejected') from near_page;
select is(
  tests.error(api.search_places_v1(request || jsonb_build_object('cursor', tests.recode(token, '{"v": 2}')))),
  'false VALIDATION_FAILED {"cursor": "format"}', 'a cursor of another version is rejected') from near_page;
select is(
  tests.error(api.search_places_v1(jsonb_build_object('limit', 1, 'cursor', token))),
  'false VALIDATION_FAILED {"cursor": "filter_changed"}',
  'a distance cursor cannot continue a search by name') from near_page;

create temp table card as
select item from jsonb_array_elements(api.search_places_v1('{}') #> '{data,items}') item
where item ->> 'name' = 'Test Falls';
grant select on card to anon, authenticated;
select is(
  (select array_agg(key order by key) from card, jsonb_object_keys(item) key),
  array['area', 'category', 'distanceMeters', 'heroAssetId', 'location', 'name', 'placeId',
    'revisionId', 'route'],
  'a card carries the listed fields only');
select is(item ->> 'revisionId', tests.id(201)::text, 'a card names its published revision') from card;
select is(item -> 'location', '{"latitude": 0.01, "longitude": 0.01}'::jsonb,
  'a card carries the place location') from card;
select is(item -> 'area', '{"municipalityCode": "TEST-TOWN", "municipalityName": "Test Town", "barangayName": "Barangay Test Uno"}'::jsonb,
  'a card carries its area') from card;
select is(item #>> '{route,routeId}', tests.id(301)::text,
  'a card shows the verified commute as its route') from card;
select is(item #>> '{route,originName}', 'Test Terminal', 'a card names the route origin') from card;
select is(item #>> '{route,summary,startingFareCentavos}', '12000',
  'a card carries the one-traveler summary') from card;
select is(
  api.search_places_v1('{"areaCode": "OTHER-TOWN"}') #> '{data,items,0,route}', 'null'::jsonb,
  'a place without documented directions has no route on its card');
select is(
  api.search_places_v1('{"center": {"latitude": 0.05, "longitude": 0.05}, "radiusMeters": 10000}')
    #> '{data,items,1,distanceMeters}',
  '6280'::jsonb, 'near-me cards carry the distance (6,276 m on the spheroid) rounded to 10 m');

-- The card's route: an available commute to the place, most recently checked.
reset role;
insert into app.routes (id, place_id) values (tests.id(307), tests.id(101));
insert into app.route_versions (
  revision_id, route_id, place_id, direction, variant, origin_name, destination_name,
  source_label, verified_at, availability)
values (
  tests.id(201), tests.id(307), tests.id(101), 'from_place', 'commute', 'Test Falls gate',
  'Test Terminal', 'Synthetic test fixture', now(), 'open');
update app.route_versions set verified_at = now()
where revision_id = tests.id(201) and route_id = tests.id(302);
select tests.sign_out();
select is(tests.card_route(), 301,
  'a commute to the place leads, even when a return trip or a drive was checked more recently');
reset role;
update app.route_versions set availability = 'closed'
where revision_id = tests.id(201) and route_id = tests.id(301);
select tests.sign_out();
select is(tests.card_route(), 302, 'a closed route gives way to an available one to the place');
reset role;
update app.route_versions set availability = 'open'
where revision_id = tests.id(201) and route_id = tests.id(301);
update app.route_versions set direction = 'to_place'
where revision_id = tests.id(201) and route_id = tests.id(307);
select tests.sign_out();
select is(tests.card_route(), 307, 'between like routes the most recently checked leads');
reset role;
update app.route_versions set verified_at = null
where revision_id = tests.id(201) and route_id = tests.id(307);
select tests.sign_out();
select is(tests.card_route(), 301, 'a checked route leads an unchecked one');
reset role;
delete from app.route_versions where revision_id = tests.id(201) and route_id = tests.id(307);
delete from app.routes where id = tests.id(307);
update app.route_versions set verified_at = null
where revision_id = tests.id(201) and route_id = tests.id(302);
select tests.sign_out();

-- Search input bounds
select is(tests.error(api.search_places_v1('[]')), 'false BAD_REQUEST ',
  'a body that is not an object is rejected');
select is(tests.error(api.search_places_v1('{"sort": "cheapest"}')),
  'false VALIDATION_FAILED {"sort": "unknown"}', 'an unknown field is rejected');
select is(tests.error(api.search_places_v1('{"limit": 0}')),
  'false VALIDATION_FAILED {"limit": "range"}', 'a limit below 1 is rejected');
select is(tests.error(api.search_places_v1('{"limit": 51}')),
  'false VALIDATION_FAILED {"limit": "range"}', 'a limit above 50 is rejected');
select is(tests.error(api.search_places_v1('{"limit": "5"}')),
  'false VALIDATION_FAILED {"limit": "type"}', 'a number sent as text is rejected');
select is(tests.error(api.search_places_v1('{"limit": 2.5}')),
  'false VALIDATION_FAILED {"limit": "type"}', 'a fractional limit is rejected');
select is(tests.error(api.search_places_v1(jsonb_build_object('query', repeat('a', 81)))),
  'false VALIDATION_FAILED {"query": "length"}', 'a query over 80 characters is rejected');
select is(tests.error(api.search_places_v1('{"query": 5}')),
  'false VALIDATION_FAILED {"query": "type"}', 'a query must be text');
select is(tests.error(api.search_places_v1(jsonb_build_object('query', E'fa\tlls'))),
  'false VALIDATION_FAILED {"query": "format"}', 'control characters are rejected');
select is(tests.error(api.search_places_v1('{"categories": "beach"}')),
  'false VALIDATION_FAILED {"categories": "type"}', 'categories must be a list');
select is(tests.error(api.search_places_v1('{"categories": ["museum"]}')),
  'false VALIDATION_FAILED {"categories.0": "enum"}', 'an unknown category is rejected');
select is(tests.error(api.search_places_v1('{"categories": []}')),
  'false VALIDATION_FAILED {"categories": "length"}', 'an empty category list is rejected');
select is(tests.error(api.search_places_v1('{"categories": ["cafe", "cafe"]}')),
  'false VALIDATION_FAILED {"categories.1": "duplicate"}', 'a repeated category is rejected');
select is(tests.error(api.search_places_v1('{"center": {"latitude": 0, "longitude": 0}}')),
  'false VALIDATION_FAILED {"radiusMeters": "required"}', 'a center needs a radius');
select is(tests.error(api.search_places_v1('{"radiusMeters": 500}')),
  'false VALIDATION_FAILED {"center": "required"}', 'a radius needs a center');
select is(
  tests.error(api.search_places_v1('{"center": {"latitude": 0, "longitude": 0}, "radiusMeters": 50001}')),
  'false VALIDATION_FAILED {"radiusMeters": "range"}', 'a radius over 50 km is rejected');
select is(
  tests.error(api.search_places_v1('{"center": {"latitude": 91, "longitude": 0}, "radiusMeters": 5}')),
  'false VALIDATION_FAILED {"center.latitude": "range"}', 'an impossible latitude is rejected');
select is(
  tests.error(api.search_places_v1('{"center": {"latitude": 0, "longitude": 0, "zoom": 3}, "radiusMeters": 5}')),
  'false VALIDATION_FAILED {"center.zoom": "unknown"}', 'unknown nested fields are rejected');
select is(
  tests.error(api.search_places_v1('{"center": {"latitude": "0", "longitude": 0}, "radiusMeters": 5}')),
  'false VALIDATION_FAILED {"center.latitude": "type"}', 'a coordinate sent as text is rejected');
select is(
  tests.error(api.search_places_v1('{"center": {"latitude": 0}, "radiusMeters": 5}')),
  'false VALIDATION_FAILED {"center.longitude": "required"}', 'a center needs both coordinates');
select is(tests.error(api.search_places_v1('{"bbox": [0, 0, 1, 1]}')),
  'false VALIDATION_FAILED {"bbox": "type"}', 'a box must be an object');
select is(
  tests.error(api.search_places_v1('{"areaCode": "TEST-TOWN", "bbox": {"west": 0, "south": 0, "east": 1, "north": 1}}')),
  'false VALIDATION_FAILED {"bbox": "conflict"}', 'only one kind of area can be given');
select is(
  tests.error(api.search_places_v1('{"areaCode": "TEST-TOWN", "center": {"latitude": 0, "longitude": 0}, "radiusMeters": 5}')),
  'false VALIDATION_FAILED {"center": "conflict"}', 'an area code and a center cannot be combined');
select is(
  tests.error(api.search_places_v1('{"center": {"latitude": 0, "longitude": 0}, "radiusMeters": 5, "bbox": {"west": 0, "south": 0, "east": 0.02, "north": 0.02}}')),
  'false VALIDATION_FAILED {"bbox": "conflict"}', 'a center and a box cannot be combined');
select is(
  tests.error(api.search_places_v1('{"bbox": {"west": 0.02, "south": 0, "east": 0, "north": 0.02}}')),
  'false VALIDATION_FAILED {"bbox": "range"}', 'a reversed or wrapping box is rejected');
select is(
  tests.error(api.search_places_v1('{"bbox": {"west": 0, "south": 0.02, "east": 0.02, "north": 0}}')),
  'false VALIDATION_FAILED {"bbox": "range"}', 'an upside-down box is rejected');
select is(
  tests.error(api.search_places_v1('{"bbox": {"west": 0, "south": 0, "east": 1, "north": 1}}')),
  'false VALIDATION_FAILED {"bbox": "range"}', 'a box wider than 100 km is rejected');
reset role;
update private.settings set pilot_municipality_code = null;
select tests.sign_out();
select is(tests.error(api.search_places_v1('{}')),
  'false VALIDATION_FAILED {"areaCode": "required"}',
  'without a configured pilot area the caller must name one');
reset role;
update private.settings set pilot_municipality_code = 'TEST-TOWN';
select tests.sign_out();

-- Place page
create temp table place as select api.get_place_v1(
  jsonb_build_object('placeId', tests.id(101))) as result;
grant select on place to anon, authenticated;
select is(result #>> '{data,name}', 'Test Falls', 'a place page returns the published name') from place;
select is(
  (select array_agg(key order by key) from place, jsonb_object_keys(result -> 'data') key),
  array['area', 'category', 'contact', 'description', 'firstPublishedAt', 'hours', 'kind',
    'location', 'name', 'offers', 'photos', 'placeId', 'prices', 'publishedAt', 'revisionId',
    'routes', 'sourceLabel'],
  'a place page carries the listed fields only') from place;
select is(
  (select string_agg(price ->> 'label', ', ' order by position)
   from place, jsonb_array_elements(result #> '{data,prices}') with ordinality as t (price, position)),
  'Entrance, Trail guide, Fuel, Toll, Parking', 'a place page itemizes its prices') from place;
select is(result #> '{data,prices,0}', jsonb_build_object(
    'priceId', tests.id(401), 'routeId', null, 'kind', 'entrance', 'label', 'Entrance',
    'amountMinCentavos', 3000, 'amountMaxCentavos', 3000, 'basis', 'person', 'coversPeople', null,
    'optional', false, 'unitLabel', null, 'notes', null),
  'a price keeps its amount, basis and scope') from place;
select is(result #> '{data,prices,1,optional}', 'true'::jsonb, 'an optional price says so') from place;
select is(result #>> '{data,offers,0,title}', 'Picnic hut bundle', 'a place page lists offers')
  from place;
select is(
  (select string_agg(tests.n((route ->> 'routeId')::uuid)::text, ', ' order by position)
   from place, jsonb_array_elements(result #> '{data,routes}') with ordinality as t (route, position)),
  '301, 302', 'route choices lead with the commute') from place;
select is(result #>> '{data,routes,1,variant}', 'own_vehicle', 'a route choice names its variant')
  from place;
select is(result #>> '{data,routes,0,summary,cost,transport,totalMin}', '12000',
  'each route choice carries its summary') from place;
select is(
  api.get_place_v1(jsonb_build_object('placeId', tests.id(101), 'partySize', 2))
    #>> '{data,routes,0,summary,cost,otherFees,totalMin}',
  '6000', 'a place page applies the party size');
select is(
  api.get_place_v1(jsonb_build_object('placeId', tests.id(102))) -> 'error',
  api.get_place_v1(jsonb_build_object('placeId', gen_random_uuid())) -> 'error',
  'an unpublished place and a missing place are indistinguishable');
select is(tests.error(api.get_place_v1(jsonb_build_object('placeId', tests.id(103)))),
  'false NOT_FOUND ', 'a withdrawn place is not found');
select is(tests.error(api.get_place_v1('{"placeId": "101"}')),
  'false VALIDATION_FAILED {"placeId": "format"}', 'a malformed place ID is rejected');
select is(tests.error(api.get_place_v1('{}')),
  'false VALIDATION_FAILED {"placeId": "required"}', 'a place ID is required');
select is(
  tests.error(api.get_place_v1(jsonb_build_object('placeId', tests.id(101), 'partySize', 21))),
  'false VALIDATION_FAILED {"partySize": "range"}', 'a party over 20 is rejected');

-- Route snapshot
create temp table snapshot as select api.get_route_snapshot_v1(
  jsonb_build_object('routeId', tests.id(302))) as result;
grant select on snapshot to anon, authenticated;
select is(
  (select array_agg(key order by key) from snapshot, jsonb_object_keys(result -> 'data') key),
  array['accessNotes', 'availability', 'calculationVersion', 'destination', 'direction',
    'fareUpdatedAt', 'legs', 'offers', 'origin', 'parkingNotes', 'photos', 'placeId', 'placeName',
    'prices', 'revisionId', 'routeId', 'schemaVersion', 'seasonalityNotes', 'sourceLabel',
    'summary', 'syncedAt', 'variant', 'verifiedAt'],
  'a snapshot carries the listed fields only') from snapshot;
select is(result #> '{data,schemaVersion}', '1'::jsonb, 'a snapshot states its schema version')
  from snapshot;
select is(result #>> '{data,revisionId}', tests.id(201)::text,
  'a snapshot names the revision it was read from') from snapshot;
select is(result #> '{data,origin}',
  '{"name": "Test Terminal", "point": {"latitude": 0, "longitude": 0}}'::jsonb,
  'a snapshot carries its origin') from snapshot;
select is(
  (select string_agg((leg ->> 'sequence') || ':' || (leg ->> 'mode'), ', ' order by position)
   from snapshot, jsonb_array_elements(result #> '{data,legs}') with ordinality as t (leg, position)),
  '1:car, 2:walk', 'a snapshot lists every leg in order') from snapshot;
select is(result #> '{data,legs,0}', jsonb_build_object(
    'sequence', 1, 'mode', 'car', 'fromName', 'Test stop 1', 'toName', 'Test stop 2',
    'fromPoint', null, 'toPoint', null, 'signboard', null, 'meters', null,
    'travelMinutes', 18, 'waitMinutes', 0, 'effort', 1,
    'fare', '{"minCentavos": 0, "maxCentavos": 0, "basis": "vehicle", "coversPeople": null}'::jsonb,
    'operatingNotes', null, 'transferNotes', null),
  'a leg carries its details and explicit unknowns') from snapshot;
select is(
  (select string_agg(price ->> 'kind', ', ' order by position)
   from snapshot, jsonb_array_elements(result #> '{data,prices}') with ordinality as t (price, position)),
  'entrance, guide, fuel, toll, parking',
  'a snapshot carries place prices and its own route prices') from snapshot;
select is(
  (select string_agg(price ->> 'kind', ', ' order by position)
   from jsonb_array_elements(api.get_route_snapshot_v1(
     jsonb_build_object('routeId', tests.id(301))) #> '{data,prices}') with ordinality as t (price, position)),
  'entrance, guide', 'another route''s prices stay out of a snapshot');
select is(
  api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'partySize', 2,
    'unitsByCharge', jsonb_build_object('leg:' || tests.id(301) || ':2', 1)))
    #>> '{data,summary,cost,transport,totalMin}',
  '14000', 'a snapshot applies party size and chosen units');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'expectedRevisionId', tests.id(201)))),
  'true  ', 'a matching expected revision succeeds');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'expectedRevisionId', tests.id(202)))),
  'false CONFLICT ', 'a mismatched expected revision is a conflict');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object('routeId', tests.id(306)))),
  'false NOT_FOUND ', 'a never-published route is not found');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object('routeId', tests.id(303)))),
  'false NOT_FOUND ', 'a withdrawn route is not found');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object('routeId', tests.id(304)))),
  'false NOT_FOUND ', 'a removed route is not found');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'unitsByCharge', '{"price:00000000-0000-4000-8000-000000000405": 1}'::jsonb))),
  'false VALIDATION_FAILED {"unitsByCharge.price:00000000-0000-4000-8000-000000000405": "foreign"}',
  'units for another route''s charge are rejected');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'unitsByCharge', jsonb_build_object('leg:' || tests.id(301) || ':1', 2)))),
  'false VALIDATION_FAILED {"unitsByCharge.leg:00000000-0000-4000-8000-000000000301:1": "person_basis"}',
  'a per-person charge takes no unit count');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'unitsByCharge', jsonb_build_object('leg:' || tests.id(301) || ':2', 21)))),
  'false VALIDATION_FAILED {"unitsByCharge.leg:00000000-0000-4000-8000-000000000301:2": "range"}',
  'a unit count over 20 is rejected');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'unitsByCharge', '{"anything": 1}'::jsonb))),
  'false VALIDATION_FAILED {"unitsByCharge": "format"}', 'a unit key that names no charge is rejected');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'unitsByCharge', '{"required:entrance": 1}'::jsonb))),
  'false VALIDATION_FAILED {"unitsByCharge": "format"}', 'a missing charge takes no unit count');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'unitsByCharge', '[1]'::jsonb))),
  'false VALIDATION_FAILED {"unitsByCharge": "type"}', 'unit counts must be an object');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object('routeId', tests.id(301), 'unitsByCharge', (
    select jsonb_object_agg('price:' || gen_random_uuid(), 1) from generate_series(1, 61))))),
  'false VALIDATION_FAILED {"unitsByCharge": "length"}', 'more than 60 unit counts are rejected');
reset role;
update app.route_legs set fare_covers_people = 2
where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 2;
select tests.sign_out();
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'partySize', 5,
    'unitsByCharge', jsonb_build_object('leg:' || tests.id(301) || ':2', 2)))),
  'false VALIDATION_FAILED {"unitsByCharge.leg:00000000-0000-4000-8000-000000000301:2": "capacity"}',
  'fewer vehicles than the known capacity needs are rejected');
select is(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object(
    'routeId', tests.id(301), 'partySize', 5,
    'unitsByCharge', jsonb_build_object('leg:' || tests.id(301) || ':2', 3)))),
  'true  ', 'exactly enough vehicles for the party are accepted');
select ok(
  tests.error(api.get_route_snapshot_v1(jsonb_build_object('routeId', tests.id(301), 'unitsByCharge', (
    select jsonb_object_agg('price:' || gen_random_uuid(), 1) from generate_series(1, 60)))))
    like '%: "foreign"}',
  'sixty unit counts are within bounds and checked one by one');

-- Route statuses
create temp table statuses as select api.get_route_statuses_v1(jsonb_build_object('items',
  jsonb_build_array(
    jsonb_build_object('routeId', tests.id(301), 'revisionId', tests.id(201)),
    jsonb_build_object('routeId', tests.id(305), 'revisionId', tests.id(205)),
    jsonb_build_object('routeId', tests.id(304), 'revisionId', tests.id(205)),
    jsonb_build_object('routeId', tests.id(303), 'revisionId', tests.id(204)),
    jsonb_build_object('routeId', tests.id(306), 'revisionId', tests.id(203)),
    jsonb_build_object('routeId', tests.id(999), 'revisionId', tests.id(998))))) as result;
grant select on statuses to anon, authenticated;
select is(
  (select string_agg(item ->> 'status', ', ' order by position)
   from statuses, jsonb_array_elements(result #> '{data,items}') with ordinality as t (item, position)),
  'current, changed, removed, removed, unavailable, unavailable',
  'statuses tell current, changed, removed and unavailable apart') from statuses;
select is((result #> '{data,items,0}') - 'at', jsonb_build_object(
    'routeId', tests.id(301), 'status', 'current', 'currentRevisionId', tests.id(201),
    'availability', 'open', 'reason', null),
  'a current route reports its availability') from statuses;
select is(result #>> '{data,items,1,currentRevisionId}', tests.id(206)::text,
  'a changed route names the current revision') from statuses;
select is(result #>> '{data,items,2,reason}', 'removed', 'a dropped route says it was removed')
  from statuses;
select is(result #>> '{data,items,3,reason}', 'withdrawn',
  'a route of a withdrawn place says so') from statuses;
select ok((result #>> '{data,items,2,at}') is not null, 'a removal carries its time') from statuses;
select is(
  (result #> '{data,items,4}') - 'routeId', (result #> '{data,items,5}') - 'routeId',
  'a never-published route and an unknown one are indistinguishable') from statuses;
reset role;
insert into app.route_tombstones (route_id, place_id, last_published_revision_id, reason)
values (tests.id(305), tests.id(104), tests.id(205), 'removed');
select tests.sign_out();
select is(
  (api.get_route_statuses_v1(jsonb_build_object('items', jsonb_build_array(
    jsonb_build_object('routeId', tests.id(305), 'revisionId', tests.id(206)))))
    #> '{data,items,0}') - 'at',
  jsonb_build_object('routeId', tests.id(305), 'status', 'current', 'currentRevisionId', tests.id(206),
    'availability', 'unknown', 'reason', null),
  'a route that is published again is current, whatever an old removal says');
select is(tests.error(api.get_route_statuses_v1('{"items": []}')),
  'false VALIDATION_FAILED {"items": "length"}', 'at least one status item is required');
select is(
  tests.error(api.get_route_statuses_v1(jsonb_build_object('items', (
    select jsonb_agg(jsonb_build_object('routeId', gen_random_uuid(), 'revisionId', gen_random_uuid()))
    from generate_series(1, 51))))),
  'false VALIDATION_FAILED {"items": "length"}', 'more than 50 status items are rejected');
select is(
  tests.error(api.get_route_statuses_v1('{"items": [{"routeId": "x", "revisionId": "y"}]}')),
  'false VALIDATION_FAILED {"items.0.routeId": "format"}', 'status items are validated');
select is(tests.error(api.get_route_statuses_v1('{}')),
  'false VALIDATION_FAILED {"items": "required"}', 'status items are required');
select is(tests.error(api.get_route_statuses_v1('{"items": {}}')),
  'false VALIDATION_FAILED {"items": "type"}', 'status items must be a list');
select is(
  tests.error(api.get_route_statuses_v1('{"items": [{"routeId": "00000000-0000-4000-8000-000000000301"}]}')),
  'false VALIDATION_FAILED {"items.0.revisionId": "required"}', 'a status item names its saved revision');
select is(
  tests.error(api.get_route_statuses_v1('{"items": [{"routeId": "00000000-0000-4000-8000-000000000301", "revisionId": "00000000-0000-4000-8000-000000000201", "note": "x"}]}')),
  'false VALIDATION_FAILED {"items.0.note": "unknown"}', 'unknown fields in a status item are rejected');

-- Signed-in callers get the same public answer
reset role;
select tests.sign_in(1);
select is(tests.search('{"query": "falls"}'), 'Test Falls',
  'an owner searching sees the published name, not their draft');
select is(
  api.get_route_snapshot_v1(jsonb_build_object('routeId', tests.id(301))) #>> '{data,legs,0,mode}',
  'jeepney', 'an owner reading a snapshot gets the published legs, not their draft');
reset role;
select tests.sign_in(5, 'aal2');
select is(tests.search(), 'Test Falls, Test Shore', 'a moderator searching sees listed places only');
select is(tests.error(api.get_place_v1(jsonb_build_object('placeId', tests.id(102)))),
  'false NOT_FOUND ', 'a moderator cannot read a draft through the public page');

-- Envelope and budget
select tests.sign_out();
select ok(
  (api.search_places_v1('{}') #>> '{meta,requestId}') ~ '^[0-9a-f-]{36}$'
  and (api.search_places_v1('{}') #>> '{meta,serverTime}') ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$'
  and api.search_places_v1('{}') #> '{meta,replayed}' = 'false'::jsonb,
  'every answer carries a request ID, a UTC time and a replay flag');
reset role;
delete from private.rate_buckets;
select tests.sign_out();
do $$
begin
  perform api.search_places_v1('{}');
  perform api.get_place_v1('{}');
  perform api.get_route_snapshot_v1('{}');
  perform api.get_route_statuses_v1('{}');
end $$;
reset role;
select results_eq(
  $$ select action, request_count from private.rate_buckets order by 1 $$,
  $$ values ('public_read:day', 4), ('public_read:minute', 4) $$,
  'every public read, valid or not, is counted once per window');
select tests.sign_out();
select is(api.get_place_v1('{}') #>> '{error,message}', 'The request is not valid.',
  'an error carries a plain message');
reset role;
update private.rate_buckets set request_count = 600 where action = 'public_read:minute';
select tests.sign_out();
select is(tests.error(api.search_places_v1('{}')), 'false RATE_LIMITED ',
  'the shared minute budget stops further reads');
select ok(
  (api.get_place_v1(jsonb_build_object('placeId', tests.id(101))) #>> '{error,retryAfterSeconds}')::integer
    between 1 and 60,
  'a limited caller is told when to retry');
reset role;
update private.rate_buckets set request_count = 0 where action = 'public_read:minute';
update private.rate_buckets set request_count = 10000 where action = 'public_read:day';
select tests.sign_out();
select is(tests.error(api.get_route_statuses_v1('{"items": []}')), 'false RATE_LIMITED ',
  'the shared daily budget stops further reads');
select throws_ok($$ select private.take('global', 'public_read', 'minute', 600) $$, '42501', null,
  'a caller cannot spend an arbitrary counter');

select * from finish();
rollback;
