import {
  entranceFee,
  type DemoPlace,
  type PlaceOffer,
  type PlacePrice,
} from '@/features/places/domain/place';
import {
  routeSnapshotSchema,
  type RouteLeg,
  type RouteSnapshot,
} from '@contracts/route-snapshot';

import { parsePesos, parseWhole } from './amounts';
import type { ListingDraft } from './listing-draft';

export const editorSteps = [
  'place',
  'photos',
  'directions',
  'legs',
  'prices',
  'preview',
] as const;
export type EditorStep = (typeof editorSteps)[number];

export type ProblemCode =
  | 'required'
  | 'money-format'
  | 'money-precision'
  | 'money-range'
  | 'number-format'
  | 'minutes-range'
  | 'meters-range'
  | 'no-legs'
  | 'needs-drive'
  | 'drive-in-commute'
  | 'second-entrance'
  | 'duplicate';

// `field` names one input, such as `place.name` or `leg.leg-2.fare`. `number`
// is the item’s position in its list, counted from one.
export type Problem = {
  step: 'place' | 'directions' | 'legs' | 'prices';
  field: string;
  number?: number;
  code: ProblemCode;
};

export type Listing = { place: DemoPlace; routes: RouteSnapshot[] };

function checker(
  problems: Problem[],
  step: Problem['step'],
  prefix: string,
  number?: number,
) {
  const report = (name: string, code: ProblemCode) => {
    problems.push({
      step,
      field: `${prefix}.${name}`,
      ...(number === undefined ? {} : { number }),
      code,
    });
  };
  return {
    report,
    text(name: string, value: string) {
      const trimmed = value.trim();
      if (trimmed === '') report(name, 'required');
      return trimmed;
    },
    pesos(name: string, value: string) {
      const parsed = parsePesos(value);
      if (parsed.ok) return parsed.value;
      report(name, parsed.code);
      return null;
    },
    whole(
      name: string,
      value: string,
      min: number,
      max: number,
      range: 'minutes-range' | 'meters-range',
    ) {
      const parsed = parseWhole(value, min, max);
      if (parsed.ok) return parsed.value;
      report(name, parsed.code === 'number-range' ? range : parsed.code);
      return null;
    },
  };
}

// Turns a draft into what travelers would see. A blank amount or time compiles
// to unknown. Any problem withholds the listing, so a preview is never built
// from guessed values.
export function compileListing(draft: ListingDraft): {
  problems: Problem[];
  listing: Listing | null;
} {
  const problems: Problem[] = [];

  const place = checker(problems, 'place', 'place');
  const name = place.text('name', draft.place.name);
  const { category } = draft.place;
  if (category === null) place.report('category', 'required');
  const area = place.text('area', draft.place.area);
  const description = place.text('description', draft.place.description);

  const { variant } = draft.route;
  const origin = checker(problems, 'directions', 'route').text(
    'origin',
    draft.route.origin,
  );

  const route = checker(problems, 'legs', 'route');
  if (draft.route.legs.length === 0) route.report('legs', 'no-legs');
  else if (
    variant === 'own-vehicle' &&
    !draft.route.legs.some((leg) => leg.mode === 'drive')
  )
    route.report('legs', 'needs-drive');

  const legs = draft.route.legs.map((leg, index): RouteLeg | null => {
    const check = checker(problems, 'legs', `leg.${leg.key}`, index + 1);
    const minutes = () =>
      check.whole('minutes', leg.minutes, 0, 1440, 'minutes-range');
    const effort = () => {
      if (leg.effort === null) check.report('effort', 'required');
      return leg.effort;
    };

    if (leg.mode === 'ride') {
      const vehicle = check.text('vehicle', leg.vehicle);
      const signboard = check.text('signboard', leg.signboard);
      return {
        mode: 'ride',
        vehicle,
        signboard,
        boardAt: check.text('from', leg.from),
        dropAt: check.text('to', leg.to),
        fare: { centavos: check.pesos('fare', leg.fare), basis: leg.fareBasis },
        minutes: minutes(),
        waitMinutes: check.whole('wait', leg.wait, 0, 1440, 'minutes-range'),
        effort: effort(),
      };
    }

    if (leg.mode === 'drive') {
      if (variant === 'commute') check.report('mode', 'drive-in-commute');
      return {
        mode: 'drive',
        boardAt: check.text('from', leg.from),
        dropAt: check.text('to', leg.to),
        instruction: check.text('instruction', leg.instruction),
        parkingCentavos: check.pesos('parking', leg.parking),
        minutes: minutes(),
        // Waiting applies to rides. A drive or a walk has none to document.
        waitMinutes: 0,
        effort: effort(),
      };
    }

    const boardAt = check.text('from', leg.from);
    const dropAt = check.text('to', leg.to);
    // The snapshot needs a walking distance, so blank is missing, not unknown.
    let distanceMeters: number | null = null;
    if (leg.distance.trim() === '') check.report('distance', 'required');
    else
      distanceMeters = check.whole(
        'distance',
        leg.distance,
        1,
        50_000,
        'meters-range',
      );
    const walk = { boardAt, dropAt, minutes: minutes(), effort: effort() };
    return distanceMeters === null
      ? null
      : { mode: 'walk', distanceMeters, waitMinutes: 0, ...walk };
  });

  const priceNames = new Set<string>();
  let hasEntrance = false;
  const prices = draft.prices.map((price, index): PlacePrice => {
    const check = checker(problems, 'prices', `price.${price.key}`, index + 1);
    if (price.kind === 'entrance') {
      if (hasEntrance) check.report('kind', 'second-entrance');
      hasEntrance = true;
    }
    const label = check.text('label', price.label);
    if (label && priceNames.has(label.toLowerCase()))
      check.report('label', 'duplicate');
    priceNames.add(label.toLowerCase());
    return {
      kind: price.kind,
      label,
      centavos: check.pesos('amount', price.amount),
      basis: price.basis,
      optional: price.optional,
    };
  });

  const offerTitles = new Set<string>();
  const offers = draft.offers.map((offer, index): PlaceOffer => {
    const check = checker(problems, 'prices', `offer.${offer.key}`, index + 1);
    const title = check.text('title', offer.title);
    if (title && offerTitles.has(title.toLowerCase()))
      check.report('title', 'duplicate');
    offerTitles.add(title.toLowerCase());
    return { title, description: check.text('description', offer.description) };
  });

  const readyLegs = legs.filter((leg) => leg !== null);
  if (problems.length > 0 || category === null)
    return { problems, listing: null };

  const listed: DemoPlace = {
    id: draft.id,
    name,
    category,
    area,
    description,
    hours: draft.place.hours.trim() || null,
    prices,
    offers,
  };
  return {
    problems,
    listing: {
      place: listed,
      routes: [
        // Everything typed in this local preview is unverified demo content.
        routeSnapshotSchema.parse({
          version: 1,
          id: `${draft.id}-${variant}`,
          placeId: draft.id,
          destination: name,
          origin,
          variant,
          source: 'demo',
          lastChecked: null,
          entranceCentavos: entranceFee(listed),
          legs: readyLegs,
        }),
      ],
    },
  };
}

// Whether the contributor has entered anything on a step. The commute or own
// vehicle choice counts: it starts with commute.
const started: Record<Problem['step'], (draft: ListingDraft) => boolean> = {
  place: ({ place }) =>
    place.category !== null ||
    [place.name, place.area, place.description, place.hours].some(
      (value) => value.trim() !== '',
    ),
  directions: ({ route }) =>
    route.origin.trim() !== '' || route.variant !== 'commute',
  legs: ({ route }) => route.legs.length > 0,
  prices: ({ prices, offers }) => prices.length + offers.length > 0,
};

// The steps that are filled in with nothing missing. Only these earn a tick,
// so an optional step left empty has none. A resumed draft treats them as
// already left, so they keep their tick after a reload.
export function finishedSteps(
  draft: ListingDraft,
  problems: readonly Problem[] = compileListing(draft).problems,
): Problem['step'][] {
  return (Object.keys(started) as Problem['step'][]).filter(
    (step) =>
      started[step](draft) &&
      !problems.some((problem) => problem.step === step),
  );
}
