-- B02, B05, B06 and B08 for accounts: profiles, new places and management
-- claims. Every command names its sender from the live session, is counted
-- against that sender, and applies once however often it is sent.
-- See docs/backend/write-contracts.md and docs/backend/transactions.md.
begin;
\ir fixtures.psql
select plan(207);

select tests.make_users();
select tests.make_listings();
delete from private.rate_buckets;

-- Profile -------------------------------------------------------------------

select tests.sign_out();
select throws_ok($$ select api.get_my_profile_v1('{}') $$, '42501', null,
  'a visitor cannot call a profile read at all');
select throws_ok(
  $$ select api.update_profile_v1(tests.cmd(1, '{"displayName": "Ana", "locale": "en"}')) $$,
  '42501', null, 'or a profile command');

reset role;
select tests.sign_in(2);
select is(
  api.get_my_profile_v1('{}') -> 'data',
  '{"displayName": null, "locale": "en", "updatedAt": null,
    "capabilities": {"contribute": true, "moderate": false, "admin": false}}'::jsonb,
  'a member without a profile reads empty defaults');
select is(tests.error(api.get_my_profile_v1('{"userId": "someone"}')),
  'false VALIDATION_FAILED {"userId": "unknown"}', 'a profile read takes no fields');
select is(tests.error(api.get_my_profile_v1('[]')), 'false BAD_REQUEST ',
  'a profile read needs a JSON object');

reset role;
select tests.sign_in(8);
select is(
  api.get_my_profile_v1('{}') #> '{data,capabilities}',
  '{"contribute": false, "moderate": false, "admin": false}'::jsonb,
  'a member with an unconfirmed email cannot contribute');
reset role;
select tests.sign_in(5, 'aal2');
select is(
  api.get_my_profile_v1('{}') #> '{data,capabilities}',
  '{"contribute": true, "moderate": true, "admin": false}'::jsonb,
  'a moderator with a second factor can review');
reset role;
select tests.sign_in(5);
select is(
  api.get_my_profile_v1('{}') #> '{data,capabilities}',
  '{"contribute": true, "moderate": false, "admin": false}'::jsonb,
  'a moderator without a second factor cannot');
reset role;
select tests.sign_in(6, 'aal2');
select is(
  api.get_my_profile_v1('{}') #> '{data,capabilities}',
  '{"contribute": true, "moderate": true, "admin": true}'::jsonb,
  'an admin with a second factor can review and administer');

-- Creating, replaying and changing a profile.
reset role;
select tests.sign_in(2);
select api.update_profile_v1(tests.cmd(1, '{"displayName": "  Ana Demo ", "locale": "fil"}')) as made \gset
select is(
  (:'made'::jsonb -> 'data') - 'updatedAt',
  '{"displayName": "Ana Demo", "locale": "fil"}'::jsonb,
  'a member creates their profile, with the name trimmed');
select ok(
  (:'made'::jsonb #>> '{data,updatedAt}') ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$'
    and :'made'::jsonb #> '{meta,replayed}' = 'false'::jsonb,
  'the answer carries the version time and is not a replay');
select is(
  api.get_my_profile_v1('{}') -> 'data',
  (:'made'::jsonb -> 'data') || '{"capabilities": {"contribute": true, "moderate": false, "admin": false}}',
  'the profile reads back as written');

select api.update_profile_v1(tests.cmd(1, '{"displayName": "  Ana Demo ", "locale": "fil"}')) as again \gset
select is(:'again'::jsonb -> 'data', :'made'::jsonb -> 'data',
  'the same command sent again returns the first answer');
select is(:'again'::jsonb #> '{meta,replayed}', 'true'::jsonb, 'and says it is a replay');
select is(
  tests.error(api.update_profile_v1(tests.cmd(1, '{"displayName": "Other", "locale": "fil"}'))),
  'false KEY_REUSE ', 'a key cannot carry a different command');
select is(
  api.get_my_profile_v1('{}') #>> '{data,displayName}', 'Ana Demo',
  'a refused reuse changes nothing');

select is(
  tests.error(api.update_profile_v1(tests.cmd(2, '{"displayName": "Ana", "locale": "en"}'))),
  'false CONFLICT {"expectedUpdatedAt": "stale"}',
  'changing a profile needs the version it was read at');
select is(
  tests.error(api.update_profile_v1(tests.cmd(3, '{"displayName": "Ana", "locale": "en",
    "expectedUpdatedAt": "2026-01-01T00:00:00.000000Z"}'))),
  'false CONFLICT {"expectedUpdatedAt": "stale"}', 'an old version is refused');
select api.update_profile_v1(tests.cmd(4, jsonb_build_object(
  'displayName', null, 'locale', 'en',
  'expectedUpdatedAt', :'made'::jsonb #>> '{data,updatedAt}'))) as changed \gset
select is(
  (:'changed'::jsonb -> 'data') - 'updatedAt', '{"displayName": null, "locale": "en"}'::jsonb,
  'a profile changes when the version matches, and a null name clears it');
select ok(
  (:'changed'::jsonb #>> '{data,updatedAt}') > (:'made'::jsonb #>> '{data,updatedAt}'),
  'each change moves the version time forward');
select is(
  tests.error(api.update_profile_v1(tests.cmd(5, jsonb_build_object(
    'displayName', 'Late', 'locale', 'en',
    'expectedUpdatedAt', :'made'::jsonb #>> '{data,updatedAt}')))),
  'false CONFLICT {"expectedUpdatedAt": "stale"}', 'the earlier version no longer applies');

-- A key belongs to its sender, and so does a profile.
reset role;
select tests.sign_in(3);
select is(
  tests.error(api.update_profile_v1(tests.cmd(6, '{"displayName": "Ben", "locale": "en",
    "expectedUpdatedAt": "2026-01-01T00:00:00.000000Z"}'))),
  'false CONFLICT {"expectedUpdatedAt": "stale"}',
  'a version cannot be claimed for a profile that does not exist');
select is(
  api.update_profile_v1(tests.cmd(1, '{"displayName": "Ben Demo", "locale": "en"}'))
    #>> '{data,displayName}',
  'Ben Demo', 'another member can use the same key for their own command');
reset role;
select private.iso(updated_at) as theirs from private.profiles where user_id = tests.id(2) \gset
select tests.sign_in(3);
select is(
  tests.error(api.update_profile_v1(tests.cmd(7, jsonb_build_object(
    'displayName', 'Not Ana', 'locale', 'en', 'expectedUpdatedAt', :'theirs')))),
  'false CONFLICT {"expectedUpdatedAt": "stale"}',
  'quoting the version of another member''s profile changes nothing');
reset role;
select results_eq(
  $$ select tests.n(user_id), display_name, locale from private.profiles
     where tests.mine(user_id) order by 1 $$,
  $$ values (2, null, 'en'), (3, 'Ben Demo', 'en') $$,
  'each member wrote only their own profile');

-- Field rules.
select tests.sign_in(3);
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, jsonb_build_object(
    'displayName', repeat('a', 81), 'locale', 'en')))),
  'false VALIDATION_FAILED {"displayName": "length"}', 'a display name holds at most 80 characters');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": 7, "locale": "en"}'))),
  'false VALIDATION_FAILED {"displayName": "type"}', 'a display name is text');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, jsonb_build_object(
    'displayName', E'Ben\nDemo', 'locale', 'en')))),
  'false VALIDATION_FAILED {"displayName": "format"}', 'a display name is one line');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": "Ben", "locale": "tl"}'))),
  'false VALIDATION_FAILED {"locale": "enum"}', 'a locale is English or Filipino');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": "Ben"}'))),
  'false VALIDATION_FAILED {"locale": "required"}', 'a locale is required');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"locale": "en"}') - 'displayName')),
  'false VALIDATION_FAILED {"displayName": "required"}',
  'a display name is always sent, as text or as null, so a short body cannot clear it');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": "Ben", "locale": "en", "role": "admin"}'))),
  'false VALIDATION_FAILED {"role": "unknown"}', 'an unknown field is refused');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": "Ben", "locale": "en",
    "expectedUpdatedAt": "yesterday"}'))),
  'false VALIDATION_FAILED {"expectedUpdatedAt": "format"}', 'a version time is a UTC timestamp');
select is(tests.error(api.update_profile_v1('"text"')), 'false BAD_REQUEST ',
  'a command needs a JSON object');

-- The key and send time every command carries.
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": null, "locale": "en"}') - 'idempotencyKey')),
  'false VALIDATION_FAILED {"idempotencyKey": "required"}', 'a command needs a key');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": null, "locale": "en"}') || '{"idempotencyKey": "abc"}')),
  'false VALIDATION_FAILED {"idempotencyKey": "format"}', 'a key is a UUID');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": null, "locale": "en"}') - 'issuedAt')),
  'false VALIDATION_FAILED {"issuedAt": "required"}', 'a command needs its send time');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": null, "locale": "en"}') || '{"issuedAt": 1795757000}')),
  'false VALIDATION_FAILED {"issuedAt": "type"}', 'a send time is text');
select is(
  tests.error(api.update_profile_v1(
    tests.cmd(10, '{"displayName": null, "locale": "en"}') || '{"issuedAt": "2026-11-27 05:00:00"}')),
  'false VALIDATION_FAILED {"issuedAt": "format"}', 'a send time is written as UTC with a Z');
select is(
  tests.error(api.update_profile_v1(
    tests.cmd(10, '{"displayName": null, "locale": "en"}') || '{"issuedAt": "2026-02-30T05:00:00Z"}')),
  'false VALIDATION_FAILED {"issuedAt": "format"}', 'a send time is a real date');
select is(
  tests.error(api.update_profile_v1(
    tests.cmd(10, '{"displayName": null, "locale": "en"}') || '{"issuedAt": "2026-11-27T05:00:00.1234567Z"}')),
  'false VALIDATION_FAILED {"issuedAt": "format"}', 'with at most six decimals, which the database can keep');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": null, "locale": "en"}', interval '6 minutes'))),
  'false VALIDATION_FAILED {"issuedAt": "range"}', 'a send time more than five minutes ahead is refused');
select is(
  tests.error(api.update_profile_v1(tests.cmd(10, '{"displayName": null, "locale": "en"}', interval '-7 days -1 minute'))),
  'false REQUEST_EXPIRED ', 'a command sent more than seven days ago is too old to apply');
reset role;
select is((select count(*) from private.request_dedup where idempotency_key = tests.id(9010)), 0::bigint,
  'a refused command leaves no receipt');
select tests.sign_in(3);
select tests.cmd(11, jsonb_build_object('displayName', null, 'locale', 'fil',
  'expectedUpdatedAt', api.get_my_profile_v1('{}') #>> '{data,updatedAt}'), interval '4 minutes') as ahead \gset
select is(api.update_profile_v1(:'ahead'::jsonb) #>> '{data,locale}', 'fil',
  'a clock four minutes ahead is tolerated');
select tests.cmd(12, jsonb_build_object('displayName', null, 'locale', 'en',
  'expectedUpdatedAt', api.get_my_profile_v1('{}') #>> '{data,updatedAt}'), interval '-6 days') as week \gset
select is(api.update_profile_v1(:'week'::jsonb) #>> '{data,locale}', 'en',
  'a command sent six days ago still applies');

-- Receipts are kept for a while. A kept one replays whatever its age; one
-- past its keeping time is forgotten and the command is judged afresh.
reset role;
select tests.cmd(13, '{"displayName": null, "locale": "en"}', interval '-8 days') as old \gset
insert into private.request_dedup (
  actor_id, operation, idempotency_key, payload_hash, result, expires_at)
values (
  tests.id(3), 'update_profile_v1', tests.id(9013),
  encode(sha256(convert_to(:'old'::jsonb::text, 'UTF8')), 'hex'),
  '{"locale": "en", "displayName": "Kept"}', now() + interval '22 days');
update private.request_dedup set expires_at = now() - interval '1 second'
where idempotency_key = tests.id(9011);
select tests.sign_in(3);
select is(
  api.update_profile_v1(:'old'::jsonb) -> 'data', '{"locale": "en", "displayName": "Kept"}'::jsonb,
  'a command older than seven days still replays while its receipt is kept');
select is(
  tests.error(api.update_profile_v1(:'ahead'::jsonb)),
  'false CONFLICT {"expectedUpdatedAt": "stale"}',
  'a receipt past its keeping time is not replayed');
select is(
  api.update_profile_v1(tests.cmd(11, jsonb_build_object('displayName', null, 'locale', 'fil',
    'expectedUpdatedAt', api.get_my_profile_v1('{}') #>> '{data,updatedAt}'))) #> '{meta,replayed}',
  'false'::jsonb, 'and its key can carry a new command');
reset role;
select results_eq(
  $$ select tests.n(idempotency_key) - 9000, expires_at > now() + interval '29 days',
       expires_at <= now() + interval '30 days'
     from private.request_dedup where actor_id = tests.id(3) and idempotency_key = tests.id(9011) $$,
  $$ values (11, true, true) $$, 'a receipt is kept for thirty days');
select is(
  (select result from private.request_dedup
   where actor_id = tests.id(3) and idempotency_key = tests.id(9012)) - 'updatedAt',
  '{"locale": "en", "displayName": null}'::jsonb,
  'a receipt holds the answer and nothing else');

-- Sessions: a command or read trusts only a live session of its own user.
delete from private.rate_buckets;
select tests.sign_in(2);
reset role;
update auth.sessions set not_after = now() - interval '1 second' where user_id = tests.id(2);
set local role authenticated;
select is(tests.error(api.get_my_profile_v1('{}')), 'false UNAUTHENTICATED ',
  'an ended session cannot read');
select is(
  tests.error(api.update_profile_v1(tests.cmd(20, '{"displayName": null, "locale": "en"}'))),
  'false UNAUTHENTICATED ', 'an ended session cannot write');
reset role;
select is((select count(*) from private.rate_buckets), 0::bigint,
  'a call without a live session is counted against nobody');

-- Budgets: 60 commands a minute and 500 a day for each member, counting the
-- refused ones; 120 private reads a minute each and 10,000 a day together.
select tests.sign_in(3);
select api.update_profile_v1('{}') as discard \gset
select api.update_profile_v1(tests.cmd(21, '{"displayName": null, "locale": "zz"}')) as discard \gset
select api.update_profile_v1(:'week'::jsonb) #> '{meta,replayed}' as discard \gset
select api.get_my_profile_v1('{}') as discard \gset
select api.get_my_profile_v1('{"x": 1}') as discard \gset
reset role;
select results_eq(
  $$ select action, subject_hash = 'global', request_count from private.rate_buckets order by 1 $$,
  $$ values ('command:day', false, 3), ('command:minute', false, 3),
       ('private_read:day', true, 2), ('private_read:minute', false, 2) $$,
  'every command and private read, refused or not, is counted once per window');
update private.rate_buckets set request_count = 60 where action = 'command:minute';
select tests.sign_in(3);
select api.update_profile_v1(tests.cmd(22, '{"displayName": null, "locale": "en"}')) as limited \gset
select is(tests.error(:'limited'::jsonb), 'false RATE_LIMITED ',
  'the sixty-first command in a minute is refused');
select ok((:'limited'::jsonb #>> '{error,retryAfterSeconds}')::integer between 1 and 60,
  'with the seconds to wait');
reset role;
select tests.sign_in(2);
select is(
  tests.error(api.update_profile_v1(tests.cmd(22, '{"displayName": null, "locale": "zz"}'))),
  'false VALIDATION_FAILED {"locale": "enum"}', 'one member''s budget does not limit another');
reset role;
update private.rate_buckets set request_count = 0 where action = 'command:minute';
update private.rate_buckets set request_count = 500
where action = 'command:day' and subject_hash = tests.id(3)::text;
select tests.sign_in(3);
select api.update_profile_v1(tests.cmd(23, '{"displayName": null, "locale": "en"}')) as limited \gset
select is(tests.error(:'limited'::jsonb), 'false RATE_LIMITED ',
  'the daily command budget stops further commands');
select ok((:'limited'::jsonb #>> '{error,retryAfterSeconds}')::integer between 1 and 86400,
  'with the seconds until the next day');
reset role;
update private.rate_buckets set request_count = 120
where action = 'private_read:minute' and subject_hash = tests.id(3)::text;
select tests.sign_in(3);
select api.get_my_profile_v1('{}') as limited \gset
select is(tests.error(:'limited'::jsonb), 'false RATE_LIMITED ',
  'the private read budget of a minute is each member''s own');
select ok((:'limited'::jsonb #>> '{error,retryAfterSeconds}')::integer between 1 and 60,
  'and says when to retry');
reset role;
select tests.sign_in(2);
select is(api.get_my_profile_v1('{}') -> 'ok', 'true'::jsonb, 'another member still reads');
reset role;
update private.rate_buckets set request_count = 10000 where action = 'private_read:day';
select tests.sign_in(2);
select is(tests.error(api.get_my_profile_v1('{}')), 'false RATE_LIMITED ',
  'the daily private read budget is shared');
select throws_ok($$ select private.charge_command(tests.id(3)) $$, '42501', null,
  'a caller cannot spend another member''s command budget');
reset role;
delete from private.rate_buckets;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true) as discard \gset
set local role authenticated;
select is(private.charge_private_read() is not null, true,
  'a read budget is never spent without a live session');
reset role;
select is((select count(*) from private.rate_buckets), 0::bigint, 'and nothing is counted for it');

-- Shared input checks, called directly where no command shows the rule yet ----

reset role;
select is(
  tests.refusal($$ select private.need_keys('{"a": 1, "c": null}', array['a', 'b', 'c'], 'place') $$),
  'VALIDATION_FAILED {"place.b": "required"}', 'a nested body names its missing field by path');
select is(private.as_enum('null', 'kind', array['a'], false), null::text,
  'an optional choice may be left out');
select is(tests.refusal($$ select private.as_enum('1', 'kind', array['1']) $$),
  'VALIDATION_FAILED {"kind": "enum"}', 'a choice is text, never a number that reads the same');
select is(private.as_prose('"  "', 'notes', 10), null::text, 'optional prose may be blank');
select is(private.as_prose(null, 'notes', 10), null::text, 'or left out');
select is(char_length(private.as_prose(to_jsonb(repeat('a', 2000)), 'notes', 2000)), 2000,
  'prose may be exactly as long as its limit');

-- New places --------------------------------------------------------------------

reset role;
delete from private.rate_buckets;
select count(*) as places_before from app.places \gset
select tests.cmd(31, jsonb_build_object('claimKind', 'owner',
  'evidence', E'  I run this synthetic stall.\r\nAsk at\tthe gate.\rSalamat. ')) as place31 \gset
select tests.sign_out();
select throws_ok(
  $$ select api.create_place_v1(tests.cmd(30, '{"claimKind": "owner", "evidence": "I run it."}')) $$,
  '42501', null, 'a visitor cannot call the command that creates a place');
reset role;
select tests.sign_in(8);
select is(
  tests.error(api.create_place_v1(:'place31'::jsonb)),
  'false FORBIDDEN {"email": "unconfirmed"}', 'creating a place needs a confirmed email');
reset role;
select tests.sign_in(3);
select is(
  tests.error(api.create_place_v1(tests.cmd(30, '{"evidence": "I run it."}'))),
  'false VALIDATION_FAILED {"claimKind": "required"}', 'a new place says what the sender claims to be');
select is(
  tests.error(api.create_place_v1(tests.cmd(30, '{"claimKind": "moderator", "evidence": "I run it."}'))),
  'false VALIDATION_FAILED {"claimKind": "enum"}', 'the claim is owner or tourism desk');
select is(
  tests.error(api.create_place_v1(tests.cmd(30, '{"claimKind": "owner", "evidence": "   "}'))),
  'false VALIDATION_FAILED {"evidence": "required"}', 'the claim needs evidence');
select is(
  tests.error(api.create_place_v1(tests.cmd(30, '{"claimKind": "owner", "evidence": 7}'))),
  'false VALIDATION_FAILED {"evidence": "type"}', 'evidence is text');
select is(
  tests.error(api.create_place_v1(tests.cmd(30, jsonb_build_object(
    'claimKind', 'owner', 'evidence', repeat('a', 2001))))),
  'false VALIDATION_FAILED {"evidence": "length"}', 'evidence holds at most 2,000 characters');
select is(
  tests.error(api.create_place_v1(tests.cmd(30, jsonb_build_object(
    'claimKind', 'owner', 'evidence', E'I run it.\u0007')))),
  'false VALIDATION_FAILED {"evidence": "format"}', 'evidence holds no control characters');
select is(
  tests.error(api.create_place_v1(tests.cmd(30,
    '{"claimKind": "owner", "evidence": "I run it.", "placeId": "00000000-0000-4000-8000-000000000101"}'))),
  'false VALIDATION_FAILED {"placeId": "unknown"}', 'the sender cannot choose the new place''s ID');
reset role;
select is((select count(*) from app.places), :places_before::bigint,
  'a refused creation leaves no place behind');

select tests.sign_in(3);
select api.create_place_v1(:'place31'::jsonb) as created \gset
reset role;
create temp table made as select :'created'::jsonb -> 'data' as data;
grant select on made to authenticated;
select is(
  (select array_agg(k order by k) from made, jsonb_object_keys(data) k),
  array['claimId', 'editVersion', 'placeId', 'revisionId'],
  'the answer names the place, its first draft and the claim');
select results_eq(
  $$ select p.status, p.published_revision_id is null, r.revision_no,
       to_jsonb(r) - array['id', 'place_id', 'revision_no', 'created_at', 'search_text']
         = jsonb_build_object('name', null, 'category', null, 'kind', null, 'description', null,
           'province_code', null, 'province_name', null, 'municipality_code', null,
           'municipality_name', null, 'barangay_code', null, 'barangay_name', null,
           'location', null, 'hours', null, 'contact', null, 'source_label', null),
       tests.n(i.creator_id), i.access_active,
       tests.n(c.claimant_id), c.requested_kind, c.status, c.evidence,
       tests.n(w.author_id), w.status, w.edit_version, w.base_revision_id is null
     from made
     join app.places p on p.id = (data ->> 'placeId')::uuid
     join app.place_revisions r on r.id = (data ->> 'revisionId')::uuid and r.place_id = p.id
     join private.place_intakes i on i.place_id = p.id
     join private.management_claims c on c.id = (data ->> 'claimId')::uuid and c.place_id = p.id
     join private.revision_workflows w on w.revision_id = r.id and w.place_id = p.id $$,
  $$ values ('unpublished', true, 1, true, 3, true, 3, 'owner', 'pending',
       E'I run this synthetic stall.\nAsk at\tthe gate.\nSalamat.', 3, 'draft', 1, true) $$,
  'one command creates the place, an empty first draft, provisional access and a pending claim');
select is(:'created'::jsonb #> '{data,editVersion}', '1'::jsonb, 'the first draft starts at version 1');
select is(tests.audit(31),
  'claim.create claim ->pending, draft.create revision ->draft, place.create place ->unpublished',
  'the creation is on the audit trail under its sender and key');
select is(
  (select count(*) from private.audit_events
   where correlation_id = tests.id(9031) and actor_id = tests.id(3)), 3::bigint,
  'each audit entry names the sender');

select tests.sign_in(3);
select is(private.can_manage_place((select (data ->> 'placeId')::uuid from made)), true,
  'the creator can manage the new place');
reset role;
select tests.sign_in(2);
select is(private.can_manage_place((select (data ->> 'placeId')::uuid from made)), false,
  'nobody else can');

-- Sent again, it is the same place. After access is lost, the receipt stays shut.
reset role;
select tests.sign_in(3);
select api.create_place_v1(:'place31'::jsonb) as again \gset
select is(:'again'::jsonb -> 'data', (select data from made), 'sent again, it returns the same place');
select is(:'again'::jsonb #> '{meta,replayed}', 'true'::jsonb, 'as a replay');
select is(
  tests.error(api.create_place_v1(tests.cmd(31, '{"claimKind": "tourism_desk", "evidence": "Other."}'))),
  'false KEY_REUSE ', 'its key cannot create a different place');
reset role;
select is((select count(*) from private.place_intakes where creator_id = tests.id(3)), 1::bigint,
  'and nothing new was created');
select is(
  (select request_count from private.rate_buckets
   where action = 'create_place:day' and subject_hash = tests.id(3)::text), 1,
  'only an applied creation counts toward the daily limit');
select is((select count(*) from private.rate_buckets where action like 'create_claim%'), 0::bigint,
  'the claim that comes with a new place does not use the claim limit');
update private.place_intakes set access_active = false where creator_id = tests.id(3);
select tests.sign_in(3);
select is(tests.error(api.create_place_v1(:'place31'::jsonb)), 'false NOT_FOUND ',
  'a replay is refused once the sender has lost access to the place');
reset role;
update private.place_intakes set access_active = true where creator_id = tests.id(3);

-- Limits: five new places a day and fifty stored drafts for each member.
update private.rate_buckets set request_count = 5 where action = 'create_place:day';
select tests.sign_in(3);
select api.create_place_v1(tests.cmd(32, '{"claimKind": "owner", "evidence": "A sixth place."}')) as limited \gset
select is(tests.error(:'limited'::jsonb), 'false RATE_LIMITED {"quota": "places_per_day"}',
  'a member creates at most five places a day');
select ok((:'limited'::jsonb #>> '{error,retryAfterSeconds}')::integer between 1 and 86400,
  'and is told when the day ends');
select is(api.create_place_v1(:'place31'::jsonb) #> '{meta,replayed}', 'true'::jsonb,
  'a replay still answers at the limit');
reset role;
update private.rate_buckets set request_count = 1 where action = 'create_place:day';
insert into app.places (id) select tests.id(5000 + n) from generate_series(1, 49) n;
insert into app.place_revisions (id, place_id, revision_no)
select tests.id(6000 + n), tests.id(5000 + n), 1 from generate_series(1, 49) n;
insert into private.revision_workflows (revision_id, place_id, author_id)
select tests.id(6000 + n), tests.id(5000 + n), tests.id(3) from generate_series(1, 49) n;
select tests.sign_in(3);
select api.create_place_v1(
  tests.cmd(33, '{"claimKind": "tourism_desk", "evidence": "The desk lists it."}')) as full \gset
select is(tests.error(:'full'::jsonb), 'false RATE_LIMITED {"quota": "stored_drafts"}',
  'a member keeps at most fifty drafts');
select is(:'full'::jsonb #> '{error,retryAfterSeconds}', null::jsonb,
  'and is not told to wait, because waiting frees no draft');
reset role;
select is(
  (select request_count from private.rate_buckets
   where action = 'create_place:day' and subject_hash = tests.id(3)::text), 1,
  'a refused creation does not count toward the daily limit');
update private.revision_workflows set status = 'submitted', submitted_at = now()
where revision_id = tests.id(6001);
select tests.sign_in(3);
select is(
  api.create_place_v1(tests.cmd(33, '{"claimKind": "tourism_desk", "evidence": "The desk lists it."}'))
    #> '{data,editVersion}',
  '1'::jsonb, 'a submitted revision is no longer a stored draft');
reset role;
delete from private.revision_workflows
where revision_id in (select tests.id(6000 + n) from generate_series(1, 49) n);
delete from app.place_revisions where id in (select tests.id(6000 + n) from generate_series(1, 49) n);
delete from app.places where id in (select tests.id(5000 + n) from generate_series(1, 49) n);

-- My places -----------------------------------------------------------------------

-- Place 103 (withdrawn) and place 104 (listed) gain member 1. Place 104 has two
-- refused edits of its current publication and one of the previous, which was
-- reviewed last. Place 106 is unpublished; its creator, moderator 5, lost access.
insert into private.place_members (place_id, user_id, kind) values
  (tests.id(103), tests.id(1), 'owner'), (tests.id(104), tests.id(1), 'tourism_desk');
select tests.make_revision(208, 104, 3, 'Test Shore old edit', 'beach', 'TEST-TOWN', 0.05, 0.05);
select tests.make_revision(209, 104, 4, 'Test Shore new edit', 'beach', 'TEST-TOWN', 0.05, 0.05);
select tests.make_revision(210, 104, 5, 'Test Shore first edit', 'beach', 'TEST-TOWN', 0.05, 0.05);
insert into private.revision_workflows (
  revision_id, place_id, author_id, base_revision_id, status, owner_feedback, reviewed_at)
values
  (tests.id(208), tests.id(104), tests.id(1), tests.id(205), 'rejected', 'Old feedback.',
    '2026-11-25T00:00:00Z'),
  (tests.id(209), tests.id(104), tests.id(1), tests.id(206), 'rejected', 'Add the missing fare.',
    '2026-11-21T00:00:00Z'),
  (tests.id(210), tests.id(104), tests.id(1), tests.id(206), 'rejected', 'Earlier feedback.',
    '2026-11-19T00:00:00Z');
insert into app.places (id) values (tests.id(106));
insert into private.place_intakes (place_id, creator_id, access_active)
values (tests.id(106), tests.id(5), false);
update app.places set created_at = '2026-11-01T00:00:00Z'::timestamptz + tests.n(id) * interval '1 hour'
where tests.mine(id);

create function tests.places(request jsonb default '{}') returns text language sql as $$
  select coalesce(string_agg(
    coalesce(tests.n((item ->> 'placeId')::uuid)::text, '?') || ' ' || (item ->> 'status') || ' '
      || (item ->> 'access'), ', ' order by n), '')
  from jsonb_array_elements(api.list_my_places_v1(request) #> '{data,items}') with ordinality as t (item, n)
$$;
grant execute on all functions in schema tests to anon, authenticated;

select tests.sign_out();
select throws_ok($$ select api.list_my_places_v1('{}') $$, '42501', null,
  'a visitor cannot call the list of managed places');
reset role;
select tests.sign_in(1);
select is(tests.places(), '104 listed tourism_desk, 103 withdrawn owner, 101 listed owner',
  'a member lists the places they manage, newest first');
select is(
  api.list_my_places_v1('{}') #> '{data,items,2}',
  jsonb_build_object(
    'placeId', tests.id(101), 'status', 'listed', 'name', 'Test Falls', 'access', 'owner',
    'publishedRevisionId', tests.id(201), 'createdAt', '2026-11-05T05:00:00.000000Z',
    'openRevision', jsonb_build_object(
      'revisionId', tests.id(202), 'status', 'draft', 'editVersion', 1, 'submittedAt', null),
    'lastRejection', null, 'claim', null),
  'a listed place shows its public name, its publication and its open draft');
select is(
  (api.list_my_places_v1('{}') #> '{data,items,1}') - 'createdAt',
  jsonb_build_object(
    'placeId', tests.id(103), 'status', 'withdrawn', 'name', 'Test Ridge', 'access', 'owner',
    'publishedRevisionId', tests.id(204), 'openRevision', null, 'lastRejection', null, 'claim', null),
  'a withdrawn place stays on its manager''s list');
select is(
  api.list_my_places_v1('{}') #> '{data,items,0,lastRejection}',
  jsonb_build_object('revisionId', tests.id(209), 'ownerFeedback', 'Add the missing fare.',
    'reviewedAt', '2026-11-21T00:00:00.000000Z'),
  'the newest refused edit of the current publication shows its feedback; older ones do not');
select is(
  (api.list_my_places_v1('{}') -> 'data') - 'items', '{"hasMore": false, "nextCursor": null}'::jsonb,
  'a short list has no next page');

reset role;
select tests.sign_in(7);
select is(tests.places(), '101 listed tourism_desk', 'a tourism desk lists the place it manages');
reset role;
select tests.sign_in(4);
select is(tests.places(), '', 'a revoked member lists nothing');
reset role;
insert into private.place_intakes (place_id, creator_id) values (tests.id(105), tests.id(4));
select tests.sign_in(4);
select is(tests.places(), '', 'creating a place gives no access once it has been published');
reset role;
delete from private.place_intakes where place_id = tests.id(105);
select tests.sign_in(5, 'aal2');
select is(tests.places(), '',
  'a moderator''s own list holds only places they manage, not all they can read');
reset role;
insert into private.place_members (place_id, user_id, kind) values (tests.id(102), tests.id(5), 'owner');
select tests.sign_in(5, 'aal2');
select is(tests.places(), '102 unpublished owner', 'even when they manage one and can read them all');
select is(api.list_my_places_v1('{}') #> '{data,items,0,claim}', 'null'::jsonb,
  'a card shows the caller''s own claim, never another member''s');
reset role;
delete from private.place_members where place_id = tests.id(102);
update private.place_intakes set access_active = true where place_id = tests.id(106);
insert into private.place_members (place_id, user_id, kind) values (tests.id(106), tests.id(1), 'owner');
select tests.sign_in(5, 'aal2');
select is(tests.places(), '106 unpublished intake',
  'and a place they created stays theirs when someone else is its member');
reset role;
delete from private.place_members where place_id = tests.id(106);
update private.place_intakes set access_active = false where place_id = tests.id(106);
select tests.sign_in(2);
select is(
  (api.list_my_places_v1('{}') #> '{data,items,0}') - 'createdAt',
  jsonb_build_object(
    'placeId', tests.id(102), 'status', 'unpublished', 'name', 'Test Kapihan', 'access', 'intake',
    'publishedRevisionId', null,
    'openRevision', jsonb_build_object(
      'revisionId', tests.id(203), 'status', 'draft', 'editVersion', 1, 'submittedAt', null),
    'lastRejection', null,
    'claim', jsonb_build_object('claimId', tests.id(601), 'requestedKind', 'owner',
      'status', 'pending', 'ownerFeedback', null)),
  'a place awaiting its claim shows the draft name, provisional access and the claim');
reset role;
update private.place_intakes set access_active = false where place_id = tests.id(102);
select tests.sign_in(2);
select is(tests.places(), '', 'a place whose provisional access ended leaves the list');
reset role;
update private.place_intakes set access_active = true where place_id = tests.id(102);

insert into private.place_members (place_id, user_id, kind)
values (tests.id(102), tests.id(2), 'tourism_desk');
select tests.sign_in(2);
select is(tests.places(), '102 unpublished tourism_desk',
  'a creator who became a member sees the place once, as a member');
reset role;
update private.place_members set revoked_at = now() where place_id = tests.id(102);
select tests.sign_in(2);
select is(tests.places(), '102 unpublished intake',
  'and as its creator again once that membership is revoked');
reset role;
delete from private.place_members where place_id = tests.id(102);
update private.revision_workflows
set status = 'rejected', owner_feedback = 'Add a route.', reviewed_at = '2026-11-22T00:00:00Z'
where revision_id = tests.id(203);
select tests.make_revision(211, 102, 2, 'Test Kapihan renamed', 'cafe', 'TEST-TOWN', 0.02, 0.02);
insert into private.revision_workflows (revision_id, place_id, author_id, status, edit_version, submitted_at)
values (tests.id(211), tests.id(102), tests.id(2), 'submitted', 4, '2026-11-23T00:00:00Z');
select tests.sign_in(2);
select is(
  (api.list_my_places_v1('{}') #> '{data,items,0}')
    - array['placeId', 'status', 'access', 'publishedRevisionId', 'createdAt', 'claim'],
  jsonb_build_object(
    'name', 'Test Kapihan renamed',
    'openRevision', jsonb_build_object('revisionId', tests.id(211), 'status', 'submitted',
      'editVersion', 4, 'submittedAt', '2026-11-23T00:00:00.000000Z'),
    'lastRejection', jsonb_build_object('revisionId', tests.id(203), 'ownerFeedback', 'Add a route.',
      'reviewedAt', '2026-11-22T00:00:00.000000Z')),
  'a place never published shows its newest name, its submission and the feedback on its last try');
reset role;

-- Paging and input rules.
select tests.sign_in(1);
select api.list_my_places_v1('{"limit": 2}') as page \gset
select is(
  (select string_agg(tests.n((item ->> 'placeId')::uuid)::text, ', ' order by n)
   from jsonb_array_elements(:'page'::jsonb #> '{data,items}') with ordinality as t (item, n)),
  '104, 103', 'a page holds as many places as asked');
select is(:'page'::jsonb #> '{data,hasMore}', 'true'::jsonb, 'and says more follow');
select is(
  tests.places(jsonb_build_object('limit', 2, 'cursor', :'page'::jsonb #>> '{data,nextCursor}')),
  '101 listed owner', 'the cursor continues after the last place');
select is((api.list_my_places_v1('{"limit": 3}') -> 'data') - 'items',
  '{"hasMore": false, "nextCursor": null}'::jsonb, 'a page that holds everything says nothing follows');
reset role;
update app.places set created_at = '2026-11-01T00:00:00Z' where tests.mine(id);
select tests.sign_in(1);
select is(
  tests.places('{"limit": 1}') || ' | ' || tests.places(jsonb_build_object('limit', 1, 'cursor',
    api.list_my_places_v1('{"limit": 1}') #>> '{data,nextCursor}')) || ' | '
    || tests.places(jsonb_build_object('limit', 1, 'cursor',
      api.list_my_places_v1(jsonb_build_object('limit', 1, 'cursor',
        api.list_my_places_v1('{"limit": 1}') #>> '{data,nextCursor}')) #>> '{data,nextCursor}')),
  '104 listed tourism_desk | 103 withdrawn owner | 101 listed owner',
  'places created at the same moment are paged once each, by ID');
select is(tests.error(api.list_my_places_v1('{"limit": 0}')),
  'false VALIDATION_FAILED {"limit": "range"}', 'a page holds at least one place');
select is(tests.error(api.list_my_places_v1('{"limit": 51}')),
  'false VALIDATION_FAILED {"limit": "range"}', 'and at most fifty');
select is(tests.error(api.list_my_places_v1('{"cursor": "not-a-cursor"}')),
  'false VALIDATION_FAILED {"cursor": "format"}', 'a malformed cursor is refused');
select is(tests.error(api.list_my_places_v1(jsonb_build_object('cursor', repeat('a', 1025)))),
  'false VALIDATION_FAILED {"cursor": "length"}', 'and so is one longer than 1 KiB');
select is(tests.error(api.list_my_places_v1('{"userId": "00000000-0000-4000-8000-000000000002"}')),
  'false VALIDATION_FAILED {"userId": "unknown"}', 'the list cannot be asked for another member');
select is(
  tests.error(api.list_my_places_v1(jsonb_build_object('cursor',
    api.search_places_v1('{"limit": 1}') #>> '{data,nextCursor}'))),
  'false VALIDATION_FAILED {"cursor": "filter_changed"}', 'a cursor from another list is refused');
select is(
  tests.error(api.list_my_places_v1(jsonb_build_object('cursor',
    private.encode_cursor('my_places', '7'::jsonb, tests.id(101))))),
  'false VALIDATION_FAILED {"cursor": "format"}', 'a hand-made cursor needs a time as its sort key');
select is(
  tests.error(api.list_my_places_v1(jsonb_build_object('cursor',
    private.encode_cursor('my_places', '"yesterday"'::jsonb, tests.id(101))))),
  'false VALIDATION_FAILED {"cursor": "format"}', 'written as a UTC moment');

-- Claims --------------------------------------------------------------------------

reset role;
delete from private.rate_buckets;
create function tests.claim(
  key integer, place integer, kind text default 'owner',
  evidence text default 'I run this synthetic place.'
) returns jsonb language sql as $$
  select tests.cmd(key, jsonb_strip_nulls(jsonb_build_object(
    'placeId', tests.id(place), 'requestedKind', kind, 'evidence', evidence)))
$$;
create function tests.withdraw(key integer, claim uuid, expected text default 'pending')
returns jsonb language sql as $$
  select tests.cmd(key, jsonb_strip_nulls(jsonb_build_object(
    'claimId', claim, 'expectedStatus', expected)))
$$;
create function tests.requests(request jsonb default '{"kind": "claim"}') returns text language sql as $$
  select coalesce(string_agg(tests.n((item ->> 'claimId')::uuid)::text, ', ' order by n), '')
  from jsonb_array_elements(api.list_my_requests_v1(request) #> '{data,items}') with ordinality as t (item, n)
$$;
grant execute on all functions in schema tests to anon, authenticated;
select tests.claim(41, 105, 'tourism_desk',
  E' The desk lists this synthetic grill.\r\nAsk for the officer. ') as claim41 \gset

select tests.sign_out();
select throws_ok($$ select api.create_claim_v1(tests.cmd(40)) $$, '42501', null,
  'a visitor cannot call the command that files a claim');
select throws_ok($$ select api.withdraw_claim_v1(tests.cmd(40)) $$, '42501', null,
  'or the one that withdraws it');
select throws_ok($$ select api.list_my_requests_v1('{"kind": "claim"}') $$, '42501', null,
  'or the list of requests');
reset role;
select tests.sign_in(8);
select is(tests.error(api.create_claim_v1(:'claim41'::jsonb)),
  'false FORBIDDEN {"email": "unconfirmed"}', 'filing a claim needs a confirmed email');

reset role;
select tests.sign_in(3);
select is(tests.error(api.create_claim_v1(tests.claim(40, null))),
  'false VALIDATION_FAILED {"placeId": "required"}', 'a claim names its place');
select is(tests.error(api.create_claim_v1(tests.claim(40, 105) || '{"placeId": "abc"}')),
  'false VALIDATION_FAILED {"placeId": "format"}', 'by its ID');
select is(tests.error(api.create_claim_v1(tests.claim(40, 105, null))),
  'false VALIDATION_FAILED {"requestedKind": "required"}', 'a claim says what its sender claims to be');
select is(tests.error(api.create_claim_v1(tests.claim(40, 105, 'moderator'))),
  'false VALIDATION_FAILED {"requestedKind": "enum"}', 'which is owner or tourism desk');
select is(tests.error(api.create_claim_v1(tests.claim(40, 105, 'owner', '  '))),
  'false VALIDATION_FAILED {"evidence": "required"}', 'a claim needs evidence');
select is(tests.error(api.create_claim_v1(tests.claim(40, 105, 'owner', repeat('a', 2001)))),
  'false VALIDATION_FAILED {"evidence": "length"}', 'of at most 2,000 characters');
select is(tests.error(api.create_claim_v1(tests.claim(40, 105) || '{"status": "approved"}')),
  'false VALIDATION_FAILED {"status": "unknown"}', 'the sender cannot choose the claim''s status');
select is(tests.error(api.create_claim_v1(tests.claim(40, 102))), 'false NOT_FOUND ',
  'a stranger cannot claim a place nobody has published');
select is(tests.error(api.create_claim_v1(tests.claim(40, 103))), 'false NOT_FOUND ',
  'nor a withdrawn place');
select is(tests.error(api.create_claim_v1(tests.claim(40, 999))), 'false NOT_FOUND ',
  'and a hidden place answers like one that does not exist');
reset role;
select is((select count(*) from private.management_claims where claimant_id = tests.id(3)
    and place_id in (select tests.id(n) from generate_series(101, 105) n)), 0::bigint,
  'a refused claim leaves nothing behind');

select tests.sign_in(3);
select api.create_claim_v1(:'claim41'::jsonb) as claimed \gset
reset role;
create temp table filed as select :'claimed'::jsonb -> 'data' as data;
grant select on filed to authenticated;
select is((select data - 'claimId' from filed), '{"status": "pending"}'::jsonb,
  'a filed claim answers with its ID and its pending status');
select results_eq(
  $$ select tests.n(c.place_id), tests.n(c.claimant_id), c.requested_kind, c.status, c.evidence,
       c.owner_feedback is null and c.reviewed_at is null and c.reviewer_id is null
     from filed join private.management_claims c on c.id = (data ->> 'claimId')::uuid $$,
  $$ values (105, 3, 'tourism_desk', 'pending',
       E'The desk lists this synthetic grill.\nAsk for the officer.', true) $$,
  'the claim is stored for its sender, awaiting review');
select is(tests.audit(41), 'claim.create claim ->pending', 'and is on the audit trail');
select is((select count(*) from private.place_intakes where place_id = tests.id(105)), 0::bigint,
  'a claim on an existing place gives no provisional access');
select tests.sign_in(3);
select is(private.can_manage_place(tests.id(105)), false,
  'so its sender still cannot manage the place');

select is(api.create_claim_v1(:'claim41'::jsonb) -> 'data', (select data from filed),
  'sent again, it returns the same claim');
select is(api.create_claim_v1(:'claim41'::jsonb) #> '{meta,replayed}', 'true'::jsonb, 'as a replay');
select is(tests.error(api.create_claim_v1(tests.claim(41, 101))), 'false KEY_REUSE ',
  'its key cannot file a different claim');
select is(tests.error(api.create_claim_v1(tests.claim(42, 105, 'owner'))),
  'false CONFLICT {"placeId": "pending_claim"}', 'a member has one pending claim for a place');
reset role;
select is((select count(*) from private.management_claims where place_id = tests.id(105)), 1::bigint,
  'so nothing new was filed');
select is(
  (select request_count from private.rate_buckets
   where action = 'create_claim:day' and subject_hash = tests.id(3)::text), 1,
  'only a filed claim counts toward the daily limit');
select throws_ok(
  $$ insert into private.management_claims (place_id, claimant_id, requested_kind, evidence)
     values (tests.id(105), tests.id(3), 'owner', 'Again.') $$,
  '23505', null, 'the database itself refuses a second pending claim');

select tests.sign_in(2);
select api.create_claim_v1(tests.claim(43, 105)) #>> '{data,claimId}' as claim43 \gset
select is(length(:'claim43'), 36, 'another member can claim the same place');
reset role;
select tests.sign_in(1);
select is(tests.error(api.create_claim_v1(tests.claim(44, 101, 'owner'))),
  'false CONFLICT {"requestedKind": "held"}', 'a member cannot claim the role they already hold');
select is(api.create_claim_v1(tests.claim(44, 101, 'tourism_desk')) #>> '{data,status}', 'pending',
  'but can ask for the other role');
select is(api.create_claim_v1(tests.claim(45, 103, 'tourism_desk')) #>> '{data,status}', 'pending',
  'a manager can file a claim on their withdrawn place');
reset role;
select tests.sign_in(4);
select is(api.create_claim_v1(tests.claim(46, 101, 'owner')) #>> '{data,status}', 'pending',
  'a revoked member can ask for the role again');

reset role;
update private.rate_buckets set request_count = 10
where action = 'create_claim:day' and subject_hash = tests.id(3)::text;
select tests.sign_in(3);
select api.create_claim_v1(tests.claim(47, 101)) as limited \gset
select is(tests.error(:'limited'::jsonb), 'false RATE_LIMITED {"quota": "claims_per_day"}',
  'a member files at most ten claims a day');
select ok((:'limited'::jsonb #>> '{error,retryAfterSeconds}')::integer between 1 and 86400,
  'and is told when the day ends');
select is(api.create_claim_v1(:'claim41'::jsonb) #> '{meta,replayed}', 'true'::jsonb,
  'a replay still answers at the limit');

-- Withdrawing. Claim 601 is member 2's pending claim on the place they created.
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(50, null))),
  'false VALIDATION_FAILED {"claimId": "required"}', 'a withdrawal names its claim');
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(50, tests.id(601)) || '{"claimId": "abc"}')),
  'false VALIDATION_FAILED {"claimId": "format"}', 'by its ID');
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(50, tests.id(601), null))),
  'false VALIDATION_FAILED {"expectedStatus": "required"}', 'and the status its sender last saw');
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(50, tests.id(601), 'approved'))),
  'false VALIDATION_FAILED {"expectedStatus": "enum"}', 'which can only be pending');
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(50, tests.id(601)) || '{"reason": "x"}')),
  'false VALIDATION_FAILED {"reason": "unknown"}', 'a withdrawal takes no other field');
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(50, tests.id(601)))), 'false NOT_FOUND ',
  'a member cannot withdraw another member''s claim');
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(50, tests.id(699)))), 'false NOT_FOUND ',
  'which answers like a claim that does not exist');
reset role;
select tests.sign_in(5, 'aal2');
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(50, tests.id(601)))), 'false NOT_FOUND ',
  'not even a reviewer can withdraw it');
reset role;
select is((select status from private.management_claims where id = tests.id(601)), 'pending',
  'a refused withdrawal changes nothing');

-- Key 1 carried this member's profile command. A key is tied to one operation,
-- so the withdrawal may use it.
select tests.sign_in(2);
select is(api.withdraw_claim_v1(tests.withdraw(1, tests.id(601))) -> 'data',
  jsonb_build_object('claimId', tests.id(601), 'status', 'withdrawn'),
  'its sender can withdraw a pending claim');
reset role;
select results_eq(
  $$ select status, reviewed_at is null and reviewer_id is null and owner_feedback is null
     from private.management_claims where id = tests.id(601) $$,
  $$ values ('withdrawn', true) $$, 'the claim is withdrawn and was never reviewed');
select is(tests.audit(1), 'claim.withdraw claim pending>withdrawn', 'and is on the audit trail');
select tests.sign_in(2);
select is(api.withdraw_claim_v1(tests.withdraw(1, tests.id(601))) #> '{meta,replayed}', 'true'::jsonb,
  'sent again, the withdrawal is a replay');
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(52, tests.id(601)))),
  'false CONFLICT {"expectedStatus": "stale"}', 'a claim is withdrawn only once');
select is(private.can_manage_place(tests.id(102)), true,
  'withdrawing a claim leaves the creator''s access to their draft');
select is(api.create_claim_v1(tests.claim(53, 102)) #>> '{data,status}', 'pending',
  'and they can claim their place again');
reset role;
update private.management_claims set submitted_at = '2026-11-02T00:00:00Z' where id = tests.id(601);
select tests.sign_in(2);
select is(api.list_my_places_v1('{}') #>> '{data,items,0,claim,status}', 'pending',
  'the card of a place shows its newest claim');
reset role;
update private.management_claims
set status = 'rejected', owner_feedback = 'Send a permit.', reviewed_at = now(), reviewer_id = tests.id(5)
where id = :'claim43'::uuid;
select tests.sign_in(2);
select is(tests.error(api.withdraw_claim_v1(tests.withdraw(54, :'claim43'::uuid))),
  'false CONFLICT {"expectedStatus": "stale"}', 'a reviewed claim cannot be withdrawn');

-- My requests. Member 7 has three claims: 602 refused, then 603 and 604 filed
-- at the same moment. Place 103 has left the public list.
reset role;
insert into private.management_claims (
  id, place_id, claimant_id, requested_kind, evidence, status, owner_feedback,
  submitted_at, reviewed_at, reviewer_id)
values
  (tests.id(602), tests.id(105), tests.id(7), 'tourism_desk', 'A synthetic desk letter.', 'rejected',
    'Send a signed letter.', '2026-11-10T00:00:00Z', '2026-11-11T00:00:00Z', tests.id(5)),
  (tests.id(603), tests.id(103), tests.id(7), 'owner', 'A synthetic deed.', 'pending',
    null, '2026-11-12T00:00:00Z', null, null),
  (tests.id(604), tests.id(101), tests.id(7), 'owner', 'A synthetic permit.', 'pending',
    null, '2026-11-12T00:00:00Z', null, null);
select tests.sign_in(7);
select is(
  api.list_my_requests_v1('{"kind": "claim"}') -> 'data',
  jsonb_build_object('hasMore', false, 'nextCursor', null, 'items', jsonb_build_array(
    jsonb_build_object('claimId', tests.id(604), 'placeId', tests.id(101), 'placeName', 'Test Falls',
      'requestedKind', 'owner', 'status', 'pending', 'ownerFeedback', null,
      'createdAt', '2026-11-12T00:00:00.000000Z', 'reviewedAt', null),
    jsonb_build_object('claimId', tests.id(603), 'placeId', tests.id(103), 'placeName', null,
      'requestedKind', 'owner', 'status', 'pending', 'ownerFeedback', null,
      'createdAt', '2026-11-12T00:00:00.000000Z', 'reviewedAt', null),
    jsonb_build_object('claimId', tests.id(602), 'placeId', tests.id(105), 'placeName', 'Test Ihawan',
      'requestedKind', 'tourism_desk', 'status', 'rejected', 'ownerFeedback', 'Send a signed letter.',
      'createdAt', '2026-11-10T00:00:00.000000Z', 'reviewedAt', '2026-11-11T00:00:00.000000Z'))),
  'a member lists their claims newest first, with public names and the feedback meant for them');
select api.list_my_requests_v1('{"kind": "claim", "limit": 2}') as page \gset
select is(tests.requests('{"kind": "claim", "limit": 2}'), '604, 603', 'a page holds as many claims as asked');
select is(:'page'::jsonb #> '{data,hasMore}', 'true'::jsonb, 'and says more follow');
select is(
  tests.requests(jsonb_build_object('kind', 'claim', 'limit', 2,
    'cursor', :'page'::jsonb #>> '{data,nextCursor}')),
  '602', 'the cursor continues after the last claim');
select is(
  tests.requests(jsonb_build_object('kind', 'claim', 'limit', 1, 'cursor',
    api.list_my_requests_v1('{"kind": "claim", "limit": 1}') #>> '{data,nextCursor}')),
  '603', 'claims filed at the same moment are paged once each, by ID');
select is(tests.error(api.list_my_requests_v1('{}')),
  'false VALIDATION_FAILED {"kind": "required"}', 'the list is asked for one kind of request');
select is(tests.error(api.list_my_requests_v1('{"kind": "report"}')),
  'false VALIDATION_FAILED {"kind": "enum"}', 'and only claims exist so far');
select is(tests.error(api.list_my_requests_v1('{"kind": "claim", "claimantId": "x"}')),
  'false VALIDATION_FAILED {"claimantId": "unknown"}', 'it cannot be asked for another member');
select is(tests.error(api.list_my_requests_v1('{"kind": "claim", "limit": 0}')),
  'false VALIDATION_FAILED {"limit": "range"}', 'a page holds at least one claim');
select is(tests.error(api.list_my_requests_v1('{"kind": "claim", "limit": 51}')),
  'false VALIDATION_FAILED {"limit": "range"}', 'and at most fifty');
select is(tests.error(api.list_my_requests_v1('{"kind": "claim", "cursor": "not-a-cursor"}')),
  'false VALIDATION_FAILED {"cursor": "format"}', 'a malformed cursor is refused');
select is(
  tests.error(api.list_my_requests_v1(jsonb_build_object('kind', 'claim', 'cursor',
    private.encode_cursor('my_places', '"2026-11-12T00:00:00.000000Z"'::jsonb, tests.id(603))))),
  'false VALIDATION_FAILED {"cursor": "filter_changed"}', 'and so is a cursor from another list');
reset role;
select tests.sign_in(2);
select is(
  (select jsonb_agg(jsonb_build_array(tests.n((item ->> 'placeId')::uuid), item ->> 'status',
     item ->> 'placeName', item ->> 'ownerFeedback') order by item ->> 'status')
   from jsonb_array_elements(api.list_my_requests_v1('{"kind": "claim"}') #> '{data,items}') item),
  '[[102, "pending", "Test Kapihan renamed", null], [105, "rejected", "Test Ihawan", "Send a permit."],
    [102, "withdrawn", "Test Kapihan renamed", null]]'::jsonb,
  'a creator sees the draft name of their own unpublished place');
reset role;
select tests.sign_in(5, 'aal2');
select is(api.list_my_requests_v1('{"kind": "claim"}') #> '{data,items}', '[]'::jsonb,
  'a reviewer''s own list holds only their own requests');

-- Every operation above -----------------------------------------------------------
-- Each attempt is counted against its sender, a spent budget stops it, and an
-- ended session is refused before anything is counted.

reset role;
delete from private.rate_buckets;
select tests.sign_in(3);
select api.create_place_v1('{}') as discard \gset
select api.create_claim_v1('{}') as discard \gset
select api.withdraw_claim_v1('{}') as discard \gset
select api.list_my_places_v1('{"x": 1}') as discard \gset
select api.list_my_requests_v1('{}') as discard \gset
reset role;
select results_eq(
  $$ select action, request_count from private.rate_buckets
     where subject_hash = tests.id(3)::text order by 1 $$,
  $$ values ('command:day', 3), ('command:minute', 3), ('private_read:minute', 2) $$,
  'every refused attempt at a place, a claim or a list is counted');
delete from private.rate_buckets;
insert into private.rate_buckets (subject_hash, action, window_start, request_count) values
  (tests.id(3)::text, 'command:minute', date_trunc('minute', now(), 'UTC'), 60),
  (tests.id(3)::text, 'private_read:minute', date_trunc('minute', now(), 'UTC'), 120);
select tests.sign_in(3);
select is(
  array[
    tests.error(api.create_place_v1(tests.cmd(60, '{"claimKind": "owner", "evidence": "I run it."}'))),
    tests.error(api.list_my_places_v1('{}')),
    tests.error(api.create_claim_v1(tests.claim(60, 105))),
    tests.error(api.withdraw_claim_v1(tests.withdraw(60, tests.id(601)))),
    tests.error(api.list_my_requests_v1('{"kind": "claim"}'))],
  array_fill('false RATE_LIMITED '::text, array[5]),
  'a spent budget stops every one of them');
reset role;
delete from private.rate_buckets;
update auth.sessions set not_after = now() - interval '1 second' where user_id = tests.id(3);
set local role authenticated;
select is(
  array[
    tests.error(api.create_place_v1(tests.cmd(60, '{"claimKind": "owner", "evidence": "I run it."}'))),
    tests.error(api.list_my_places_v1('{}')),
    tests.error(api.create_claim_v1(tests.claim(60, 105))),
    tests.error(api.withdraw_claim_v1(tests.withdraw(60, tests.id(601)))),
    tests.error(api.list_my_requests_v1('{"kind": "claim"}'))],
  array_fill('false UNAUTHENTICATED '::text, array[5]),
  'no place, claim or list operation trusts an ended session');
reset role;
select is((select count(*) from private.rate_buckets), 0::bigint, 'and none of those calls is counted');

-- A key is tied to one operation, so each command files its receipt under
-- its own name.
select results_eq(
  $$ select distinct tests.n(idempotency_key) - 9000, operation from private.request_dedup
     where idempotency_key in (tests.id(9001), tests.id(9031), tests.id(9041)) order by 1, 2 $$,
  $$ values (1, 'update_profile_v1'), (1, 'withdraw_claim_v1'), (31, 'create_place_v1'),
       (41, 'create_claim_v1') $$,
  'every account command files its receipt under its own name');

select * from finish();
rollback;
