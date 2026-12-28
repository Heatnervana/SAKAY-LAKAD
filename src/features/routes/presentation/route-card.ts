import type { RouteSnapshot } from '@contracts/route-snapshot';

import { representativeRoute } from '../domain/representative-route';
import { summarizeRoute } from '../domain/route-summary';
import { formatFare, routeCopy as copy } from './route-copy';

// What a destination card says about getting there: one named route, its
// assumptions and its summary. Incomplete estimates are labeled, never zeroed.
export function describeRouteCard(routes: readonly RouteSnapshot[]) {
  const route = representativeRoute(routes);
  if (!route) return null;
  const summary = summarizeRoute(route);
  return {
    origin: copy.fromOrigin(route.origin),
    basis: [copy.variants[route.variant], copy.party[route.variant]],
    stats: [
      summary.transportCentavos === null
        ? copy.fareIncomplete
        : copy.transportAmount(formatFare(summary.transportCentavos)),
      summary.minutes === null
        ? copy.timeIncomplete
        : copy.minutes(summary.minutes),
      summary.effort === null
        ? copy.effortUnknown
        : copy.effortLabels[summary.effort - 1],
    ],
  };
}
