import type { Problem } from '../domain/compile-listing';
import type { LegDraft, ListingDraft } from '../domain/listing-draft';

const dateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const time = new Intl.DateTimeFormat('en-PH', { timeStyle: 'short' });

export const contributionCopy = {
  listYourPlace: 'List your place',
  myPlaces: 'My places',
  openMyPlaces: 'Open My places',
  profileBody: 'Draft a listing for a place you run or look after.',
  intro:
    'Tell travelers about your place and how to reach it, one step at a time.',
  localOnly:
    'Drafts are saved on this device only. Sending a listing for review isn’t available yet.',
  start: 'Start a new listing',
  starting: 'Starting…',
  startError: 'Couldn’t start a draft on this device. Try again.',
  full: 'This device holds 50 drafts. Discard one to start another.',
  draftsTitle: 'Your drafts',
  loading: 'Reading your drafts…',
  readError: 'Couldn’t open your drafts. Try again.',
  retry: 'Try again',
  noDraftsTitle: 'No drafts yet',
  noDraftsBody:
    'Start a listing and it will be kept here while you work on it.',
  untitled: 'Untitled place',
  draftStatus: 'Draft · Not submitted',
  savedOn: (savedAt: string) =>
    `Saved on this device · ${dateTime.format(new Date(savedAt))}`,
  readyToPreview: 'Ready to preview',
  thingsLeft: (count: number) =>
    count === 1 ? '1 thing left to finish' : `${count} things left to finish`,
  continueEditing: 'Continue editing',
  continueNamed: (name: string) => `Continue editing ${name}`,
  discard: 'Discard',
  discardDraft: 'Discard draft',
  discardNamed: (name: string) => `Discard ${name}`,
  thisDraft: 'this draft',
  discardQuestion: (name: string) => `Discard ${name}? This can’t be undone.`,
  discardConfirm: 'Yes, discard',
  discardCancel: 'Keep draft',
  discardError: 'Couldn’t discard the draft. Try again.',
  damaged: 'An unreadable draft',
  damagedBody: 'This draft couldn’t be opened. Discard it to free its space.',

  loadingDraft: 'Reading your draft…',
  draftError: 'Couldn’t open this draft. Try again.',
  missingTitle: 'Draft unavailable',
  missingBody: 'This draft may have been discarded on this device.',
  stepOf: (index: number, count: number) => `Step ${index} of ${count}`,
  steps: {
    place: 'Place',
    photos: 'Photos',
    directions: 'Directions',
    legs: 'Route legs',
    prices: 'Prices and offers',
    preview: 'Preview',
  },
  stepState: { complete: 'complete', attention: 'needs attention' },
  goToStep: (index: number, title: string, state?: string) =>
    [`Step ${index}`, title, ...(state ? [state] : [])].join(', '),
  saving: 'Saving…',
  savedAt: (savedAt: string) =>
    `Saved on this device · ${time.format(new Date(savedAt))}`,
  saveFailed:
    'Couldn’t save on this device. Your latest changes are only on this screen.',
  saveRetry: 'Try saving again',
  discardedElsewhere:
    'This draft was discarded, so changes here can’t be saved.',
  back: 'Back',
  backTo: (title: string) => `Back to ${title}`,
  next: (title: string) => `Next: ${title}`,
  unknownAmount: 'Leave blank if you don’t know. Enter 0 only if it’s free.',
  unknownTime: 'Leave blank if you don’t know.',

  place: {
    name: 'Place name',
    category: 'Category',
    categoryHelp: 'Travelers find your place under this category in Explore.',
    area: 'Area',
    areaHelp: 'Barangay and town, such as Barangay Demo Uno, Demo Town.',
    description: 'About this place',
    descriptionHelp: 'What it is, and what visitors can see or do there.',
    hours: 'Opening hours',
    hoursHelp: 'Such as Daily, 7:00 AM to 5:00 PM.',
  },
  photosNone:
    'Photos aren’t available yet. Travelers will see this illustration for your category instead.',
  photosNoCategory:
    'Photos aren’t available yet. Choose a category in step 1 to see the illustration travelers will get instead.',

  directionsIntro:
    'Describe one way to reach your place. More routes can be added in a later version.',
  destination: (name: string) => `Destination · ${name}`,
  yourPlace: 'Your place',
  origin: 'Starting point',
  originHelp: 'A spot travelers already know, such as a terminal or a plaza.',
  variant: 'How travelers get there',
  variantHelp: {
    commute: 'Public rides and walking.',
    'own-vehicle': 'Driving your own vehicle, plus any walking.',
  },

  legsIntro: 'Add each ride, drive or walk in the order travelers take it.',
  leg: (index: number) => `Leg ${index}`,
  legTitle: (index: number, mode: string) => `Leg ${index} · ${mode}`,
  legBlank: 'Not filled in yet',
  legSummary: (from: string, to: string) => `${from} to ${to}`,
  editLeg: 'Edit',
  editLegNamed: (index: number) => `Edit leg ${index}`,
  closeLeg: 'Done',
  closeLegNamed: (index: number) => `Done editing leg ${index}`,
  moveUp: (index: number) => `Move leg ${index} up`,
  moveDown: (index: number) => `Move leg ${index} down`,
  remove: 'Remove',
  removeLeg: (index: number) => `Remove leg ${index}`,
  removeLegQuestion: (index: number) =>
    `Remove leg ${index}? What you typed for it will be lost.`,
  removeConfirm: 'Yes, remove',
  removeCancel: 'Keep it',
  add: { ride: 'Add a ride', drive: 'Add a drive', walk: 'Add a walk' },
  legLimit: 'A route can have up to 12 legs.',
  legMode: 'Type of leg',
  vehicle: 'Vehicle',
  vehiclePlaceholder: 'Jeep, tricycle, bus, van or boat',
  signboard: 'Signboard or route name',
  signboardHelp: 'What travelers look for on the vehicle or tell the driver.',
  landmarkHelp: 'Name a landmark travelers can spot.',
  fare: 'Fare (₱)',
  fareBasis: 'Fare is per',
  fareBases: { person: 'Person', vehicle: 'Vehicle' },
  instruction: 'Driving directions',
  instructionHelp: 'Roads, turns and where to park.',
  parking: 'Parking fee (₱)',
  distance: 'Distance (meters)',
  wait: 'Waiting time (minutes)',
  effort: 'Effort',
  effortHelp:
    'How hard this leg is on the body. Travelers see the hardest leg as Easy, Moderate or Tough.',
  effortLevels: [
    '1 · Level and simple',
    '2 · A few steps',
    '3 · Uneven or uphill',
    '4 · Steep or rough',
    '5 · Strenuous',
  ],

  pricesTitle: 'Prices',
  pricesIntro:
    'List what visitors pay at your place. Fares for getting there belong in Route legs.',
  price: (index: number) => `Price ${index}`,
  priceKind: 'Type of price',
  priceKinds: {
    entrance: 'Entrance',
    guide: 'Guide',
    rental: 'Rental',
    other: 'Other',
  },
  priceName: 'Name',
  priceAmount: 'Amount (₱)',
  priceBasis: 'Charged per',
  priceBases: { person: 'Person', group: 'Group', item: 'Item' },
  priceOptional: 'Optional for visitors',
  addPrice: 'Add a price',
  priceLimit: 'A listing can have up to 40 prices.',
  removePrice: (index: number) => `Remove price ${index}`,
  offersTitle: 'Offers',
  offersIntro:
    'Bundles or promos travelers can ask about. They are for information only.',
  offer: (index: number) => `Offer ${index}`,
  offerName: 'Title',
  offerDetails: 'Details',
  addOffer: 'Add an offer',
  offerLimit: 'A listing can have up to 12 offers.',
  removeOffer: (index: number) => `Remove offer ${index}`,

  blockedTitle: 'Finish these to see the preview',
  blockedBody: 'Each item opens the step where you can fix it.',
  previewBadge: 'Unpublished preview',
  previewBody:
    'This is how travelers would see your listing. It is saved on this device only and has not been reviewed.',
  previewStatus: 'Unpublished draft',
  previewNotice: 'Not published. Only you can see this on this device.',
  previewPlace: 'Place page',
  previewRoute: 'Getting there page',
  previewRouteNote: 'Draft directions. Not reviewed or published.',
  previewChecked: 'Last checked: Not reviewed',
  submit: 'Submit for review',
  submitUnavailable:
    'Sending for review isn’t available yet. Your draft stays on this device.',

  required: (label: string) => `${label} is required.`,
  choose: { category: 'Choose a category.', effort: 'Choose an effort level.' },
  problems: {
    'money-format': 'Use digits only, such as 120 or 120.50.',
    'money-precision': 'Use at most two decimal places.',
    'money-range': 'Enter ₱100,000 or less.',
    'number-format': 'Use a whole number.',
    'minutes-range': 'Enter 1,440 minutes or less.',
    'meters-range': 'Enter 1 to 50,000 meters.',
    'no-legs': 'Add at least one leg.',
    'needs-drive': 'An own-vehicle route needs at least one drive.',
    'drive-in-commute':
      'A commute can’t include a drive. Change this leg, or choose Own vehicle in Directions.',
    'second-entrance':
      'Only one price can be the entrance fee. Choose another type for this one.',
    duplicate: 'Another one already has this name.',
  },
} as const;

const copy = contributionCopy;

// Field labels for one leg. A ride is boarded and left; a drive or walk
// starts and ends.
export function legLabels(mode: LegDraft['mode']) {
  return {
    mode: copy.legMode,
    vehicle: copy.vehicle,
    signboard: copy.signboard,
    from: mode === 'ride' ? 'Board at' : 'Start at',
    to: mode === 'ride' ? 'Get off at' : 'End at',
    fare: copy.fare,
    instruction: copy.instruction,
    parking: copy.parking,
    distance: copy.distance,
    minutes: {
      ride: 'Travel time (minutes)',
      drive: 'Driving time (minutes)',
      walk: 'Walking time (minutes)',
    }[mode],
    wait: copy.wait,
    effort: copy.effort,
  };
}

const priceLabels = {
  kind: copy.priceKind,
  label: copy.priceName,
  amount: copy.priceAmount,
};
const offerLabels = { title: copy.offerName, description: copy.offerDetails };
const placeLabels = {
  name: copy.place.name,
  category: copy.place.category,
  area: copy.place.area,
  description: copy.place.description,
};

function locate(problem: Problem, draft: ListingDraft) {
  const [scope, ...rest] = problem.field.split('.');
  const name = rest[rest.length - 1];
  const pick = (labels: Record<string, string>) => labels[name];
  if (scope === 'place') return { name, label: pick(placeLabels) };
  if (scope === 'route')
    return { name, label: name === 'origin' ? copy.origin : undefined };
  const number = problem.number ?? 0;
  if (scope === 'leg') {
    const leg = draft.route.legs.find((item) => item.key === rest[0]);
    return {
      name,
      item: copy.leg(number),
      label: pick(legLabels(leg?.mode ?? 'ride')),
    };
  }
  return scope === 'price'
    ? { name, item: copy.price(number), label: pick(priceLabels) }
    : { name, item: copy.offer(number), label: pick(offerLabels) };
}

// Where a problem is and what to do about it, in the words the form uses.
export function describeProblem(problem: Problem, draft: ListingDraft) {
  const { name, item, label } = locate(problem, draft);
  const location = [copy.steps[problem.step], item, label]
    .filter(Boolean)
    .join(' · ');
  if (problem.code !== 'required')
    return { location, message: copy.problems[problem.code] };
  const message =
    name === 'category' || name === 'effort'
      ? copy.choose[name]
      : copy.required(label ?? copy.steps[problem.step]);
  return { location, message };
}
