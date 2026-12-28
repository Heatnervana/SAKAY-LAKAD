-- B01 and B02 read scope: what each caller can read directly, as an invoker
-- function would. Writes are denied to every client role.
begin;
\ir fixtures.psql
select plan(73);

select tests.make_users();
select tests.make_listings();
insert into private.profiles (user_id, display_name)
values (tests.id(1), 'Demo Owner'), (tests.id(3), 'Demo Visitor');
insert into private.privacy_requests (id, subject_id, kind)
values (tests.id(801), tests.id(3), 'access');
insert into private.moderation_notes (body, claim_id) values ('Synthetic note', tests.id(601));
insert into private.audit_events (action, resource_type, resource_id)
values ('test', 'place', tests.id(101));
insert into private.media_assets (id, place_id) values
  (tests.id(701), tests.id(101)), (tests.id(702), tests.id(101)), (tests.id(703), tests.id(102));
insert into app.photos (place_id, revision_id, asset_id, display_order) values
  (tests.id(101), tests.id(201), tests.id(701), 1), (tests.id(101), tests.id(202), tests.id(702), 1);
insert into private.privacy_consents (user_id, purpose, notice_version, granted)
values (tests.id(3), 'location', 'test-1', true);
insert into private.reports (place_id, reporter_id, kind, description)
values (tests.id(101), tests.id(3), 'fare', 'Synthetic report');

-- Visitor without an account
select tests.sign_out();
select results_eq(
  $$ select tests.n(id) from app.places where tests.mine(id) order by 1 $$,
  $$ values (101), (104), (105) $$, 'a visitor sees listed places only');
select results_eq(
  $$ select tests.n(id) from app.place_revisions where tests.mine(id) order by 1 $$,
  $$ values (201), (206), (207) $$, 'a visitor sees published revisions only');
select results_eq(
  $$ select tests.n(id) from app.routes where tests.mine(id) order by 1 $$,
  $$ values (301), (302), (305) $$, 'a visitor sees currently published routes only');
select results_eq(
  $$ select tests.n(revision_id), count(*)::integer from app.route_versions where tests.mine(revision_id) group by 1 order by 1 $$,
  $$ values (201, 2), (206, 1) $$, 'a visitor sees published route versions only');
select results_eq(
  $$ select tests.n(revision_id), count(*)::integer from app.route_legs where tests.mine(revision_id) group by 1 order by 1 $$,
  $$ values (201, 5), (206, 1) $$, 'a visitor sees published legs only');
select is((select count(*) from app.prices where tests.mine(revision_id)), 5::bigint,
  'a visitor sees published prices');
select is((select count(*) from app.offers where tests.mine(revision_id)), 1::bigint,
  'a visitor sees published offers');
select results_eq(
  $$ select tests.n(route_id) from app.route_tombstones where tests.mine(route_id) order by 1 $$,
  $$ values (303), (304) $$, 'a visitor sees tombstones of routes that were public');
select results_eq(
  $$ select tests.n(place_id), name from app.published_places where tests.mine(place_id) order by 1 $$,
  $$ values (101, 'Test Falls'), (104, 'Test Shore'), (105, 'Test Ihawan') $$,
  'the published view lists current publications');
select results_eq(
  $$ select tests.n(asset_id) from app.photos where tests.mine(asset_id) $$,
  $$ values (701) $$, 'a visitor sees published photos only');
select throws_ok($$ select 1 from private.profiles $$, '42501', null,
  'a visitor cannot read profiles');
select throws_ok($$ select 1 from private.revision_workflows $$, '42501', null,
  'a visitor cannot read review state');
select throws_ok($$ select 1 from private.rate_buckets $$, '42501', null,
  'a visitor cannot read counters');
select throws_ok(
  $$ insert into app.places (id) values (gen_random_uuid()) $$, '42501', null,
  'a visitor cannot insert a place');
select throws_ok(
  $$ update app.place_revisions set name = 'Hacked' $$, '42501', null,
  'a visitor cannot update a listing');
select throws_ok($$ delete from app.route_legs $$, '42501', null,
  'a visitor cannot delete legs');

-- Owner with active membership of place 101
reset role;
select tests.sign_in(1);
select results_eq(
  $$ select tests.n(id) from app.place_revisions where tests.mine(id) order by 1 $$,
  $$ values (201), (202), (206), (207) $$, 'an owner also sees their own draft');
select results_eq(
  $$ select mode from app.route_legs where revision_id = tests.id(202) $$,
  $$ values ('bus') $$, 'an owner sees the legs of their draft');
select results_eq(
  $$ select tests.n(revision_id) from private.revision_workflows where tests.mine(revision_id) order by 1 $$,
  $$ values (201), (202) $$, 'an owner sees review state for their place only');
select results_eq(
  $$ select name from app.published_places where place_id = tests.id(101) $$,
  $$ values ('Test Falls') $$, 'the published view never shows an owner their draft');
select results_eq(
  $$ select display_name from private.profiles $$,
  $$ values ('Demo Owner') $$, 'an account reads its own profile only');
select results_eq(
  $$ select tests.n(id) from private.media_assets where tests.mine(id) order by 1 $$,
  $$ values (701), (702) $$, 'an owner sees the upload records of their place only');
select is((select count(*) from private.user_roles), 0::bigint,
  'an owner cannot read who holds a role');
select is((select count(*) from private.reports), 0::bigint,
  'an owner cannot read another person''s report');
select is((select count(*) from private.privacy_consents), 0::bigint,
  'an owner cannot read another person''s consent record');
select is((select count(*) from private.management_claims), 0::bigint,
  'an owner cannot read another person''s claim');
select is((select count(*) from private.moderation_notes), 0::bigint,
  'an owner cannot read moderation notes');
select is((select count(*) from private.audit_events), 0::bigint,
  'an owner cannot read the audit trail');
select throws_ok(
  $$ update private.revision_workflows set status = 'published' where revision_id = tests.id(202) $$,
  '42501', null, 'an owner cannot publish by writing review state');
select throws_ok(
  $$ update app.places set published_revision_id = tests.id(202) where id = tests.id(101) $$,
  '42501', null, 'an owner cannot move the publication pointer');
select throws_ok(
  $$ insert into private.user_roles (user_id, role) values (tests.id(1), 'admin') $$,
  '42501', null, 'an account cannot grant itself a role');
select throws_ok($$ select 1 from private.request_dedup $$, '42501', null,
  'an account cannot read receipts directly');

-- A session that no longer exists stops private access at once
reset role;
delete from auth.sessions where user_id = tests.id(1);
set local role authenticated;
select results_eq(
  $$ select tests.n(id) from app.place_revisions where tests.mine(id) order by 1 $$,
  $$ values (201), (206), (207) $$, 'a revoked session reads like a visitor');
reset role;
select tests.sign_in(1);
reset role;
insert into auth.sessions (id, user_id) values (gen_random_uuid(), tests.id(1));
delete from auth.sessions
where id = (current_setting('request.jwt.claims')::jsonb ->> 'session_id')::uuid;
set local role authenticated;
select is((select count(*) from app.place_revisions where id = tests.id(202)), 0::bigint,
  'another live session does not revive a revoked one');
reset role;
select tests.sign_in(1);
reset role;
update auth.sessions set not_after = now() - interval '1 minute' where user_id = tests.id(1);
set local role authenticated;
select is((select count(*) from app.place_revisions where id = tests.id(202)), 0::bigint,
  'an expired session loses draft access');
reset role;
select tests.sign_in(1);
reset role;
update auth.users set banned_until = now() + interval '1 day' where id = tests.id(1);
set local role authenticated;
select is((select count(*) from app.place_revisions where id = tests.id(202)), 0::bigint,
  'a banned account loses draft access');
reset role;
update auth.users set banned_until = null where id = tests.id(1);
select tests.sign_in(1);
select set_config('request.jwt.claims',
  (current_setting('request.jwt.claims')::jsonb || jsonb_build_object('sub', tests.id(3)))::text, true);
select is((select count(*) from app.place_revisions where id = tests.id(202)), 0::bigint,
  'a token whose subject does not own the session gets nothing');

reset role;
select tests.sign_in(1);
reset role;
update auth.users set deleted_at = now() where id = tests.id(1);
set local role authenticated;
select is((select count(*) from app.place_revisions where id = tests.id(202)), 0::bigint,
  'a removed account loses draft access');
reset role;
update auth.users set deleted_at = null where id = tests.id(1);

-- New contributor with provisional access to unpublished place 102
reset role;
select tests.sign_in(2);
select results_eq(
  $$ select tests.n(id) from app.places where tests.mine(id) order by 1 $$,
  $$ values (101), (102), (104), (105) $$, 'a contributor sees their unpublished place');
select results_eq(
  $$ select tests.n(id) from app.place_revisions where tests.mine(id) order by 1 $$,
  $$ values (201), (203), (206), (207) $$, 'a contributor sees their own draft, not another owner''s');
select results_eq(
  $$ select status from private.management_claims $$,
  $$ values ('pending') $$, 'a claimant sees their own claim');
select is((select count(*) from private.place_intakes), 1::bigint,
  'a contributor sees their own intake');
reset role;
update private.place_intakes set access_active = false where place_id = tests.id(102);
set local role authenticated;
select is((select count(*) from app.place_revisions where id = tests.id(203)), 0::bigint,
  'inactive provisional access reads nothing');
reset role;
update private.place_intakes set access_active = true where place_id = tests.id(102);
update app.places set status = 'withdrawn', published_revision_id = tests.id(203),
  first_published_at = now() where id = tests.id(102);
set local role authenticated;
select is((select count(*) from app.place_revisions where id = tests.id(203)), 0::bigint,
  'provisional access ends once the place has been published');

-- Unrelated account, revoked member and tourism desk
reset role;
select tests.sign_in(3);
select is((select count(*) from app.place_revisions where id = tests.id(202)), 0::bigint,
  'an unrelated account cannot read a draft');
select results_eq(
  $$ select kind from private.privacy_requests $$,
  $$ values ('access') $$, 'a subject sees their own privacy request');
select is((select count(*) from private.privacy_consents), 1::bigint,
  'a subject sees their own consent record');
select is((select count(*) from private.reports), 1::bigint,
  'a reporter sees their own report');
select is((select count(*) from private.media_assets), 0::bigint,
  'an unrelated account cannot read upload records');
select is((select count(*) from private.place_intakes), 0::bigint,
  'an unrelated account cannot read another person''s intake');
reset role;
select tests.sign_in(4);
select is((select count(*) from app.place_revisions where id = tests.id(202)), 0::bigint,
  'a revoked member cannot read the draft');
select is((select count(*) from private.revision_workflows), 0::bigint,
  'a revoked member cannot read review state');
select is((select count(*) from private.place_members), 1::bigint,
  'a revoked member still sees their own membership row');
reset role;
select tests.sign_in(7);
select is((select count(*) from app.place_revisions where id = tests.id(202)), 1::bigint,
  'a tourism desk member can read the draft');

-- Moderators need a second factor
reset role;
select tests.sign_in(5);
select is((select count(*) from app.place_revisions where id = tests.id(202)), 0::bigint,
  'a moderator without a second factor reads like a visitor');
select is((select count(*) from private.revision_workflows), 0::bigint,
  'a moderator without a second factor cannot read review state');
select is((select count(*) from private.user_roles), 1::bigint,
  'a moderator can read their own role row');
select set_config('request.jwt.claims',
  (current_setting('request.jwt.claims')::jsonb || '{"aal":"aal2"}')::text, true);
select is((select count(*) from private.revision_workflows), 0::bigint,
  'a token cannot claim a second factor its session never passed');
reset role;
select tests.sign_in(5, 'aal2');
select set_config('request.jwt.claims',
  (current_setting('request.jwt.claims')::jsonb || '{"aal":"aal1"}')::text, true);
select is((select count(*) from private.revision_workflows), 0::bigint,
  'a token issued before the second factor is not enough');
reset role;
select tests.sign_in(5, 'aal2');
select is((select count(*) from app.place_revisions where tests.mine(id)), 7::bigint,
  'a verified moderator reads every revision');
select is((select count(*) from private.revision_workflows where tests.mine(revision_id)), 7::bigint,
  'a verified moderator reads all review state');
select is((select count(*) from private.moderation_notes), 1::bigint,
  'a verified moderator reads moderation notes');
select results_eq(
  $$ select tests.n(place_id) from app.published_places where tests.mine(place_id) order by 1 $$,
  $$ values (101), (104), (105) $$, 'the published view shows a moderator listed places only');
select results_eq(
  $$ select tests.n(place_id), count(*)::integer from app.published_routes where tests.mine(place_id) group by 1 order by 1 $$,
  $$ values (101, 2), (104, 1) $$, 'the published route view follows the publication pointer');
select is((select count(*) from private.user_roles where tests.mine(user_id)), 2::bigint,
  'a verified moderator can read role assignments');
select is((select count(*) from private.reports), 1::bigint,
  'a verified moderator reads reports');
select is((select count(*) from app.photos where tests.mine(asset_id)), 2::bigint,
  'a verified moderator sees draft photos');
select is((select count(*) from private.privacy_requests), 0::bigint,
  'an ordinary moderator cannot read privacy requests');
select is((select count(*) from private.privacy_consents), 0::bigint,
  'an ordinary moderator cannot read consent records');
select throws_ok(
  $$ update private.revision_workflows set status = 'published' where revision_id = tests.id(202) $$,
  '42501', null, 'even a moderator cannot write review state directly');
reset role;
update auth.sessions set not_after = now() - interval '1 minute' where user_id = tests.id(5);
set local role authenticated;
select is((select count(*) from private.revision_workflows), 0::bigint,
  'a moderator with an expired session reads nothing');
reset role;
select tests.sign_in(5, 'aal2');
reset role;
update private.user_roles set revoked_at = now() where user_id = tests.id(5);
set local role authenticated;
select is((select count(*) from private.revision_workflows), 0::bigint,
  'a revoked role stops working at once');
reset role;
select tests.sign_in(6, 'aal2');
select is((select count(*) from private.privacy_requests), 1::bigint,
  'a verified admin reads privacy requests');

select * from finish();
rollback;
