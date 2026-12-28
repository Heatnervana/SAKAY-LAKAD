// I02 over HTTP: what a visitor reaches through the local gateway. Needs the
// local backend with its Demo seed: npm run db:start, then npm run db:reset.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rpc, send } from './local-backend.mjs';

const demoFalls = async () =>
  (await rpc('search_places_v1', { query: 'falls' })).body.data.items[0];

test('a visitor finds a Demo place with its fare and time', async () => {
  const place = await demoFalls();
  assert.equal(place.name, 'Demo Falls');
  assert.equal(place.route.summary.cost.transport.totalMin, 12000);
  assert.equal(place.route.summary.time.totalMinutes, 35);
});

test('a route is fetched whole and checked later', async () => {
  const place = await demoFalls();
  const page = await rpc('get_place_v1', { placeId: place.placeId });
  assert.ok(
    page.body.data.routes.some(
      (route) => route.routeId === place.route.routeId,
    ),
  );
  const snapshot = await rpc('get_route_snapshot_v1', {
    routeId: place.route.routeId,
  });
  assert.equal(snapshot.body.data.legs.length, 3);
  const statuses = await rpc('get_route_statuses_v1', {
    items: [
      {
        routeId: place.route.routeId,
        revisionId: snapshot.body.data.revisionId,
      },
    ],
  });
  assert.equal(statuses.body.data.items[0].status, 'current');
});

test('an expected failure answers 200 with an error inside', async () => {
  const answer = await rpc('search_places_v1', { q: 'falls' });
  assert.equal(answer.status, 200);
  assert.deepEqual(answer.body.error.fieldErrors, { q: 'unknown' });
});

test('tables, other schemas and GraphQL are unreachable', async () => {
  const closed = [
    ['/rest/v1/places', {}, 404],
    ['/rest/v1/places', { 'Accept-Profile': 'app' }, 406],
    ['/rest/v1/profiles', { 'Accept-Profile': 'private' }, 406],
    ['/graphql/v1', {}, 404],
  ];
  for (const [path, headers, status] of closed) {
    const answer = await send(path, { method: 'GET', headers });
    assert.equal(answer.status, status, path);
  }
});
