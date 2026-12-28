import { entranceFee, filterPlaces, type DemoPlace } from './place';

const places: DemoPlace[] = [
  {
    id: 'falls',
    name: 'Demo Falls',
    category: 'waterfall',
    area: 'Sample North',
    description: 'Fictional.',
    hours: null,
    prices: [
      {
        kind: 'guide',
        label: 'Guide',
        centavos: 20000,
        basis: 'group',
        optional: true,
      },
      {
        kind: 'entrance',
        label: 'Entrance',
        centavos: 3000,
        basis: 'person',
        optional: false,
      },
    ],
    offers: [],
  },
  {
    id: 'shore',
    name: 'Demo Shore',
    category: 'beach',
    area: 'Sample South',
    description: 'Fictional.',
    hours: null,
    prices: [],
    offers: [],
  },
];

test('searches names and areas, ignoring case and outer whitespace', () => {
  expect(
    filterPlaces(places, '  FALLS  ', 'all').map((place) => place.id),
  ).toEqual(['falls']);
  expect(filterPlaces(places, 'south', 'all').map((place) => place.id)).toEqual(
    ['shore'],
  );
});

test('combines the search and selected category without changing source data', () => {
  expect(filterPlaces(places, 'demo', 'beach')).toEqual([places[1]]);
  expect(filterPlaces(places, 'falls', 'beach')).toEqual([]);
  expect(filterPlaces(places, ' ', 'all')).toEqual(places);
  expect(places).toHaveLength(2);
});

test('the entrance fee comes from the entrance price, and a missing one is unknown rather than free', () => {
  expect(entranceFee(places[0])).toBe(3000);
  expect(entranceFee(places[1])).toBeNull();
  expect(
    entranceFee({
      ...places[1],
      prices: [
        {
          kind: 'entrance',
          label: 'Entrance',
          centavos: 0,
          basis: 'person',
          optional: false,
        },
      ],
    }),
  ).toBe(0);
});
