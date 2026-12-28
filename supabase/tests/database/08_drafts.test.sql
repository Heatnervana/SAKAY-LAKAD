-- B02, B05, B06 and B07 for online drafts: reading, opening, saving, discarding
-- and submitting a listing revision. A save replaces the whole draft or
-- nothing, and only a manager of the place can touch it.
-- See docs/backend/write-contracts.md and docs/backend/validation.md.
begin;
\ir fixtures.psql
select plan(422);

select tests.make_users();
select tests.make_listings();
delete from private.rate_buckets;

-- Reading a draft ---------------------------------------------------------------

select tests.sign_out();
select throws_ok(
  format($$ select api.get_draft_v1('{"revisionId": "%s"}') $$, tests.id(202)),
  '42501', null, 'a visitor cannot call the draft read at all');

reset role;
select tests.sign_in(1);
select is(
  api.get_draft_v1(jsonb_build_object('revisionId', tests.id(202))) -> 'data',
  jsonb_build_object(
    'placeId', tests.id(101), 'revisionId', tests.id(202), 'status', 'draft', 'editVersion', 1,
    'baseRevisionId', tests.id(201), 'publishedRevisionId', tests.id(201),
    'ownerFeedback', null, 'submittedAt', null, 'reviewedAt', null,
    'content', jsonb_build_object(
      'place', jsonb_build_object(
        'name', 'Test Falls edited', 'category', 'waterfall', 'kind', 'public_attraction',
        'description', 'A synthetic listing used only by the database tests.',
        'area', jsonb_build_object(
          'provinceCode', 'TEST-PROV', 'provinceName', 'Test Province',
          'municipalityCode', 'TEST-TOWN', 'municipalityName', 'Test Town',
          'barangayCode', 'TEST-BRGY-1', 'barangayName', 'Barangay Test Uno'),
        'location', '{"latitude": 0.01, "longitude": 0.01}'::jsonb,
        'hours', null, 'contact', null, 'sourceLabel', 'Synthetic test fixture'),
      'routes', jsonb_build_array(jsonb_build_object(
        'routeId', tests.id(301), 'direction', 'to_place', 'variant', 'commute',
        'origin', '{"name": "Test Terminal", "point": {"latitude": 0, "longitude": 0}}'::jsonb,
        'destination',
          '{"name": "Test destination", "point": {"latitude": 0.01, "longitude": 0.01}}'::jsonb,
        'sourceLabel', 'Synthetic test fixture', 'verifiedAt', null, 'fareUpdatedAt', null,
        'availability', 'unknown', 'accessNotes', null, 'seasonalityNotes', null,
        'parkingNotes', null,
        'legs', '[{"mode": "bus", "fromName": "Test stop 1", "toName": "Test stop 2",
          "fromPoint": null, "toPoint": null, "signboard": null, "meters": null,
          "travelMinutes": 40, "waitMinutes": null, "effort": 1,
          "fare": {"minCentavos": null, "maxCentavos": null, "basis": null, "coversPeople": null},
          "operatingNotes": null, "transferNotes": null}]'::jsonb)),
      'prices', jsonb_build_array(jsonb_build_object(
        'priceId', tests.id(406), 'routeId', null, 'kind', 'entrance', 'label', 'Entrance',
        'amountMinCentavos', 3500, 'amountMaxCentavos', 3500, 'basis', 'person',
        'coversPeople', null, 'optional', false, 'unitLabel', null, 'notes', null)),
      'offers', jsonb_build_array(jsonb_build_object(
        'offerId', tests.id(502), 'title', 'Draft offer', 'description', null,
        'inclusions', null, 'exclusions', null, 'amountMinCentavos', null,
        'amountMaxCentavos', null, 'basis', null, 'coversPeople', null,
        'validFrom', null, 'validUntil', null, 'terms', null)),
      'photos', '[]'::jsonb)),
  'an owner reads the whole draft of their place, with unknowns as nulls');
select is(
  (select string_agg(tests.n((route ->> 'routeId')::uuid)::text || ':'
      || jsonb_array_length(route -> 'legs'), ' ' order by position)
    from jsonb_array_elements(
      api.get_draft_v1(jsonb_build_object('revisionId', tests.id(201))) #> '{data,content,routes}')
      with ordinality as r (route, position)),
  '301:3 302:2', 'a manager also reads a published revision, the commute before the drive');
select is(
  (api.get_draft_v1(jsonb_build_object('revisionId', tests.id(201))) -> 'data') - 'content',
  jsonb_build_object(
    'placeId', tests.id(101), 'revisionId', tests.id(201), 'status', 'published',
    'editVersion', 1, 'baseRevisionId', null, 'publishedRevisionId', tests.id(201),
    'ownerFeedback', null, 'submittedAt', null, 'reviewedAt', null),
  'and sees that it is the published one, which had no base');
select is(
  (select string_agg(leg ->> 'mode', ' ' order by position)
    from jsonb_array_elements(
      api.get_draft_v1(jsonb_build_object('revisionId', tests.id(201))) #> '{data,content,routes,0,legs}')
      with ordinality as l (leg, position)),
  'jeepney tricycle walk', 'legs come in travel order');

reset role;
select tests.sign_in(7);
select is(
  api.get_draft_v1(jsonb_build_object('revisionId', tests.id(202))) #>> '{data,content,place,name}',
  'Test Falls edited', 'a tourism desk member reads it too');

reset role;
select tests.sign_in(2);
select is(
  (api.get_draft_v1(jsonb_build_object('revisionId', tests.id(203))) -> 'data') - 'content',
  jsonb_build_object(
    'placeId', tests.id(102), 'revisionId', tests.id(203), 'status', 'draft', 'editVersion', 1,
    'baseRevisionId', null, 'publishedRevisionId', null,
    'ownerFeedback', null, 'submittedAt', null, 'reviewedAt', null),
  'the creator of a new place reads its first draft, which has no base');
select is(
  tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(202)))),
  'false NOT_FOUND ', 'but not the draft of a place they do not manage');

reset role;
select tests.sign_in(3);
select is(
  tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(203)))),
  'false NOT_FOUND ', 'an unrelated member cannot read a draft');
select is(
  tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(201)))),
  'false NOT_FOUND ', 'nor a published revision through this operation');

reset role;
select tests.sign_in(4);
select is(
  tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(202)))),
  'false NOT_FOUND ', 'a revoked member cannot read the draft');

reset role;
select tests.sign_in(5, 'aal2');
select is(
  api.get_draft_v1(jsonb_build_object('revisionId', tests.id(203))) #>> '{data,content,place,name}',
  'Test Kapihan', 'a moderator with a second factor reads any draft');
reset role;
select tests.sign_in(5);
select is(
  tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(203)))),
  'false NOT_FOUND ', 'and without the second factor reads none');

reset role;
select tests.sign_in(1);
select is(tests.error(api.get_draft_v1('{}')),
  'false VALIDATION_FAILED {"revisionId": "required"}', 'a draft read names its revision');
select is(tests.error(api.get_draft_v1('{"revisionId": "202"}')),
  'false VALIDATION_FAILED {"revisionId": "format"}', 'by a full ID');
select is(
  tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(202), 'placeId', 1))),
  'false VALIDATION_FAILED {"placeId": "unknown"}', 'and takes no other field');
select is(tests.error(api.get_draft_v1('"202"')), 'false BAD_REQUEST ',
  'a draft read needs a JSON object');
select is(
  tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(299)))),
  'false NOT_FOUND ', 'a revision that does not exist is not found');

-- Saving a draft ----------------------------------------------------------------

reset role;
create sequence tests.keys start 100;
grant usage on sequence tests.keys to authenticated;
-- A long run of saves would spend the command budget. Tests of other rules refill it.
create function tests.refill() returns void language sql security definer as $$
  delete from private.rate_buckets where action like 'command:%'
$$;
create function tests.version(revision integer) returns integer language sql security definer as $$
  select edit_version from private.revision_workflows where revision_id = tests.id(revision)
$$;
-- A moment as a command writes it, shifted from now.
create function tests.at(shift interval) returns jsonb language sql as $$
  select to_jsonb(to_char((now() + shift) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
$$;
-- A complete listing for the draft of place 102: one commute of two legs, one
-- fee and one offer.
create function tests.content() returns jsonb language sql as $$
  select jsonb_build_object(
    'place', jsonb_build_object(
      'name', 'Demo Kapihan', 'category', 'cafe', 'kind', 'business',
      'description', 'A synthetic cafe used only by the database tests.',
      'area', jsonb_build_object(
        'provinceCode', 'TEST-PROV', 'provinceName', 'Test Province',
        'municipalityCode', 'TEST-TOWN', 'municipalityName', 'Test Town',
        'barangayCode', null, 'barangayName', null),
      'location', '{"latitude": 0.02, "longitude": 0.03}'::jsonb,
      'hours', null, 'contact', null, 'sourceLabel', 'Owner'),
    'routes', jsonb_build_array(jsonb_build_object(
      'routeId', tests.id(306), 'direction', 'to_place', 'variant', 'commute',
      'origin', '{"name": "Test Terminal", "point": {"latitude": 0, "longitude": 0}}'::jsonb,
      'destination',
        '{"name": "Demo Kapihan", "point": {"latitude": 0.02, "longitude": 0.03}}'::jsonb,
      'sourceLabel', 'Owner', 'verifiedAt', null, 'fareUpdatedAt', null,
      'availability', 'open', 'accessNotes', null, 'seasonalityNotes', null,
      'parkingNotes', null,
      'legs', '[
        {"mode": "jeepney", "fromName": "Test Terminal", "toName": "Test Plaza",
          "fromPoint": null, "toPoint": null, "signboard": "PLAZA", "meters": null,
          "travelMinutes": 12, "waitMinutes": 5, "effort": 1,
          "fare": {"minCentavos": 1500, "maxCentavos": 2000, "basis": "person",
            "coversPeople": null},
          "operatingNotes": null, "transferNotes": null},
        {"mode": "walk", "fromName": "Test Plaza", "toName": "Demo Kapihan",
          "fromPoint": null, "toPoint": null, "signboard": null, "meters": 150,
          "travelMinutes": 3, "waitMinutes": 0, "effort": 1,
          "fare": {"minCentavos": null, "maxCentavos": null, "basis": null,
            "coversPeople": null},
          "operatingNotes": null, "transferNotes": null}]'::jsonb)),
    'prices', jsonb_build_array(jsonb_build_object(
      'priceId', tests.id(451), 'routeId', null, 'kind', 'entrance', 'label', 'Entrance',
      'amountMinCentavos', 0, 'amountMaxCentavos', 0, 'basis', 'person',
      'coversPeople', null, 'optional', false, 'unitLabel', null, 'notes', null)),
    'offers', jsonb_build_array(jsonb_build_object(
      'offerId', tests.id(551), 'title', 'Merienda set', 'description', null,
      'inclusions', null, 'exclusions', null, 'amountMinCentavos', null,
      'amountMaxCentavos', null, 'basis', null, 'coversPeople', null,
      'validFrom', null, 'validUntil', null, 'terms', null)),
    'photos', '[]'::jsonb)
$$;
-- Save a draft at the version it now has, under the next unused key.
create function tests.save(
  revision integer, content jsonb, version integer default null, key integer default null
) returns jsonb language sql as $$
  select api.save_draft_v1(tests.cmd(coalesce(key, nextval('tests.keys')::integer),
    jsonb_build_object(
      'revisionId', tests.id(revision),
      'expectedEditVersion', coalesce(version, tests.version(revision)),
      'content', content)))
$$;
-- Save draft 203 with one part of the listing changed, or with one part left
-- out, and report the answer as "ok code fieldErrors".
create function tests.try(path text[], value jsonb) returns text language sql as $$
  select tests.refill();
  select tests.error(tests.save(203, jsonb_set(tests.content(), path, value, true)))
$$;
create function tests.try_without(path text[]) returns text language sql as $$
  select tests.refill();
  select tests.error(tests.save(203, tests.content() #- path))
$$;
-- The listing a draft now holds.
create function tests.stored(revision integer) returns jsonb language sql as $$
  select api.get_draft_v1(jsonb_build_object('revisionId', tests.id(revision)))
    #> '{data,content}'
$$;
-- Who sent a command, as the audit trail has it.
create function tests.sender(key integer) returns integer language sql security definer as $$
  select distinct tests.n(actor_id) from private.audit_events
  where correlation_id = tests.id(9000 + key)
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Assets for the photo rules: two of place 102 and one of place 101.
insert into private.media_assets (id, place_id, state, rights_confirmed) values
  (tests.id(701), tests.id(102), 'ready', true),
  (tests.id(702), tests.id(102), 'reserved', false),
  (tests.id(703), tests.id(101), 'ready', true);

-- Who may save.
select tests.sign_out();
select throws_ok($$ select tests.save(203, tests.content(), 1, 1) $$, '42501', null,
  'a visitor cannot call the save at all');
reset role;
select tests.sign_in(8);
select is(tests.error(tests.save(203, tests.content())),
  'false FORBIDDEN {"email": "unconfirmed"}', 'saving needs a confirmed email');
reset role;
select tests.sign_in(3);
select is(tests.error(tests.save(203, tests.content())), 'false NOT_FOUND ',
  'an unrelated member cannot save the draft');
reset role;
select tests.sign_in(4);
select is(tests.error(tests.save(202, tests.content())), 'false NOT_FOUND ',
  'nor can a revoked member');
reset role;
select tests.sign_in(5, 'aal2');
select is(tests.error(tests.save(203, tests.content())), 'false NOT_FOUND ',
  'a moderator reviews a draft but does not edit it');

-- The request around the listing.
reset role;
select tests.sign_in(2);
select is(tests.error(tests.save(299, tests.content(), 1)), 'false NOT_FOUND ',
  'a draft that does not exist is not found');
select is(
  tests.error(api.save_draft_v1(tests.cmd(2, jsonb_build_object('revisionId', tests.id(203),
    'expectedEditVersion', 1, 'content', tests.content(), 'force', true)))),
  'false VALIDATION_FAILED {"force": "unknown"}', 'a save takes no field outside its contract');
select is(
  tests.error(api.save_draft_v1(tests.cmd(3, jsonb_build_object(
    'expectedEditVersion', 1, 'content', tests.content())))),
  'false VALIDATION_FAILED {"revisionId": "required"}', 'a save names its draft');
select is(
  tests.error(api.save_draft_v1(tests.cmd(4, jsonb_build_object('revisionId', '203',
    'expectedEditVersion', 1, 'content', tests.content())))),
  'false VALIDATION_FAILED {"revisionId": "format"}', 'by a full ID');
select is(
  tests.error(api.save_draft_v1(tests.cmd(5, jsonb_build_object(
    'revisionId', tests.id(203), 'content', tests.content())))),
  'false VALIDATION_FAILED {"expectedEditVersion": "required"}',
  'and the version it was read at');
select is(
  tests.error(api.save_draft_v1(tests.cmd(6, jsonb_build_object('revisionId', tests.id(203),
    'expectedEditVersion', '1', 'content', tests.content())))),
  'false VALIDATION_FAILED {"expectedEditVersion": "type"}', 'as a number');
select is(tests.error(tests.save(203, tests.content(), 0)),
  'false VALIDATION_FAILED {"expectedEditVersion": "range"}', 'from one up');
select is(
  tests.error(api.save_draft_v1(tests.cmd(7, jsonb_build_object(
    'revisionId', tests.id(203), 'expectedEditVersion', 1)))),
  'false VALIDATION_FAILED {"content": "required"}', 'a save carries the listing');
select is(tests.error(tests.save(203, '[]')),
  'false VALIDATION_FAILED {"content": "type"}', 'as an object');
select is(tests.error(tests.save(203, 'null')),
  'false VALIDATION_FAILED {"content": "type"}', 'and not as a null');
select is(
  tests.try('{place,description}', to_jsonb(repeat('d', 530000))), 'false TOO_LARGE ',
  'a body over 512 KiB is refused before it is read');
select is(tests.version(203), 1, 'none of those refusals changed the draft');

-- Saving, reading back, replaying and the version check.
select tests.save(203, tests.content(), 1, 10) as saved \gset
select is(
  :'saved'::jsonb -> 'data',
  jsonb_build_object('placeId', tests.id(102), 'revisionId', tests.id(203), 'editVersion', 2),
  'a save answers with the new version');
select is(:'saved'::jsonb #> '{meta,replayed}', 'false'::jsonb, 'and is not a replay');
select is(tests.stored(203), tests.content(), 'the draft reads back exactly as saved');
select is(tests.audit(10), 'draft.save revision draft>draft', 'the save is on the audit trail');
select is(tests.sender(10), 2, 'under the member who sent it');

select tests.save(203, tests.content(), 1, 10) as again \gset
select is(:'again'::jsonb -> 'data', :'saved'::jsonb -> 'data',
  'the same save sent again returns the first answer');
select is(:'again'::jsonb #> '{meta,replayed}', 'true'::jsonb, 'and says it is a replay');
select is(tests.version(203), 2, 'without saving twice');
select is(
  tests.error(tests.save(203, jsonb_set(tests.content(), '{place,name}', '"Other"'), 1, 10)),
  'false KEY_REUSE ', 'a key cannot carry a different save');
select is(
  tests.error(tests.save(203, jsonb_set(tests.content(), '{place,name}', '"Late edit"'), 1)),
  'false CONFLICT {"expectedEditVersion": "stale"}', 'a save from an older version is refused');
select is(tests.stored(203) #>> '{place,name}', 'Demo Kapihan', 'and changes nothing');
select is(
  tests.save(203, jsonb_set(tests.content(), '{place,name}', '"Demo Kapihan 2"'), 2)
    #> '{data,editVersion}', '3'::jsonb, 'each save moves the version up by one');
select is(tests.stored(203) #>> '{place,name}', 'Demo Kapihan 2', 'and replaces what was there');

-- Only a draft can be saved.
reset role;
update private.revision_workflows set status = 'submitted', submitted_at = now()
where revision_id = tests.id(203);
select tests.sign_in(2);
select is(tests.error(tests.save(203, tests.content())),
  'false CONFLICT {"revisionId": "not_draft"}', 'a submitted revision is frozen');
reset role;
update private.revision_workflows set status = 'draft', submitted_at = null
where revision_id = tests.id(203);
select tests.sign_in(1);
select is(tests.error(tests.save(201, tests.content())),
  'false CONFLICT {"revisionId": "not_draft"}', 'and so is a published one');

-- Any manager of the place may save its draft.
reset role;
select tests.sign_in(7);
select jsonb_set(tests.stored(202), '{place,name}', '"Test Falls by the desk"') as desk \gset
select is(
  tests.save(202, :'desk'::jsonb, 1, 11) #> '{data,editVersion}', '2'::jsonb,
  'a tourism desk member saves the draft an owner opened');
select is(tests.sender(11), 7, 'and the audit trail names the desk member');
reset role;
update private.place_members set revoked_at = now()
where place_id = tests.id(101) and user_id = tests.id(7);
select tests.sign_in(7);
select is(tests.error(tests.save(202, :'desk'::jsonb, 1, 11)), 'false NOT_FOUND ',
  'a replay is refused once the sender has lost the place');
reset role;
update private.place_members set revoked_at = null
where place_id = tests.id(101) and user_id = tests.id(7);

-- The listing: its parts.
select tests.sign_in(2);
select is(tests.try('{extra}', '1'),
  'false VALIDATION_FAILED {"content.extra": "unknown"}', 'a listing has no unknown part');
select is(tests.try_without('{photos}'),
  'false VALIDATION_FAILED {"content.photos": "required"}', 'and sends every part');
select tests.refill();
select jsonb_build_object(
  'place', '{"name": null, "category": null, "kind": null, "description": null,
    "area": {"provinceCode": null, "provinceName": null, "municipalityCode": null,
      "municipalityName": null, "barangayCode": null, "barangayName": null},
    "location": null, "hours": null, "contact": null, "sourceLabel": null}'::jsonb,
  'routes', jsonb_build_array(jsonb_build_object(
    'routeId', tests.id(306), 'direction', 'to_place', 'variant', 'commute',
    'origin', '{"name": null, "point": null}'::jsonb,
    'destination', '{"name": null, "point": null}'::jsonb,
    'sourceLabel', null, 'verifiedAt', null, 'fareUpdatedAt', null, 'availability', 'unknown',
    'accessNotes', null, 'seasonalityNotes', null, 'parkingNotes', null,
    'legs', '[{"mode": "other", "fromName": null, "toName": null, "fromPoint": null,
      "toPoint": null, "signboard": null, "meters": null, "travelMinutes": null,
      "waitMinutes": null, "effort": null,
      "fare": {"minCentavos": null, "maxCentavos": null, "basis": null, "coversPeople": null},
      "operatingNotes": null, "transferNotes": null}]'::jsonb)),
  'prices', jsonb_build_array(jsonb_build_object(
    'priceId', tests.id(451), 'routeId', null, 'kind', 'other', 'label', 'Fee',
    'amountMinCentavos', null, 'amountMaxCentavos', null, 'basis', null, 'coversPeople', null,
    'optional', true, 'unitLabel', null, 'notes', null)),
  'offers', jsonb_build_array(jsonb_build_object(
    'offerId', tests.id(551), 'title', 'Offer', 'description', null, 'inclusions', null,
    'exclusions', null, 'amountMinCentavos', null, 'amountMaxCentavos', null, 'basis', null,
    'coversPeople', null, 'validFrom', null, 'validUntil', null, 'terms', null)),
  'photos', '[]'::jsonb) as bare \gset
select is(
  tests.error(tests.save(203, jsonb_set(jsonb_set(:'bare'::jsonb,
    '{place,name}', '"   "'), '{place,description}', to_jsonb(E' \n\t '::text)))),
  'true  ', 'a draft may leave unknown everything but what gives a row its identity');
select is(tests.stored(203), :'bare'::jsonb, 'and blank text is stored as unknown');

-- The place.
select is(tests.try('{place}', 'null'),
  'false VALIDATION_FAILED {"content.place": "type"}', 'the place is an object');
select is(tests.try('{place,nickname}', '"x"'),
  'false VALIDATION_FAILED {"content.place.nickname": "unknown"}', 'with no unknown field');
select is(tests.try_without('{place,kind}'),
  'false VALIDATION_FAILED {"content.place.kind": "required"}',
  'and every field sent, even when it is null');
select is(tests.try('{place,name}', to_jsonb(repeat('n', 161))),
  'false VALIDATION_FAILED {"content.place.name": "length"}',
  'a place name has at most 160 characters');
select is(tests.try('{place,name}', '"Two\nlines"'),
  'false VALIDATION_FAILED {"content.place.name": "format"}', 'on one line');
select is(tests.try('{place,name}', '7'),
  'false VALIDATION_FAILED {"content.place.name": "type"}', 'as text');
select is(tests.try('{place,category}', '"museum"'),
  'false VALIDATION_FAILED {"content.place.category": "enum"}', 'a category is one of the set');
select is(tests.try('{place,kind}', '"chain"'),
  'false VALIDATION_FAILED {"content.place.kind": "enum"}', 'and so is a kind');
select is(tests.try('{place,description}', to_jsonb(repeat('d', 5001))),
  'false VALIDATION_FAILED {"content.place.description": "length"}',
  'a description has at most 5,000 characters');
select is(tests.try('{place,description}', '"bell\u0007"'),
  'false VALIDATION_FAILED {"content.place.description": "format"}',
  'and no control characters');
select is(tests.try('{place,sourceLabel}', to_jsonb(repeat('s', 161))),
  'false VALIDATION_FAILED {"content.place.sourceLabel": "length"}', 'a source label is short');
select is(
  tests.try('{place}', (tests.content() -> 'place') || jsonb_build_object(
    'name', repeat('n', 160), 'description', repeat('d', 5000),
    'sourceLabel', repeat('s', 160),
    'area', jsonb_build_object(
      'provinceCode', repeat('c', 32), 'provinceName', repeat('n', 160),
      'municipalityCode', repeat('c', 32), 'municipalityName', repeat('n', 160),
      'barangayCode', repeat('c', 32), 'barangayName', repeat('n', 160)))),
  'true  ', 'a place may sit at every one of those limits');
select is(tests.try('{place,contact}', '{"phone": "0917 000 0000"}'),
  'false VALIDATION_FAILED {"content.place.contact": "unavailable"}',
  'public contact details are not accepted until their consent step exists');

select is(tests.try('{place,area}', '"Test Town"'),
  'false VALIDATION_FAILED {"content.place.area": "type"}', 'the area is an object');
select is(tests.try_without('{place,area,barangayName}'),
  'false VALIDATION_FAILED {"content.place.area.barangayName": "required"}',
  'with every field sent');
select is(tests.try('{place,area,region}', '"x"'),
  'false VALIDATION_FAILED {"content.place.area.region": "unknown"}', 'and none unknown');
select is(
  (select string_agg(tests.try(array['place', 'area', field], to_jsonb(repeat('c', 33))), ' | '
      order by field)
    from unnest(array['provinceCode', 'municipalityCode', 'barangayCode']) field),
  'false VALIDATION_FAILED {"content.place.area.barangayCode": "length"} | '
    || 'false VALIDATION_FAILED {"content.place.area.municipalityCode": "length"} | '
    || 'false VALIDATION_FAILED {"content.place.area.provinceCode": "length"}',
  'an area code has at most 32 characters');
select is(
  (select string_agg(tests.try(array['place', 'area', field], to_jsonb(repeat('n', 161))), ' | '
      order by field)
    from unnest(array['provinceName', 'municipalityName', 'barangayName']) field),
  'false VALIDATION_FAILED {"content.place.area.barangayName": "length"} | '
    || 'false VALIDATION_FAILED {"content.place.area.municipalityName": "length"} | '
    || 'false VALIDATION_FAILED {"content.place.area.provinceName": "length"}',
  'and an area name at most 160');

select is(tests.try('{place,location}', '"0.02,0.03"'),
  'false VALIDATION_FAILED {"content.place.location": "type"}', 'a location is an object');
select is(tests.try('{place,location}', '{"latitude": 0.02}'),
  'false VALIDATION_FAILED {"content.place.location.longitude": "required"}',
  'with both coordinates');
select is(tests.try('{place,location,latitude}', '91'),
  'false VALIDATION_FAILED {"content.place.location.latitude": "range"}', 'on the globe');
select is(tests.try('{place,location,longitude}', '"0.03"'),
  'false VALIDATION_FAILED {"content.place.location.longitude": "type"}', 'as numbers');
select is(tests.try('{place,location,altitude}', '5'),
  'false VALIDATION_FAILED {"content.place.location.altitude": "unknown"}',
  'and nothing else');

-- Opening hours.
reset role;
-- A week with one day's entry repeated, and optionally a different last day.
create function tests.week(day jsonb, last jsonb default null) returns jsonb language sql as $$
  select jsonb_build_object('timezone', 'Asia/Manila', 'days', (
    select jsonb_agg(case when n = 7 and last is not null then last else day end order by n)
    from generate_series(1, 7) n))
$$;
create function tests.copies(item jsonb, n integer) returns jsonb language sql as $$
  select jsonb_agg(item) from generate_series(1, n)
$$;
grant execute on all functions in schema tests to anon, authenticated;
\set open '{"closed": false, "intervals": [{"opens": 480, "closes": 1020}]}'
select tests.sign_in(2);

select is(tests.try('{place,hours}', '"9 to 5"'),
  'false VALIDATION_FAILED {"content.place.hours": "type"}', 'opening hours are an object');
select is(tests.try('{place,hours}', '{"timezone": "Asia/Manila"}'),
  'false VALIDATION_FAILED {"content.place.hours.days": "required"}',
  'with a time zone and the days');
select is(tests.try('{place,hours}', tests.week(:'open') || '{"timezone": "UTC"}'),
  'false VALIDATION_FAILED {"content.place.hours.timezone": "enum"}', 'in Manila time');
select is(tests.try('{place,hours}', tests.week(:'open') || '{"days": "daily"}'),
  'false VALIDATION_FAILED {"content.place.hours.days": "type"}', 'the days are a list');
select is(
  tests.try('{place,hours}', jsonb_set(tests.week(:'open'), '{days}',
    (tests.week(:'open') -> 'days') - 0)),
  'false VALIDATION_FAILED {"content.place.hours.days": "length"}', 'of seven, not six');
select is(
  tests.try('{place,hours}', jsonb_set(tests.week(:'open'), '{days}',
    (tests.week(:'open') -> 'days') || :'open'::jsonb)),
  'false VALIDATION_FAILED {"content.place.hours.days": "length"}', 'and not eight');
select is(tests.try('{place,hours}', tests.week(:'open', '{"closed": false}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals": "required"}',
  'a day says whether it is closed and when it opens');
select is(
  tests.try('{place,hours}', tests.week(:'open',
    '{"closed": true, "intervals": [], "note": "holiday"}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.note": "unknown"}',
  'and nothing else');
select is(tests.try('{place,hours}', tests.week(:'open', '{"closed": "no", "intervals": []}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.closed": "type"}',
  'closed is true or false');
select is(
  tests.try('{place,hours}', tests.week(:'open',
    '{"closed": true, "intervals": [{"opens": 480, "closes": 600}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals": "length"}',
  'a closed day has no opening time');
select is(tests.try('{place,hours}', tests.week(:'open', '{"closed": false, "intervals": []}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals": "length"}',
  'an open day has at least one');
select is(
  tests.try('{place,hours}', tests.week(:'open', '{"closed": false, "intervals": [
    {"opens": 60, "closes": 120}, {"opens": 180, "closes": 240}, {"opens": 300, "closes": 360}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals": "length"}',
  'and at most two');
select is(
  tests.try('{place,hours}', tests.week(:'open',
    '{"closed": false, "intervals": [{"opens": -1, "closes": 600}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals.0.opens": "range"}',
  'an opening time is a minute of the day');
select is(
  tests.try('{place,hours}', tests.week(:'open',
    '{"closed": false, "intervals": [{"opens": 1441, "closes": 1500}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals.0.opens": "range"}',
  'no later than midnight');
select is(
  tests.try('{place,hours}', tests.week(:'open',
    '{"closed": false, "intervals": [{"opens": 480, "closes": 1441}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals.0.closes": "range"}',
  'and a closing time ends by midnight');
select is(
  tests.try('{place,hours}', tests.week(:'open',
    '{"closed": false, "intervals": [{"closes": 600}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals.0.opens": "required"}',
  'a span has both ends');
select is(
  tests.try('{place,hours}', tests.week(:'open',
    '{"closed": false, "intervals": [{"opens": 480, "closes": 600, "note": "x"}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals.0.note": "unknown"}',
  'and nothing else');
select is(
  tests.try('{place,hours}', tests.week(:'open',
    '{"closed": false, "intervals": [{"opens": 600, "closes": 600}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals.0.closes": "range"}',
  'a span closes after it opens');
select is(
  tests.try('{place,hours}', tests.week(:'open', '{"closed": false, "intervals": [
    {"opens": 480, "closes": 720}, {"opens": 700, "closes": 900}]}')),
  'false VALIDATION_FAILED {"content.place.hours.days.6.intervals.1.opens": "range"}',
  'and a second span starts no earlier than the first one ends');
select tests.week(
  '{"closed": false, "intervals": [{"opens": 0, "closes": 720}, {"opens": 720, "closes": 1440}]}',
  '{"closed": true, "intervals": []}') as week \gset
select is(tests.try('{place,hours}', :'week'::jsonb), 'true  ',
  'a week of two-span days from midnight to midnight with a closed Sunday is accepted');
select is(tests.stored(203) #> '{place,hours}', :'week'::jsonb, 'and reads back as sent');
select is(tests.try('{place,hours}', 'null'), 'true  ', 'unknown hours stay unknown');

-- Routes.
select is(tests.try('{routes}', '{}'),
  'false VALIDATION_FAILED {"content.routes": "type"}', 'routes are a list');
reset role;
select is(tests.refusal($$ select private.as_list(null, 'list', 3) $$),
  'VALIDATION_FAILED {"list": "type"}',
  'the list check itself refuses a list that is not there');
select tests.sign_in(2);
select is(tests.try('{routes}', tests.copies(tests.content() #> '{routes,0}', 9)),
  'false VALIDATION_FAILED {"content.routes": "length"}', 'of at most eight');
select is(
  tests.try('{routes}', (
    select jsonb_agg(jsonb_set(tests.content() #> '{routes,0}', '{routeId}',
      to_jsonb(tests.id(380 + n))))
    from generate_series(1, 8) n)),
  'true  ', 'eight routes are accepted');
select is(tests.try('{routes,0}', '"commute"'),
  'false VALIDATION_FAILED {"content.routes.0": "type"}', 'a route is an object');
select is(tests.try_without('{routes,0,accessNotes}'),
  'false VALIDATION_FAILED {"content.routes.0.accessNotes": "required"}',
  'with every field sent, even one that may be unknown');
select is(tests.try('{routes,0,rank}', '1'),
  'false VALIDATION_FAILED {"content.routes.0.rank": "unknown"}', 'and none unknown');
select is(tests.try('{routes,0,routeId}', '"306"'),
  'false VALIDATION_FAILED {"content.routes.0.routeId": "format"}', 'a route has a full ID');
select is(tests.try('{routes,0,routeId}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.routeId": "required"}', 'always');
select is(tests.try('{routes}', tests.copies(tests.content() #> '{routes,0}', 2)),
  'false VALIDATION_FAILED {"content.routes.1.routeId": "duplicate"}',
  'one route cannot appear twice');
select is(tests.try('{routes,0,routeId}', to_jsonb(tests.id(301))),
  'false VALIDATION_FAILED {"content.routes.0.routeId": "taken"}',
  'a route of another place cannot be used');
select is(tests.try('{routes,0,direction}', '"sideways"'),
  'false VALIDATION_FAILED {"content.routes.0.direction": "enum"}',
  'a route runs to the place or from it');
select is(tests.try('{routes,0,direction}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.direction": "required"}',
  'and always says which');
select is(tests.try('{routes,0,variant}', '"ferry"'),
  'false VALIDATION_FAILED {"content.routes.0.variant": "enum"}',
  'by commute or by own vehicle');
select is(tests.try('{routes,0,variant}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.variant": "required"}', 'always one of them');
select is(tests.try('{routes,0,origin}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.origin": "type"}', 'an origin is an object');
select is(tests.try_without('{routes,0,origin,point}'),
  'false VALIDATION_FAILED {"content.routes.0.origin.point": "required"}',
  'with a name and a point sent');
select is(tests.try('{routes,0,origin,pin}', '1'),
  'false VALIDATION_FAILED {"content.routes.0.origin.pin": "unknown"}', 'and nothing else');
select is(tests.try_without('{routes,0,destination,name}'),
  'false VALIDATION_FAILED {"content.routes.0.destination.name": "required"}',
  'a destination has the same two fields');
select is(tests.try('{routes,0,destination,pin}', '1'),
  'false VALIDATION_FAILED {"content.routes.0.destination.pin": "unknown"}',
  'and no others');
select is(tests.try('{routes,0,origin,name}', to_jsonb(repeat('o', 161))),
  'false VALIDATION_FAILED {"content.routes.0.origin.name": "length"}',
  'an origin name is short');
select is(tests.try('{routes,0,destination,name}', to_jsonb(repeat('d', 161))),
  'false VALIDATION_FAILED {"content.routes.0.destination.name": "length"}',
  'and so is a destination name');
select is(tests.try('{routes,0,origin,point,longitude}', '181'),
  'false VALIDATION_FAILED {"content.routes.0.origin.point.longitude": "range"}',
  'an origin point is on the globe');
select is(tests.try('{routes,0,destination,point,latitude}', '-91'),
  'false VALIDATION_FAILED {"content.routes.0.destination.point.latitude": "range"}',
  'and so is a destination point');
select is(tests.try('{routes,0,sourceLabel}', to_jsonb(repeat('s', 161))),
  'false VALIDATION_FAILED {"content.routes.0.sourceLabel": "length"}',
  'a route source label is short');
select is(tests.try('{routes,0,verifiedAt}', '"yesterday"'),
  'false VALIDATION_FAILED {"content.routes.0.verifiedAt": "format"}',
  'a check date is a UTC moment');
select is(tests.try('{routes,0,verifiedAt}', tests.at('6 minutes')),
  'false VALIDATION_FAILED {"content.routes.0.verifiedAt": "range"}', 'that has passed');
select is(tests.try('{routes,0,fareUpdatedAt}', tests.at('1 day')),
  'false VALIDATION_FAILED {"content.routes.0.fareUpdatedAt": "range"}',
  'and so has a fare date');
select is(tests.try('{routes,0,fareUpdatedAt}', '20261120'),
  'false VALIDATION_FAILED {"content.routes.0.fareUpdatedAt": "type"}', 'written as text');
select is(tests.try('{routes,0,verifiedAt}', tests.at('4 minutes')), 'true  ',
  'a clock a few minutes fast is tolerated');
select is(tests.try('{routes,0,availability}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.availability": "required"}',
  'availability is always stated, even as unknown');
select is(tests.try('{routes,0,availability}', '"shut"'),
  'false VALIDATION_FAILED {"content.routes.0.availability": "enum"}', 'from the set');
select is(
  (select string_agg(tests.try(array['routes', '0', field], to_jsonb(repeat('n', 2001))), ' | '
      order by field)
    from unnest(array['accessNotes', 'seasonalityNotes', 'parkingNotes']) field),
  'false VALIDATION_FAILED {"content.routes.0.accessNotes": "length"} | '
    || 'false VALIDATION_FAILED {"content.routes.0.parkingNotes": "length"} | '
    || 'false VALIDATION_FAILED {"content.routes.0.seasonalityNotes": "length"}',
  'route notes have at most 2,000 characters');
select is(
  tests.try('{routes,0}', (tests.content() #> '{routes,0}') || jsonb_build_object(
    'origin', jsonb_build_object('name', repeat('o', 160),
      'point', '{"latitude": -90, "longitude": -180}'::jsonb),
    'destination', jsonb_build_object('name', repeat('d', 160),
      'point', '{"latitude": 90, "longitude": 180}'::jsonb),
    'sourceLabel', repeat('s', 160), 'accessNotes', repeat('a', 2000),
    'seasonalityNotes', repeat('s', 2000), 'parkingNotes', repeat('p', 2000))),
  'true  ', 'a route may sit at every one of those limits');

-- Legs.
select is(tests.try('{routes,0,legs}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.legs": "type"}', 'legs are a list');
select is(
  tests.try('{routes,0,legs}', tests.copies(tests.content() #> '{routes,0,legs,0}', 21)),
  'false VALIDATION_FAILED {"content.routes.0.legs": "length"}', 'of at most twenty');
select is(
  tests.try('{routes,0,legs}', tests.copies(tests.content() #> '{routes,0,legs,0}', 20)),
  'true  ', 'twenty legs are accepted');
select is(
  tests.try('{routes}', (
    select jsonb_agg(jsonb_set(jsonb_set(tests.content() #> '{routes,0}',
      '{routeId}', to_jsonb(tests.id(360 + n))),
      '{legs}', tests.copies((tests.content() #> '{routes,0,legs,0}') || jsonb_build_object(
        'operatingNotes', repeat('o', 2000), 'transferNotes', repeat('t', 2000)), 10)))
    from generate_series(1, 8) n)),
  'true  ', 'a listing of some 350 KiB, under the limit, is saved whole');
select is(tests.try('{routes,0,legs,1}', '[]'),
  'false VALIDATION_FAILED {"content.routes.0.legs.1": "type"}', 'a leg is an object');
select is(tests.try_without('{routes,0,legs,1,effort}'),
  'false VALIDATION_FAILED {"content.routes.0.legs.1.effort": "required"}',
  'with every field sent');
select is(tests.try('{routes,0,legs,0,speed}', '1'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.speed": "unknown"}', 'and none unknown');
select is(tests.try('{routes,0,legs,0,mode}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.mode": "required"}',
  'a leg always has a mode');
select is(tests.try('{routes,0,legs,0,mode}', '"plane"'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.mode": "enum"}', 'from the set');
select is(
  (select string_agg(tests.try(array['routes', '0', 'legs', '0', field],
      to_jsonb(repeat('n', 161))), ' | ' order by field)
    from unnest(array['fromName', 'toName', 'signboard']) field),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fromName": "length"} | '
    || 'false VALIDATION_FAILED {"content.routes.0.legs.0.signboard": "length"} | '
    || 'false VALIDATION_FAILED {"content.routes.0.legs.0.toName": "length"}',
  'landmark names and a signboard are short');
select is(tests.try('{routes,0,legs,0,fromPoint}', '{"latitude": 1}'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fromPoint.longitude": "required"}',
  'a boarding point has both coordinates');
select is(tests.try('{routes,0,legs,0,toPoint}', '{"latitude": 95, "longitude": 1}'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.toPoint.latitude": "range"}',
  'and a drop-off point is on the globe');
select is(tests.try('{routes,0,legs,0,meters}', '1000001'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.meters": "range"}',
  'a leg is at most 1,000 km');
select is(tests.try('{routes,0,legs,0,meters}', '-1'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.meters": "range"}', 'and not negative');
select is(tests.try('{routes,0,legs,0,meters}', '150.5'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.meters": "type"}', 'in whole meters');
select is(tests.try('{routes,0,legs,0,meters}', '"150"'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.meters": "type"}',
  'sent as a number, not as text');
select is(tests.try('{routes,0,legs,0,travelMinutes}', '1441'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.travelMinutes": "range"}',
  'travel time is at most a day');
select is(tests.try('{routes,0,legs,0,travelMinutes}', '-1'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.travelMinutes": "range"}',
  'and not negative');
select is(tests.try('{routes,0,legs,0,waitMinutes}', '-1'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.waitMinutes": "range"}',
  'a wait is not negative');
select is(tests.try('{routes,0,legs,0,waitMinutes}', '1441'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.waitMinutes": "range"}',
  'and at most a day');
select is(
  tests.try('{routes,0,legs,0,effort}', '0') || ' | ' || tests.try('{routes,0,legs,0,effort}', '6'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.effort": "range"} | '
    || 'false VALIDATION_FAILED {"content.routes.0.legs.0.effort": "range"}',
  'effort runs from one to five');
select is(
  (select string_agg(tests.try(array['routes', '0', 'legs', '0', field],
      to_jsonb(repeat('n', 2001))), ' | ' order by field)
    from unnest(array['operatingNotes', 'transferNotes']) field),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.operatingNotes": "length"} | '
    || 'false VALIDATION_FAILED {"content.routes.0.legs.0.transferNotes": "length"}',
  'leg notes have at most 2,000 characters');
select is(
  tests.try('{routes,0,legs}', jsonb_build_array(
    (tests.content() #> '{routes,0,legs,0}') || jsonb_build_object(
      'meters', 1000000, 'travelMinutes', 1440, 'waitMinutes', 1440, 'effort', 5,
      'fromName', repeat('f', 160), 'toName', repeat('t', 160), 'signboard', repeat('s', 160),
      'operatingNotes', repeat('o', 2000), 'transferNotes', repeat('x', 2000)),
    (tests.content() #> '{routes,0,legs,1}') || jsonb_build_object(
      'meters', 0, 'travelMinutes', 0, 'waitMinutes', 0, 'effort', 1))),
  'true  ', 'a leg may sit at every one of those limits');

-- A leg's fare.
select is(tests.try('{routes,0,legs,0,fare}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare": "type"}', 'a fare is an object');
select is(tests.try_without('{routes,0,legs,1,fare,basis}'),
  'false VALIDATION_FAILED {"content.routes.0.legs.1.fare.basis": "required"}',
  'with every field sent, even for an unknown fare');
select is(tests.try('{routes,0,legs,0,fare,currency}', '"PHP"'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.currency": "unknown"}',
  'and none unknown');
select is(tests.try('{routes,0,legs,0,fare,maxCentavos}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.maxCentavos": "required"}',
  'a known fare has an upper end');
select is(tests.try('{routes,0,legs,0,fare,minCentavos}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.minCentavos": "required"}',
  'and a lower end');
select is(tests.try('{routes,0,legs,0,fare,maxCentavos}', '1499'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.maxCentavos": "range"}',
  'with the lower end first');
select is(tests.try('{routes,0,legs,0,fare,maxCentavos}', '2000000001'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.maxCentavos": "range"}',
  'a fare stays within twenty million pesos');
select is(tests.try('{routes,0,legs,0,fare,minCentavos}', '-1'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.minCentavos": "range"}',
  'and is not negative');
select is(tests.try('{routes,0,legs,0,fare,minCentavos}', '15.5'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.minCentavos": "type"}',
  'in whole centavos');
select is(tests.try('{routes,0,legs,0,fare,basis}', 'null'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.basis": "required"}',
  'a known fare says what it is charged per');
select is(tests.try('{routes,0,legs,0,fare,basis}', '"item"'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.basis": "enum"}',
  'which for a leg is a person, a vehicle or a group');
select is(
  tests.try('{routes,0,legs,0,fare,coversPeople}', '0') || ' | '
    || tests.try('{routes,0,legs,0,fare,coversPeople}', '21'),
  'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.coversPeople": "range"} | '
    || 'false VALIDATION_FAILED {"content.routes.0.legs.0.fare.coversPeople": "range"}',
  'a fare covers from one to twenty people');
select is(
  tests.try('{routes,0,legs,1,fare}',
    '{"minCentavos": null, "maxCentavos": null, "basis": "vehicle", "coversPeople": 4}'),
  'true  ', 'an unknown fare may still say what it is charged per');
select is(
  tests.try('{routes,0,legs,1,fare}',
    '{"minCentavos": 0, "maxCentavos": 2000000000, "basis": "group", "coversPeople": 20}'),
  'true  ', 'a fare from free to the limit for a group of twenty is accepted');

-- Prices.
select is(tests.try('{prices}', '"none"'),
  'false VALIDATION_FAILED {"content.prices": "type"}', 'prices are a list');
select is(tests.try('{prices}', tests.copies(tests.content() #> '{prices,0}', 41)),
  'false VALIDATION_FAILED {"content.prices": "length"}', 'of at most forty');
select is(
  tests.try('{prices}', (
    select jsonb_agg(jsonb_set(tests.content() #> '{prices,0}', '{priceId}',
      to_jsonb(tests.id(4000 + n))))
    from generate_series(1, 40) n)),
  'true  ', 'forty prices are accepted');
select is(tests.try('{prices,0}', '5'),
  'false VALIDATION_FAILED {"content.prices.0": "type"}', 'a price is an object');
select is(tests.try_without('{prices,0,notes}'),
  'false VALIDATION_FAILED {"content.prices.0.notes": "required"}', 'with every field sent');
select is(tests.try('{prices,0,tax}', '1'),
  'false VALIDATION_FAILED {"content.prices.0.tax": "unknown"}', 'and none unknown');
select is(tests.try('{prices,0,priceId}', '"451"'),
  'false VALIDATION_FAILED {"content.prices.0.priceId": "format"}', 'a price has a full ID');
select is(tests.try('{prices,0,priceId}', 'null'),
  'false VALIDATION_FAILED {"content.prices.0.priceId": "required"}', 'always');
select is(tests.try('{prices}', tests.copies(tests.content() #> '{prices,0}', 2)),
  'false VALIDATION_FAILED {"content.prices.1.priceId": "duplicate"}',
  'one price cannot appear twice');
select is(tests.try('{prices,0,priceId}', to_jsonb(tests.id(401))),
  'false VALIDATION_FAILED {"content.prices.0.priceId": "taken"}',
  'the ID of a price in another revision cannot be used');
select is(tests.try('{prices,0,kind}', '"tip"'),
  'false VALIDATION_FAILED {"content.prices.0.kind": "enum"}', 'a price has a kind from the set');
select is(tests.try('{prices,0,kind}', 'null'),
  'false VALIDATION_FAILED {"content.prices.0.kind": "required"}', 'always');
select is(tests.try('{prices,0,kind}', '"fuel"'),
  'false VALIDATION_FAILED {"content.prices.0.routeId": "required"}',
  'fuel, toll and parking belong to a route');
select is(tests.try('{prices,0,routeId}', to_jsonb(tests.id(306))),
  'false VALIDATION_FAILED {"content.prices.0.routeId": "not_allowed"}',
  'and any other fee belongs to the place');
select is(
  tests.try('{prices,0}', (tests.content() #> '{prices,0}')
    || jsonb_build_object('kind', 'toll', 'routeId', tests.id(399))),
  'false VALIDATION_FAILED {"content.prices.0.routeId": "unknown"}',
  'a route fee names a route of this draft');
select is(tests.try('{prices,0,routeId}', '"306"'),
  'false VALIDATION_FAILED {"content.prices.0.routeId": "format"}', 'by a full ID');
select is(
  tests.try('{prices,0}', (tests.content() #> '{prices,0}')
    || jsonb_build_object('kind', 'parking', 'routeId', tests.id(306))),
  'true  ', 'a parking fee on a route of the draft is accepted');
select is(tests.try('{prices,0,label}', 'null'),
  'false VALIDATION_FAILED {"content.prices.0.label": "required"}', 'a price has a label');
select is(tests.try('{prices,0,label}', '"   "'),
  'false VALIDATION_FAILED {"content.prices.0.label": "required"}', 'that is not blank');
select is(tests.try('{prices,0,label}', to_jsonb(repeat('l', 161))),
  'false VALIDATION_FAILED {"content.prices.0.label": "length"}', 'and is short');
select is(tests.try('{prices,0,amountMaxCentavos}', 'null'),
  'false VALIDATION_FAILED {"content.prices.0.amountMaxCentavos": "required"}',
  'a known price has an upper end');
select is(tests.try('{prices,0,amountMinCentavos}', 'null'),
  'false VALIDATION_FAILED {"content.prices.0.amountMinCentavos": "required"}',
  'and a lower end');
select is(tests.try('{prices,0,amountMinCentavos}', '1'),
  'false VALIDATION_FAILED {"content.prices.0.amountMaxCentavos": "range"}',
  'with the lower end first');
select is(tests.try('{prices,0,amountMaxCentavos}', '2000000001'),
  'false VALIDATION_FAILED {"content.prices.0.amountMaxCentavos": "range"}',
  'within the limit');
select is(tests.try('{prices,0,basis}', 'null'),
  'false VALIDATION_FAILED {"content.prices.0.basis": "required"}',
  'a known price says what it is charged per');
select is(tests.try('{prices,0,basis}', '"trip"'),
  'false VALIDATION_FAILED {"content.prices.0.basis": "enum"}', 'from the set');
select is(tests.try('{prices,0,basis}', '"item"'), 'true  ',
  'which for a price includes an item');
select is(tests.try('{prices,0,coversPeople}', '21'),
  'false VALIDATION_FAILED {"content.prices.0.coversPeople": "range"}',
  'a price covers at most twenty people');
select is(tests.try('{prices,0,optional}', 'null'),
  'false VALIDATION_FAILED {"content.prices.0.optional": "required"}',
  'a price says whether it is optional');
select is(tests.try('{prices,0,optional}', '"yes"'),
  'false VALIDATION_FAILED {"content.prices.0.optional": "type"}', 'as true or false');
select is(tests.try('{prices,0,optional}', '1'),
  'false VALIDATION_FAILED {"content.prices.0.optional": "type"}', 'and not as a number');
select is(tests.try('{prices,0,unitLabel}', to_jsonb(repeat('u', 161))),
  'false VALIDATION_FAILED {"content.prices.0.unitLabel": "length"}', 'a unit label is short');
select is(tests.try('{prices,0,notes}', to_jsonb(repeat('n', 2001))),
  'false VALIDATION_FAILED {"content.prices.0.notes": "length"}',
  'price notes have at most 2,000 characters');
select is(
  tests.try('{prices}', jsonb_build_array(
    (tests.content() #> '{prices,0}') || jsonb_build_object(
      'label', repeat('l', 160), 'unitLabel', repeat('u', 160), 'notes', repeat('n', 2000),
      'amountMinCentavos', 0, 'amountMaxCentavos', 2000000000, 'coversPeople', 20),
    (tests.content() #> '{prices,0}') || jsonb_build_object(
      'priceId', tests.id(452), 'label', 'Each', 'basis', 'item',
      'amountMinCentavos', 2000000000, 'amountMaxCentavos', 2000000000, 'coversPeople', 1))),
  'true  ', 'a price may sit at every one of those limits');

-- Offers.
select is(tests.try('{offers}', '5'),
  'false VALIDATION_FAILED {"content.offers": "type"}', 'offers are a list');
select is(tests.try('{offers}', tests.copies(tests.content() #> '{offers,0}', 13)),
  'false VALIDATION_FAILED {"content.offers": "length"}', 'of at most twelve');
select is(
  tests.try('{offers}', (
    select jsonb_agg(jsonb_set(tests.content() #> '{offers,0}', '{offerId}',
      to_jsonb(tests.id(5000 + n))))
    from generate_series(1, 12) n)),
  'true  ', 'twelve offers are accepted');
select is(tests.try('{offers,0}', '"set"'),
  'false VALIDATION_FAILED {"content.offers.0": "type"}', 'an offer is an object');
select is(tests.try_without('{offers,0,terms}'),
  'false VALIDATION_FAILED {"content.offers.0.terms": "required"}', 'with every field sent');
select is(tests.try('{offers,0,discount}', '1'),
  'false VALIDATION_FAILED {"content.offers.0.discount": "unknown"}', 'and none unknown');
select is(tests.try('{offers,0,offerId}', '"551"'),
  'false VALIDATION_FAILED {"content.offers.0.offerId": "format"}', 'an offer has a full ID');
select is(tests.try('{offers}', tests.copies(tests.content() #> '{offers,0}', 2)),
  'false VALIDATION_FAILED {"content.offers.1.offerId": "duplicate"}',
  'one offer cannot appear twice');
select is(tests.try('{offers,0,offerId}', to_jsonb(tests.id(501))),
  'false VALIDATION_FAILED {"content.offers.0.offerId": "taken"}',
  'the ID of an offer in another revision cannot be used');
select is(tests.try('{offers,0,title}', 'null'),
  'false VALIDATION_FAILED {"content.offers.0.title": "required"}', 'an offer has a title');
select is(tests.try('{offers,0,title}', to_jsonb(repeat('t', 161))),
  'false VALIDATION_FAILED {"content.offers.0.title": "length"}', 'that is short');
select is(tests.try('{offers,0,description}', to_jsonb(repeat('d', 5001))),
  'false VALIDATION_FAILED {"content.offers.0.description": "length"}',
  'an offer description has at most 5,000 characters');
select is(
  (select string_agg(tests.try(array['offers', '0', field], to_jsonb(repeat('n', 2001))), ' | '
      order by field)
    from unnest(array['inclusions', 'exclusions', 'terms']) field),
  'false VALIDATION_FAILED {"content.offers.0.exclusions": "length"} | '
    || 'false VALIDATION_FAILED {"content.offers.0.inclusions": "length"} | '
    || 'false VALIDATION_FAILED {"content.offers.0.terms": "length"}',
  'and its other texts at most 2,000');
select is(tests.try('{offers,0,amountMinCentavos}', '500'),
  'false VALIDATION_FAILED {"content.offers.0.amountMaxCentavos": "required"}',
  'a known offer price has both ends');
select is(
  tests.try('{offers,0}', (tests.content() #> '{offers,0}')
    || '{"amountMinCentavos": 500, "amountMaxCentavos": 400, "basis": "person"}'),
  'false VALIDATION_FAILED {"content.offers.0.amountMaxCentavos": "range"}',
  'with the lower end first');
select is(
  tests.try('{offers,0}', (tests.content() #> '{offers,0}')
    || '{"amountMinCentavos": 500, "amountMaxCentavos": 500}'),
  'false VALIDATION_FAILED {"content.offers.0.basis": "required"}',
  'and says what it is charged per');
select is(tests.try('{offers,0,validFrom}', '"2026-02-30"'),
  'false VALIDATION_FAILED {"content.offers.0.validFrom": "format"}',
  'an offer date is a real day');
select is(tests.try('{offers,0,validUntil}', '"30/11/2026"'),
  'false VALIDATION_FAILED {"content.offers.0.validUntil": "format"}', 'written year first');
select is(tests.try('{offers,0,validUntil}', '"Dec 1, 2026"'),
  'false VALIDATION_FAILED {"content.offers.0.validUntil": "format"}', 'in digits');
select is(tests.try('{offers,0,validFrom}', '20261130'),
  'false VALIDATION_FAILED {"content.offers.0.validFrom": "type"}', 'as text');
select is(
  tests.try('{offers,0}', (tests.content() #> '{offers,0}')
    || '{"validFrom": "2026-12-10", "validUntil": "2026-12-09"}'),
  'false VALIDATION_FAILED {"content.offers.0.validUntil": "range"}',
  'an offer does not end before it starts');
select is(
  tests.try('{offers,0}', (tests.content() #> '{offers,0}')
    || '{"validFrom": "2026-12-10", "validUntil": "2026-12-10"}'),
  'true  ', 'an offer of one day is accepted');
select is(
  tests.try('{offers,0}', (tests.content() #> '{offers,0}') || jsonb_build_object(
    'title', repeat('t', 160), 'description', repeat('d', 5000),
    'inclusions', repeat('i', 2000), 'exclusions', repeat('e', 2000),
    'terms', repeat('t', 2000), 'amountMinCentavos', 0, 'amountMaxCentavos', 2000000000,
    'basis', 'item', 'coversPeople', 20)),
  'true  ', 'an offer may sit at every one of those limits');

-- Photos.
reset role;
insert into private.media_assets (id, place_id)
select tests.id(710 + n), tests.id(102) from generate_series(1, 13) n;
select tests.sign_in(2);
select is(tests.try('{photos}', '{}'),
  'false VALIDATION_FAILED {"content.photos": "type"}', 'photos are a list');
select is(
  tests.try('{photos}', (
    select jsonb_agg(jsonb_build_object('assetId', tests.id(710 + n), 'altText', null))
    from generate_series(1, 13) n)),
  'false VALIDATION_FAILED {"content.photos": "length"}', 'of at most twelve');
select is(
  tests.try('{photos}', (
    select jsonb_agg(jsonb_build_object('assetId', tests.id(710 + n), 'altText', null))
    from generate_series(1, 12) n)),
  'true  ', 'twelve photos are accepted');
select is(tests.try('{photos}', '["701"]'),
  'false VALIDATION_FAILED {"content.photos.0": "type"}', 'a photo is an object');
select is(tests.try('{photos}', jsonb_build_array(jsonb_build_object('assetId', tests.id(701)))),
  'false VALIDATION_FAILED {"content.photos.0.altText": "required"}',
  'with its description sent, even when it is null');
select is(
  tests.try('{photos}', jsonb_build_array(jsonb_build_object(
    'assetId', tests.id(701), 'altText', null, 'path', 'x'))),
  'false VALIDATION_FAILED {"content.photos.0.path": "unknown"}',
  'and no path or other field');
select is(tests.try('{photos}', '[{"assetId": "701", "altText": null}]'),
  'false VALIDATION_FAILED {"content.photos.0.assetId": "format"}',
  'a photo names its upload by a full ID');
select is(
  tests.try('{photos}', jsonb_build_array(jsonb_build_object(
    'assetId', tests.id(703), 'altText', null))),
  'false VALIDATION_FAILED {"content.photos.0.assetId": "unknown"}',
  'an upload of another place cannot be used');
select is(
  tests.try('{photos}', jsonb_build_array(jsonb_build_object(
    'assetId', tests.id(799), 'altText', null))),
  'false VALIDATION_FAILED {"content.photos.0.assetId": "unknown"}',
  'nor one that does not exist');
select is(
  tests.try('{photos}', tests.copies(jsonb_build_object(
    'assetId', tests.id(701), 'altText', null), 2)),
  'false VALIDATION_FAILED {"content.photos.1.assetId": "duplicate"}',
  'one upload cannot appear twice');
select is(
  tests.try('{photos}', jsonb_build_array(jsonb_build_object(
    'assetId', tests.id(701), 'altText', repeat('a', 501)))),
  'false VALIDATION_FAILED {"content.photos.0.altText": "length"}',
  'a photo description has at most 500 characters');
select is(
  tests.try('{photos}', jsonb_build_array(jsonb_build_object(
    'assetId', tests.id(701), 'altText', repeat('a', 500)))),
  'true  ', 'and may have exactly that many');

-- What a save does to the stored listing.
reset role;
-- A fuller listing for the draft of place 102: three routes sent out of their
-- reading order, the fees of a drive, two offers and two photos.
create function tests.fee(
  price integer, route integer, kind text, label text, amount integer, basis text
) returns jsonb language sql as $$
  select jsonb_build_object(
    'priceId', tests.id(price), 'routeId', tests.id(route), 'kind', kind, 'label', label,
    'amountMinCentavos', amount, 'amountMaxCentavos', amount, 'basis', basis,
    'coversPeople', null, 'optional', false, 'unitLabel', null, 'notes', null)
$$;
-- The sequence of every leg and the position of every photo of a revision.
create function tests.numbering(revision integer) returns text
language sql security definer as $$
  select (select string_agg(sequence::text, ' ' order by route_id, sequence)
      from app.route_legs where revision_id = tests.id(revision))
    || ' | ' || (select string_agg(display_order::text, ' ' order by display_order)
      from app.photos where revision_id = tests.id(revision))
$$;
create function tests.rich() returns jsonb language sql as $$
  select jsonb_build_object(
    'place', (tests.content() -> 'place') || jsonb_build_object(
      'name', '  Demo Kapihan  ',
      'description', E'First line.\r\nSecond line.\rThird line.\n\n',
      'area', (tests.content() #> '{place,area}')
        || '{"barangayCode": "TEST-BRGY", "barangayName": "Test Barangay"}',
      'hours', tests.week('{"closed": false, "intervals": [{"opens": 480, "closes": 1020}]}')),
    'routes', jsonb_build_array(
      (tests.content() #> '{routes,0}') || jsonb_build_object(
        'routeId', tests.id(310), 'direction', 'from_place', 'legs', '[]'::jsonb),
      (tests.content() #> '{routes,0}') || jsonb_build_object(
        'routeId', tests.id(311), 'variant', 'own_vehicle',
        'verifiedAt', '2026-01-02T03:04:05Z', 'fareUpdatedAt', '2026-01-02T03:04:05.5Z',
        'accessNotes', E'  Paved road.\r\nNarrow bridge.  ',
        'seasonalityNotes', 'Muddy in August.', 'parkingNotes', 'Ten slots by the gate.',
        'legs', '[{"mode": "car", "fromName": "Test Terminal", "toName": "Demo Kapihan",
          "fromPoint": {"latitude": 0, "longitude": 0},
          "toPoint": {"latitude": 0.02, "longitude": 0.03}, "signboard": "DEMO ROAD",
          "meters": 4200, "travelMinutes": 9, "waitMinutes": 3, "effort": 2,
          "fare": {"minCentavos": 10000, "maxCentavos": 15000, "basis": "vehicle",
            "coversPeople": 4},
          "operatingNotes": "Open daily.", "transferNotes": "Park by the gate."},
        {"mode": "walk", "fromName": "Test Parking", "toName": "Demo Kapihan",
          "fromPoint": null, "toPoint": null, "signboard": null, "meters": 80,
          "travelMinutes": 2, "waitMinutes": null, "effort": null,
          "fare": {"minCentavos": null, "maxCentavos": null, "basis": null,
            "coversPeople": null},
          "operatingNotes": null, "transferNotes": null}]'::jsonb),
      jsonb_set(tests.content() #> '{routes,0}', '{routeId}', to_jsonb(tests.id(312)))),
    'prices', jsonb_build_array(
      tests.fee(461, 311, 'parking', 'Parking', 2000, 'vehicle'),
      tests.fee(462, null, 'entrance', 'Senior', 4000, 'person')
        || '{"amountMaxCentavos": 4500, "coversPeople": 2, "optional": true,
          "unitLabel": "per head", "notes": "Bring an ID."}',
      tests.fee(463, null, 'entrance', 'Adult', 5000, 'person'),
      tests.fee(464, 311, 'fuel', 'Fuel', null, null),
      tests.fee(465, 311, 'toll', 'Toll', 0, 'vehicle')),
    'offers', jsonb_build_array(
      (tests.content() #> '{offers,0}') || jsonb_build_object(
        'offerId', tests.id(562), 'title', 'Zest set'),
      (tests.content() #> '{offers,0}') || jsonb_build_object(
        'offerId', tests.id(561), 'title', 'Agahan set', 'description', 'Rice meals.',
        'inclusions', 'Coffee.', 'exclusions', 'Dessert.', 'terms', 'Until 10 AM.',
        'amountMinCentavos', 9900, 'amountMaxCentavos', 12900, 'basis', 'group',
        'coversPeople', 4, 'validFrom', '2026-12-01', 'validUntil', '2027-01-31')),
    'photos', jsonb_build_array(
      jsonb_build_object('assetId', tests.id(702), 'altText', '  The counter  '),
      jsonb_build_object('assetId', tests.id(701), 'altText', null)))
$$;
grant execute on all functions in schema tests to anon, authenticated;
select tests.sign_in(2);
select tests.refill();

select is(tests.error(tests.save(203, tests.rich())), 'true  ', 'a fuller listing is saved');
select is(
  tests.stored(203) -> 'place',
  (tests.rich() -> 'place') || jsonb_build_object(
    'name', 'Demo Kapihan', 'description', E'First line.\nSecond line.\nThird line.'),
  'text is trimmed and every line end becomes a line feed');
select is(
  (select string_agg(tests.n((route ->> 'routeId')::uuid)::text, ' ' order by position)
    from jsonb_array_elements(tests.stored(203) -> 'routes') with ordinality as r (route, position)),
  '312 311 310',
  'routes read back to the place first and the commute before the drive, whatever their IDs');
select is(
  tests.stored(203) #> '{routes,1}',
  (tests.rich() #> '{routes,1}') || jsonb_build_object(
    'verifiedAt', '2026-01-02T03:04:05.000000Z', 'fareUpdatedAt', '2026-01-02T03:04:05.500000Z',
    'accessNotes', E'Paved road.\nNarrow bridge.'),
  'a route keeps everything sent, with its moments written to the microsecond');
select is(tests.stored(203) #> '{routes,2,legs}', '[]'::jsonb, 'a route may have no legs yet');
select is(
  (select string_agg(tests.n((price ->> 'priceId')::uuid)::text, ' ' order by position)
    from jsonb_array_elements(tests.stored(203) -> 'prices') with ordinality as p (price, position)),
  '463 462 464 465 461', 'fees read back by kind and then by label');
select is(
  tests.stored(203) -> 'prices',
  jsonb_build_array(tests.rich() #> '{prices,2}', tests.rich() #> '{prices,1}',
    tests.rich() #> '{prices,3}', tests.rich() #> '{prices,4}', tests.rich() #> '{prices,0}'),
  'each fee as sent, with its ID, route, range and notes');
select is(
  tests.stored(203) -> 'offers',
  jsonb_build_array(tests.rich() #> '{offers,1}', tests.rich() #> '{offers,0}'),
  'offers read back by title, each as sent');
select is(
  tests.stored(203) -> 'photos',
  jsonb_build_array(
    jsonb_build_object('assetId', tests.id(702), 'altText', 'The counter'),
    jsonb_build_object('assetId', tests.id(701), 'altText', null)),
  'photos keep the order they were sent in');
select is(tests.numbering(203), '1 2 1 2 | 1 2',
  'legs and photos are numbered from one, in the order sent');

-- Each field lands in its own column. Reading back cannot show that: a pair
-- stored crosswise and read crosswise would still look right.
reset role;
select is(
  (select to_jsonb(r) - array['id', 'place_id', 'revision_no', 'created_at', 'search_text',
      'hours', 'location'] || jsonb_build_object('location', private.point_json(r.location))
    from app.place_revisions r where r.id = tests.id(203)),
  '{"name": "Demo Kapihan", "category": "cafe", "kind": "business",
    "description": "First line.\nSecond line.\nThird line.",
    "province_code": "TEST-PROV", "province_name": "Test Province",
    "municipality_code": "TEST-TOWN", "municipality_name": "Test Town",
    "barangay_code": "TEST-BRGY", "barangay_name": "Test Barangay", "contact": null,
    "source_label": "Owner", "location": {"latitude": 0.02, "longitude": 0.03}}'::jsonb,
  'the place is stored column by column');
select is(
  (select to_jsonb(v) - array['revision_id', 'route_id', 'place_id', 'origin_point',
      'destination_point', 'verified_at', 'fare_updated_at'] || jsonb_build_object(
      'origin_point', private.point_json(v.origin_point),
      'destination_point', private.point_json(v.destination_point),
      'verified_at', private.iso(v.verified_at),
      'fare_updated_at', private.iso(v.fare_updated_at))
    from app.route_versions v
    where v.revision_id = tests.id(203) and v.route_id = tests.id(311)),
  '{"direction": "to_place", "variant": "own_vehicle", "origin_name": "Test Terminal",
    "destination_name": "Demo Kapihan", "source_label": "Owner", "availability": "open",
    "access_notes": "Paved road.\nNarrow bridge.", "seasonality_notes": "Muddy in August.",
    "parking_notes": "Ten slots by the gate.",
    "origin_point": {"latitude": 0, "longitude": 0},
    "destination_point": {"latitude": 0.02, "longitude": 0.03},
    "verified_at": "2026-01-02T03:04:05.000000Z",
    "fare_updated_at": "2026-01-02T03:04:05.500000Z"}'::jsonb,
  'and so is a route');
select is(
  (select to_jsonb(l) - array['revision_id', 'route_id', 'from_point', 'to_point']
      || jsonb_build_object('from_point', private.point_json(l.from_point),
        'to_point', private.point_json(l.to_point))
    from app.route_legs l
    where l.revision_id = tests.id(203) and l.route_id = tests.id(311) and l.sequence = 1),
  '{"sequence": 1, "mode": "car", "from_name": "Test Terminal", "to_name": "Demo Kapihan",
    "signboard": "DEMO ROAD", "meters": 4200, "travel_minutes": 9, "wait_minutes": 3,
    "effort": 2, "fare_min_centavos": 10000, "fare_max_centavos": 15000,
    "fare_basis": "vehicle", "fare_covers_people": 4, "operating_notes": "Open daily.",
    "transfer_notes": "Park by the gate.", "from_point": {"latitude": 0, "longitude": 0},
    "to_point": {"latitude": 0.02, "longitude": 0.03}}'::jsonb,
  'a leg');
select is(
  (select jsonb_agg(to_jsonb(p) - array['id', 'revision_id', 'route_id', 'updated_at']
      || jsonb_build_object('route', tests.n(p.route_id)) order by p.label)
    from app.prices p where p.id in (tests.id(461), tests.id(462))),
  '[{"kind": "parking", "label": "Parking", "amount_min_centavos": 2000,
      "amount_max_centavos": 2000, "basis": "vehicle", "covers_people": null,
      "is_optional": false, "unit_label": null, "notes": null, "route": 311},
    {"kind": "entrance", "label": "Senior", "amount_min_centavos": 4000,
      "amount_max_centavos": 4500, "basis": "person", "covers_people": 2,
      "is_optional": true, "unit_label": "per head", "notes": "Bring an ID.",
      "route": null}]'::jsonb,
  'a fee of a route and a fee of the place');
select is(
  (select to_jsonb(o) - array['id', 'revision_id'] from app.offers o where o.id = tests.id(561)),
  '{"title": "Agahan set", "description": "Rice meals.", "inclusions": "Coffee.",
    "exclusions": "Dessert.", "amount_min_centavos": 9900, "amount_max_centavos": 12900,
    "basis": "group", "covers_people": 4, "valid_from": "2026-12-01",
    "valid_until": "2027-01-31", "terms": "Until 10 AM."}'::jsonb,
  'an offer');
select is(
  (select jsonb_agg(jsonb_build_array(tests.n(ph.asset_id), ph.display_order, ph.alt_text,
      ph.derivative_path) order by ph.display_order)
    from app.photos ph where ph.revision_id = tests.id(203)),
  '[[702, 1, "The counter", null], [701, 2, null, null]]'::jsonb,
  'and a photo, which has no approved image yet');
select tests.sign_in(2);

select tests.stored(203) as before \gset
select is(tests.error(tests.save(203, :'before'::jsonb)), 'true  ',
  'what was read can be saved again as it is');
select is(tests.stored(203), :'before'::jsonb, 'and nothing changes');

-- A refused save changes nothing, however far it got.
select tests.version(203) as version \gset
select is(
  tests.error(tests.save(203, tests.content() || jsonb_build_object(
    'routes', jsonb_build_array(jsonb_set(tests.content() #> '{routes,0}', '{routeId}',
      to_jsonb(tests.id(313)))),
    'photos', jsonb_build_array(jsonb_build_object('assetId', tests.id(703), 'altText', null))))),
  'false VALIDATION_FAILED {"content.photos.0.assetId": "unknown"}',
  'a save that breaks a rule in its last photo is refused');
select is(tests.stored(203), :'before'::jsonb, 'and leaves the whole draft as it was');
select is(tests.version(203), :version, 'at the same version');
reset role;
select is(
  (select count(*)::integer from app.routes where id = tests.id(313)), 0,
  'with no trace of the new route it named');

-- Emptying the lists.
select tests.sign_in(2);
select is(
  tests.error(tests.save(203, tests.content()
    || '{"routes": [], "prices": [], "offers": [], "photos": []}')),
  'true  ', 'a listing may be saved with empty lists');
select is(
  tests.stored(203) - 'place',
  '{"routes": [], "prices": [], "offers": [], "photos": []}'::jsonb,
  'which removes every route, fee, offer and photo of the draft');
reset role;
select is(
  (select count(*)::integer from app.routes where place_id = tests.id(102)), 0,
  'a route nobody published goes with the last draft that used it');
select is(
  (select count(*)::integer from private.media_assets
    where id in (tests.id(701), tests.id(702))), 2,
  'the uploads stay');

-- A draft never reaches into the revision it started from.
select tests.sign_in(1);
select tests.stored(201) as public \gset
select is(
  tests.error(tests.save(202, tests.stored(202)
    || '{"routes": [], "prices": [], "offers": []}')),
  'true  ', 'a draft may drop the routes, fees and offers its base has');
select is(tests.stored(201), :'public'::jsonb, 'the published revision keeps all of them');
reset role;
select is(
  (select count(*)::integer from app.routes where id in (tests.id(301), tests.id(302))), 2,
  'and a published route keeps its identity');
select tests.sign_in(1);
select tests.stored(201) #> '{routes,0}' as commute \gset
select is(
  tests.error(tests.save(202, jsonb_set(tests.stored(202), '{routes}',
    jsonb_build_array(:'commute'::jsonb || '{"direction": "from_place"}')))),
  'false VALIDATION_FAILED {"content.routes.0.direction": "immutable"}',
  'a route that was published cannot change its direction');
select is(
  tests.error(tests.save(202, jsonb_set(tests.stored(202), '{routes}',
    jsonb_build_array(:'commute'::jsonb || '{"variant": "own_vehicle"}')))),
  'false VALIDATION_FAILED {"content.routes.0.variant": "immutable"}', 'nor its variant');
select is(
  tests.error(tests.save(202, jsonb_set(tests.stored(202), '{routes}',
    jsonb_build_array(:'commute'::jsonb)))),
  'true  ', 'it returns to the draft unchanged under its own ID');
reset role;
select tests.sign_in(2);
select is(
  tests.error(tests.save(203, jsonb_set(tests.content(), '{routes,0}',
    (tests.content() #> '{routes,0}') || jsonb_build_object(
      'routeId', tests.id(314), 'direction', 'from_place')))),
  'true  ', 'a new route is saved one way');
select is(
  tests.error(tests.save(203, jsonb_set(tests.content(), '{routes,0}',
    (tests.content() #> '{routes,0}') || jsonb_build_object(
      'routeId', tests.id(314), 'variant', 'own_vehicle')))),
  'true  ', 'and may still change direction and variant while only this draft has it');

-- Opening a draft ---------------------------------------------------------------

reset role;
insert into private.place_members (place_id, user_id, kind) values
  (tests.id(103), tests.id(3), 'owner'), (tests.id(104), tests.id(3), 'owner');
create function tests.open(
  place integer, source integer, published integer, key integer default null
) returns jsonb language sql as $$
  select api.open_draft_v1(tests.cmd(coalesce(key, nextval('tests.keys')::integer),
    jsonb_build_object('placeId', tests.id(place), 'sourceRevisionId', tests.id(source),
      'expectedPublishedRevisionId', tests.id(published))))
$$;
-- A revision that a command made, with its review state.
create function tests.draft(revision uuid) returns jsonb language sql as $$
  select api.get_draft_v1(jsonb_build_object('revisionId', revision)) -> 'data'
$$;
-- Save such a revision at version one.
create function tests.save_new(revision uuid, content jsonb) returns jsonb language sql as $$
  select api.save_draft_v1(tests.cmd(nextval('tests.keys')::integer, jsonb_build_object(
    'revisionId', revision, 'expectedEditVersion', 1, 'content', content)))
$$;
-- A listing without the IDs that a copy renews.
create function tests.unnumbered(content jsonb) returns jsonb language sql as $$
  select content || jsonb_build_object(
    'prices', coalesce((select jsonb_agg(e.price - 'priceId' order by e.n)
      from jsonb_array_elements(content -> 'prices') with ordinality as e (price, n)), '[]'),
    'offers', coalesce((select jsonb_agg(e.offer - 'offerId' order by e.n)
      from jsonb_array_elements(content -> 'offers') with ordinality as e (offer, n)), '[]'))
$$;
create function tests.workflow(revision uuid) returns text language sql security definer as $$
  select r.revision_no || ' by ' || tests.n(w.author_id)
  from private.revision_workflows w join app.place_revisions r on r.id = w.revision_id
  where w.revision_id = revision
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Who may open.
select tests.sign_out();
select throws_ok($$ select tests.open(104, 206, 206, 20) $$, '42501', null,
  'a visitor cannot open a draft at all');
reset role;
select tests.sign_in(8);
select is(tests.error(tests.open(104, 206, 206)), 'false FORBIDDEN {"email": "unconfirmed"}',
  'opening a draft needs a confirmed email');
reset role;
select tests.sign_in(2);
select is(tests.error(tests.open(104, 206, 206)), 'false NOT_FOUND ',
  'a member cannot open a draft of a place they do not manage');
reset role;
select tests.sign_in(4);
select is(tests.error(tests.open(101, 201, 201)), 'false NOT_FOUND ', 'nor can a revoked member');
reset role;
select tests.sign_in(5, 'aal2');
select is(tests.error(tests.open(104, 206, 206)), 'false NOT_FOUND ',
  'nor a moderator, who reviews listings and does not write them');
reset role;
select tests.sign_in(3);
select tests.refill();
select is(tests.error(tests.open(199, null, null)), 'false NOT_FOUND ',
  'a place that does not exist is not found');

-- The request.
select is(
  tests.error(api.open_draft_v1(tests.cmd(21, jsonb_build_object('placeId', tests.id(104),
    'sourceRevisionId', tests.id(206), 'expectedPublishedRevisionId', tests.id(206),
    'authorId', tests.id(1))))),
  'false VALIDATION_FAILED {"authorId": "unknown"}',
  'opening takes no field outside its contract');
select is(
  tests.error(api.open_draft_v1(tests.cmd(22, jsonb_build_object(
    'sourceRevisionId', tests.id(206), 'expectedPublishedRevisionId', tests.id(206))))),
  'false VALIDATION_FAILED {"placeId": "required"}', 'it names the place');
select is(
  tests.error(api.open_draft_v1(tests.cmd(23, jsonb_build_object('placeId', '104',
    'sourceRevisionId', tests.id(206), 'expectedPublishedRevisionId', tests.id(206))))),
  'false VALIDATION_FAILED {"placeId": "format"}', 'by a full ID');
select is(
  tests.error(api.open_draft_v1(tests.cmd(24, jsonb_build_object('placeId', tests.id(104),
    'expectedPublishedRevisionId', tests.id(206))))),
  'false VALIDATION_FAILED {"sourceRevisionId": "required"}',
  'it says which revision to copy, even when that is none');
select is(
  tests.error(api.open_draft_v1(tests.cmd(25, jsonb_build_object('placeId', tests.id(104),
    'sourceRevisionId', 206, 'expectedPublishedRevisionId', tests.id(206))))),
  'false VALIDATION_FAILED {"sourceRevisionId": "format"}', 'by a full ID');
select is(
  tests.error(api.open_draft_v1(tests.cmd(26, jsonb_build_object('placeId', tests.id(104),
    'sourceRevisionId', tests.id(206))))),
  'false VALIDATION_FAILED {"expectedPublishedRevisionId": "required"}',
  'and which revision it believes is published, even when that is none');
select is(
  tests.error(api.open_draft_v1(tests.cmd(27, jsonb_build_object('placeId', tests.id(104),
    'sourceRevisionId', tests.id(206), 'expectedPublishedRevisionId', true)))),
  'false VALIDATION_FAILED {"expectedPublishedRevisionId": "format"}', 'by a full ID');

-- Where a draft may start from.
select is(tests.error(tests.open(104, 206, 205)),
  'false CONFLICT {"expectedPublishedRevisionId": "stale"}',
  'a draft opens only against the published revision the sender has seen');
select is(tests.error(tests.open(104, 206, null)),
  'false CONFLICT {"expectedPublishedRevisionId": "stale"}',
  'and a listed place always has one');
select is(tests.error(tests.open(104, null, 206)),
  'false VALIDATION_FAILED {"sourceRevisionId": "required"}',
  'a draft of a published place starts from a revision');
select is(tests.error(tests.open(104, 299, 206)),
  'false NOT_FOUND {"sourceRevisionId": "unknown"}', 'which must exist');
select is(tests.error(tests.open(104, 207, 206)),
  'false NOT_FOUND {"sourceRevisionId": "unknown"}', 'and belong to the place');
select is(tests.error(tests.open(104, 205, 206)),
  'false CONFLICT {"sourceRevisionId": "outdated"}',
  'a revision that was replaced is too old to start from');

-- Opening from the published revision.
select tests.stored(206) as shore \gset
select tests.open(104, 206, 206, 28) as opened \gset
select :'opened'::jsonb #>> '{data,revisionId}' as d104 \gset
select is(
  (:'opened'::jsonb -> 'data') - 'revisionId',
  jsonb_build_object('placeId', tests.id(104), 'baseRevisionId', tests.id(206), 'editVersion', 1),
  'opening answers with the place, the base and version one');
select isnt(:'d104'::text, tests.id(206)::text, 'and with a revision of its own');
select is(:'opened'::jsonb #> '{meta,replayed}', 'false'::jsonb, 'it is not a replay');
select is(
  tests.draft(:'d104') - 'content',
  jsonb_build_object(
    'placeId', tests.id(104), 'revisionId', :'d104'::text, 'status', 'draft', 'editVersion', 1,
    'baseRevisionId', tests.id(206), 'publishedRevisionId', tests.id(206),
    'ownerFeedback', null, 'submittedAt', null, 'reviewedAt', null),
  'the new draft is based on the published revision');
select is(tests.draft(:'d104') -> 'content', :'shore'::jsonb, 'and holds the same listing');
select is(tests.workflow(:'d104'), '3 by 3',
  'it takes the next revision number of its place and names its author');
select is(tests.audit(28), 'draft.create revision ->draft', 'opening is on the audit trail');
select is(tests.sender(28), 3, 'under the member who opened it');

select is(tests.open(104, 206, 206, 28) -> 'data', :'opened'::jsonb -> 'data',
  'the same request sent again returns the first answer');
select is(tests.open(104, 206, 206, 28) #> '{meta,replayed}', 'true'::jsonb,
  'and says it is a replay');
select is(tests.error(tests.open(104, 205, 206, 28)), 'false KEY_REUSE ',
  'a key cannot carry a different request');
select is(tests.error(tests.open(104, 206, 206)),
  'false CONFLICT {"placeId": "open_revision"}', 'a place has one open revision at a time');
reset role;
select is(
  (select count(*)::integer from private.revision_workflows
    where place_id = tests.id(104) and status = 'draft'), 1,
  'so none of those opened a second draft');
update private.place_members set revoked_at = now()
where place_id = tests.id(104) and user_id = tests.id(3);
select tests.sign_in(3);
select is(tests.error(tests.open(104, 206, 206, 28)), 'false NOT_FOUND ',
  'a replay is refused once the sender has lost the place');
reset role;
update private.place_members set revoked_at = null
where place_id = tests.id(104) and user_id = tests.id(3);
select tests.sign_in(3);

select is(
  tests.error(tests.save_new(:'d104', jsonb_set(:'shore'::jsonb, '{routes}',
    (:'shore'::jsonb -> 'routes') || jsonb_build_array(
      (:'shore'::jsonb #> '{routes,0}') || jsonb_build_object('routeId', tests.id(304)))))),
  'false VALIDATION_FAILED {"content.routes.1.routeId": "removed"}',
  'a route that was removed from the listing does not come back under its old ID');
select is(tests.save_new(:'d104', :'shore'::jsonb) #> '{data,editVersion}', '2'::jsonb,
  'a draft opened from the published revision can be saved as it was read');

-- A withdrawn place.
select tests.open(103, 204, 204) as ridge \gset
select :'ridge'::jsonb #>> '{data,revisionId}' as d103 \gset
select is(:'ridge'::jsonb #> '{data,baseRevisionId}', to_jsonb(tests.id(204)),
  'a manager opens a draft of a withdrawn place from its last published revision');
select is(
  tests.error(tests.save_new(:'d103', tests.draft(:'d103') -> 'content')), 'true  ',
  'and its routes keep their IDs, ready for a relisting');

-- A member keeps at most fifty drafts.
reset role;
update private.revision_workflows set status = 'rejected' where revision_id = :'d103';
insert into app.places (id) select tests.id(5000 + n) from generate_series(1, 49) n;
insert into app.place_revisions (id, place_id, revision_no)
select tests.id(6000 + n), tests.id(5000 + n), 1 from generate_series(1, 49) n;
insert into private.revision_workflows (revision_id, place_id, author_id)
select tests.id(6000 + n), tests.id(5000 + n), tests.id(3) from generate_series(1, 49) n;
select tests.sign_in(3);
select tests.open(103, 204, 204) as full \gset
select is(tests.error(:'full'::jsonb), 'false RATE_LIMITED {"quota": "stored_drafts"}',
  'a member with fifty drafts cannot open another');
select is(:'full'::jsonb #> '{error,retryAfterSeconds}', null::jsonb,
  'and is not told to wait, because waiting frees no draft');
reset role;
delete from private.revision_workflows where revision_id = tests.id(6049);
select tests.sign_in(3);
select is(tests.open(103, 204, 204) -> 'ok', 'true'::jsonb,
  'with forty-nine there is room for one more');

-- Opening from a rejected revision, and copying a full listing.
reset role;
insert into app.photos (place_id, revision_id, asset_id, display_order, alt_text, derivative_path)
values (tests.id(101), tests.id(201), tests.id(703), 1, 'The falls', 'derived/test-703.webp');
update private.revision_workflows
set status = 'rejected', owner_feedback = 'Add the fare.', reviewed_at = now(),
  reviewer_id = tests.id(5), base_revision_id = null
where revision_id = tests.id(202);
select tests.sign_in(1);
select tests.stored(201) as falls \gset
select tests.stored(202) as edited \gset
select is(
  (tests.draft(tests.id(202)) - 'content') - 'reviewedAt',
  jsonb_build_object(
    'placeId', tests.id(101), 'revisionId', tests.id(202), 'status', 'rejected',
    'editVersion', (select tests.version(202)), 'baseRevisionId', null,
    'publishedRevisionId', tests.id(201), 'ownerFeedback', 'Add the fare.',
    'submittedAt', null),
  'a manager reads why a revision was rejected');
select is(
  tests.draft(tests.id(202)) ->> 'reviewedAt',
  to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'and when');
select is(tests.error(tests.open(101, 202, 201)),
  'false CONFLICT {"sourceRevisionId": "outdated"}',
  'a rejected revision that started from an older base is too old as well');
reset role;
update private.revision_workflows set base_revision_id = tests.id(201)
where revision_id = tests.id(202);
select tests.sign_in(1);
select tests.open(101, 202, 201) as reopened \gset
select :'reopened'::jsonb #>> '{data,revisionId}' as d101 \gset
select is(
  tests.draft(:'d101') - 'revisionId',
  jsonb_build_object(
    'placeId', tests.id(101), 'status', 'draft', 'editVersion', 1,
    'baseRevisionId', tests.id(201), 'publishedRevisionId', tests.id(201),
    'ownerFeedback', null, 'submittedAt', null, 'reviewedAt', null,
    'content', :'edited'::jsonb),
  'a rejected revision is reopened as a fresh draft on the same base, without its feedback');
reset role;
update private.revision_workflows set status = 'rejected' where revision_id = :'d101';
select tests.sign_in(1);
select tests.open(101, 201, 201) as copied \gset
select :'copied'::jsonb #>> '{data,revisionId}' as copy \gset
select is(
  tests.unnumbered(tests.draft(:'copy') -> 'content'), tests.unnumbered(:'falls'::jsonb),
  'a copy of the published revision holds its place, routes, legs, fees, offers and photos');
select is(jsonb_array_length(tests.draft(:'copy') #> '{content,prices}'), 5,
  'with all five fees');
select is(
  (select count(*)::integer
    from jsonb_array_elements(tests.draft(:'copy') #> '{content,prices}') as e (price)
    where (e.price ->> 'priceId')::uuid in (select tests.id(n) from generate_series(401, 406) n)),
  0, 'each under a new ID');
select isnt(tests.draft(:'copy') #>> '{content,offers,0,offerId}', tests.id(501)::text,
  'and its offer under a new ID too');
select is(tests.workflow(:'copy'), '4 by 1', 'the copy takes the next revision number');
select is(tests.stored(201), :'falls'::jsonb, 'the published revision is as it was');
select is(
  tests.error(tests.save_new(:'copy', tests.draft(:'copy') -> 'content')), 'true  ',
  'a copy can be saved as it was read');
reset role;
select is(
  (select derivative_path from app.photos where revision_id = :'copy'), null::text,
  'a copied photo waits for its own approval');

-- A place that was never published.
select tests.sign_in(2);
select tests.refill();
select is(tests.error(tests.open(102, null, null)),
  'false CONFLICT {"placeId": "open_revision"}', 'a new place already has its first draft');
select is(tests.error(tests.save(203, tests.rich())), 'true  ', 'which is filled in');
reset role;
update private.revision_workflows set status = 'submitted', submitted_at = now()
where revision_id = tests.id(203);
select tests.sign_in(2);
select is(tests.error(tests.open(102, null, null)),
  'false CONFLICT {"placeId": "open_revision"}', 'and a submitted revision counts as open');
reset role;
update private.revision_workflows
set status = 'rejected', owner_feedback = 'Add a route.', reviewed_at = now()
where revision_id = tests.id(203);
select tests.sign_in(2);
select tests.stored(203) as kapihan \gset
select is(tests.error(tests.open(102, 203, 203)),
  'false CONFLICT {"expectedPublishedRevisionId": "stale"}',
  'a place that was never published has no published revision to expect');
select tests.open(102, 203, null) as retried \gset
select :'retried'::jsonb #>> '{data,revisionId}' as d102 \gset
select is(:'retried'::jsonb #> '{data,baseRevisionId}', 'null'::jsonb,
  'its draft has no base');
select is(
  tests.unnumbered(tests.draft(:'d102') -> 'content'), tests.unnumbered(:'kapihan'::jsonb),
  'a rejected first draft is reopened with its listing');
reset role;
update private.revision_workflows set status = 'rejected' where revision_id = :'d102';
select tests.sign_in(2);
select is(
  tests.error(api.open_draft_v1(tests.cmd(29, jsonb_build_object(
    'placeId', tests.id(102), 'expectedPublishedRevisionId', null)))),
  'false VALIDATION_FAILED {"sourceRevisionId": "required"}',
  'an empty draft is asked for by name: the source is sent as null, not left out');
select tests.open(102, null, null) #>> '{data,revisionId}' as blank \gset
select is(
  tests.draft(:'blank') -> 'content',
  '{"place": {"name": null, "category": null, "kind": null, "description": null,
      "area": {"provinceCode": null, "provinceName": null, "municipalityCode": null,
        "municipalityName": null, "barangayCode": null, "barangayName": null},
      "location": null, "hours": null, "contact": null, "sourceLabel": null},
    "routes": [], "prices": [], "offers": [], "photos": []}'::jsonb,
  'or the place starts over from an empty draft');

-- Discarding a draft ------------------------------------------------------------

reset role;
create function tests.discard(revision uuid, version integer, key integer default null)
returns jsonb language sql as $$
  select api.discard_draft_v1(tests.cmd(coalesce(key, nextval('tests.keys')::integer),
    jsonb_build_object('revisionId', revision, 'expectedEditVersion', version)))
$$;
-- How many rows a revision still has, in every table that can hold one.
create function tests.rows_of(revision uuid) returns integer language sql security definer as $$
  select (select count(*) from app.place_revisions where id = revision)::integer
    + (select count(*) from private.revision_workflows where revision_id = revision)::integer
    + (select count(*) from app.route_versions where revision_id = revision)::integer
    + (select count(*) from app.route_legs where revision_id = revision)::integer
    + (select count(*) from app.prices where revision_id = revision)::integer
    + (select count(*) from app.offers where revision_id = revision)::integer
    + (select count(*) from app.photos where revision_id = revision)::integer
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Who may discard.
select tests.sign_out();
select throws_ok(format($$ select tests.discard(%L, 2, 30) $$, :'d104'), '42501', null,
  'a visitor cannot discard a draft at all');
reset role;
select tests.sign_in(2);
select tests.refill();
select is(tests.error(tests.discard(:'d104', 2)), 'false NOT_FOUND ',
  'a member cannot discard the draft of a place they do not manage');
reset role;
select tests.sign_in(4);
select is(tests.error(tests.discard(:'copy', 2)), 'false NOT_FOUND ', 'nor can a revoked member');
reset role;
select tests.sign_in(5, 'aal2');
select is(tests.error(tests.discard(:'d104', 2)), 'false NOT_FOUND ', 'nor a moderator');
reset role;
select tests.sign_in(3);
select is(tests.error(tests.discard(tests.id(299), 1)), 'false NOT_FOUND ',
  'a draft that does not exist is not found');

-- The request.
select is(
  tests.error(api.discard_draft_v1(tests.cmd(31, jsonb_build_object(
    'revisionId', :'d104'::text, 'expectedEditVersion', 2, 'placeId', tests.id(104))))),
  'false VALIDATION_FAILED {"placeId": "unknown"}',
  'discarding takes no field outside its contract');
select is(
  tests.error(api.discard_draft_v1(tests.cmd(32, '{"expectedEditVersion": 2}'))),
  'false VALIDATION_FAILED {"revisionId": "required"}', 'it names the draft');
select is(
  tests.error(api.discard_draft_v1(tests.cmd(33,
    '{"revisionId": "d104", "expectedEditVersion": 2}'))),
  'false VALIDATION_FAILED {"revisionId": "format"}', 'by a full ID');
select is(
  tests.error(api.discard_draft_v1(tests.cmd(34, jsonb_build_object(
    'revisionId', :'d104'::text)))),
  'false VALIDATION_FAILED {"expectedEditVersion": "required"}',
  'and the version it was read at');
select is(
  tests.error(api.discard_draft_v1(tests.cmd(35, jsonb_build_object(
    'revisionId', :'d104'::text, 'expectedEditVersion', '2')))),
  'false VALIDATION_FAILED {"expectedEditVersion": "type"}', 'as a number');
select is(tests.error(tests.discard(:'d104', 0)),
  'false VALIDATION_FAILED {"expectedEditVersion": "range"}', 'from one up');

-- Only the draft as the sender last read it.
select is(tests.error(tests.discard(:'d104', 1)),
  'false CONFLICT {"expectedEditVersion": "stale"}',
  'a draft that was saved since is not discarded');
select is(tests.error(tests.discard(tests.id(206), 1)),
  'false CONFLICT {"revisionId": "not_draft"}', 'a published revision cannot be discarded');
select is(tests.error(tests.discard(:'d103', 2)),
  'false CONFLICT {"revisionId": "not_draft"}', 'nor a rejected one');
reset role;
update private.revision_workflows set status = 'submitted', submitted_at = now()
where revision_id = :'d104';
select tests.sign_in(3);
select is(tests.error(tests.discard(:'d104', 2)),
  'false CONFLICT {"revisionId": "not_draft"}', 'nor one that waits for review');
reset role;
update private.revision_workflows set status = 'draft', submitted_at = null
where revision_id = :'d104';
select tests.sign_in(3);
select is(tests.draft(:'d104') ->> 'editVersion', '2', 'none of those refusals touched the draft');

-- Discarding, and what is left.
select tests.discard(:'d104', 2, 36) as gone \gset
select is(
  :'gone'::jsonb -> 'data',
  jsonb_build_object('placeId', tests.id(104), 'revisionId', :'d104'::text, 'status', 'discarded'),
  'discarding answers with the draft it removed');
select is(:'gone'::jsonb #> '{meta,replayed}', 'false'::jsonb, 'and is not a replay');
select is(
  tests.error(api.get_draft_v1(jsonb_build_object('revisionId', :'d104'::text))),
  'false NOT_FOUND ', 'the draft can no longer be read');
select is(tests.rows_of(:'d104'), 0, 'nothing of it is left in any table');
select is(tests.stored(206), :'shore'::jsonb, 'the published revision it copied is untouched');
select is(tests.audit(36), 'draft.discard revision draft>discarded',
  'the discard is on the audit trail');
select is(tests.sender(36), 3, 'under the member who sent it');

select is(tests.discard(:'d104', 2, 36) -> 'data', :'gone'::jsonb -> 'data',
  'the same request sent again returns the first answer');
select is(tests.discard(:'d104', 2, 36) #> '{meta,replayed}', 'true'::jsonb,
  'and says it is a replay');
select is(tests.error(tests.discard(:'d104', 3, 36)), 'false KEY_REUSE ',
  'a key cannot carry a different request');
select is(tests.error(tests.discard(:'d104', 2)), 'false NOT_FOUND ',
  'a second discard under a new key finds nothing');
reset role;
update private.place_members set revoked_at = now()
where place_id = tests.id(104) and user_id = tests.id(3);
select tests.sign_in(3);
select is(tests.error(tests.discard(:'d104', 2, 36)), 'false NOT_FOUND ',
  'a replay is refused once the sender has lost the place');
reset role;
update private.place_members set revoked_at = null
where place_id = tests.id(104) and user_id = tests.id(3);
select tests.sign_in(3);
select is(tests.open(104, 206, 206) -> 'ok', 'true'::jsonb,
  'the place is free for a new draft');

-- Routes and uploads. Any manager may discard, with a confirmed email or not.
reset role;
insert into private.place_members (place_id, user_id, kind)
values (tests.id(102), tests.id(8), 'tourism_desk');
select tests.sign_in(2);
select is(
  tests.error(tests.save_new(:'blank', jsonb_set(tests.content(), '{routes,0,routeId}',
    to_jsonb(tests.id(311))) || '{"prices": [], "offers": []}')),
  'false VALIDATION_FAILED {"content.routes.0.variant": "immutable"}',
  'a route keeps its variant in every revision that holds it, published or not');
select is(
  tests.error(tests.save_new(:'blank', tests.content() || jsonb_build_object(
    'routes', jsonb_build_array(
      (tests.content() #> '{routes,0}') || jsonb_build_object(
        'routeId', tests.id(311), 'variant', 'own_vehicle'),
      jsonb_set(tests.content() #> '{routes,0}', '{routeId}', to_jsonb(tests.id(320)))),
    'prices', jsonb_build_array(
      jsonb_set(tests.content() #> '{prices,0}', '{priceId}', to_jsonb(tests.id(471)))),
    'offers', jsonb_build_array(
      jsonb_set(tests.content() #> '{offers,0}', '{offerId}', to_jsonb(tests.id(571)))),
    'photos', jsonb_build_array(jsonb_build_object('assetId', tests.id(701), 'altText', null))))),
  'true  ', 'a draft is saved with a route of its own, a route of an older revision and a photo');
reset role;
select tests.sign_in(8);
select is(tests.discard(:'blank', 2) -> 'ok', 'true'::jsonb,
  'a tourism desk member discards it, and needs no confirmed email to do so');
reset role;
select is(tests.rows_of(:'blank'), 0, 'the draft is gone with its routes, fees, offers and photo');
select is(
  (select string_agg(tests.n(id)::text, ' ' order by id) from app.routes
    where place_id = tests.id(102)),
  '310 311 312',
  'a route only that draft had goes with it, and those an older revision holds stay');
select is(
  (select count(*)::integer from private.media_assets where id = tests.id(701)), 1,
  'the upload stays');

-- Submitting a revision ---------------------------------------------------------

reset role;
create function tests.submit(revision uuid, version integer, key integer default null)
returns jsonb language sql as $$
  select api.submit_revision_v1(tests.cmd(coalesce(key, nextval('tests.keys')::integer),
    jsonb_build_object('revisionId', revision, 'expectedEditVersion', version)))
$$;
-- A path inside one route of a listing, as a submission reports it.
create function tests.in_route(route integer, field text) returns text language sql as $$
  select 'content.routes.' || tests.id(route) || '.' || field
$$;
create function tests.submissions(member integer) returns integer
language sql security definer as $$
  select request_count from private.rate_buckets
  where subject_hash = tests.id(member)::text and action = 'submit_revision:day'
$$;
grant execute on all functions in schema tests to anon, authenticated;
insert into private.media_assets (id, place_id, state, rights_confirmed) values
  (tests.id(704), tests.id(102), 'ready', false),
  (tests.id(705), tests.id(102), 'quarantined', true);

-- Who may submit.
select tests.sign_out();
select throws_ok(format($$ select tests.submit(%L, 2, 40) $$, :'copy'), '42501', null,
  'a visitor cannot submit a revision at all');
reset role;
select tests.sign_in(8);
select tests.refill();
select is(tests.error(tests.submit(:'copy', 2)), 'false FORBIDDEN {"email": "unconfirmed"}',
  'submitting needs a confirmed email');
reset role;
select tests.sign_in(2);
select is(tests.error(tests.submit(:'copy', 2)), 'false NOT_FOUND ',
  'a member cannot submit the draft of a place they do not manage');
reset role;
select tests.sign_in(4);
select is(tests.error(tests.submit(:'copy', 2)), 'false NOT_FOUND ', 'nor can a revoked member');
reset role;
select tests.sign_in(5, 'aal2');
select is(tests.error(tests.submit(:'copy', 2)), 'false NOT_FOUND ', 'nor a moderator');
reset role;
select tests.sign_in(1);
select is(tests.error(tests.submit(tests.id(299), 1)), 'false NOT_FOUND ',
  'a draft that does not exist is not found');

-- The request.
select is(
  tests.error(api.submit_revision_v1(tests.cmd(41, jsonb_build_object(
    'revisionId', :'copy'::text, 'expectedEditVersion', 2, 'content', '{}'::jsonb)))),
  'false VALIDATION_FAILED {"content": "unknown"}',
  'submitting takes no listing: it sends the draft as it was saved');
select is(
  tests.error(api.submit_revision_v1(tests.cmd(42, '{"expectedEditVersion": 2}'))),
  'false VALIDATION_FAILED {"revisionId": "required"}', 'it names the draft');
select is(
  tests.error(api.submit_revision_v1(tests.cmd(43,
    '{"revisionId": "copy", "expectedEditVersion": 2}'))),
  'false VALIDATION_FAILED {"revisionId": "format"}', 'by a full ID');
select is(
  tests.error(api.submit_revision_v1(tests.cmd(44, jsonb_build_object(
    'revisionId', :'copy'::text)))),
  'false VALIDATION_FAILED {"expectedEditVersion": "required"}',
  'and the version the sender previewed');
select is(
  tests.error(api.submit_revision_v1(tests.cmd(45, jsonb_build_object(
    'revisionId', :'copy'::text, 'expectedEditVersion', 2.5)))),
  'false VALIDATION_FAILED {"expectedEditVersion": "type"}', 'as a whole number');
select is(tests.error(tests.submit(:'copy', 0)),
  'false VALIDATION_FAILED {"expectedEditVersion": "range"}', 'from one up');
select is(tests.error(tests.submit(:'copy', 1)),
  'false CONFLICT {"expectedEditVersion": "stale"}',
  'a draft that was saved since the preview is not submitted');
select is(tests.error(tests.submit(tests.id(201), 1)),
  'false CONFLICT {"revisionId": "not_draft"}', 'a published revision cannot be submitted');
select is(tests.error(tests.submit(tests.id(202), 2)),
  'false CONFLICT {"revisionId": "not_draft"}', 'nor a rejected one');

-- What a listing needs before review.
reset role;
select tests.sign_in(2);
select tests.open(102, null, null) #>> '{data,revisionId}' as fresh \gset
select tests.submit(:'fresh', 1) as empty \gset
select is(:'empty'::jsonb #>> '{error,code}', 'VALIDATION_FAILED',
  'an empty draft is not ready for review');
select is(
  :'empty'::jsonb #> '{error,fieldErrors}',
  '{"content.place.name": "required", "content.place.category": "required",
    "content.place.kind": "required", "content.place.area.municipalityCode": "required",
    "content.place.area.municipalityName": "required", "content.place.location": "required",
    "content.place.sourceLabel": "required", "content.routes": "required"}'::jsonb,
  'the answer lists everything the place still needs, and that it has no route');

select is(
  tests.error(tests.save_new(:'fresh', tests.content() || jsonb_build_object(
    'routes', jsonb_build_array(
      (tests.content() #> '{routes,0}') || jsonb_build_object(
        'routeId', tests.id(312), 'origin', '{"name": null, "point": null}'::jsonb,
        'destination', '{"name": null, "point": null}'::jsonb, 'sourceLabel', null,
        'legs', '[]'::jsonb),
      (tests.content() #> '{routes,0}') || jsonb_build_object(
        'routeId', tests.id(311), 'variant', 'own_vehicle',
        'legs', jsonb_build_array(
          tests.content() #> '{routes,0,legs,0}',
          (tests.content() #> '{routes,0,legs,1}')
            || '{"fromName": null, "toName": null, "effort": null}')),
      (tests.content() #> '{routes,0}') || jsonb_build_object(
        'routeId', tests.id(331), 'direction', 'from_place', 'variant', 'own_vehicle')),
    'prices', jsonb_build_array(
      tests.fee(481, 311, 'fuel', 'Fuel', null, null),
      tests.fee(483, 331, 'toll', 'Toll', 0, 'vehicle'),
      tests.fee(484, 331, 'parking', 'Parking', 2000, 'vehicle')),
    'offers', '[]'::jsonb,
    'photos', (
      select jsonb_agg(jsonb_build_object('assetId', tests.id(n), 'altText', null) order by n)
      from unnest(array[701, 702, 704, 705]) n)))),
  'true  ', 'a draft may be saved with gaps in its routes and with unfinished uploads');
select tests.submit(:'fresh', 2) as gaps \gset
select is(:'gaps'::jsonb #>> '{error,code}', 'VALIDATION_FAILED', 'but not submitted');
select is(
  :'gaps'::jsonb #> '{error,fieldErrors}',
  jsonb_build_object(
    tests.in_route(312, 'origin.name'), 'required',
    tests.in_route(312, 'origin.point'), 'required',
    tests.in_route(312, 'destination.name'), 'required',
    tests.in_route(312, 'destination.point'), 'required',
    tests.in_route(312, 'sourceLabel'), 'required',
    tests.in_route(312, 'legs'), 'required',
    tests.in_route(311, 'legs.1.fromName'), 'required',
    tests.in_route(311, 'legs.1.toName'), 'required',
    tests.in_route(311, 'legs.1.effort'), 'required',
    tests.in_route(311, 'prices.toll'), 'required',
    tests.in_route(311, 'prices.parking'), 'required',
    tests.in_route(331, 'prices.fuel'), 'required',
    'content.photos.' || tests.id(702), 'not_ready',
    'content.photos.' || tests.id(704), 'rights_unconfirmed',
    'content.photos.' || tests.id(705), 'not_ready'),
  'the answer names each route by its ID and lists every gap, down to the costs of a drive');
select is(tests.draft(:'fresh') ->> 'status', 'draft', 'the draft stays a draft');

-- Unknown fares, times and hours do not hold a listing back.
select tests.content() || jsonb_build_object(
  'place', (tests.content() -> 'place') || jsonb_build_object(
    'description', null,
    'area', (tests.content() #> '{place,area}')
      || '{"provinceCode": null, "provinceName": null}'),
  'routes', jsonb_build_array((tests.content() #> '{routes,0}') || jsonb_build_object(
    'routeId', tests.id(311), 'variant', 'own_vehicle', 'availability', 'unknown',
    'legs', jsonb_build_array(
      (tests.content() #> '{routes,0,legs,1}') || jsonb_build_object(
        'meters', null, 'travelMinutes', null, 'waitMinutes', null),
      (tests.content() #> '{routes,0,legs,1}') || jsonb_build_object(
        'meters', null, 'travelMinutes', null, 'waitMinutes', null)))),
  'prices', jsonb_build_array(
    tests.fee(481, 311, 'fuel', 'Fuel', null, null),
    tests.fee(485, 311, 'toll', 'Toll', null, null),
    tests.fee(486, 311, 'parking', 'Parking', 0, 'vehicle')),
  'offers', '[]'::jsonb,
  'photos', jsonb_build_array(jsonb_build_object('assetId', tests.id(701), 'altText', null))
) as lean \gset
select is(
  tests.error(api.save_draft_v1(tests.cmd(nextval('tests.keys')::integer, jsonb_build_object(
    'revisionId', :'fresh'::text, 'expectedEditVersion', 2, 'content', :'lean'::jsonb)))),
  'true  ', 'a lean listing is saved');

-- A new place is submitted while its claim waits for review. A role or a claim
-- at another place does not stand in for it.
reset role;
insert into private.place_members (place_id, user_id, kind)
values (tests.id(105), tests.id(2), 'tourism_desk');
insert into private.management_claims (id, place_id, claimant_id, requested_kind, evidence)
values (tests.id(603), tests.id(104), tests.id(2), 'owner', 'A synthetic claim elsewhere.');
update private.management_claims set status = 'withdrawn' where id = tests.id(601);
select tests.sign_in(2);
select is(tests.error(tests.submit(:'fresh', 3)),
  'false CONFLICT {"placeId": "claim_required"}',
  'a creator who withdrew their claim cannot send the place to review');
reset role;
update private.management_claims set status = 'rejected' where id = tests.id(601);
insert into private.management_claims (id, place_id, claimant_id, requested_kind, evidence)
values (tests.id(602), tests.id(102), tests.id(3), 'owner', 'Another synthetic claim.');
select tests.sign_in(2);
select is(tests.error(tests.submit(:'fresh', 3)),
  'false CONFLICT {"placeId": "claim_required"}',
  'nor one whose claim was rejected, whoever else has claimed the place');
reset role;
update private.management_claims set status = 'pending' where id = tests.id(601);
select tests.sign_in(2);
select tests.submit(:'fresh', 3) as lean_sent \gset
select is(:'lean_sent'::jsonb #>> '{data,status}', 'submitted',
  'with a pending claim the listing is submitted, its fares, times and hours left unknown');

-- Submitting as a member of the place, and what follows.
reset role;
select tests.sign_in(1);
select tests.submit(:'copy', 2, 46) as sent \gset
select is(
  :'sent'::jsonb -> 'data',
  jsonb_build_object(
    'placeId', tests.id(101), 'revisionId', :'copy'::text, 'status', 'submitted',
    'editVersion', 2,
    'submittedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')),
  'a member submits the draft: the answer carries its state, version and time');
select is(:'sent'::jsonb #> '{meta,replayed}', 'false'::jsonb, 'and is not a replay');
select is(
  (tests.draft(:'copy') - 'content') - 'revisionId',
  jsonb_build_object(
    'placeId', tests.id(101), 'status', 'submitted', 'editVersion', 2,
    'baseRevisionId', tests.id(201), 'publishedRevisionId', tests.id(201),
    'ownerFeedback', null, 'reviewedAt', null,
    'submittedAt', :'sent'::jsonb #> '{data,submittedAt}'),
  'the revision reads back as submitted, and the published one is still in force');
select is(tests.audit(46), 'revision.submit revision draft>submitted',
  'the submission is on the audit trail');
select is(tests.sender(46), 1, 'under the member who sent it');
select is(tests.submissions(1), 1, 'and counts as one submission of the day');

select is(tests.submit(:'copy', 2, 46) -> 'data', :'sent'::jsonb -> 'data',
  'the same request sent again returns the first answer');
select is(tests.submit(:'copy', 2, 46) #> '{meta,replayed}', 'true'::jsonb,
  'and says it is a replay');
select is(tests.submissions(1), 1, 'without counting twice');
select is(tests.error(tests.submit(:'copy', 3, 46)), 'false KEY_REUSE ',
  'a key cannot carry a different request');
select is(tests.error(tests.submit(:'copy', 2)),
  'false CONFLICT {"revisionId": "not_draft"}', 'a revision is submitted once');
select is(
  tests.error(api.save_draft_v1(tests.cmd(nextval('tests.keys')::integer, jsonb_build_object(
    'revisionId', :'copy'::text, 'expectedEditVersion', 2, 'content', :'falls'::jsonb)))),
  'false CONFLICT {"revisionId": "not_draft"}', 'it cannot be saved while it waits for review');
select is(tests.error(tests.discard(:'copy', 2)),
  'false CONFLICT {"revisionId": "not_draft"}', 'nor discarded');
select is(tests.error(tests.open(101, 201, 201)),
  'false CONFLICT {"placeId": "open_revision"}', 'and the place takes no second draft');
reset role;
update private.place_members set revoked_at = now()
where place_id = tests.id(101) and user_id = tests.id(1);
select tests.sign_in(1);
select is(tests.error(tests.submit(:'copy', 2, 46)), 'false NOT_FOUND ',
  'a replay is refused once the sender has lost the place');
reset role;
update private.place_members set revoked_at = null
where place_id = tests.id(101) and user_id = tests.id(1);

-- Twenty submissions a day.
insert into private.place_members (place_id, user_id, kind)
values (tests.id(105), tests.id(1), 'owner');
select tests.sign_in(1);
select tests.open(105, 207, 207) #>> '{data,revisionId}' as d105 \gset
select is(
  tests.error(tests.save_new(:'d105', tests.content() || jsonb_build_object(
    'routes', jsonb_build_array(
      jsonb_set(tests.content() #> '{routes,0}', '{routeId}', to_jsonb(tests.id(340)))),
    'prices', '[]'::jsonb, 'offers', '[]'::jsonb))),
  'true  ', 'a second place gets a complete draft');
reset role;
update private.rate_buckets set request_count = 20
where subject_hash = tests.id(1)::text and action = 'submit_revision:day';
select tests.sign_in(1);
select tests.submit(:'d105', 2) as limited \gset
select is(tests.error(:'limited'::jsonb), 'false RATE_LIMITED {"quota": "submissions_per_day"}',
  'a member submits at most twenty revisions a day');
select ok((:'limited'::jsonb #>> '{error,retryAfterSeconds}')::integer between 1 and 86400,
  'and is told when the day ends');
select is(tests.draft(:'d105') ->> 'status', 'draft', 'the refused draft stays a draft');
reset role;
update private.rate_buckets set request_count = 19
where subject_hash = tests.id(1)::text and action = 'submit_revision:day';
select tests.sign_in(1);
select is(tests.submit(:'d105', 2) #>> '{data,status}', 'submitted',
  'the twentieth submission of the day is accepted');
select is(tests.submissions(1), 20, 'and a refused one was not counted');

-- Every operation above -----------------------------------------------------------
-- Each attempt is counted against its sender, a spent budget stops it, and an
-- ended session is refused before anything is counted.

reset role;
delete from private.rate_buckets;
select tests.sign_in(3);
select api.get_draft_v1('{}') as discard \gset
select api.open_draft_v1('{}') as discard \gset
select api.save_draft_v1('{}') as discard \gset
select api.discard_draft_v1('{}') as discard \gset
select api.submit_revision_v1('{}') as discard \gset
reset role;
select results_eq(
  $$ select action, request_count from private.rate_buckets
     where subject_hash = tests.id(3)::text order by 1 $$,
  $$ values ('command:day', 4), ('command:minute', 4), ('private_read:minute', 1) $$,
  'every refused attempt at a draft is counted');
delete from private.rate_buckets;
insert into private.rate_buckets (subject_hash, action, window_start, request_count) values
  (tests.id(3)::text, 'command:minute', date_trunc('minute', now(), 'UTC'), 60),
  (tests.id(3)::text, 'private_read:minute', date_trunc('minute', now(), 'UTC'), 120);
select tests.sign_in(3);
select is(
  array[
    tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(206)))),
    tests.error(tests.open(104, 206, 206, 60)),
    tests.error(tests.save(206, tests.content(), 1, 60)),
    tests.error(tests.discard(tests.id(206), 1, 60)),
    tests.error(tests.submit(tests.id(206), 1, 60))],
  array_fill('false RATE_LIMITED '::text, array[5]),
  'a spent budget stops every one of them');
reset role;
delete from private.rate_buckets;
update auth.sessions set not_after = now() - interval '1 second' where user_id = tests.id(3);
set local role authenticated;
select is(
  array[
    tests.error(api.get_draft_v1(jsonb_build_object('revisionId', tests.id(206)))),
    tests.error(tests.open(104, 206, 206, 60)),
    tests.error(tests.save(206, tests.content(), 1, 60)),
    tests.error(tests.discard(tests.id(206), 1, 60)),
    tests.error(tests.submit(tests.id(206), 1, 60))],
  array_fill('false UNAUTHENTICATED '::text, array[5]),
  'no draft operation trusts an ended session');
reset role;
select is((select count(*) from private.rate_buckets), 0::bigint, 'and none of those calls is counted');

-- A key is tied to one operation, so each command files its receipt under
-- its own name.
select results_eq(
  $$ select tests.n(idempotency_key) - 9000, operation from private.request_dedup
     where idempotency_key in (tests.id(9010), tests.id(9028), tests.id(9036), tests.id(9046))
     order by 1 $$,
  $$ values (10, 'save_draft_v1'), (28, 'open_draft_v1'), (36, 'discard_draft_v1'),
       (46, 'submit_revision_v1') $$,
  'every draft command files its receipt under its own name');

select * from finish();
rollback;
