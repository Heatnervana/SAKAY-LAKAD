import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';
import {
  deleteDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from 'expo-sqlite';

import {
  databaseKey,
  databaseKeyEntry,
  secureOptions,
} from '@/platform/database-key';
import { localDatabase } from '@/platform/local-database';

// Disposable checks for roadmap I00 that only a device can answer. They use
// their own files and SecureStore entries, never the app's drafts or saves,
// and every value is synthetic.

export type ProbeResult = { name: string; passed: boolean; detail: string };

const cipherFile = 'readiness-cipher.db';
const cipherPlainFile = 'readiness-cipher-plain.db';
const publicFile = 'readiness-public.db';
export const sessionEntry = 'readiness.large-session';
export const writeEntry = 'readiness.interrupted-write';
const marker = 'READINESS-MARKER-7Q4Z';
export const sessionSizes = [2_048, 8_192, 32_768];
const persistedSessionSize = 8_192;
const writeSize = 4_096;

// A session-shaped value of an exact length, the same every time for a given
// seed, so a later launch can tell whether what it reads is whole.
export function syntheticValue(seed: string, length: number) {
  const head = `{"seed":"${seed}","token":"`;
  const tail = '"}';
  const room = Math.max(0, length - head.length - tail.length);
  let mix = 7;
  for (const char of seed) mix = (mix * 31 + char.charCodeAt(0)) % 1_000_003;
  let body = '';
  for (let i = 0; body.length < room; i += 1)
    body += ((i * 7919 + mix) % 36).toString(36);
  return head + body.slice(0, room) + tail;
}

export const writeValue = (count: number) =>
  syntheticValue(`write-${count}`, writeSize);

// What an interrupted write left: nothing yet, one whole value, or a torn one.
export function checkWrite(stored: string | null): ProbeResult {
  const name = 'Interrupted SecureStore write';
  if (stored === null)
    return { name, passed: true, detail: 'No write loop has run yet.' };
  const count = Number(/^\{"seed":"write-(\d+)"/.exec(stored)?.[1]);
  return Number.isInteger(count) && stored === writeValue(count)
    ? {
        name,
        passed: true,
        detail: `Write ${count} is whole (${stored.length} characters).`,
      }
    : {
        name,
        passed: false,
        detail: `Torn value of ${stored.length} characters.`,
      };
}

const failure = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

async function refuses(open: () => Promise<SQLiteDatabase>) {
  const database = await open();
  try {
    await database.getFirstAsync('SELECT count(*) FROM sqlite_master');
    return false;
  } catch {
    return true;
  } finally {
    await database.closeAsync().catch(() => undefined);
  }
}

async function removeCipherProbe() {
  await deleteDatabaseAsync(cipherFile).catch(() => undefined);
  await deleteDatabaseAsync(cipherPlainFile).catch(() => undefined);
  await deleteItemAsync(databaseKeyEntry(cipherFile), secureOptions);
}

// Opens a fresh file through the app's own encrypted path, then checks that
// the file cannot be read without its key or with another one.
export async function probeSqlCipher(): Promise<ProbeResult[]> {
  await removeCipherProbe();
  const schema = 'CREATE TABLE IF NOT EXISTS probe (marker TEXT NOT NULL)';
  const encryption = {
    key: () => databaseKey(cipherFile),
    plainName: cipherPlainFile,
  };
  const results: ProbeResult[] = [];
  try {
    const database = await localDatabase(cipherFile, schema, encryption)();
    const row = await database.getFirstAsync<{ cipher_version?: string }>(
      'PRAGMA cipher_version',
    );
    await database.runAsync('INSERT INTO probe (marker) VALUES (?)', marker);
    await database.closeAsync();
    results.push({
      name: 'SQLCipher at runtime',
      passed: Boolean(row?.cipher_version),
      detail: `cipher_version ${row?.cipher_version ?? 'missing'}`,
    });

    const plain = await refuses(() => openDatabaseAsync(cipherFile));
    results.push({
      name: 'Unreadable without the key',
      passed: plain,
      detail: plain ? 'Plain SQLite could not read it.' : 'Read without a key.',
    });

    const wrong = await refuses(async () => {
      const other = await openDatabaseAsync(cipherFile);
      await other.execAsync(`PRAGMA key = "x'${'0'.repeat(64)}'"`);
      return other;
    });
    results.push({
      name: 'Wrong key refused',
      passed: wrong,
      detail: wrong
        ? 'Another key could not read it.'
        : 'Read with a wrong key.',
    });

    const again = await localDatabase(cipherFile, schema, encryption)();
    const kept = await again.getFirstAsync<{ marker: string }>(
      'SELECT marker FROM probe',
    );
    await again.closeAsync();
    results.push({
      name: 'Reopens with its key',
      passed: kept?.marker === marker,
      detail: kept ? 'The marker row came back.' : 'The marker row is missing.',
    });
  } catch (error) {
    results.push({
      name: 'SQLCipher at runtime',
      passed: false,
      detail: failure(error),
    });
  } finally {
    await removeCipherProbe().catch(() => undefined);
  }
  return results;
}

// A plain file like the saved directions. Each run adds a row, so a count
// that grows across force-stops shows the file survives a restart.
export async function probePublicRestart(): Promise<ProbeResult> {
  const name = 'Public SQLite across restarts';
  try {
    const database = await openDatabaseAsync(publicFile);
    try {
      await database.execAsync(
        'CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY, at TEXT NOT NULL)',
      );
      const last = await database.getFirstAsync<{ at: string }>(
        'SELECT at FROM runs ORDER BY id DESC LIMIT 1',
      );
      await database.runAsync(
        'INSERT INTO runs (at) VALUES (?)',
        new Date().toISOString(),
      );
      const total = await database.getFirstAsync<{ runs: number }>(
        'SELECT count(*) AS runs FROM runs',
      );
      return {
        name,
        passed: true,
        detail: `Run ${total?.runs ?? '?'}; previous run ${last?.at ?? 'none'}.`,
      };
    } finally {
      await database.closeAsync();
    }
  } catch (error) {
    return { name, passed: false, detail: failure(error) };
  }
}

// Sessions from real sign-in providers can exceed the 2 KB some keychains
// accept. Each size is written and read back; the middle one is kept so the
// next launch can check that it survived.
export async function probeLargeSession(): Promise<ProbeResult[]> {
  const results: ProbeResult[] = [];
  const expected = syntheticValue('session', persistedSessionSize);
  try {
    const kept = await getItemAsync(sessionEntry, secureOptions);
    results.push({
      name: 'Large session after restart',
      passed: kept === null || kept === expected,
      detail:
        kept === null
          ? 'Nothing kept yet; run again after a restart.'
          : kept === expected
            ? `${kept.length} characters came back whole.`
            : `Changed value of ${kept.length} characters.`,
    });
  } catch (error) {
    results.push({
      name: 'Large session after restart',
      passed: false,
      detail: failure(error),
    });
  }

  for (const size of sessionSizes) {
    const name = `Session of ${size / 1_024} KB`;
    const value = syntheticValue('session', size);
    try {
      await setItemAsync(sessionEntry, value, secureOptions);
      const read = await getItemAsync(sessionEntry, secureOptions);
      results.push({
        name,
        passed: read === value,
        detail: read === value ? 'Read back whole.' : 'Read back changed.',
      });
    } catch (error) {
      results.push({ name, passed: false, detail: failure(error) });
    }
  }
  await setItemAsync(sessionEntry, expected, secureOptions).catch(
    () => undefined,
  );
  return results;
}

export async function probeInterruptedWrite(): Promise<ProbeResult> {
  try {
    return checkWrite(await getItemAsync(writeEntry, secureOptions));
  } catch (error) {
    return {
      name: 'Interrupted SecureStore write',
      passed: false,
      detail: failure(error),
    };
  }
}

// Rewrites one entry as fast as it can, for the tester to force-stop the app
// part way. The next launch's check reads what was left.
export async function runWriteLoop(
  shouldStop: () => boolean,
  onWrite: (count: number) => void,
) {
  for (let count = 1; !shouldStop(); count += 1) {
    await setItemAsync(writeEntry, writeValue(count), secureOptions);
    onWrite(count);
  }
}

export async function runProbes(): Promise<ProbeResult[]> {
  return [
    ...(await probeSqlCipher()),
    await probePublicRestart(),
    ...(await probeLargeSession()),
    await probeInterruptedWrite(),
  ];
}

export async function removeProbeData() {
  await removeCipherProbe();
  await deleteDatabaseAsync(publicFile).catch(() => undefined);
  await deleteItemAsync(sessionEntry, secureOptions);
  await deleteItemAsync(writeEntry, secureOptions);
}
