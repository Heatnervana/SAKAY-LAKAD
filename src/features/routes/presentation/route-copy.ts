import type { RouteSnapshot } from '@contracts/route-snapshot';

const pesos = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const dateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatFare(centavos: number) {
  return pesos.format(centavos / 100);
}

export function savedStamp(savedAt: string, bytes: number) {
  return `Saved ${dateTime.format(new Date(savedAt))} · ${(bytes / 1024).toFixed(1)} KB`;
}

export const routeCopy = {
  gettingThere: 'Getting there',
  from: (origin: string) => `From ${origin} · One way`,
  title: (destination: string) => `Getting to ${destination}`,
  fictional: 'Fictional route. Use it to try the app.',
  checked: 'Last checked: Demo only',
  variants: { commute: 'Commute', 'own-vehicle': 'Own vehicle' },
  tripTitle: 'The trip at a glance',
  routeIdentity: (variant: string, from: string) => `${variant} · ${from}`,
  alsoDocumented: (variants: string) => `Also documented: ${variants}`,
  noRoute: 'This sample place has no directions yet.',
  noRouteShort: 'No directions yet',
  fromOrigin: (origin: string) => `From ${origin}`,
  party: { commute: '1 traveler', 'own-vehicle': '1 vehicle' },
  transportAmount: (fare: string) => `${fare} transport`,
  fareIncomplete: 'Fare incomplete',
  timeIncomplete: 'Time incomplete',
  effortUnknown: 'Effort unknown',
  noReturn: 'Return directions are unavailable in this demo.',
  overview: 'At a glance',
  transport: 'Transport',
  oneTraveler:
    'Estimate for one traveler. A per-vehicle fare assumes one vehicle.',
  ownVehicleAssumptions: 'Estimate for one vehicle. Fuel is excluded.',
  incomplete: 'Incomplete',
  knownFare: (fare: string) => `${fare} in known charges`,
  duration: 'Estimated time',
  minutes: (value: number) => `${value} min`,
  knownTime: (value: number) => `${value} min in known estimates`,
  effort: 'Effort',
  effortLabels: ['Easy', 'Easy', 'Moderate', 'Tough', 'Tough'],
  unknown: 'Unknown',
  entrance: (fee: string) =>
    `Entrance · ${fee} per person, separate from transport`,
  entranceFree: 'No entrance fee',
  entranceUnknown: 'Entrance fee unknown',
  modes: { ride: 'Ride', drive: 'Drive', walk: 'Walk' },
  timeByMode: 'Travel time by mode, excluding waits',
  modeShare: (mode: string, percent: number) => `${mode} ${percent}%`,
  modeIncomplete:
    'Time by mode is unavailable because a travel estimate is missing.',
  steps: 'Step by step',
  step: (index: number, label: string) => `Step ${index} · ${label}`,
  signboard: (value: string) => `Look for “${value}”`,
  board: (value: string) => `Board at ${value}`,
  drop: (value: string) => `Get off at ${value}`,
  start: (value: string) => `Start at ${value}`,
  end: (value: string) => `End at ${value}`,
  walk: (meters: number) => `Walk ${meters} m`,
  fare: (fare: string, basis: 'person' | 'vehicle') =>
    `Fare · ${fare} per ${basis}`,
  parking: (fee: string) => `Parking · ${fee}`,
  free: 'Free',
  time: (minutes: string, wait: string) =>
    `Travel · ${minutes} · Wait · ${wait}`,
  save: 'Save offline',
  saving: 'Saving directions…',
  saved: 'Directions saved on this device.',
  webSaved: 'Directions saved in this browser preview.',
  full: 'Saved is full. Remove a trip before saving another.',
  saveError:
    'Couldn’t save directions. Try again. Any earlier copy stays in Saved.',
  savedCopy: 'Saved copy',
  webCopy: 'Browser preview storage',
  openSaved: 'Open Saved',
  openCopy: (route: RouteSnapshot) =>
    `Open saved ${route.variant === 'commute' ? 'commute' : 'drive'} to ${route.destination}`,
  loading: 'Reading saved directions…',
  readError: 'Couldn’t open your saved directions. Try again.',
  retry: 'Try again',
  missing: 'Directions unavailable',
  missingBody:
    'This route may not have been saved, or the saved copy may have been removed.',
  damaged: 'An unreadable saved route',
  damagedBody:
    'This copy couldn’t be opened. Remove it, then save directions again from Explore.',
  remove: 'Remove saved copy',
  removeNamed: (route: RouteSnapshot) =>
    `Remove saved ${route.variant === 'commute' ? 'commute' : 'drive'} to ${route.destination}`,
  removing: 'Removing…',
  removeError: 'Couldn’t remove the saved copy. Try again.',
} as const;
