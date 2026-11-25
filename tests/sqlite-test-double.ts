import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

// Run production SQL against SQLite in Jest. Expo's native bridge still needs device verification.
export const sqlite = new DatabaseSync(':memory:');

export async function openDatabaseAsync() {
  return {
    execAsync: async (source: string) => sqlite.exec(source),
    runAsync: async (source: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(source).run(...params),
    getFirstAsync: async (source: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(source).get(...params),
    getAllAsync: async (source: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(source).all(...params),
    closeAsync: async () => sqlite.close(),
  };
}
