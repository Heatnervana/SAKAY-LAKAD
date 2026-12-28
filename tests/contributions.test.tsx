import {
  fireEvent,
  renderRouter,
  screen,
  testRouter,
} from 'expo-router/testing-library';
import { TextInput } from 'react-native';

import {
  createDraft,
  discardDraft,
  listDrafts,
} from '@/features/contributions/data/draft-store';
import {
  addLeg,
  addOffer,
  addPrice,
  emptyDraft,
} from '@/features/contributions/domain/listing-draft';

import { sqlite } from './sqlite-test-double';

jest.mock('expo-sqlite', () => jest.requireActual('./sqlite-test-double'));
jest.mock('expo-network', () => jest.requireActual('./network-test-double'));
// node:sqlite has no SQLCipher, so these tests use the plain file.
jest.mock('@/platform/database-key', () => ({
  databaseKey: async () => null,
}));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
  isLoaded: () => true,
}));

afterEach(async () => {
  for (const item of await listDrafts()) await discardDraft(item.id);
});

const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(label), value);
const saved = () => screen.findByText(/^Saved on this device · /);

// The test renderer mocks inputs: `focus` is one shared mock that records
// which input it was called on. This reads the label of the latest.
const focusMock = (TextInput.prototype as unknown as { focus: jest.Mock })
  .focus;
const lastFocused = () =>
  (focusMock.mock.contexts.at(-1) as { props: { accessibilityLabel?: string } })
    ?.props.accessibilityLabel;
beforeEach(() => focusMock.mockClear());

async function startListing() {
  const view = await renderRouter('./src/app', {
    initialUrl: '/contributions',
  });
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Start a new listing' }),
  );
  expect(
    await screen.findByRole('header', { name: 'Place' }),
  ).toBeOnTheScreen();
  return view;
}

async function fillListing() {
  await type('Place name', 'Demo Bakery');
  await press('Category: Cafés');
  await type('Area', 'Barangay Demo Uno, Demo Town');
  await type('About this place', 'Fresh bread beside the market.');
  await press('Next: Photos');
  await press('Next: Directions');
  await type('Starting point', 'Demo Terminal');
  await press('Next: Route legs');
  await press('Add a ride');
  await type('Leg 1, Vehicle', 'Jeep');
  await type('Leg 1, Signboard or route name', 'DEMO PLAZA');
  await type('Leg 1, Board at', 'Demo Terminal · Bay 2');
  await type('Leg 1, Get off at', 'Demo Market entrance');
  await type('Leg 1, Fare (₱)', '20');
  await type('Leg 1, Travel time (minutes)', '15');
  await type('Leg 1, Waiting time (minutes)', '4');
  await press('Leg 1, Effort: 1 · Level and simple');
  await press('Add a walk');
  await type('Leg 2, Start at', 'Demo Market entrance');
  await type('Leg 2, End at', 'Demo Bakery door');
  await type('Leg 2, Distance (meters)', '350');
  await type('Leg 2, Walking time (minutes)', '6');
  await press('Leg 2, Effort: 2 · A few steps');
  await press('Next: Prices and offers');
  await press('Add a price');
  await type('Price 1, Amount (₱)', '0');
  await press('Add an offer');
  await type('Offer 1, Title', 'Merienda set');
  await type('Offer 1, Details', 'Coffee and bread for two.');
}

test('Explore and Profile both lead to My places, which starts empty', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await press('List your place');
  expect(screen).toHavePathname('/contributions');
  expect(
    screen.getByRole('header', { name: 'List your place' }),
  ).toBeOnTheScreen();
  expect(await screen.findByText('No drafts yet')).toBeOnTheScreen();
  expect(
    screen.getByText(
      'Drafts are saved on this device only. Sending a listing for review isn’t available yet.',
    ),
  ).toBeOnTheScreen();

  await testRouter.back('/');
  await press('Profile');
  await press('Open My places');
  expect(screen).toHavePathname('/contributions');
});

test('a new listing opens at step 1, saves as you type and shows in My places but never in Explore', async () => {
  await startListing();
  expect(screen.getByText('Step 1 of 6')).toBeOnTheScreen();
  await type('Place name', 'Demo Bakery');
  expect(await saved()).toBeOnTheScreen();
  expect(await listDrafts()).toMatchObject([
    { state: 'ready', draft: { place: { name: 'Demo Bakery' } } },
  ]);

  await testRouter.back('/contributions');
  expect(
    await screen.findByRole('header', { name: 'Demo Bakery' }),
  ).toBeOnTheScreen();
  expect(screen.getByText('Draft · Not submitted')).toBeOnTheScreen();
  expect(screen.getByText('5 things left to finish')).toBeOnTheScreen();

  await press('Explore places');
  expect(screen).toHavePathname('/');
  expect(
    screen.getByRole('header', { name: 'Where to next?' }),
  ).toBeOnTheScreen();
  expect(screen.queryByText(/Demo Bakery/)).toBeNull();
});

test('a draft resumes after a restart with everything typed, including a mistyped fare', async () => {
  const view = await startListing();
  await type('Place name', 'Demo Bakery');
  await press('Category: Cafés');
  await press(/^Step 4, Route legs/);
  await press('Add a ride');
  await type('Leg 1, Vehicle', 'Jeep');
  await type('Leg 1, Fare (₱)', '12.345');
  expect(screen.getByText('Use at most two decimal places.')).toBeOnTheScreen();
  await saved();
  await view.unmount();

  await renderRouter('./src/app', { initialUrl: '/contributions' });
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Continue editing Demo Bakery' }),
  );
  expect(await screen.findByLabelText('Place name')).toHaveDisplayValue(
    'Demo Bakery',
  );
  expect(
    screen.getByRole('button', { name: 'Category: Cafés' }),
  ).toBeSelected();
  await press(/^Step 4, Route legs/);
  expect(screen.getByText('1 thing left to finish')).toBeOnTheScreen();
  await press('Edit leg 1');
  expect(screen.getByLabelText('Leg 1, Vehicle')).toHaveDisplayValue('Jeep');
  expect(screen.getByLabelText('Leg 1, Fare (₱)')).toHaveDisplayValue('12.345');
  expect(screen.getByText('Use at most two decimal places.')).toBeOnTheScreen();
});

test('Next never blocks, and what is missing shows once a step has been attempted', async () => {
  await startListing();
  expect(screen.queryByText('Place name is required.')).toBeNull();
  expect(screen.getByRole('button', { name: 'Step 1, Place' })).toBeSelected();
  // react-native-web turns this into aria-current on the page.
  expect(screen.getByRole('button', { name: 'Step 1, Place' })).toHaveProp(
    'aria-current',
    'step',
  );
  expect(
    screen.getByRole('button', { name: 'Step 5, Prices and offers' }),
  ).not.toHaveProp('aria-current', 'step');
  expect(screen.queryByRole('button', { name: /^Back/ })).toBeNull();
  await press('Step 1, Place');
  expect(screen.queryByText('Place name is required.')).toBeNull();

  await press('Next: Photos');
  expect(screen.getByRole('header', { name: 'Photos' })).toBeOnTheScreen();
  expect(screen.getByText('Step 2 of 6')).toBeOnTheScreen();
  await press('Back to Place');
  expect(screen.getByText('Place name is required.')).toBeOnTheScreen();
  expect(screen.getByText('Choose a category.')).toBeOnTheScreen();
  expect(screen.getByText('Area is required.')).toBeOnTheScreen();
  expect(screen.getByText('About this place is required.')).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'Step 1, Place, needs attention' }),
  ).toBeSelected();
  // Photos has nothing to fill in, so leaving it never marks it complete.
  expect(
    screen.getByRole('button', { name: 'Step 2, Photos' }),
  ).toBeOnTheScreen();

  await type('Place name', 'Demo Bakery');
  expect(screen.queryByText('Place name is required.')).toBeNull();
  await press('Category: Cafés');
  await type('Area', 'Barangay Demo Uno, Demo Town');
  await type('About this place', 'Fresh bread beside the market.');
  await press('Next: Photos');
  expect(
    screen.getByRole('button', { name: 'Step 1, Place, complete' }),
  ).toBeOnTheScreen();
  await press('Next: Directions');
  expect(screen.getByText('Destination · Demo Bakery')).toBeOnTheScreen();
});

test('a finished draft previews the way travelers would see it, labeled unpublished, and cannot be submitted yet', async () => {
  await startListing();
  await fillListing();
  await press('Next: Preview');
  expect(screen.getByRole('header', { name: 'Preview' })).toBeOnTheScreen();
  expect(screen.getByText('Unpublished preview')).toBeOnTheScreen();

  expect(screen.getByRole('header', { name: 'Demo Bakery' })).toBeOnTheScreen();
  expect(screen.getByText('Cafés · Unpublished draft')).toBeOnTheScreen();
  expect(screen.getByText('Hours unknown')).toBeOnTheScreen();
  expect(
    screen.getByText('Commute · From Demo Terminal · One way'),
  ).toBeOnTheScreen();
  expect(screen.getAllByText('₱20')).toHaveLength(2);
  expect(screen.getAllByText('25 min')).toHaveLength(2);
  expect(screen.getByText('Entrance · Free')).toBeOnTheScreen();
  expect(screen.getByText('Merienda set')).toBeOnTheScreen();

  expect(
    screen.getByRole('header', { name: 'Getting to Demo Bakery' }),
  ).toBeOnTheScreen();
  expect(screen.getByText('Look for “DEMO PLAZA”')).toBeOnTheScreen();
  expect(screen.getByText('Walk 350 m')).toBeOnTheScreen();
  expect(
    screen.getByText('Draft directions. Not reviewed or published.'),
  ).toBeOnTheScreen();
  expect(screen.getByText('Last checked: Not reviewed')).toBeOnTheScreen();
  // The wording for bundled samples never describes a contributor’s draft.
  expect(screen.queryByText(/fictional/i)).toBeNull();
  expect(screen.queryByText(/Demo only/)).toBeNull();

  expect(
    screen.getByRole('button', { name: 'Submit for review' }),
  ).toBeDisabled();
  expect(
    screen.getByText(
      'Sending for review isn’t available yet. Your draft stays on this device.',
    ),
  ).toBeOnTheScreen();
});

test('the preview lists what is missing, and each item opens its step with the problem shown', async () => {
  await startListing();
  await press(/^Step 6, Preview/);
  expect(screen.getByText('Finish these to see the preview')).toBeOnTheScreen();
  expect(screen.queryByText('Unpublished preview')).toBeNull();

  await press('Route legs. Add at least one leg.');
  expect(screen.getByRole('header', { name: 'Route legs' })).toBeOnTheScreen();
  expect(screen.getByRole('alert')).toHaveTextContent('Add at least one leg.');
  expect(
    screen.getByRole('button', { name: 'Step 6, Preview' }),
  ).toBeOnTheScreen();

  await press(/^Step 6, Preview/);
  await press('Place · Area. Area is required.');
  expect(screen.getByRole('header', { name: 'Place' })).toBeOnTheScreen();
  expect(screen.getByText('Area is required.')).toBeOnTheScreen();
  expect(lastFocused()).toBe('Area');

  await press(/^Step 6, Preview/);
  await press('Directions · Starting point. Starting point is required.');
  expect(screen.getByRole('header', { name: 'Directions' })).toBeOnTheScreen();
  expect(screen.getByText('Starting point is required.')).toBeOnTheScreen();
  expect(lastFocused()).toBe('Starting point');

  // Reached once: typing elsewhere afterwards does not pull focus back.
  focusMock.mockClear();
  await type('Starting point', 'Demo Terminal');
  expect(focusMock).not.toHaveBeenCalled();
});

test('legs are reordered and removed with labeled controls', async () => {
  await startListing();
  await press(/^Step 4, Route legs/);
  await press('Add a ride');
  await type('Leg 1, Vehicle', 'Jeep');
  await press('Add a walk');
  expect(
    screen.getByRole('header', { name: 'Leg 1 · Ride' }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('header', { name: 'Leg 2 · Walk' }),
  ).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Move leg 1 up' })).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Move leg 2 down' }),
  ).toBeDisabled();

  await press('Move leg 2 up');
  expect(
    screen.getByRole('header', { name: 'Leg 1 · Walk' }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('header', { name: 'Leg 2 · Ride' }),
  ).toBeOnTheScreen();

  await press('Remove leg 1');
  expect(
    screen.getByText('Remove leg 1? What you typed for it will be lost.'),
  ).toBeOnTheScreen();
  await press('Yes, remove');
  expect(
    screen.getByRole('header', { name: 'Leg 1 · Ride' }),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('header', { name: /^Leg 2/ })).toBeNull();
  await press('Edit leg 1');
  expect(screen.getByLabelText('Leg 1, Vehicle')).toHaveDisplayValue('Jeep');
  await press('Done editing leg 1');
  expect(screen.queryByLabelText('Leg 1, Vehicle')).toBeNull();
});

test('C02 a blank fare previews as incomplete, never as ₱0', async () => {
  await startListing();
  await fillListing();
  await press(/^Step 4, Route legs/);
  await press('Edit leg 1');
  await type('Leg 1, Fare (₱)', '');
  await press(/^Step 6, Preview/);
  expect(screen.getAllByText('Incomplete')).toHaveLength(2);
  expect(screen.getByText('Fare · Unknown per person')).toBeOnTheScreen();
  expect(screen.queryByText(/₱0/)).toBeNull();
});

test('an own-vehicle route offers a drive, and a drive left in a commute is flagged', async () => {
  await startListing();
  await press(/^Step 3, Directions/);
  expect(screen.getByText('Destination · Your place')).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'How travelers get there: Commute' }),
  ).toBeSelected();
  await press('Next: Route legs');
  expect(screen.queryByRole('button', { name: 'Add a drive' })).toBeNull();
  expect(screen.queryByText('Add at least one leg.')).toBeNull();
  await press('Back to Directions');

  await press('How travelers get there: Own vehicle');
  await press('Next: Route legs');
  expect(screen.getByText('Add at least one leg.')).toBeOnTheScreen();
  // The buttons that fix the problem are the ones that say it.
  for (const name of ['Add a drive', 'Add a walk'])
    expect(screen.getByRole('button', { name })).toHaveProp(
      'accessibilityHint',
      'Add at least one leg.',
    );
  await press('Add a drive');
  expect(screen.getByLabelText('Leg 1, Parking fee (₱)')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Leg 1, Waiting time (minutes)')).toBeNull();

  await press('Back to Directions');
  await press('How travelers get there: Commute');
  await press('Next: Route legs');
  await press('Edit leg 1');
  expect(
    screen.getByText(
      'A commute can’t include a drive. Change this leg, or choose Own vehicle in Directions.',
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'Leg 1, Type of leg: Drive' }),
  ).toBeSelected();
  await press('Leg 1, Type of leg: Walk');
  expect(screen.queryByText(/A commute can’t include a drive/)).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Leg 1, Type of leg: Drive' }),
  ).toBeNull();
});

test('a price starts with a sensible name, keeps a custom one and can be optional', async () => {
  await startListing();
  await press(/^Step 5, Prices and offers/);
  await press('Add a price');
  expect(
    screen.getByRole('button', { name: 'Price 1, Type of price: Entrance' }),
  ).toBeSelected();
  expect(screen.getByLabelText('Price 1, Name')).toHaveDisplayValue('Entrance');

  await press('Add a price');
  expect(
    screen.getByRole('button', { name: 'Price 2, Type of price: Other' }),
  ).toBeSelected();
  expect(screen.getByLabelText('Price 2, Name')).toHaveDisplayValue('');
  await press('Price 2, Type of price: Guide');
  expect(screen.getByLabelText('Price 2, Name')).toHaveDisplayValue('Guide');
  await type('Price 2, Name', 'Trail guide');
  await press('Price 2, Type of price: Rental');
  expect(screen.getByLabelText('Price 2, Name')).toHaveDisplayValue(
    'Trail guide',
  );

  const optional = screen.getByRole('checkbox', {
    name: 'Price 2, Optional for visitors',
  });
  expect(optional).not.toBeChecked();
  await fireEvent.press(optional);
  expect(
    screen.getByRole('checkbox', { name: 'Price 2, Optional for visitors' }),
  ).toBeChecked();

  await press('Remove price 1');
  expect(screen.getByLabelText('Price 1, Name')).toHaveDisplayValue(
    'Trail guide',
  );
  expect(screen.queryByLabelText('Price 2, Name')).toBeNull();
});

test('a failed save is reported, keeps what was typed and can be retried', async () => {
  await startListing();
  sqlite.exec(`CREATE TRIGGER reject_draft_update BEFORE UPDATE ON listing_drafts_v1
    BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END`);
  try {
    await type('Place name', 'Demo Bakery');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t save on this device. Your latest changes are only on this screen.',
    );
    expect(screen.queryByText(/^Saved on this device/)).toBeNull();
  } finally {
    sqlite.exec('DROP TRIGGER reject_draft_update');
  }
  expect(screen.getByLabelText('Place name')).toHaveDisplayValue('Demo Bakery');
  await press('Try saving again');
  expect(await saved()).toBeOnTheScreen();
  expect(await listDrafts()).toMatchObject([
    { draft: { place: { name: 'Demo Bakery' } } },
  ]);
});

test('editing a draft that was discarded elsewhere says it can no longer be saved', async () => {
  await startListing();
  const [stored] = await listDrafts();
  await discardDraft(stored.id);
  await type('Place name', 'Demo Bakery');
  expect(
    await screen.findByText(
      'This draft was discarded, so changes here can’t be saved.',
    ),
  ).toBeOnTheScreen();
  expect(await listDrafts()).toEqual([]);
});

test('discarding a draft asks first and removes only that draft', async () => {
  await startListing();
  await type('Place name', 'Demo Bakery');
  await saved();
  await createDraft(emptyDraft('draft-other'), new Date(0));
  await testRouter.back('/contributions');

  await fireEvent.press(
    await screen.findByRole('button', { name: 'Discard Demo Bakery' }),
  );
  expect(
    screen.getByText('Discard Demo Bakery? This can’t be undone.'),
  ).toBeOnTheScreen();
  await press('Keep draft');
  expect(screen.getByRole('header', { name: 'Demo Bakery' })).toBeOnTheScreen();

  await press('Discard Demo Bakery');
  await press('Yes, discard');
  expect(
    await screen.findByRole('header', { name: 'Untitled place' }),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('header', { name: 'Demo Bakery' })).toBeNull();
  expect((await listDrafts()).map((item) => item.id)).toEqual(['draft-other']);
});

test('an unreadable draft is shown as damaged and can be discarded', async () => {
  await createDraft(emptyDraft('draft-damaged'));
  sqlite
    .prepare('UPDATE listing_drafts_v1 SET payload = ? WHERE id = ?')
    .run('not JSON', 'draft-damaged');
  await renderRouter('./src/app', { initialUrl: '/contributions' });
  expect(
    await screen.findByRole('header', { name: 'An unreadable draft' }),
  ).toBeOnTheScreen();
  expect(
    screen.queryByRole('button', { name: /^Continue editing/ }),
  ).toBeNull();
  await press('Discard draft');
  await press('Yes, discard');
  expect(await screen.findByText('No drafts yet')).toBeOnTheScreen();
});

test('a full device refuses a 51st draft and says how to make room', async () => {
  for (let index = 0; index < 50; index += 1)
    await createDraft(emptyDraft(`draft-${index}`));
  await renderRouter('./src/app', { initialUrl: '/contributions' });
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Start a new listing' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This device holds 50 drafts. Discard one to start another.',
  );
  expect(screen).toHavePathname('/contributions');
  expect(await listDrafts()).toHaveLength(50);
});

test('a draft list that cannot be read offers a retry', async () => {
  await listDrafts();
  sqlite.exec('ALTER TABLE listing_drafts_v1 RENAME TO listing_drafts_parked');
  try {
    await renderRouter('./src/app', { initialUrl: '/contributions' });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t open your drafts. Try again.',
    );
  } finally {
    sqlite.exec(
      'ALTER TABLE listing_drafts_parked RENAME TO listing_drafts_v1',
    );
  }
  await press('Try again');
  expect(await screen.findByText('No drafts yet')).toBeOnTheScreen();
});

test('an unknown or unreadable draft link offers a way back to My places', async () => {
  await renderRouter('./src/app', { initialUrl: '/contributions/draft-none' });
  expect(
    await screen.findByRole('header', { name: 'Draft unavailable' }),
  ).toBeOnTheScreen();
  await press('Open My places');
  expect(screen).toHavePathname('/contributions');
});

test('a draft opened by its address still goes back to My places, then Explore', async () => {
  const app = await renderRouter('./src/app', {
    initialUrl: '/contributions/draft-none',
  });
  expect(
    await screen.findByRole('header', { name: 'Draft unavailable' }),
  ).toBeOnTheScreen();
  expect(testRouter.canGoBack()).toBe(true);
  await testRouter.back();
  expect(screen).toHavePathname('/contributions');
  // My places was built beneath the draft with a copy of its draftId.
  expect(app.getPathnameWithParams()).toBe('/contributions');
  expect(
    await screen.findByRole('button', { name: 'Start a new listing' }),
  ).toBeOnTheScreen();
  await testRouter.back();
  expect(screen).toHavePathname('/');
  expect(app.getPathnameWithParams()).toBe('/');
});

test('My places opened by its address still goes back to Explore', async () => {
  await renderRouter('./src/app', { initialUrl: '/contributions' });
  expect(
    await screen.findByRole('button', { name: 'Start a new listing' }),
  ).toBeOnTheScreen();
  expect(testRouter.canGoBack()).toBe(true);
  await testRouter.back();
  expect(screen).toHavePathname('/');
});

test('a problem inside a leg opens that leg from the preview', async () => {
  await startListing();
  await fillListing();
  await press(/^Step 4, Route legs/);
  await press('Edit leg 1');
  await type('Leg 1, Fare (₱)', 'abc');
  await press(/^Step 6, Preview/);
  await press(
    'Route legs · Leg 1 · Fare (₱). Use digits only, such as 120 or 120.50.',
  );
  expect(screen.getByLabelText('Leg 1, Fare (₱)')).toHaveDisplayValue('abc');
  expect(lastFocused()).toBe('Leg 1, Fare (₱)');
  expect(screen.queryByLabelText('Leg 2, Start at')).toBeNull();
});

test('the photos step shows the illustration travelers get once a category is chosen', async () => {
  await startListing();
  await press('Next: Photos');
  expect(screen.getByText(/Choose a category in step 1/)).toBeOnTheScreen();
  expect(screen.queryByText('Illustration · not a location photo')).toBeNull();
  await press('Back to Place');
  await press('Category: Beaches');
  await press('Next: Photos');
  expect(
    screen.getByText(/Travelers will see this illustration/),
  ).toBeOnTheScreen();
  expect(
    screen.getByText('Illustration · not a location photo'),
  ).toBeOnTheScreen();
});

test('a closed leg summarizes what was typed', async () => {
  await startListing();
  await press(/^Step 4, Route legs/);
  await press('Add a ride');
  await press('Done editing leg 1');
  expect(screen.getByText('Not filled in yet')).toBeOnTheScreen();
  await press('Edit leg 1');
  await type('Leg 1, Vehicle', 'Jeep');
  await type('Leg 1, Board at', 'Demo Terminal');
  await press('Done editing leg 1');
  expect(screen.getByText('Jeep · Demo Terminal')).toBeOnTheScreen();
  await press('Edit leg 1');
  await type('Leg 1, Get off at', 'Demo Market');
  await press('Done editing leg 1');
  expect(
    screen.getByText('Jeep · Demo Terminal to Demo Market'),
  ).toBeOnTheScreen();
});

test('an own-vehicle route with no drive is flagged once the step has been attempted', async () => {
  await startListing();
  await press(/^Step 3, Directions/);
  await press('How travelers get there: Own vehicle');
  await press('Next: Route legs');
  await press('Add a walk');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Add a drive' }).props.accessibilityHint,
  ).toBeUndefined();
  await press('Back to Directions');
  await press('Next: Route legs');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'An own-vehicle route needs at least one drive.',
  );
  expect(screen.getByRole('button', { name: 'Add a drive' })).toHaveProp(
    'accessibilityHint',
    'An own-vehicle route needs at least one drive.',
  );
  await press('Edit leg 1');
  expect(screen.getByText('Start at is required.')).toBeOnTheScreen();
  expect(screen.getByText('Choose an effort level.')).toBeOnTheScreen();
});

test('prices and offers flag a second entrance fee, a repeated name and a mistyped amount', async () => {
  await startListing();
  await press(/^Step 5, Prices and offers/);
  await press('Add a price');
  await press('Add a price');
  await press('Price 2, Type of price: Entrance');
  expect(
    screen.getByText(
      'Only one price can be the entrance fee. Choose another type for this one.',
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByText('Another one already has this name.'),
  ).toBeOnTheScreen();
  await type('Price 2, Amount (₱)', '12,50');
  expect(
    screen.getByText('Use digits only, such as 120 or 120.50.'),
  ).toBeOnTheScreen();
  await press('Price 2, Type of price: Guide');
  expect(screen.queryByText(/Only one price can be the entrance/)).toBeNull();
  expect(screen.queryByText('Another one already has this name.')).toBeNull();

  await press('Add an offer');
  await type('Offer 1, Title', 'Merienda set');
  await press('Add an offer');
  await type('Offer 2, Title', 'merienda set');
  expect(
    screen.getByText('Another one already has this name.'),
  ).toBeOnTheScreen();
  await press('Remove offer 1');
  expect(screen.getByLabelText('Offer 1, Title')).toHaveDisplayValue(
    'merienda set',
  );
  expect(screen.queryByLabelText('Offer 2, Title')).toBeNull();
  expect(screen.queryByText('Another one already has this name.')).toBeNull();
});

test('a draft at its limits explains them instead of offering more', async () => {
  let draft = emptyDraft('draft-full');
  for (let index = 0; index < 12; index += 1)
    draft = addOffer(addLeg(draft, 'walk'));
  for (let index = 0; index < 40; index += 1)
    draft = addPrice(draft, 'other', `Demo price ${index}`);
  await createDraft(draft);
  await renderRouter('./src/app', { initialUrl: '/contributions/draft-full' });
  await fireEvent.press(
    await screen.findByRole('button', { name: /^Step 4, Route legs/ }),
  );
  expect(screen.getByText('A route can have up to 12 legs.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Add a walk' })).toBeNull();
  await press(/^Step 5, Prices and offers/);
  expect(
    screen.getByText('A listing can have up to 40 prices.'),
  ).toBeOnTheScreen();
  expect(
    screen.getByText('A listing can have up to 12 offers.'),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Add a price' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add an offer' })).toBeNull();
});

test('a finished draft reads as ready to preview in My places', async () => {
  await startListing();
  await fillListing();
  await saved();
  await testRouter.back('/contributions');
  expect(await screen.findByText('Ready to preview')).toBeOnTheScreen();
  expect(screen.queryByText(/left to finish/)).toBeNull();
});

test('a damaged draft link says the draft is unavailable', async () => {
  await createDraft(emptyDraft('draft-damaged'));
  sqlite
    .prepare('UPDATE listing_drafts_v1 SET payload = ? WHERE id = ?')
    .run('not JSON', 'draft-damaged');
  await renderRouter('./src/app', {
    initialUrl: '/contributions/draft-damaged',
  });
  expect(
    await screen.findByRole('header', { name: 'Draft unavailable' }),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(
      'This draft couldn’t be opened. Discard it to free its space.',
    ),
  ).toBeOnTheScreen();
});

test('a draft that cannot be read offers a retry and then opens', async () => {
  await createDraft(emptyDraft('draft-retry'));
  sqlite.exec('ALTER TABLE listing_drafts_v1 RENAME TO listing_drafts_parked');
  try {
    await renderRouter('./src/app', {
      initialUrl: '/contributions/draft-retry',
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t open this draft. Try again.',
    );
  } finally {
    sqlite.exec(
      'ALTER TABLE listing_drafts_parked RENAME TO listing_drafts_v1',
    );
  }
  await press('Try again');
  expect(
    await screen.findByRole('header', { name: 'Place' }),
  ).toBeOnTheScreen();
});

test('a draft that cannot be started says so and can be tried again', async () => {
  await renderRouter('./src/app', { initialUrl: '/contributions' });
  await screen.findByText('No drafts yet');
  sqlite.exec(`CREATE TRIGGER reject_draft_insert BEFORE INSERT ON listing_drafts_v1
    BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END`);
  try {
    await press('Start a new listing');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t start a draft on this device. Try again.',
    );
  } finally {
    sqlite.exec('DROP TRIGGER reject_draft_insert');
  }
  expect(screen).toHavePathname('/contributions');
  await press('Start a new listing');
  expect(
    await screen.findByRole('header', { name: 'Place' }),
  ).toBeOnTheScreen();
});

test('a draft that cannot be discarded stays listed with the reason', async () => {
  await createDraft(emptyDraft('draft-stuck'));
  await renderRouter('./src/app', { initialUrl: '/contributions' });
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Discard Untitled place' }),
  );
  sqlite.exec(`CREATE TRIGGER reject_draft_delete BEFORE DELETE ON listing_drafts_v1
    BEGIN SELECT RAISE(ABORT, 'simulated delete failure'); END`);
  try {
    await press('Yes, discard');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t discard the draft. Try again.',
    );
  } finally {
    sqlite.exec('DROP TRIGGER reject_draft_delete');
  }
  expect(
    screen.getByRole('header', { name: 'Untitled place' }),
  ).toBeOnTheScreen();
});

test('a finished step keeps its tick after a restart, and an unfinished one stays quiet', async () => {
  const view = await startListing();
  await fillListing();
  await press(/^Step 1, Place/);
  await type('Area', '');
  expect(screen.getByText('Area is required.')).toBeOnTheScreen();
  await saved();
  await view.unmount();

  await renderRouter('./src/app', { initialUrl: '/contributions' });
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Continue editing Demo Bakery' }),
  );
  expect(await screen.findByLabelText('Place name')).toHaveDisplayValue(
    'Demo Bakery',
  );
  for (const name of [
    'Step 3, Directions, complete',
    'Step 4, Route legs, complete',
    'Step 5, Prices and offers, complete',
  ])
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  // Place lost its area, so it is unfinished: no tick, and no "required"
  // message until it is left again, as for a new draft.
  expect(screen.getByRole('button', { name: 'Step 1, Place' })).toBeSelected();
  expect(screen.queryByText('Area is required.')).toBeNull();
  await press('Next: Photos');
  expect(
    screen.getByRole('button', { name: 'Step 1, Place, needs attention' }),
  ).toBeOnTheScreen();
});

test('an optional step left empty gets no tick, the same as after a restart', async () => {
  await startListing();
  await press(/^Step 5, Prices and offers/);
  await press('Next: Preview');
  expect(
    screen.getByRole('button', { name: 'Step 5, Prices and offers' }),
  ).toBeOnTheScreen();

  await press(/^Step 5, Prices and offers/);
  await press('Add a price');
  await type('Price 1, Amount (₱)', '0');
  await press('Next: Preview');
  expect(
    screen.getByRole('button', { name: 'Step 5, Prices and offers, complete' }),
  ).toBeOnTheScreen();
});
