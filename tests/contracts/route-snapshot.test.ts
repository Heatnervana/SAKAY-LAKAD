import {
  routeSnapshotSchema,
  type RouteSnapshot,
} from '@contracts/route-snapshot';

const walk = {
  mode: 'walk',
  boardAt: 'Example trailhead',
  dropAt: 'Example gate',
  distanceMeters: 350,
  minutes: 6,
  waitMinutes: 0,
  effort: 2,
} as const;

const valid: RouteSnapshot = {
  version: 1,
  id: 'example-route',
  placeId: 'example-place',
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
      signboard: 'EXAMPLE',
      boardAt: 'Example terminal',
      dropAt: 'Example trailhead',
      fare: { centavos: 2000, basis: 'person' },
      minutes: 15,
      waitMinutes: 4,
      effort: 1,
    },
    walk,
  ],
};

const accepts = (value: unknown) =>
  routeSnapshotSchema.safeParse(value).success;

test('D08 accepts a complete snapshot and explicit unknowns', () => {
  expect(routeSnapshotSchema.parse(valid)).toEqual(valid);
  expect(
    accepts({
      ...valid,
      entranceCentavos: null,
      legs: [{ ...walk, minutes: null, waitMinutes: null, effort: null }],
    }),
  ).toBe(true);
});

test('D08 accepts the documented maxima and rejects one over each limit', () => {
  const label = 'x'.repeat(160);
  expect(accepts({ ...valid, id: 'a'.repeat(64), destination: label })).toBe(
    true,
  );
  expect(accepts({ ...valid, id: 'a'.repeat(65) })).toBe(false);
  expect(accepts({ ...valid, destination: `${label}x` })).toBe(false);

  expect(accepts({ ...valid, legs: Array(12).fill(walk) })).toBe(true);
  expect(accepts({ ...valid, legs: Array(13).fill(walk) })).toBe(false);
  expect(accepts({ ...valid, legs: [] })).toBe(false);

  expect(accepts({ ...valid, entranceCentavos: 10_000_000 })).toBe(true);
  expect(accepts({ ...valid, entranceCentavos: 10_000_001 })).toBe(false);
  expect(accepts({ ...valid, legs: [{ ...walk, minutes: 1440 }] })).toBe(true);
  expect(accepts({ ...valid, legs: [{ ...walk, minutes: 1441 }] })).toBe(false);
  expect(
    accepts({ ...valid, legs: [{ ...walk, distanceMeters: 50_000 }] }),
  ).toBe(true);
  expect(
    accepts({ ...valid, legs: [{ ...walk, distanceMeters: 50_001 }] }),
  ).toBe(false);
  expect(accepts({ ...valid, legs: [{ ...walk, effort: 5 }] })).toBe(true);
  expect(accepts({ ...valid, legs: [{ ...walk, effort: 6 }] })).toBe(false);
});

test('D08 rejects malformed money, estimates and identifiers', () => {
  for (const entranceCentavos of [-1, 30.5, '3000', Number.NaN])
    expect(accepts({ ...valid, entranceCentavos })).toBe(false);
  expect(accepts({ ...valid, legs: [{ ...walk, minutes: -1 }] })).toBe(false);
  expect(accepts({ ...valid, legs: [{ ...walk, distanceMeters: 0 }] })).toBe(
    false,
  );
  expect(accepts({ ...valid, legs: [{ ...walk, effort: 0 }] })).toBe(false);
  for (const id of ['Example', 'example_route', '-example', 'example-', ''])
    expect(accepts({ ...valid, id })).toBe(false);
  expect(accepts({ ...valid, origin: '   ' })).toBe(false);
});

test('D08 rejects incompatible versions, real-source claims and unknown fields', () => {
  expect(accepts({ ...valid, version: 2 })).toBe(false);
  expect(accepts({ ...valid, source: 'verified' })).toBe(false);
  expect(accepts({ ...valid, lastChecked: '2026-11-01' })).toBe(false);
  expect(accepts({ ...valid, variant: 'ferry' })).toBe(false);
  expect(accepts({ ...valid, rating: 5 })).toBe(false);
  expect(accepts({ ...valid, legs: [{ ...walk, signboard: 'EXAMPLE' }] })).toBe(
    false,
  );
  expect(accepts({ ...valid, legs: undefined })).toBe(false);
  const ride = valid.legs[0];
  expect(
    accepts({
      ...valid,
      legs: [{ ...ride, fare: { centavos: 2000, basis: 'item' } }],
    }),
  ).toBe(false);
});
