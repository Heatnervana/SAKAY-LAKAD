import { demoPlaces } from '@/features/places/data/demo-places';
import { entranceFee, placeKinds } from '@/features/places/domain/place';
import { demoRoutes } from '@/features/routes/data/demo-routes';

test('every sample place and route origin is visibly fictional', () => {
  for (const place of demoPlaces) {
    expect(place.name).toMatch(/^Demo /);
    expect(place.area).toMatch(/Demo /);
  }
  for (const route of demoRoutes) expect(route.origin).toMatch(/^Demo /);
});

test('sample IDs are unique', () => {
  const placeIds = demoPlaces.map((place) => place.id);
  const routeIds = demoRoutes.map((route) => route.id);
  expect(new Set(placeIds).size).toBe(placeIds.length);
  expect(new Set(routeIds).size).toBe(routeIds.length);
});

test('every sample route belongs to a listed place and repeats its name and entrance fee', () => {
  for (const route of demoRoutes) {
    const place = demoPlaces.find((item) => item.id === route.placeId);
    expect(place).toBeDefined();
    expect(route.destination).toBe(place?.name);
    expect(route.entranceCentavos).toBe(place ? entranceFee(place) : undefined);
  }
});

test('each origin documents at most one route per variant for a place', () => {
  const keys = demoRoutes.map(
    (route) => `${route.placeId}|${route.origin}|${route.variant}`,
  );
  expect(new Set(keys).size).toBe(keys.length);
});

test('the sample set gives every category chip something to show', () => {
  expect(new Set(demoPlaces.map((place) => place.category))).toEqual(
    new Set(placeKinds),
  );
});

test('the sample set exercises a place without directions and incomplete estimates', () => {
  const withoutRoute = demoPlaces.filter(
    (place) => !demoRoutes.some((route) => route.placeId === place.id),
  );
  expect(withoutRoute.length).toBeGreaterThan(0);
  expect(
    demoRoutes.some((route) =>
      route.legs.some(
        (leg) => leg.mode === 'ride' && leg.fare.centavos === null,
      ),
    ),
  ).toBe(true);
  expect(
    demoRoutes.some((route) =>
      route.legs.some((leg) => leg.waitMinutes === null),
    ),
  ).toBe(true);
});
