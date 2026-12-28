// Runs in the "web" Jest project: react-native-web renders the shared
// controls into a jsdom page, the way the browser preview does. React
// Native's own test renderer cannot show which ARIA attributes reach the page.
import { act, type ReactNode } from 'react';

import { Checkbox, Choice, Field, Hint, useDescription } from './form';
import { Button, Chip } from './primitives';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);

// react-dom ships no type declarations in this project; this is the part used.
type Root = { render: (node: ReactNode) => void; unmount: () => void };
const { createRoot } = jest.requireActual<{
  createRoot: (container: Element) => Root;
}>('react-dom/client');

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function show(element: ReactNode) {
  act(() => root.render(element));
}

function byLabel(label: string) {
  const found = host.querySelector(`[aria-label="${label}"]`);
  if (!found) throw new Error(`No element labelled ${label}`);
  return found;
}

test('a chip tells the page whether it is the pressed option', () => {
  show(
    <>
      <Chip selected accessibilityLabel="Beaches" onPress={jest.fn()}>
        Beaches
      </Chip>
      <Chip
        selected={false}
        accessibilityLabel="Viewpoints"
        onPress={jest.fn()}
      >
        Viewpoints
      </Chip>
    </>,
  );
  expect(byLabel('Beaches').getAttribute('aria-pressed')).toBe('true');
  expect(byLabel('Viewpoints').getAttribute('aria-pressed')).toBe('false');
});

test('every chip of a choice states whether it is pressed', () => {
  show(
    <Choice
      label="Fare is per"
      options={[
        { value: 'person', label: 'Person' },
        { value: 'vehicle', label: 'Vehicle' },
      ]}
      value="vehicle"
      onChange={jest.fn()}
    />,
  );
  expect(byLabel('Fare is per: Vehicle').getAttribute('aria-pressed')).toBe(
    'true',
  );
  expect(byLabel('Fare is per: Person').getAttribute('aria-pressed')).toBe(
    'false',
  );
});

test('a checkbox tells the page whether it is ticked', () => {
  show(
    <Checkbox
      label="Optional for visitors"
      checked={false}
      onChange={jest.fn()}
    />,
  );
  const box = byLabel('Optional for visitors');
  expect(box.getAttribute('role')).toBe('checkbox');
  expect(box.getAttribute('aria-checked')).toBe('false');

  show(<Checkbox label="Optional for visitors" checked onChange={jest.fn()} />);
  expect(byLabel('Optional for visitors').getAttribute('aria-checked')).toBe(
    'true',
  );
});

test('a busy button tells the page it is working and cannot be pressed', () => {
  show(
    <Button accessibilityLabel="Save offline" disabled aria-busy>
      Saving…
    </Button>,
  );
  const button = byLabel('Save offline');
  expect(button.getAttribute('aria-busy')).toBe('true');
  expect(button.getAttribute('aria-disabled')).toBe('true');
});

// react-native-web drops accessibilityHint, so the page must point the input
// at the visible help or error text instead.
function description(input: Element) {
  const ids = input.getAttribute('aria-describedby');
  if (!ids) return null;
  return ids
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ');
}

test('a field points the page at its help text', () => {
  show(
    <Field
      label="Fare (₱)"
      value=""
      onChange={jest.fn()}
      maxLength={8}
      help="Per person, one way."
    />,
  );
  const input = byLabel('Fare (₱)');
  expect(description(input)).toBe('Per person, one way.');
  expect(input.hasAttribute('aria-invalid')).toBe(false);
});

test('a field with a problem is marked invalid and described by it', () => {
  show(
    <Field
      label="Fare (₱)"
      value="3o"
      onChange={jest.fn()}
      maxLength={8}
      help="Per person, one way."
      error="Use digits only."
    />,
  );
  const input = byLabel('Fare (₱)');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(description(input)).toBe('Use digits only.');
});

test('a field without help or a problem has no description', () => {
  show(<Field label="Name" value="" onChange={jest.fn()} maxLength={80} />);
  const input = byLabel('Name');
  expect(input.hasAttribute('aria-describedby')).toBe(false);
  expect(input.hasAttribute('aria-invalid')).toBe(false);
});

test('two fields on one page get different descriptions', () => {
  show(
    <>
      <Field
        label="A"
        value=""
        onChange={jest.fn()}
        maxLength={8}
        help="First."
      />
      <Field
        label="B"
        value=""
        onChange={jest.fn()}
        maxLength={8}
        help="Second."
      />
    </>,
  );
  expect(description(byLabel('A'))).toBe('First.');
  expect(description(byLabel('B'))).toBe('Second.');
});

test('every chip of a choice is described by its help, then by its problem', () => {
  const choice = (error?: string) => (
    <Choice
      label="Category"
      options={[
        { value: 'cafe', label: 'Cafés' },
        { value: 'beach', label: 'Beaches' },
      ]}
      value={null}
      onChange={jest.fn()}
      help="Travelers find your place under this category."
      error={error}
    />
  );
  show(choice());
  for (const label of ['Category: Cafés', 'Category: Beaches'])
    expect(description(byLabel(label))).toBe(
      'Travelers find your place under this category.',
    );

  show(choice('Category is required.'));
  for (const label of ['Category: Cafés', 'Category: Beaches'])
    expect(description(byLabel(label))).toBe('Category is required.');
});

test('a choice without help or a problem leaves its chips undescribed', () => {
  show(
    <Choice
      label="Effort"
      options={[{ value: 1, label: '1' }]}
      value={1}
      onChange={jest.fn()}
    />,
  );
  expect(byLabel('Effort: 1').hasAttribute('aria-describedby')).toBe(false);
});

test('a section problem describes the buttons that fix it, and only while shown', () => {
  function Section({ error }: { error?: string }) {
    const { id, describe } = useDescription(error);
    return (
      <>
        <Hint error={error} nativeID={id} />
        <Button {...describe}>Add a ride</Button>
        <Button {...describe}>Add a walk</Button>
      </>
    );
  }
  // These buttons are named by their text, as in the legs step.
  const buttons = () => [...host.querySelectorAll('[role="button"]')];
  show(<Section />);
  expect(buttons()).toHaveLength(2);
  for (const button of buttons())
    expect(button.hasAttribute('aria-describedby')).toBe(false);

  show(<Section error="Add at least one leg." />);
  for (const button of buttons())
    expect(description(button)).toBe('Add at least one leg.');
});
