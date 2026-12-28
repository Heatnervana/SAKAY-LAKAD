import { fireEvent, render, screen } from '@testing-library/react-native';

import { Checkbox, Choice, ConfirmButton, Field } from './form';

test('a field shows its label, optional marker and help, and reports typing', async () => {
  const onChange = jest.fn();
  await render(
    <Field
      label="Opening hours"
      value=""
      onChange={onChange}
      help="Such as Daily, 7:00 AM to 5:00 PM."
      optional
      maxLength={160}
    />,
  );
  expect(screen.getByText(/^Opening hours \(optional\)$/)).toBeOnTheScreen();
  expect(
    screen.getByText('Such as Daily, 7:00 AM to 5:00 PM.'),
  ).toBeOnTheScreen();
  const input = screen.getByLabelText('Opening hours');
  expect(input).toHaveProp('maxLength', 160);
  await fireEvent.changeText(input, 'Daily');
  expect(onChange).toHaveBeenCalledWith('Daily');
});

test('an error replaces the help text and is announced with the field', async () => {
  await render(
    <Field
      label="Fare (₱)"
      accessibilityLabel="Leg 1, Fare (₱)"
      value="12.345"
      onChange={jest.fn()}
      help="Leave blank if you don’t know."
      error="Use at most two decimal places."
      inputMode="decimal"
      maxLength={16}
    />,
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Use at most two decimal places.',
  );
  expect(screen.queryByText('Leave blank if you don’t know.')).toBeNull();
  const input = screen.getByLabelText('Leg 1, Fare (₱)');
  expect(input).toHaveProp(
    'accessibilityHint',
    'Use at most two decimal places.',
  );
  expect(input).toHaveProp('inputMode', 'decimal');
  expect(input).toHaveDisplayValue('12.345');
});

test('a choice marks the selected option and names its group on every chip', async () => {
  const onChange = jest.fn();
  await render(
    <Choice
      label="Fare is per"
      accessibilityLabel="Leg 1, Fare is per"
      options={[
        { value: 'person', label: 'Person' },
        { value: 'vehicle', label: 'Vehicle' },
      ]}
      value="vehicle"
      onChange={onChange}
      error="Choose one."
    />,
  );
  expect(
    screen.getByRole('button', { name: 'Leg 1, Fare is per: Vehicle' }),
  ).toBeSelected();
  const person = screen.getByRole('button', {
    name: 'Leg 1, Fare is per: Person',
  });
  expect(person).not.toBeSelected();
  expect(screen.getByRole('alert')).toHaveTextContent('Choose one.');
  // Phones read the problem after each option's name.
  expect(person).toHaveProp('accessibilityHint', 'Choose one.');
  await fireEvent.press(person);
  expect(onChange).toHaveBeenCalledWith('person');
});

test('a checkbox states whether it is checked and asks for the opposite', async () => {
  const onChange = jest.fn();
  const view = await render(
    <Checkbox
      label="Optional for visitors"
      checked={false}
      onChange={onChange}
    />,
  );
  const box = screen.getByRole('checkbox', { name: 'Optional for visitors' });
  expect(box).not.toBeChecked();
  await fireEvent.press(box);
  expect(onChange).toHaveBeenCalledWith(true);
  await view.rerender(
    <Checkbox label="Optional for visitors" checked onChange={onChange} />,
  );
  expect(
    screen.getByRole('checkbox', { name: 'Optional for visitors' }),
  ).toBeChecked();
});

test('a confirm button asks first, can be cancelled and acts once when confirmed', async () => {
  const onConfirm = jest.fn();
  await render(
    <ConfirmButton
      label="Remove"
      accessibilityLabel="Remove leg 2"
      question="Remove leg 2? What you typed for it will be lost."
      confirmLabel="Yes, remove"
      cancelLabel="Keep it"
      onConfirm={onConfirm}
    />,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Remove leg 2' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Remove leg 2? What you typed for it will be lost.',
  );
  expect(onConfirm).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Keep it' }));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(onConfirm).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: 'Remove leg 2' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Yes, remove' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole('button', { name: 'Remove leg 2' }),
  ).toBeOnTheScreen();
});
