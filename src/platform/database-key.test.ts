import { getRandomBytesAsync } from 'expo-crypto';
import {
  getItemAsync,
  setItemAsync,
  WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} from 'expo-secure-store';

import { databaseKey } from './database-key';

jest.mock('expo-crypto', () => ({ getRandomBytesAsync: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'unlocked-this-device',
}));

const random = jest.mocked(getRandomBytesAsync);
const read = jest.mocked(getItemAsync);
const write = jest.mocked(setItemAsync);

let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  read.mockReset();
  write.mockReset();
  read.mockImplementation(async (entry) => store.get(entry) ?? null);
  write.mockImplementation(async (entry, value) => {
    store.set(entry, value);
  });
  random.mockResolvedValue(Uint8Array.from({ length: 32 }, (_, i) => i * 8));
});

const options = { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY };

test('creates a random 256-bit key once, kept on this device only', async () => {
  const key = await databaseKey('drafts.db');
  expect(key).toMatch(/^[0-9a-f]{64}$/);
  expect(key?.slice(0, 8)).toBe('00081018');
  expect(random).toHaveBeenCalledWith(32);
  expect(write).toHaveBeenCalledWith('database-key.drafts.db', key, options);

  expect(await databaseKey('drafts.db')).toBe(key);
  expect(write).toHaveBeenCalledTimes(1);
});

test('keeps entry names within what SecureStore accepts', async () => {
  await databaseKey('a b/c.db');
  expect(write.mock.calls[0]?.[0]).toBe('database-key.a_b_c.db');
});

test('a malformed stored key stops instead of replacing it', async () => {
  store.set('database-key.drafts.db', 'not-a-key');
  await expect(databaseKey('drafts.db')).rejects.toThrow(
    'The stored database key is malformed.',
  );
  expect(write).not.toHaveBeenCalled();
});

test('a key that does not read back stops private storage', async () => {
  write.mockResolvedValue(undefined);
  await expect(databaseKey('drafts.db')).rejects.toThrow(
    'The database key was not kept.',
  );
});

test('a SecureStore failure is passed on, never replaced by a plain file', async () => {
  read.mockRejectedValue(new Error('keystore unavailable'));
  await expect(databaseKey('drafts.db')).rejects.toThrow(
    'keystore unavailable',
  );
});
