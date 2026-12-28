import { router } from 'expo-router';
import {
  act,
  fireEvent,
  renderRouter,
  screen,
  testRouter,
  within,
} from 'expo-router/testing-library';

import { removeSavedRoute } from '@/features/saved/data/snapshot-store';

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

test('opens a demo place through its accessible card, then returns to Explore', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(
    screen.getByRole('button', { name: /^Explore Demo Falls\./ }),
  );
  expect(screen).toHavePathname('/places/demo-falls');
  expect(screen.getByRole('header', { name: 'Demo Falls' })).toBeOnTheScreen();
  // Bundled samples say what they are, on the place page and its directions.
  expect(screen.getByText('Waterfalls · Demo preview')).toBeOnTheScreen();
  expect(
    screen.getByText(
      'These places are fictional. Try the preview; don’t use it for a real trip.',
    ),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Explore places' }));
  expect(screen).toHavePathname('/');
});

test('search/category filters expose their selection and can recover from no results', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByRole('button', { name: 'Beaches' }));
  expect(screen.getByRole('button', { name: 'Beaches' })).toBeSelected();
  expect(
    screen.queryByRole('button', { name: /^Explore Demo Falls\./ }),
  ).toBeNull();
  await fireEvent.changeText(
    screen.getByLabelText('Search destinations'),
    'Falls',
  );
  expect(screen.getByText('No places found')).toBeOnTheScreen();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Reset search and filters' }),
  );
  expect(
    screen.getByRole('button', { name: /^Explore Demo Falls\./ }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: /^Explore Demo Shore\./ }),
  ).toBeOnTheScreen();
});

test('Saved works without an account and leads back to Explore', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByRole('button', { name: 'Profile' }));
  expect(screen.getByText('You’re exploring as a guest')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Saved' }));
  expect(
    await screen.findByRole('header', { name: 'No saved trips yet' }),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Explore places' }));
  expect(screen).toHavePathname('/');
});

test('an unknown place ID offers a usable recovery action', async () => {
  await renderRouter('./src/app', { initialUrl: '/places/unknown' });
  expect(
    screen.getByRole('header', { name: 'This place isn’t in the demo' }),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Explore places' }));
  expect(screen).toHavePathname('/');
});

test('a page opened by its address still goes back to Explore', async () => {
  const app = await renderRouter('./src/app', {
    initialUrl: '/places/demo-falls',
  });
  expect(testRouter.canGoBack()).toBe(true);
  await testRouter.back();
  expect(screen).toHavePathname('/');
  // Explore was built beneath the place with a copy of its parameters. They
  // must not follow it into the address.
  expect(app.getPathnameWithParams()).toBe('/');
});

test('Demo Falls leads to directions and a guest can save and reopen them', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(
    screen.getByRole('button', { name: /^Explore Demo Falls\./ }),
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Getting there' }));
  expect(
    screen.getByRole('header', { name: 'Getting to Demo Falls' }),
  ).toBeOnTheScreen();
  expect(screen.getByText('Look for “DEMO PLAZA”')).toBeOnTheScreen();
  expect(
    screen.getByText('Fictional route. Use it to try the app.'),
  ).toBeOnTheScreen();
  expect(screen.getByText('Last checked: Demo only')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Save offline' }));
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Open Saved' }),
  );
  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Open saved commute to Demo Falls',
    }),
  );
  expect(await screen.findByText('Saved copy')).toBeOnTheScreen();
  expect(screen.getByText('Look for “DEMO PLAZA”')).toBeOnTheScreen();
  await testRouter.back('/saved');
  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Remove saved commute to Demo Falls',
    }),
  );
  expect(
    await screen.findByRole('header', { name: 'No saved trips yet' }),
  ).toBeOnTheScreen();
});

test('directions already saved on this device say so when opened again', async () => {
  try {
    await renderRouter('./src/app', {
      initialUrl: '/routes/demo-falls-commute',
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Save offline' }));
    expect(
      await screen.findByRole('button', { name: 'Open Saved' }),
    ).toBeOnTheScreen();

    // Opened afresh, as after a reload.
    await screen.unmount();
    await renderRouter('./src/app', {
      initialUrl: '/routes/demo-falls-commute',
    });
    expect(
      await screen.findByRole('button', { name: 'Open Saved' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Directions saved on this device.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save offline' })).toBeNull();

    // Removed in Saved, the route offers saving again when reopened.
    await fireEvent.press(screen.getByRole('button', { name: 'Open Saved' }));
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Remove saved commute to Demo Falls',
      }),
    );
    await screen.findByRole('header', { name: 'No saved trips yet' });
    await testRouter.push('/routes/demo-falls-commute');
    expect(
      await screen.findByRole('button', { name: 'Save offline' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Directions saved on this device.')).toBeNull();
  } finally {
    await removeSavedRoute('demo-falls-commute');
  }
});

test('Explore cards name the route origin with its fare, time and effort', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  const falls = screen.getByRole('button', {
    name: 'Explore Demo Falls. From Demo Terminal, Commute, 1 traveler. ₱120 transport, 35 min, Easy.',
  });
  expect(within(falls).getByText('From Demo Terminal')).toBeOnTheScreen();
  expect(within(falls).getByText('Commute · 1 traveler')).toBeOnTheScreen();
  expect(
    within(falls).getByText('₱120 transport · 35 min · Easy'),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('button', {
      name: 'Explore Demo Kapihan. From Demo Plaza, Commute, 1 traveler. ₱0 transport, 6 min, Easy.',
    }),
  ).toBeOnTheScreen();
  const heritage = screen.getByRole('button', {
    name: 'Explore Demo Heritage House. No directions yet.',
  });
  expect(within(heritage).getByText('No directions yet')).toBeOnTheScreen();
});

test('C02 an undocumented fare or wait reads as incomplete, never as ₱0', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Explore Demo Cove Resort. From Demo Terminal, Commute, 1 traveler. Fare incomplete, Time incomplete, Easy.',
    }),
  );
  expect(screen).toHavePathname('/places/demo-cove');
  expect(screen.getAllByText('Incomplete')).toHaveLength(2);
  expect(screen.getByText('₱70 in known charges')).toBeOnTheScreen();
  expect(screen.getByText('88 min in known estimates')).toBeOnTheScreen();
  expect(screen.queryByText(/₱0/)).toBeNull();
});

test('every category chip narrows the list to its places', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByRole('button', { name: 'Cafés' }));
  expect(
    screen.getByRole('button', { name: /^Explore Demo Kapihan\./ }),
  ).toBeOnTheScreen();
  expect(screen.getAllByRole('button', { name: /^Explore / })).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: 'Viewpoints' }));
  expect(
    screen.getByRole('button', {
      name: 'Explore Demo Ridge. From Demo Terminal, Commute, 1 traveler. ₱105 transport, Time incomplete, Tough.',
    }),
  ).toBeOnTheScreen();
});

test('a place lists its hours, itemized prices and informational offers', async () => {
  await renderRouter('./src/app', { initialUrl: '/places/demo-falls' });
  expect(
    screen.getByText('Hours · Daily, 7:00 AM to 5:00 PM'),
  ).toBeOnTheScreen();
  expect(
    screen.getByText('Commute · From Demo Terminal · One way'),
  ).toBeOnTheScreen();
  expect(screen.getByText('₱120')).toBeOnTheScreen();
  expect(screen.getByText('Also documented: Own vehicle')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Prices' })).toBeOnTheScreen();
  expect(screen.getByText('Entrance · ₱30 per person')).toBeOnTheScreen();
  expect(
    screen.getByText('Trail guide · ₱200 per group · Optional'),
  ).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Offers' })).toBeOnTheScreen();
  expect(screen.getByText('Picnic hut bundle')).toBeOnTheScreen();
  expect(
    screen.getByText(
      'For information only. Nothing is booked or paid in the app.',
    ),
  ).toBeOnTheScreen();
});

test('free and unknown prices stay distinct', async () => {
  await renderRouter('./src/app', { initialUrl: '/places/demo-kapihan' });
  expect(screen.getByText('Entrance · Free')).toBeOnTheScreen();
  await testRouter.replace('/places/demo-ridge');
  expect(screen.getByText('Entrance · Unknown')).toBeOnTheScreen();
  expect(
    screen.getByText('Environmental fee · ₱20 per person'),
  ).toBeOnTheScreen();
});

test('missing hours, prices and directions are explained instead of hidden', async () => {
  await renderRouter('./src/app', { initialUrl: '/places/demo-heritage' });
  expect(screen.getByText('Hours unknown')).toBeOnTheScreen();
  expect(screen.getByText('No prices listed yet.')).toBeOnTheScreen();
  expect(
    screen.getByText('This sample place has no directions yet.'),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Getting there' })).toBeNull();
  expect(screen.queryByRole('header', { name: 'Offers' })).toBeNull();
});

test('the variant switch appears only when both variants are documented', async () => {
  await renderRouter('./src/app', { initialUrl: '/routes/demo-shore-commute' });
  expect(
    screen.getByRole('header', { name: 'Getting to Demo Shore' }),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Own vehicle' })).toBeNull();
  await testRouter.replace('/routes/demo-ihawan-commute');
  await fireEvent.press(screen.getByRole('button', { name: 'Own vehicle' }));
  expect(screen).toHavePathname('/routes/demo-ihawan-own-vehicle');
  const ownVehicle = screen.getByRole('button', { name: 'Own vehicle' });
  const commute = screen.getByRole('button', { name: 'Commute' });
  expect(ownVehicle).toBeSelected();
  expect(commute).not.toBeSelected();
  // react-native-web turns these into aria-pressed on the page.
  expect(ownVehicle).toHaveProp('aria-pressed', true);
  expect(commute).toHaveProp('aria-pressed', false);
  expect(screen.getByText('Parking · Free')).toBeOnTheScreen();
  expect(
    screen.getByText('Estimate for one vehicle. Fuel is excluded.'),
  ).toBeOnTheScreen();
});

test('the search box can be cleared with its own button', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  await fireEvent.changeText(
    screen.getByLabelText('Search destinations'),
    'Falls',
  );
  expect(
    screen.queryByRole('button', { name: /^Explore Demo Shore\./ }),
  ).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByLabelText('Search destinations')).toHaveDisplayValue('');
  expect(
    screen.getByRole('button', { name: /^Explore Demo Shore\./ }),
  ).toBeOnTheScreen();
});

// The header names its back control after the page beneath it ("Saved,
// back"). The test renderer draws no header but keeps each stacked page's
// header settings, so the title of the page beneath can be read here.
type Node = {
  type: string;
  props: { title?: string };
  children: Node[] | null;
};
function stackedTitles() {
  const titles: (string | undefined)[] = [];
  const walk = (node: Node | Node[] | string | null) => {
    if (!node || typeof node === 'string') return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (node.type === 'RNSScreenStackHeaderConfig')
      titles.push(node.props.title);
    walk(node.children);
  };
  walk(screen.toJSON() as Node | Node[] | null);
  return titles;
}

test('a saved copy opened from Saved names Saved as the way back', async () => {
  await renderRouter('./src/app', { initialUrl: '/saved' });
  await act(() => router.push('/saved-routes/demo-falls-commute'));
  expect(stackedTitles()[0]).toBe('Saved');
});

test('My places opened from Profile names Profile as the way back', async () => {
  await renderRouter('./src/app', { initialUrl: '/profile' });
  await fireEvent.press(screen.getByRole('button', { name: 'Open My places' }));
  expect(screen).toHavePathname('/contributions');
  expect(stackedTitles()[0]).toBe('Profile');
});

test('a page opened by its address names Explore as the way back', async () => {
  await renderRouter('./src/app', {
    initialUrl: '/saved-routes/demo-falls-commute',
  });
  expect(stackedTitles()[0]).toBe('Explore');
});
