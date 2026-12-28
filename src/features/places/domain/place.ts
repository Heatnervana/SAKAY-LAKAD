export const placeKinds = [
  'restaurant',
  'cafe',
  'beach',
  'resort',
  'waterfall',
  'viewpoint',
  'attraction',
] as const;

export type PlaceKind = (typeof placeKinds)[number];
export type PlaceCategory = 'all' | PlaceKind;

export type PlacePrice = {
  kind: 'entrance' | 'guide' | 'rental' | 'other';
  label: string;
  // Integer centavos. null is unknown; 0 is explicitly free.
  centavos: number | null;
  basis: 'person' | 'group' | 'item';
  optional: boolean;
};

// Informational only. An offer never enters a transport or fee total.
export type PlaceOffer = { title: string; description: string };

export type DemoPlace = {
  id: string;
  name: string;
  category: PlaceKind;
  area: string;
  description: string;
  hours: string | null;
  prices: readonly PlacePrice[];
  offers: readonly PlaceOffer[];
};

export function filterPlaces(
  places: readonly DemoPlace[],
  query: string,
  category: PlaceCategory,
): readonly DemoPlace[] {
  const term = query.trim().toLowerCase();
  return places.filter(
    (place) =>
      (category === 'all' || place.category === category) &&
      `${place.name} ${place.area}`.toLowerCase().includes(term),
  );
}

// A place that lists no entrance price has an unknown fee, not a free one.
export function entranceFee(place: DemoPlace): number | null {
  return (
    place.prices.find((price) => price.kind === 'entrance')?.centavos ?? null
  );
}
