import { filterPlaces, type DemoPlace } from './place';

const places: DemoPlace[] = [
  {
    id: 'falls',
    name: 'Demo Falls',
    category: 'waterfall',
    area: 'Sample North',
    description: 'Fictional.',
  },
  {
    id: 'shore',
    name: 'Demo Shore',
    category: 'beach',
    area: 'Sample South',
    description: 'Fictional.',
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
