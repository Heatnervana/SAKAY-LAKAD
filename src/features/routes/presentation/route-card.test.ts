import type { RouteSnapshot } from '@contracts/route-snapshot';

import { describeRouteCard } from './route-card';

const walkOnly: RouteSnapshot = {
  version: 1,
  id: 'unit-walk',
  placeId: 'unit-place',
  destination: 'Example gate',
  origin: 'Example plaza',
  variant: 'own-vehicle',
  source: 'demo',
  lastChecked: null,
  entranceCentavos: null,
  legs: [
    {
      mode: 'walk',
      boardAt: 'Example plaza',
      dropAt: 'Example gate',
      distanceMeters: 400,
      minutes: 6,
      waitMinutes: 0,
      effort: null,
    },
  ],
};

test('a card names the origin, the basis of its only route and labels unknown effort', () => {
  expect(describeRouteCard([walkOnly])).toEqual({
    origin: 'From Example plaza',
    basis: ['Own vehicle', '1 vehicle'],
    stats: ['₱0 transport', '6 min', 'Effort unknown'],
  });
});

test('a place without routes has no card summary', () => {
  expect(describeRouteCard([])).toBeNull();
});
