import {
  routeSnapshotSchema,
  type RouteSnapshot,
} from '@contracts/route-snapshot';

const demoFalls = {
  version: 1,
  placeId: 'demo-falls',
  destination: 'Demo Falls',
  origin: 'Demo Terminal',
  source: 'demo',
  lastChecked: null,
  entranceCentavos: 3000,
} as const;

const walk = {
  mode: 'walk',
  boardAt: 'Demo Trail parking area',
  dropAt: 'Demo Falls gate',
  distanceMeters: 350,
  minutes: 6,
  waitMinutes: 0,
  effort: 2,
} as const;

const samples = [
  {
    ...demoFalls,
    id: 'demo-falls-commute',
    variant: 'commute',
    legs: [
      {
        mode: 'ride',
        vehicle: 'Jeep',
        signboard: 'DEMO PLAZA',
        boardAt: 'Demo Terminal · Bay 2',
        dropAt: 'Main entrance of Demo Market',
        fare: { centavos: 2000, basis: 'person' },
        minutes: 15,
        waitMinutes: 4,
        effort: 1,
      },
      {
        mode: 'ride',
        vehicle: 'Tricycle',
        signboard: 'DEMO TRAIL',
        boardAt: 'Tricycle stand beside the Demo Market entrance',
        dropAt: 'Demo Trail parking area',
        fare: { centavos: 10000, basis: 'vehicle' },
        minutes: 8,
        waitMinutes: 2,
        effort: 1,
      },
      walk,
    ],
  },
  {
    ...demoFalls,
    id: 'demo-falls-own-vehicle',
    variant: 'own-vehicle',
    legs: [
      {
        mode: 'drive',
        boardAt: 'Demo Terminal exit',
        dropAt: 'Demo Trail parking area',
        instruction:
          'Follow the “DEMO TRAIL” sign at the Demo Market junction and park at the lot by the trail.',
        parkingCentavos: null,
        minutes: 18,
        waitMinutes: null,
        effort: 1,
      },
      walk,
    ],
  },
] satisfies RouteSnapshot[];

export const demoRoutes = samples.map((route) =>
  routeSnapshotSchema.parse(route),
);
