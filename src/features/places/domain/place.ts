export type PlaceCategory = 'all' | 'waterfall' | 'beach';

export type DemoPlace = {
  id: string;
  name: string;
  category: Exclude<PlaceCategory, 'all'>;
  area: string;
  description: string;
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
