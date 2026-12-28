import {
  deleteDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from 'expo-sqlite';

export const databaseKeyPattern = /^[0-9a-f]{64}$/;

export type Encryption = {
  // Returns null where no key store exists (the web preview).
  key: () => Promise<string | null>;
  // The unencrypted file used without a key, and by builds before encryption.
  plainName: string;
};

// One lazily opened connection per database file. A failed open is forgotten
// so the next call can try again.
export function localDatabase(
  name: string,
  schema: string,
  encryption?: Encryption,
) {
  let connection: Promise<SQLiteDatabase> | undefined;

  async function open() {
    const key = encryption ? await encryption.key() : null;
    if (key !== null && !databaseKeyPattern.test(key))
      throw new Error('The database key is malformed.');
    if (encryption && key !== null)
      await encryptPlainFile(encryption.plainName, name, key);

    const fileName = encryption && key === null ? encryption.plainName : name;
    const database = await openDatabaseAsync(fileName);
    try {
      if (key !== null) await unlock(database, key);
      await database.execAsync(schema);
      return database;
    } catch (error) {
      await database.closeAsync().catch(() => undefined);
      throw error;
    }
  }

  return () => {
    connection ??= open().catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
    return connection;
  };
}

// The key must be the connection's first statement. A key alone proves
// nothing, so check that SQLCipher answers and that the key opens the file.
async function unlock(database: SQLiteDatabase, key: string) {
  await database.execAsync(`PRAGMA key = "x'${key}'"`);
  const cipher = await database.getFirstAsync<{ cipher_version?: string }>(
    'PRAGMA cipher_version',
  );
  if (!cipher?.cipher_version) throw new Error('SQLCipher is not available.');
  await database.getFirstAsync('SELECT count(*) FROM sqlite_master');
}

async function tableCount(database: SQLiteDatabase) {
  const row = await database.getFirstAsync<{ tables: number }>(
    "SELECT count(*) AS tables FROM sqlite_master WHERE type = 'table'",
  );
  return row?.tables ?? 0;
}

// Copy an older plain file into the encrypted one, then delete it. The plain
// file stays until the copy opens with the key, and while it exists the
// encrypted file is only ever a copy of it, so an interrupted run starts over.
async function encryptPlainFile(plainName: string, name: string, key: string) {
  const plain = await openDatabaseAsync(plainName);
  let copied = false;
  try {
    if ((await tableCount(plain)) > 0) {
      await deleteDatabaseAsync(name).catch(() => undefined);
      const target = plain.databasePath.replace(/[^/\\]*$/, name);
      await plain.runAsync(
        'ATTACH DATABASE ? AS encrypted KEY ?',
        target,
        `x'${key}'`,
      );
      try {
        await plain.getFirstAsync("SELECT sqlcipher_export('encrypted')");
      } finally {
        await plain.execAsync('DETACH DATABASE encrypted');
      }
      copied = true;
    }
  } finally {
    await plain.closeAsync();
  }

  if (copied) {
    const check = await openDatabaseAsync(name);
    try {
      await unlock(check, key);
      if ((await tableCount(check)) === 0)
        throw new Error('The encrypted copy is empty.');
    } finally {
      await check.closeAsync();
    }
  }
  await deleteDatabaseAsync(plainName);
}
