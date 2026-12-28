import type { RouteSnapshot } from '@contracts/route-snapshot';

// Demo routes carry no verification dates, so a card's route is chosen by
// variant and then by route ID. It is never a cheapest-trip comparison.
export function representativeRoute(
  routes: readonly RouteSnapshot[],
): RouteSnapshot | null {
  const ordered = [...routes].sort(
    (a, b) =>
      Number(b.variant === 'commute') - Number(a.variant === 'commute') ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return ordered[0] ?? null;
}
