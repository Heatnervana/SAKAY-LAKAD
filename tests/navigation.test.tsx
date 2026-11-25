import {
  fireEvent,
  renderRouter,
  screen,
  testRouter,
} from 'expo-router/testing-library';

jest.mock('expo-sqlite', () => jest.requireActual('./sqlite-test-double'));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
  isLoaded: () => true,
}));

test('opens a demo place through its accessible card, then returns to Explore', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(
    screen.getByRole('button', { name: 'Explore Demo Falls' }),
  );
  expect(screen).toHavePathname('/places/demo-falls');
  expect(screen.getByRole('header', { name: 'Demo Falls' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Explore places' }));
  expect(screen).toHavePathname('/');
});

test('search/category filters expose their selection and can recover from no results', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByRole('button', { name: 'Beaches' }));
  expect(screen.getByRole('button', { name: 'Beaches' })).toBeSelected();
  expect(
    screen.queryByRole('button', { name: 'Explore Demo Falls' }),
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
    screen.getByRole('button', { name: 'Explore Demo Falls' }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'Explore Demo Shore' }),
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

test('Demo Falls leads to directions and a guest can save and reopen them', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(
    screen.getByRole('button', { name: 'Explore Demo Falls' }),
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Getting there' }));
  expect(
    screen.getByRole('header', { name: 'Getting to Demo Falls' }),
  ).toBeOnTheScreen();
  expect(screen.getByText('Look for “DEMO PLAZA”')).toBeOnTheScreen();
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
