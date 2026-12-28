import type { RouteSnapshot } from '@contracts/route-snapshot';
import { representativeRoute } from './representative-route';

function route(id: string, variant: RouteSnapshot['variant']): RouteSnapshot {
  return {
    version: 1,
    id,
    placeId: 'unit-place',
    destination: 'Example gate',
    origin: 'Example terminal',
    variant,
    source: 'demo',
    lastChecked: null,
    entranceCentavos: null,
    legs: [
      {
        mode: 'walk',
        boardAt: 'Example terminal',
        dropAt: 'Example gate',
        distanceMeters: 100,
        minutes: 2,
        waitMinutes: 0,
        effort: 1,
      },
    ],
  };
}

test('a card prefers a documented commute and breaks ties by route ID', () => {
  const routes = [
    route('b-own-vehicle', 'own-vehicle'),
    route('z-commute', 'commute'),
    route('a-commute', 'commute'),
  ];
  expect(representativeRoute(routes)?.id).toBe('a-commute');
  expect(routes.map((item) => item.id)).toEqual([
    'b-own-vehicle',
    'z-commute',
    'a-commute',
  ]);
});

test('a card falls back to another documented route when no commute exists', () => {
  expect(
    representativeRoute([
      route('z-own-vehicle', 'own-vehicle'),
      route('b-own-vehicle', 'own-vehicle'),
    ])?.id,
  ).toBe('b-own-vehicle');
});

test('a place without documented routes has no representative route', () => {
  expect(representativeRoute([])).toBeNull();
});
