import { getItemAsync, setItemAsync } from 'expo-secure-store';

import {
  checkWrite,
  probeInterruptedWrite,
  probeLargeSession,
  runWriteLoop,
  sessionSizes,
  syntheticValue,
  writeEntry,
  writeValue,
} from './readiness-probes';

jest.mock('expo-sqlite', () => ({}));
jest.mock('expo-crypto', () => ({}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'unlocked-this-device',
}));

let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  jest
    .mocked(getItemAsync)
    .mockImplementation(async (entry) => store.get(entry) ?? null);
  jest.mocked(setItemAsync).mockImplementation(async (entry, value) => {
    store.set(entry, value);
  });
});

test('synthetic values have the exact length and repeat for a seed', () => {
  for (const size of [64, ...sessionSizes]) {
    expect(syntheticValue('session', size)).toHaveLength(size);
  }
  expect(syntheticValue('a', 300)).toBe(syntheticValue('a', 300));
  expect(syntheticValue('a', 300)).not.toBe(syntheticValue('b', 300));
});

test('a write check tells whole values from torn ones', () => {
  expect(checkWrite(null).passed).toBe(true);
  expect(checkWrite(writeValue(41))).toMatchObject({
    passed: true,
    detail: 'Write 41 is whole (4096 characters).',
  });
  expect(checkWrite(writeValue(41).slice(0, 2_000)).passed).toBe(false);
  // A whole value under the wrong count is torn too.
  expect(
    checkWrite(writeValue(41).replace('write-41', 'write-42')).passed,
  ).toBe(false);
  expect(checkWrite('').passed).toBe(false);
});

test('the write loop leaves a whole value wherever it stops', async () => {
  let writes = 0;
  await runWriteLoop(
    () => writes >= 5,
    (count) => {
      writes = count;
    },
  );
  expect(store.get(writeEntry)).toBe(writeValue(5));
  expect(await probeInterruptedWrite()).toMatchObject({ passed: true });

  store.set(writeEntry, writeValue(5).slice(0, 100));
  expect(await probeInterruptedWrite()).toMatchObject({ passed: false });
});

test('large sessions are read back, and one is kept for the next launch', async () => {
  const first = await probeLargeSession();
  expect(first.map((result) => result.name)).toEqual([
    'Large session after restart',
    'Session of 2 KB',
    'Session of 8 KB',
    'Session of 32 KB',
  ]);
  expect(first.every((result) => result.passed)).toBe(true);
  expect(first[0]?.detail).toBe('Nothing kept yet; run again after a restart.');

  const second = await probeLargeSession();
  expect(second[0]).toMatchObject({
    passed: true,
    detail: '8192 characters came back whole.',
  });
});

test('a store that changes values fails the session probes', async () => {
  jest.mocked(setItemAsync).mockImplementation(async (entry, value) => {
    store.set(entry, value.slice(0, 2_048));
  });
  const results = await probeLargeSession();
  expect(results.map((result) => result.passed)).toEqual([
    true,
    true,
    false,
    false,
  ]);

  const restarted = await probeLargeSession();
  expect(restarted[0]).toMatchObject({ passed: false });
});

test('a SecureStore failure is reported, not thrown', async () => {
  jest.mocked(getItemAsync).mockRejectedValue(new Error('keystore locked'));
  expect(await probeInterruptedWrite()).toMatchObject({
    passed: false,
    detail: 'keystore locked',
  });
});
