import { demoRoutes } from '@/features/routes/data/demo-routes';
import {
  listSavedRoutes,
  readSavedRoute,
  removeSavedRoute,
  saveRoute,
} from '@/features/saved/data/snapshot-store';
import { routeSnapshotSchema } from '@contracts/route-snapshot';

import { sqlite } from './sqlite-test-double';

jest.mock('expo-sqlite', () => jest.requireActual('./sqlite-test-double'));

test('stores full directions, rejects incompatible payloads and keeps the earlier save on a write failure', async () => {
  const route = demoRoutes[0];
  expect(await saveRoute(route)).toBe('saved');
  const original = await readSavedRoute(route.id);
  expect(original).toMatchObject({ state: 'ready', route });

  expect(routeSnapshotSchema.safeParse({ ...route, version: 2 }).success).toBe(
    false,
  );
  await expect(saveRoute({ ...route, legs: [] })).rejects.toThrow();
  sqlite.exec(`CREATE TRIGGER reject_test_update BEFORE UPDATE ON saved_routes_v1
    BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END`);
  try {
    await expect(
      saveRoute({ ...route, destination: 'Changed but not committed' }),
    ).rejects.toThrow('simulated write failure');
    expect(await readSavedRoute(route.id)).toEqual(original);
  } finally {
    sqlite.exec('DROP TRIGGER reject_test_update');
    await removeSavedRoute(route.id);
  }
  expect(await readSavedRoute(route.id)).toBeNull();
});

test('capacity keeps all 100 copies and leaves room to replace or explicitly remove one', async () => {
  const routes = Array.from({ length: 101 }, (_, index) => ({
    ...demoRoutes[0],
    id: `fixture-${index}`,
  }));
  try {
    for (const route of routes.slice(0, 100))
      expect(await saveRoute(route)).toBe('saved');
    expect(await saveRoute(routes[100])).toBe('full');
    expect(
      await saveRoute({ ...routes[0], destination: 'Updated example' }),
    ).toBe('saved');
    expect(await listSavedRoutes()).toHaveLength(100);
    await removeSavedRoute(routes[0].id);
    expect(await saveRoute(routes[100])).toBe('saved');
  } finally {
    sqlite.exec('DELETE FROM saved_routes_v1');
  }
});

test('a malformed saved row stays visible until it is removed', async () => {
  const route = demoRoutes[1];
  await saveRoute(route);
  try {
    sqlite
      .prepare('UPDATE saved_routes_v1 SET payload = ? WHERE id = ?')
      .run('not JSON', route.id);
    expect(await listSavedRoutes()).toEqual([
      { state: 'damaged', id: route.id },
    ]);
    expect(await readSavedRoute(route.id)).toEqual({
      state: 'damaged',
      id: route.id,
    });
  } finally {
    await removeSavedRoute(route.id);
  }
});
