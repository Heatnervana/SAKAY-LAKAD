import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

import { localDatabase } from './local-database';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
  deleteDatabaseAsync: jest.fn(),
}));
const open = jest.mocked(openDatabaseAsync);
const remove = jest.mocked(deleteDatabaseAsync);

const key = 'ab'.repeat(32);
const schema = 'CREATE TABLE example (id TEXT)';

type Fake = {
  name: string;
  tables?: number;
  cipher?: string;
  execAsync?: (source: string) => Promise<void>;
};

// Every statement on every fake connection, in order, tagged with its file.
let log: string[] = [];

function fakeDatabase({ name, tables = 1, cipher = '4.6.1', execAsync }: Fake) {
  const database = {
    databasePath: `/data/files/SQLite/${name}`,
    execAsync: jest.fn(async (source: string) => {
      log.push(`${name}: ${source}`);
      await execAsync?.(source);
    }),
    runAsync: jest.fn(async (source: string, ...params: unknown[]) => {
      log.push(`${name}: ${source} ${JSON.stringify(params)}`);
    }),
    getFirstAsync: jest.fn(async (source: string) => {
      log.push(`${name}: ${source}`);
      if (source === 'PRAGMA cipher_version') return { cipher_version: cipher };
      if (source.includes('AS tables')) return { tables };
      return {};
    }),
    closeAsync: jest.fn(async () => {
      log.push(`${name}: close`);
    }),
  };
  open.mockResolvedValueOnce(database as never);
  return database;
}

beforeEach(() => {
  open.mockReset();
  remove.mockReset();
  remove.mockResolvedValue(undefined);
  log = [];
});

test('opens the named file once, applies its schema and reuses the connection', async () => {
  const database = fakeDatabase({ name: 'example.db' });
  const connect = localDatabase('example.db', schema);
  expect(open).not.toHaveBeenCalled();
  expect(await connect()).toBe(database);
  expect(await connect()).toBe(database);
  expect(open).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledWith('example.db');
  expect(database.execAsync).toHaveBeenCalledWith(schema);
});

test('a failed schema closes the database and the next call tries again', async () => {
  const broken = fakeDatabase({
    name: 'example.db',
    execAsync: async () => {
      throw new Error('schema failed');
    },
  });
  const connect = localDatabase('example.db', schema);
  await expect(connect()).rejects.toThrow('schema failed');
  expect(broken.closeAsync).toHaveBeenCalledTimes(1);

  const working = fakeDatabase({ name: 'example.db' });
  expect(await connect()).toBe(working);
  expect(open).toHaveBeenCalledTimes(2);
});

describe('with encryption', () => {
  const encryption = (value: string | null = key) => ({
    key: async () => value,
    plainName: 'plain.db',
  });

  test('sets the key first, checks SQLCipher, then applies the schema', async () => {
    fakeDatabase({ name: 'plain.db', tables: 0 });
    const database = fakeDatabase({ name: 'private.db' });
    const connect = localDatabase('private.db', schema, encryption());
    expect(await connect()).toBe(database);
    expect(remove).toHaveBeenCalledWith('plain.db');
    expect(log.filter((line) => line.startsWith('private.db'))).toEqual([
      `private.db: PRAGMA key = "x'${key}'"`,
      'private.db: PRAGMA cipher_version',
      'private.db: SELECT count(*) FROM sqlite_master',
      `private.db: ${schema}`,
    ]);
  });

  test('refuses to open when SQLCipher is not compiled in', async () => {
    fakeDatabase({ name: 'plain.db', tables: 0 });
    const database = fakeDatabase({ name: 'private.db', cipher: '' });
    const connect = localDatabase('private.db', schema, encryption());
    await expect(connect()).rejects.toThrow('SQLCipher is not available.');
    expect(database.execAsync).not.toHaveBeenCalledWith(schema);
    expect(database.closeAsync).toHaveBeenCalled();
  });

  test('refuses a malformed key before touching any file', async () => {
    const connect = localDatabase('private.db', schema, encryption('1; --'));
    await expect(connect()).rejects.toThrow('The database key is malformed.');
    expect(open).not.toHaveBeenCalled();
  });

  test('copies an older plain file into the encrypted file, then deletes it', async () => {
    fakeDatabase({ name: 'plain.db', tables: 1 });
    fakeDatabase({ name: 'private.db' });
    const database = fakeDatabase({ name: 'private.db' });
    const connect = localDatabase('private.db', schema, encryption());
    expect(await connect()).toBe(database);
    expect(log.filter((line) => line.startsWith('plain.db'))).toEqual([
      "plain.db: SELECT count(*) AS tables FROM sqlite_master WHERE type = 'table'",
      `plain.db: ATTACH DATABASE ? AS encrypted KEY ? ["/data/files/SQLite/private.db","x'${key}'"]`,
      "plain.db: SELECT sqlcipher_export('encrypted')",
      'plain.db: DETACH DATABASE encrypted',
      'plain.db: close',
    ]);
    // A leftover copy is cleared first; the plain file goes only after the
    // copy opened with the key.
    expect(remove.mock.calls).toEqual([['private.db'], ['plain.db']]);
    expect(log).toContain(`private.db: PRAGMA key = "x'${key}'"`);
  });

  test('keeps the plain file when deleting it fails, so the next open starts over', async () => {
    fakeDatabase({ name: 'plain.db', tables: 1 });
    fakeDatabase({ name: 'private.db' });
    remove.mockImplementation(async (name) => {
      if (name === 'plain.db') throw new Error('in use');
    });
    const connect = localDatabase('private.db', schema, encryption());
    await expect(connect()).rejects.toThrow('in use');
    expect(open).toHaveBeenCalledTimes(2);
  });

  test('without a key store it opens the plain file as before', async () => {
    const database = fakeDatabase({ name: 'plain.db' });
    const connect = localDatabase('private.db', schema, encryption(null));
    expect(await connect()).toBe(database);
    expect(open).toHaveBeenCalledWith('plain.db');
    expect(log.some((line) => line.includes('PRAGMA key'))).toBe(false);
    expect(remove).not.toHaveBeenCalled();
  });
});
