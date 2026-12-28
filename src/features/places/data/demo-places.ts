import type { DemoPlace, PlacePrice } from '../domain/place';

const entrance = (centavos: number | null, label = 'Entrance'): PlacePrice => ({
  kind: 'entrance',
  label,
  centavos,
  basis: 'person',
  optional: false,
});

// Synthetic, bundled content only. No real locations, fares, hours or
// verification claims. Every name and area says “Demo”.
export const demoPlaces: readonly DemoPlace[] = [
  {
    id: 'demo-falls',
    name: 'Demo Falls',
    category: 'waterfall',
    area: 'Barangay Demo Uno, Demo Town',
    description:
      'Imagine a shaded path, the sound of falling water, and a quiet spot to pause. This fictional waterfall is a first look at how you’ll discover a destination in Sakay Lakad.',
    hours: 'Daily, 7:00 AM to 5:00 PM',
    prices: [
      entrance(3000),
      {
        kind: 'guide',
        label: 'Trail guide',
        centavos: 20000,
        basis: 'group',
        optional: true,
      },
    ],
    offers: [
      {
        title: 'Picnic hut bundle',
        description:
          'A shaded hut and a table for up to six people. Ask at the gate; nothing is booked through the app.',
      },
    ],
  },
  {
    id: 'demo-shore',
    name: 'Demo Shore',
    category: 'beach',
    area: 'Barangay Demo Dos, Demo Town',
    description:
      'Imagine a short ride out of town and a walk toward an open stretch of coast. This fictional beach is here to help you explore the app; it is not a real destination.',
    hours: 'Daily, 6:00 AM to 6:00 PM',
    prices: [
      entrance(5000),
      {
        kind: 'rental',
        label: 'Cottage rental',
        centavos: 30000,
        basis: 'group',
        optional: true,
      },
    ],
    offers: [],
  },
  {
    id: 'demo-ridge',
    name: 'Demo Ridge',
    category: 'viewpoint',
    area: 'Barangay Demo Tres, Demo Town',
    description:
      'Imagine a steep climb that ends at a wide view of the valley. This fictional viewpoint shows how a tougher trip, with a missing wait time, appears in the app.',
    hours: 'Daily, 5:00 AM to 5:30 PM',
    prices: [
      entrance(null),
      {
        kind: 'other',
        label: 'Environmental fee',
        centavos: 2000,
        basis: 'person',
        optional: false,
      },
    ],
    offers: [],
  },
  {
    id: 'demo-kapihan',
    name: 'Demo Kapihan',
    category: 'cafe',
    area: 'Demo Plaza, Demo Town',
    description:
      'Imagine a small coffee shop a few minutes on foot from the plaza. This fictional café shows a walk-only trip from a different starting point.',
    hours: 'Daily, 8:00 AM to 8:00 PM',
    prices: [entrance(0)],
    offers: [
      {
        title: 'Merienda set',
        description:
          'A drink and a local snack at a set price on weekdays. Ask at the counter; the app takes no orders.',
      },
    ],
  },
  {
    id: 'demo-ihawan',
    name: 'Demo Ihawan',
    category: 'restaurant',
    area: 'Barangay Demo Dos, Demo Town',
    description:
      'Imagine a roadside grill with long tables and a smoky kitchen. This fictional restaurant shows a short tricycle ride and a drive with free parking.',
    hours: 'Daily, 10:00 AM to 9:00 PM',
    prices: [entrance(0)],
    offers: [],
  },
  {
    id: 'demo-cove',
    name: 'Demo Cove Resort',
    category: 'resort',
    area: 'Demo Island, Demo Town',
    description:
      'Imagine a van ride to the port and a short boat crossing to a quiet cove. This fictional resort shows a trip whose boat fare has not been documented.',
    hours: 'Day use, 8:00 AM to 5:00 PM',
    prices: [
      entrance(15000, 'Day-use entrance'),
      {
        kind: 'rental',
        label: 'Kayak rental',
        centavos: 25000,
        basis: 'item',
        optional: true,
      },
    ],
    offers: [
      {
        title: 'Day-use bundle',
        description:
          'Entrance, a shared cottage and lunch for four. Ask the front desk for the current price.',
      },
    ],
  },
  {
    id: 'demo-heritage',
    name: 'Demo Heritage House',
    category: 'attraction',
    area: 'Demo Plaza, Demo Town',
    description:
      'Imagine an old family home turned into a small museum. This fictional attraction has no documented directions, hours or prices yet, so you can see how missing details appear.',
    hours: null,
    prices: [],
    offers: [],
  },
];
