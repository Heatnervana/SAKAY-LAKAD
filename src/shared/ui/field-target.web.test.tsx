// Runs in the "web" Jest project. A problem link in the editor's preview
// names one field; that field has to come into view and take focus, or the
// contributor lands at the top of a long step looking for it.
import { act, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Choice, Field } from './form';
import { Screen } from './primitives';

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

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function show(element: ReactNode) {
  act(() =>
    root.render(
      <SafeAreaProvider initialMetrics={metrics}>{element}</SafeAreaProvider>,
    ),
  );
}

function byLabel(label: string) {
  const found = host.querySelector<HTMLElement>(`[aria-label="${label}"]`);
  if (!found) throw new Error(`Nothing labeled ${label}`);
  return found;
}

const field = (label: string, extra: Partial<Parameters<typeof Field>[0]>) => (
  <Field
    label={label}
    value=""
    onChange={jest.fn()}
    maxLength={40}
    {...extra}
  />
);

const options = [
  { value: 'a', label: 'Cafés' },
  { value: 'b', label: 'Beaches' },
] as const;

test('the field a problem link points at takes focus, once', () => {
  const onReached = jest.fn();
  show(
    <Screen>
      {field('Place name', {})}
      {field('Area', { error: 'Area is required.', target: { onReached } })}
    </Screen>,
  );
  expect(document.activeElement).toBe(byLabel('Area'));
  expect(onReached).toHaveBeenCalledTimes(1);
});

test('a field that is not the target leaves focus alone', () => {
  show(<Screen>{field('Area', { error: 'Area is required.' })}</Screen>);
  expect(document.activeElement).toBe(document.body);
});

test('a choice it points at focuses the picked option, else the first', () => {
  const onReached = jest.fn();
  const choice = (value: 'a' | 'b' | null) => (
    <Screen>
      <Choice
        label="Category"
        options={options}
        value={value}
        onChange={jest.fn()}
        error="Choose a category."
        target={{ onReached }}
      />
    </Screen>
  );
  show(choice(null));
  expect(document.activeElement).toBe(byLabel('Category: Cafés'));

  act(() => root.unmount());
  root = createRoot(host);
  show(choice('b'));
  expect(document.activeElement).toBe(byLabel('Category: Beaches'));
  expect(onReached).toHaveBeenCalledTimes(2);
});

test('the screen scrolls so the target field starts at the top', async () => {
  // jsdom lays nothing out, so place the field 900 px down by hand.
  const offset = jest
    .spyOn(HTMLElement.prototype, 'offsetTop', 'get')
    .mockImplementation(function (this: HTMLElement) {
      return this.querySelector(':scope > [aria-label="Area"]') ? 900 : 0;
    });
  try {
    show(
      <Screen>
        {field('Place name', {})}
        {field('Area', {
          error: 'Area is required.',
          target: { onReached: jest.fn() },
        })}
      </Screen>,
    );
    await act(() => new Promise((done) => setTimeout(done, 20)));
    const scrolled: number[] = [];
    for (let at = byLabel('Area').parentElement; at; at = at.parentElement)
      scrolled.push(at.scrollTop);
    expect(scrolled).toContain(900);
  } finally {
    offset.mockRestore();
  }
});
