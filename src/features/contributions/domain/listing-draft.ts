import { z } from 'zod';

import { placeKinds } from '@/features/places/domain/place';

// A draft holds exactly what the contributor typed, so a half-finished or
// mistyped value survives a restart. compileListing turns it into the
// traveler format and reports what is still missing.
export const draftLimits = {
  legs: 12,
  prices: 40,
  offers: 12,
  label: 160,
  description: 5000,
  note: 2000,
  number: 16,
} as const;

const text = (max: number) => z.string().max(max);
const label = text(draftLimits.label);
const number = text(draftLimits.number);
const itemKey = z.string().regex(/^[a-z]+-[1-9][0-9]{0,5}$/);

function uniqueKeys<T extends { key: string }>(items: T[]) {
  return new Set(items.map((item) => item.key)).size === items.length;
}

const legDraftSchema = z.strictObject({
  key: itemKey,
  mode: z.enum(['ride', 'drive', 'walk']),
  from: label,
  to: label,
  vehicle: label,
  signboard: label,
  fare: number,
  fareBasis: z.enum(['person', 'vehicle']),
  instruction: label,
  parking: number,
  distance: number,
  minutes: number,
  wait: number,
  effort: z.number().int().min(1).max(5).nullable(),
});

const priceDraftSchema = z.strictObject({
  key: itemKey,
  kind: z.enum(['entrance', 'guide', 'rental', 'other']),
  label,
  amount: number,
  basis: z.enum(['person', 'group', 'item']),
  optional: z.boolean(),
});

const offerDraftSchema = z.strictObject({
  key: itemKey,
  title: label,
  description: text(draftLimits.note),
});

export const listingDraftSchema = z.strictObject({
  version: z.literal(1),
  // Short enough that a route ID derived from it still fits the snapshot key.
  id: z
    .string()
    .max(48)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  place: z.strictObject({
    name: label,
    category: z.enum(placeKinds).nullable(),
    area: label,
    description: text(draftLimits.description),
    hours: label,
  }),
  route: z.strictObject({
    origin: label,
    variant: z.enum(['commute', 'own-vehicle']),
    legs: z.array(legDraftSchema).max(draftLimits.legs).refine(uniqueKeys),
  }),
  prices: z.array(priceDraftSchema).max(draftLimits.prices).refine(uniqueKeys),
  offers: z.array(offerDraftSchema).max(draftLimits.offers).refine(uniqueKeys),
});

export type ListingDraft = z.infer<typeof listingDraftSchema>;
export type LegDraft = ListingDraft['route']['legs'][number];
export type PriceDraft = ListingDraft['prices'][number];
export type OfferDraft = ListingDraft['offers'][number];

// Unique among the drafts on one device, which is all a local draft needs.
export function newDraftId(now = Date.now(), random = Math.random()) {
  const tail = Math.floor(random * 36 ** 8)
    .toString(36)
    .padStart(8, '0');
  return `draft-${now.toString(36)}-${tail}`;
}

export function emptyDraft(id: string): ListingDraft {
  return {
    version: 1,
    id,
    place: { name: '', category: null, area: '', description: '', hours: '' },
    route: { origin: '', variant: 'commute', legs: [] },
    prices: [],
    offers: [],
  };
}

type Keyed = { key: string };

function nextKey(items: readonly Keyed[], prefix: string) {
  const highest = items.reduce(
    (max, item) => Math.max(max, Number(item.key.slice(prefix.length + 1))),
    0,
  );
  return `${prefix}-${highest + 1}`;
}

function patchItem<T extends Keyed>(
  items: readonly T[],
  key: string,
  patch: Partial<Omit<T, 'key'>>,
): T[] {
  return items.map((item) => (item.key === key ? { ...item, ...patch } : item));
}

function withoutItem<T extends Keyed>(items: readonly T[], key: string): T[] {
  return items.filter((item) => item.key !== key);
}

export function patchPlace(
  draft: ListingDraft,
  patch: Partial<ListingDraft['place']>,
): ListingDraft {
  return { ...draft, place: { ...draft.place, ...patch } };
}

export function patchRoute(
  draft: ListingDraft,
  patch: Partial<Pick<ListingDraft['route'], 'origin' | 'variant'>>,
): ListingDraft {
  return { ...draft, route: { ...draft.route, ...patch } };
}

function withLegs(draft: ListingDraft, legs: LegDraft[]): ListingDraft {
  return { ...draft, route: { ...draft.route, legs } };
}

export function addLeg(draft: ListingDraft, mode: LegDraft['mode']) {
  const { legs } = draft.route;
  if (legs.length >= draftLimits.legs) return draft;
  return withLegs(draft, [
    ...legs,
    {
      key: nextKey(legs, 'leg'),
      mode,
      from: '',
      to: '',
      vehicle: '',
      signboard: '',
      fare: '',
      fareBasis: 'person',
      instruction: '',
      parking: '',
      distance: '',
      minutes: '',
      wait: '',
      effort: null,
    },
  ]);
}

export function patchLeg(
  draft: ListingDraft,
  key: string,
  patch: Partial<Omit<LegDraft, 'key'>>,
) {
  return withLegs(draft, patchItem(draft.route.legs, key, patch));
}

export function removeLeg(draft: ListingDraft, key: string) {
  return withLegs(draft, withoutItem(draft.route.legs, key));
}

export function moveLeg(draft: ListingDraft, key: string, step: -1 | 1) {
  const legs = [...draft.route.legs];
  const from = legs.findIndex((leg) => leg.key === key);
  const to = from + step;
  if (from < 0 || to < 0 || to >= legs.length) return draft;
  [legs[from], legs[to]] = [legs[to], legs[from]];
  return withLegs(draft, legs);
}

export function addPrice(
  draft: ListingDraft,
  kind: PriceDraft['kind'],
  label: string,
): ListingDraft {
  if (draft.prices.length >= draftLimits.prices) return draft;
  return {
    ...draft,
    prices: [
      ...draft.prices,
      {
        key: nextKey(draft.prices, 'price'),
        kind,
        label,
        amount: '',
        basis: 'person',
        optional: false,
      },
    ],
  };
}

export function patchPrice(
  draft: ListingDraft,
  key: string,
  patch: Partial<Omit<PriceDraft, 'key'>>,
): ListingDraft {
  return { ...draft, prices: patchItem(draft.prices, key, patch) };
}

export function removePrice(draft: ListingDraft, key: string): ListingDraft {
  return { ...draft, prices: withoutItem(draft.prices, key) };
}

export function addOffer(draft: ListingDraft): ListingDraft {
  if (draft.offers.length >= draftLimits.offers) return draft;
  return {
    ...draft,
    offers: [
      ...draft.offers,
      { key: nextKey(draft.offers, 'offer'), title: '', description: '' },
    ],
  };
}

export function patchOffer(
  draft: ListingDraft,
  key: string,
  patch: Partial<Omit<OfferDraft, 'key'>>,
): ListingDraft {
  return { ...draft, offers: patchItem(draft.offers, key, patch) };
}

export function removeOffer(draft: ListingDraft, key: string): ListingDraft {
  return { ...draft, offers: withoutItem(draft.offers, key) };
}
