// I03 over HTTP: the member operations with a real Auth session, which the
// database tests can only simulate. Needs the local backend: npm run db:start.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';

import {
  command,
  confirm,
  confirmedMember,
  rpc,
  send,
  signIn,
  signUp,
} from './local-backend.mjs';

let member;
before(async () => {
  member = await confirmedMember();
});

test('a visitor cannot call a member operation', async () => {
  const answer = await rpc('get_my_profile_v1', {});
  assert.equal(answer.status, 401);
  assert.equal(answer.body.code, '42501');
});

test('an account cannot sign in until its email is confirmed', async () => {
  const account = await signUp();
  assert.equal((await signIn(account)).body.error_code, 'email_not_confirmed');
  const confirmed = await confirm(account);
  assert.equal(confirmed.status, 303);
  assert.match(confirmed.location, /^sakaylakad-dev:\/\/auth\/callback#/);
  assert.equal((await signIn(account)).status, 200);
});

test('a member reads and writes their own profile', async () => {
  const empty = await rpc('get_my_profile_v1', {}, member.token);
  assert.deepEqual(empty.body.data, {
    displayName: null,
    locale: 'en',
    updatedAt: null,
    capabilities: { contribute: true, moderate: false, admin: false },
  });
  const saved = await rpc(
    'update_profile_v1',
    command({ displayName: 'Demo Walker', locale: 'fil' }),
    member.token,
  );
  assert.equal(saved.body.ok, true);
  const read = await rpc('get_my_profile_v1', {}, member.token);
  assert.equal(read.body.data.displayName, 'Demo Walker');
  assert.equal(read.body.data.updatedAt, saved.body.data.updatedAt);
});

test('a command sent twice is applied once', async () => {
  const body = command({
    claimKind: 'owner',
    evidence: 'I run this synthetic stall.',
  });
  const first = await rpc('create_place_v1', body, member.token);
  const second = await rpc('create_place_v1', body, member.token);
  assert.equal(first.body.meta.replayed, false);
  assert.equal(second.body.meta.replayed, true);
  assert.deepEqual(second.body.data, first.body.data);
  const places = await rpc('list_my_places_v1', {}, member.token);
  assert.deepEqual(
    places.body.data.items.map((item) => [
      item.placeId,
      item.access,
      item.status,
    ]),
    [[first.body.data.placeId, 'intake', 'unpublished']],
  );
});

test('a claim on a listed place is filed, listed and withdrawn', async () => {
  const listed = (await rpc('search_places_v1', { limit: 1 })).body.data
    .items[0];
  const claim = await rpc(
    'create_claim_v1',
    command({
      placeId: listed.placeId,
      requestedKind: 'tourism_desk',
      evidence: 'The synthetic desk lists it.',
    }),
    member.token,
  );
  assert.equal(claim.body.data.status, 'pending');
  const requests = await rpc(
    'list_my_requests_v1',
    { kind: 'claim' },
    member.token,
  );
  const mine = requests.body.data.items.find(
    (item) => item.claimId === claim.body.data.claimId,
  );
  assert.equal(mine.placeName, listed.name);
  const withdrawn = await rpc(
    'withdraw_claim_v1',
    command({ claimId: mine.claimId, expectedStatus: 'pending' }),
    member.token,
  );
  assert.deepEqual(withdrawn.body.data, {
    claimId: mine.claimId,
    status: 'withdrawn',
  });
});

test('a signed-out session is refused although its token has not expired', async () => {
  const other = (await signIn(member)).body.access_token;
  const signedOut = await send('/auth/v1/logout?scope=local', { token: other });
  assert.equal(signedOut.status, 204);
  assert.equal(
    (await rpc('get_my_profile_v1', {}, other)).body.error.code,
    'UNAUTHENTICATED',
  );
  assert.equal(
    (await rpc('get_my_profile_v1', {}, member.token)).body.ok,
    true,
  );
});
