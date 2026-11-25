import type { RouteLeg, RouteSnapshot } from '@contracts/route-snapshot';
import { summarizeRoute } from './route-summary';

const route = {
  version: 1,
  id: 'unit-route',
  placeId: 'unit-place',
  destination: 'Example gate',
  origin: 'Example terminal',
  variant: 'commute',
  source: 'demo',
  lastChecked: null,
  entranceCentavos: 3000,
  legs: [
    {
      mode: 'ride',
      vehicle: 'Jeep',
      signboard: 'DEMO',
      boardAt: 'Bay 2',
      dropAt: 'Market',
      fare: { centavos: 2000, basis: 'person' },
      minutes: 10,
      waitMinutes: 5,
      effort: 1,
    },
    {
      mode: 'ride',
      vehicle: 'Tricycle',
      signboard: 'DEMO 2',
      boardAt: 'Market',
      dropAt: 'Trail',
      fare: { centavos: 10000, basis: 'vehicle' },
      minutes: 15,
      waitMinutes: 0,
      effort: 3,
    },
    {
      mode: 'walk',
      boardAt: 'Trail',
      dropAt: 'Gate',
      distanceMeters: 350,
      minutes: 5,
      waitMinutes: 0,
      effort: 2,
    },
  ] satisfies [RouteLeg, RouteLeg, RouteLeg],
} satisfies RouteSnapshot;

test('D01/D03–D05 totals one traveler and one vehicle, with admission separate', () => {
  expect(summarizeRoute(route)).toEqual({
    transportCentavos: 12000,
    knownTransportCentavos: 12000,
    entranceCentavos: 3000,
    minutes: 35,
    knownMinutes: 35,
    effort: 3,
    modeShares: [
      { mode: 'ride', percent: 83 },
      { mode: 'walk', percent: 17 },
    ],
  });
});

test('D02/D03/D04 missing fares, estimates and effort remain explicitly incomplete', () => {
  const changed: RouteSnapshot = {
    ...route,
    legs: [
      route.legs[0],
      {
        ...route.legs[1],
        fare: { centavos: null, basis: 'vehicle' },
        minutes: null,
        waitMinutes: null,
        effort: null,
      },
      route.legs[2],
    ],
  };
  expect(summarizeRoute(changed)).toMatchObject({
    transportCentavos: null,
    knownTransportCentavos: 2000,
    minutes: null,
    knownMinutes: 20,
    effort: null,
    modeShares: [],
  });
});
