-- B03 integrity: the row and cross-row rules hold even for a privileged writer.
begin;
\ir fixtures.psql
select plan(36);

select tests.make_users();
select tests.make_listings();

-- Publication pointer
select throws_ok(
  $$ update app.places set published_revision_id = tests.id(203) where id = tests.id(102) $$,
  '23514', null, 'an unpublished place cannot carry a publication pointer');
select throws_ok(
  $$ update app.places set published_revision_id = null where id = tests.id(101) $$,
  '23514', null, 'a listed place cannot lose its publication pointer');
select throws_ok(
  $$ update app.places set published_revision_id = tests.id(204) where id = tests.id(101) $$,
  '23503', null, 'the pointer cannot name another place''s revision');
select throws_ok(
  $$ update app.places set status = 'archived' where id = tests.id(102) $$,
  '23514', null, 'an unknown place status is rejected');

-- Revisions and routes
select throws_ok(
  $$ select tests.make_revision(290, 101, 1, 'Copy', 'cafe', 'TEST-TOWN', 0, 0) $$,
  '23505', null, 'a revision number is unique within its place');
select throws_ok(
  $$ update app.place_revisions set category = 'museum' where id = tests.id(203) $$,
  '23514', null, 'an unknown category is rejected');
select throws_ok(
  $$ update app.place_revisions set name = repeat('n', 161) where id = tests.id(203) $$,
  '23514', null, 'a name longer than 160 characters is rejected');
select throws_ok(
  $$ select tests.make_route_version(203, 301, 102) $$,
  '23503', null, 'a route version cannot use another place''s route');
select throws_ok(
  $$ select tests.make_route_version(201, 306, 102) $$,
  '23503', null, 'a route version cannot join another place''s revision');

-- Legs
select throws_ok(
  $$ select tests.make_leg(203, 306, 0, 'walk', 1, 0, 1, 0, 'person') $$,
  '23514', null, 'a leg sequence starts at 1');
select throws_ok(
  $$ select tests.make_leg(203, 301, 1, 'walk', 1, 0, 1, 0, 'person') $$,
  '23503', null, 'a leg needs its exact route version');
select throws_ok(
  $$ select tests.make_leg(203, 306, 2, 'teleport', 1, 0, 1, 0, 'person') $$,
  '23514', null, 'an unknown mode is rejected');
select throws_ok(
  $$ select tests.make_leg(203, 306, 2, 'walk', 1, 0, 6, 0, 'person') $$,
  '23514', null, 'effort stays within 1 to 5');
select throws_ok(
  $$ select tests.make_leg(203, 306, 2, 'walk', 1441, 0, 1, 0, 'person') $$,
  '23514', null, 'travel time stays within a day');

-- Money
select throws_ok(
  $$ update app.route_legs set fare_max_centavos = null where revision_id = tests.id(201) and sequence = 1 $$,
  '23514', null, 'a fare needs both bounds or neither');
select throws_ok(
  $$ update app.route_legs set fare_min_centavos = 3000 where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 1 $$,
  '23514', null, 'a fare minimum cannot exceed its maximum');
select throws_ok(
  $$ update app.route_legs set fare_min_centavos = -1 where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 1 $$,
  '23514', null, 'a fare cannot be negative');
select throws_ok(
  $$ update app.route_legs set fare_basis = null where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 1 $$,
  '23514', null, 'a known fare names what it is charged per');
select throws_ok(
  $$ update app.route_legs set fare_basis = 'item' where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 1 $$,
  '23514', null, 'a leg fare cannot be charged per item');
select lives_ok(
  $$ update app.route_legs set fare_min_centavos = 0, fare_max_centavos = 0 where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 1 $$,
  'zero is a valid, explicitly free fare');
select throws_ok(
  $$ update app.prices set amount_min_centavos = 1 where id = tests.id(403) $$,
  '23514', null, 'a price needs both bounds or neither');
select throws_ok(
  $$ update app.route_legs set fare_max_centavos = 2000000001 where revision_id = tests.id(201) and route_id = tests.id(301) and sequence = 1 $$,
  '23514', null, 'a fare cannot exceed 2,000,000,000 centavos');
select throws_ok(
  $$ update app.prices set amount_max_centavos = 2000000001 where id = tests.id(401) $$,
  '23514', null, 'a price cannot exceed 2,000,000,000 centavos');
select throws_ok(
  $$ insert into app.offers (revision_id, title, amount_min_centavos, amount_max_centavos, basis)
     values (tests.id(201), 'Too dear', 0, 2000000001, 'person') $$,
  '23514', null, 'an offer cannot exceed 2,000,000,000 centavos');

-- Price scope
select throws_ok(
  $$ update app.prices set route_id = null where id = tests.id(405) $$,
  '23514', null, 'parking belongs to a route');
select throws_ok(
  $$ update app.prices set route_id = tests.id(302) where id = tests.id(401) $$,
  '23514', null, 'an entrance fee belongs to the place');
select throws_ok(
  $$ update app.prices set route_id = tests.id(305) where id = tests.id(405) $$,
  '23503', null, 'a route price needs a route in the same revision');

-- Offers, photos and tombstones
select throws_ok(
  $$ update app.offers set valid_from = '2026-02-01', valid_until = '2026-01-01' where id = tests.id(501) $$,
  '23514', null, 'an offer cannot end before it starts');
insert into private.media_assets (id, place_id) values (tests.id(701), tests.id(101)), (tests.id(702), tests.id(102));
insert into app.photos (place_id, revision_id, asset_id, display_order)
values (tests.id(101), tests.id(202), tests.id(701), 1);
select throws_ok(
  $$ insert into app.photos (place_id, revision_id, asset_id, display_order) values (tests.id(101), tests.id(202), tests.id(701), 1) $$,
  '23505', null, 'two photos cannot share a display position');
select throws_ok(
  $$ insert into app.photos (place_id, revision_id, asset_id, display_order) values (tests.id(101), tests.id(202), tests.id(702), 2) $$,
  '23503', null, 'a photo cannot use another place''s asset');
select throws_ok(
  $$ insert into app.route_tombstones (route_id, place_id, last_published_revision_id, reason) values (tests.id(306), tests.id(102), tests.id(201), 'removed') $$,
  '23503', null, 'a tombstone needs a revision that carried the route');

-- Review state
select throws_ok(
  $$ select tests.make_revision(291, 101, 3, 'Second draft', 'cafe', 'TEST-TOWN', 0, 0);
     insert into private.revision_workflows (revision_id, place_id, status) values (tests.id(291), tests.id(101), 'submitted') $$,
  '23505', null, 'a place has one open revision at a time');
select throws_ok(
  $$ update private.revision_workflows set base_revision_id = tests.id(204) where revision_id = tests.id(202) $$,
  '23503', null, 'a draft cannot be based on another place''s revision');
select throws_ok(
  $$ update private.revision_workflows set edit_version = 0 where revision_id = tests.id(202) $$,
  '23514', null, 'an edit version is positive');
select throws_ok(
  $$ insert into private.moderation_notes (body, revision_id, claim_id) values ('Two targets', tests.id(202), tests.id(601)) $$,
  '23514', null, 'a moderation note has exactly one target');
select throws_ok(
  $$ insert into private.reports (place_id, route_id, kind, description) values (tests.id(101), tests.id(305), 'fare', 'Wrong place') $$,
  '23503', null, 'a report cannot name another place''s route');

select * from finish();
rollback;
