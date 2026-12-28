import { render, screen } from '@testing-library/react-native';

import type { RouteSnapshot } from '@contracts/route-snapshot';

import { demoRoutes } from '../data/demo-routes';
import { Directions } from './directions';

const commute = demoRoutes.find((route) => route.id === 'demo-falls-commute');

test('D05 the mode bar has a text legend with its basis and shares', async () => {
  await render(<Directions route={commute as RouteSnapshot} />);
  expect(
    screen.getByText('Travel time by mode, excluding waits'),
  ).toBeOnTheScreen();
  expect(screen.getByText('Ride 79%')).toBeOnTheScreen();
  expect(screen.getByText('Walk 21%')).toBeOnTheScreen();
});

test('D05 a missing travel estimate suppresses shares and says why', async () => {
  const route = commute as RouteSnapshot;
  await render(
    <Directions
      route={{
        ...route,
        legs: [{ ...route.legs[0], minutes: null }, ...route.legs.slice(1)],
      }}
    />,
  );
  expect(
    screen.getByText(
      'Time by mode is unavailable because a travel estimate is missing.',
    ),
  ).toBeOnTheScreen();
  expect(screen.queryByText(/%/)).toBeNull();
});

test('a free or unknown entrance fee is stated plainly beside the route', async () => {
  const find = (id: string) =>
    demoRoutes.find((route) => route.id === id) as RouteSnapshot;
  const view = await render(<Directions route={find('demo-falls-commute')} />);
  expect(
    screen.getByText('Entrance · ₱30 per person, separate from transport'),
  ).toBeOnTheScreen();
  await view.rerender(<Directions route={find('demo-kapihan-commute')} />);
  expect(screen.getByText('No entrance fee')).toBeOnTheScreen();
  await view.rerender(<Directions route={find('demo-ridge-commute')} />);
  expect(screen.getByText('Entrance fee unknown')).toBeOnTheScreen();
});
