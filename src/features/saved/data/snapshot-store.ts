import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import {
  routeSnapshotSchema,
  type RouteSnapshot,
} from '@contracts/route-snapshot';

const maxRoutes = 100;
const maxSnapshotBytes = 64 * 1024;

export type SavedRoute =
  | {
      state: 'ready';
      id: string;
      route: RouteSnapshot;
      savedAt: string;
      bytes: number;
    }
  | { state: 'damaged'; id: string };

type Row = { id: string; payload: string; savedAt: string; bytes: number };
const columns =
  'id, payload, saved_at AS savedAt, length(CAST(payload AS BLOB)) AS bytes';

let connection: Promise<SQLiteDatabase> | undefined;

async function openStore() {
  const database = await openDatabaseAsync('sakay-lakad-demo-routes.db');
  try {
    await database.execAsync(`CREATE TABLE IF NOT EXISTS saved_routes_v1 (
      id TEXT PRIMARY KEY NOT NULL,
      payload TEXT NOT NULL CHECK (length(CAST(payload AS BLOB)) <= ${maxSnapshotBytes}),
      saved_at TEXT NOT NULL
    )`);
    return database;
  } catch (error) {
    await database.closeAsync().catch(() => undefined);
    throw error;
  }
}

function getStore() {
  connection ??= openStore().catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

function decode(row: Row): SavedRoute {
  try {
    const result = routeSnapshotSchema.safeParse(JSON.parse(row.payload));
    if (
      result.success &&
      result.data.id === row.id &&
      Number.isFinite(Date.parse(row.savedAt))
    ) {
      return {
        state: 'ready',
        id: row.id,
        route: result.data,
        savedAt: row.savedAt,
        bytes: row.bytes,
      };
    }
  } catch {
    // Keep the failed record visible so the guest can explicitly remove it.
  }
  return { state: 'damaged', id: row.id };
}

export async function saveRoute(input: RouteSnapshot) {
  const route = routeSnapshotSchema.parse(input);
  const database = await getStore();
  // Keep capacity enforcement and replacement in the same SQLite statement.
  const { changes } = await database.runAsync(
    `INSERT INTO saved_routes_v1 (id, payload, saved_at)
     SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM saved_routes_v1 WHERE id = ?)
       OR (SELECT COUNT(*) FROM saved_routes_v1) < ?
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, saved_at = excluded.saved_at`,
    route.id,
    JSON.stringify(route),
    new Date().toISOString(),
    route.id,
    maxRoutes,
  );
  return changes === 1 ? 'saved' : 'full';
}

export async function listSavedRoutes() {
  const database = await getStore();
  const rows = await database.getAllAsync<Row>(
    `SELECT ${columns} FROM saved_routes_v1 ORDER BY saved_at DESC, id`,
  );
  return rows.map(decode);
}

export async function readSavedRoute(id: string) {
  const database = await getStore();
  const row = await database.getFirstAsync<Row>(
    `SELECT ${columns} FROM saved_routes_v1 WHERE id = ?`,
    id,
  );
  return row ? decode(row) : null;
}

export async function removeSavedRoute(id: string) {
  const database = await getStore();
  await database.runAsync('DELETE FROM saved_routes_v1 WHERE id = ?', id);
}
