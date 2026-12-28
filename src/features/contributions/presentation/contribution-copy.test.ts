import {
  addLeg,
  addOffer,
  addPrice,
  emptyDraft,
} from '../domain/listing-draft';
import { describeProblem } from './contribution-copy';

const draft = addOffer(
  addPrice(
    addPrice(
      addLeg(addLeg(emptyDraft('draft-test'), 'ride'), 'walk'),
      'entrance',
      '',
    ),
    'other',
    '',
  ),
);

test('a missing field reads as its step and label, then what to do', () => {
  expect(
    describeProblem(
      { step: 'place', field: 'place.name', code: 'required' },
      draft,
    ),
  ).toEqual({
    location: 'Place · Place name',
    message: 'Place name is required.',
  });
  expect(
    describeProblem(
      { step: 'directions', field: 'route.origin', code: 'required' },
      draft,
    ),
  ).toEqual({
    location: 'Directions · Starting point',
    message: 'Starting point is required.',
  });
});

test('a choice that was not made asks for the choice', () => {
  expect(
    describeProblem(
      { step: 'place', field: 'place.category', code: 'required' },
      draft,
    ),
  ).toEqual({ location: 'Place · Category', message: 'Choose a category.' });
  expect(
    describeProblem(
      { step: 'legs', field: 'leg.leg-2.effort', number: 2, code: 'required' },
      draft,
    ),
  ).toEqual({
    location: 'Route legs · Leg 2 · Effort',
    message: 'Choose an effort level.',
  });
});

test('a leg field is named the way its form names it for that kind of leg', () => {
  expect(
    describeProblem(
      { step: 'legs', field: 'leg.leg-1.from', number: 1, code: 'required' },
      draft,
    ),
  ).toEqual({
    location: 'Route legs · Leg 1 · Board at',
    message: 'Board at is required.',
  });
  expect(
    describeProblem(
      { step: 'legs', field: 'leg.leg-2.from', number: 2, code: 'required' },
      draft,
    ),
  ).toEqual({
    location: 'Route legs · Leg 2 · Start at',
    message: 'Start at is required.',
  });
  expect(
    describeProblem(
      {
        step: 'legs',
        field: 'leg.leg-1.fare',
        number: 1,
        code: 'money-precision',
      },
      draft,
    ),
  ).toEqual({
    location: 'Route legs · Leg 1 · Fare (₱)',
    message: 'Use at most two decimal places.',
  });
});

test('a route-level problem points at the step alone', () => {
  expect(
    describeProblem(
      { step: 'legs', field: 'route.legs', code: 'no-legs' },
      draft,
    ),
  ).toEqual({ location: 'Route legs', message: 'Add at least one leg.' });
});

test('prices and offers are numbered within their own lists', () => {
  expect(
    describeProblem(
      {
        step: 'prices',
        field: 'price.price-2.label',
        number: 2,
        code: 'duplicate',
      },
      draft,
    ),
  ).toEqual({
    location: 'Prices and offers · Price 2 · Name',
    message: 'Another one already has this name.',
  });
  expect(
    describeProblem(
      {
        step: 'prices',
        field: 'offer.offer-1.description',
        number: 1,
        code: 'required',
      },
      draft,
    ),
  ).toEqual({
    location: 'Prices and offers · Offer 1 · Details',
    message: 'Details is required.',
  });
});
