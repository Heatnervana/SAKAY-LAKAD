import { demoPlaces } from '@/features/places/data/demo-places';
import { entranceFee } from '@/features/places/domain/place';
import {
  routeSnapshotSchema,
  type RouteLeg,
  type RouteSnapshot,
} from '@contracts/route-snapshot';

type Itinerary = Pick<RouteSnapshot, 'id' | 'origin' | 'variant' | 'legs'>;

// The destination name and entrance fee come from the place, so a route can
// never disagree with the listing it belongs to.
function routesTo(placeId: string, itineraries: Itinerary[]): RouteSnapshot[] {
  const place = demoPlaces.find((item) => item.id === placeId);
  if (!place) throw new Error(`Unknown demo place: ${placeId}`);
  return itineraries.map((itinerary) => ({
    version: 1,
    placeId,
    destination: place.name,
    source: 'demo',
    lastChecked: null,
    entranceCentavos: entranceFee(place),
    ...itinerary,
  }));
}

const fallsWalk: RouteLeg = {
  mode: 'walk',
  boardAt: 'Demo Trail parking area',
  dropAt: 'Demo Falls gate',
  distanceMeters: 350,
  minutes: 6,
  waitMinutes: 0,
  effort: 2,
};

const ridgeWalk: RouteLeg = {
  mode: 'walk',
  boardAt: 'Demo Ridge trailhead',
  dropAt: 'Demo Ridge view deck',
  distanceMeters: 900,
  minutes: 25,
  waitMinutes: 0,
  effort: 4,
};

// Fictional itineraries. Fares, times and landmarks are illustrative only.
const samples: RouteSnapshot[] = [
  ...routesTo('demo-falls', [
    {
      id: 'demo-falls-commute',
      origin: 'Demo Terminal',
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
        fallsWalk,
      ],
    },
    {
      id: 'demo-falls-own-vehicle',
      origin: 'Demo Terminal',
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
        fallsWalk,
      ],
    },
  ]),
  ...routesTo('demo-shore', [
    {
      id: 'demo-shore-commute',
      origin: 'Demo Terminal',
      variant: 'commute',
      legs: [
        {
          mode: 'ride',
          vehicle: 'Bus',
          signboard: 'DEMO COAST',
          boardAt: 'Demo Terminal · Bay 5',
          dropAt: 'Waiting shed at the Demo Shore junction',
          fare: { centavos: 3500, basis: 'person' },
          minutes: 40,
          waitMinutes: 10,
          effort: 1,
        },
        {
          mode: 'walk',
          boardAt: 'Waiting shed at the Demo Shore junction',
          dropAt: 'Demo Shore gate',
          distanceMeters: 600,
          minutes: 9,
          waitMinutes: 0,
          effort: 1,
        },
      ],
    },
  ]),
  ...routesTo('demo-ridge', [
    {
      id: 'demo-ridge-commute',
      origin: 'Demo Terminal',
      variant: 'commute',
      legs: [
        {
          mode: 'ride',
          vehicle: 'Jeep',
          signboard: 'DEMO UPLAND',
          boardAt: 'Demo Terminal · Bay 3',
          dropAt: 'Demo Tres barangay hall',
          fare: { centavos: 2500, basis: 'person' },
          minutes: 30,
          waitMinutes: 5,
          effort: 1,
        },
        {
          mode: 'ride',
          vehicle: 'Habal-habal',
          signboard: 'DEMO RIDGE',
          boardAt: 'Motorcycle stand beside the Demo Tres barangay hall',
          dropAt: 'Demo Ridge trailhead',
          fare: { centavos: 8000, basis: 'person' },
          minutes: 20,
          waitMinutes: null,
          effort: 3,
        },
        ridgeWalk,
      ],
    },
    {
      id: 'demo-ridge-own-vehicle',
      origin: 'Demo Terminal',
      variant: 'own-vehicle',
      legs: [
        {
          mode: 'drive',
          boardAt: 'Demo Terminal exit',
          dropAt: 'Demo Ridge trailhead',
          instruction:
            'Take the upland road past the Demo Tres barangay hall. The last stretch is steep and unpaved; park at the trailhead.',
          parkingCentavos: 2000,
          minutes: 45,
          waitMinutes: 0,
          effort: 2,
        },
        ridgeWalk,
      ],
    },
  ]),
  ...routesTo('demo-kapihan', [
    {
      id: 'demo-kapihan-commute',
      origin: 'Demo Plaza',
      variant: 'commute',
      legs: [
        {
          mode: 'walk',
          boardAt: 'Demo Plaza fountain',
          dropAt: 'Demo Kapihan entrance',
          distanceMeters: 400,
          minutes: 6,
          waitMinutes: 0,
          effort: 1,
        },
      ],
    },
  ]),
  ...routesTo('demo-ihawan', [
    {
      id: 'demo-ihawan-commute',
      origin: 'Demo Terminal',
      variant: 'commute',
      legs: [
        {
          mode: 'ride',
          vehicle: 'Tricycle',
          signboard: 'DEMO DOS',
          boardAt: 'Tricycle stand at the Demo Terminal exit',
          dropAt: 'Demo Ihawan roadside sign',
          fare: { centavos: 6000, basis: 'vehicle' },
          minutes: 10,
          waitMinutes: 3,
          effort: 1,
        },
      ],
    },
    {
      id: 'demo-ihawan-own-vehicle',
      origin: 'Demo Terminal',
      variant: 'own-vehicle',
      legs: [
        {
          mode: 'drive',
          boardAt: 'Demo Terminal exit',
          dropAt: 'Demo Ihawan parking area',
          instruction:
            'Turn right out of the terminal and follow the coast road. Demo Ihawan is on the left, with parking in front.',
          parkingCentavos: 0,
          minutes: 8,
          waitMinutes: 0,
          effort: 1,
        },
      ],
    },
  ]),
  ...routesTo('demo-cove', [
    {
      id: 'demo-cove-commute',
      origin: 'Demo Terminal',
      variant: 'commute',
      legs: [
        {
          mode: 'ride',
          vehicle: 'Van',
          signboard: 'DEMO PORT',
          boardAt: 'Demo Terminal · Bay 1',
          dropAt: 'Demo Port ticket booth',
          fare: { centavos: 7000, basis: 'person' },
          minutes: 50,
          waitMinutes: 15,
          effort: 1,
        },
        {
          mode: 'ride',
          vehicle: 'Boat',
          signboard: 'DEMO ISLAND',
          boardAt: 'Demo Port · Pier 1',
          dropAt: 'Demo Cove jetty',
          fare: { centavos: null, basis: 'person' },
          minutes: 20,
          waitMinutes: null,
          effort: 2,
        },
        {
          mode: 'walk',
          boardAt: 'Demo Cove jetty',
          dropAt: 'Demo Cove Resort front desk',
          distanceMeters: 150,
          minutes: 3,
          waitMinutes: 0,
          effort: 1,
        },
      ],
    },
  ]),
];

export const demoRoutes = samples.map((route) =>
  routeSnapshotSchema.parse(route),
);
