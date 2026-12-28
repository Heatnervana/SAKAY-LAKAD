import { getRandomBytesAsync } from 'expo-crypto';
import {
  getItemAsync,
  setItemAsync,
  WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} from 'expo-secure-store';

import { databaseKeyPattern } from './local-database';

export const secureOptions = {
  keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const databaseKeyEntry = (fileName: string) =>
  `database-key.${fileName.replace(/[^A-Za-z0-9._-]/g, '_')}`;

// A random 256-bit key per database file, kept in SecureStore. Every failure
// throws, so private storage stops instead of falling back to a plain file.
export async function databaseKey(fileName: string): Promise<string | null> {
  const entry = databaseKeyEntry(fileName);
  const stored = await getItemAsync(entry, secureOptions);
  if (stored !== null) {
    if (!databaseKeyPattern.test(stored))
      throw new Error('The stored database key is malformed.');
    return stored;
  }

  const bytes = await getRandomBytesAsync(32);
  const key = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  await setItemAsync(entry, key, secureOptions);
  if ((await getItemAsync(entry, secureOptions)) !== key)
    throw new Error('The database key was not kept.');
  return key;
}
