import { databaseKey } from '@/platform/database-key';
import { localDatabase } from '@/platform/local-database';

import { listingDraftSchema, type ListingDraft } from '../domain/listing-draft';

const maxDrafts = 50;
const maxDraftBytes = 256 * 1024;

export type StoredDraft =
  | { state: 'ready'; id: string; draft: ListingDraft; updatedAt: string }
  | { state: 'damaged'; id: string };

type Row = { id: string; payload: string; updatedAt: string };
const columns = 'id, payload, updated_at AS updatedAt';

// Drafts are private work, so they stay out of the saved-routes file. On a
// device they are encrypted with SQLCipher; drafts from older builds move over
// on first open. They are not tied to an account yet: that needs sign-in.
const fileName = 'sakay-lakad-demo-drafts-private.db';
const getStore = localDatabase(
  fileName,
  `CREATE TABLE IF NOT EXISTS listing_drafts_v1 (
    id TEXT PRIMARY KEY NOT NULL,
    payload TEXT NOT NULL CHECK (length(CAST(payload AS BLOB)) <= ${maxDraftBytes}),
    updated_at TEXT NOT NULL
  )`,
  {
    key: () => databaseKey(fileName),
    plainName: 'sakay-lakad-demo-drafts.db',
  },
);

function decode(row: Row): StoredDraft {
  try {
    const result = listingDraftSchema.safeParse(JSON.parse(row.payload));
    if (
      result.success &&
      result.data.id === row.id &&
      Number.isFinite(Date.parse(row.updatedAt))
    ) {
      return {
        state: 'ready',
        id: row.id,
        draft: result.data,
        updatedAt: row.updatedAt,
      };
    }
  } catch {
    // Keep the failed record visible so it can be discarded on purpose.
  }
  return { state: 'damaged', id: row.id };
}

export async function createDraft(input: ListingDraft, now = new Date()) {
  const draft = listingDraftSchema.parse(input);
  const database = await getStore();
  // Check capacity and insert in one statement. Nothing is ever evicted.
  const { changes } = await database.runAsync(
    `INSERT INTO listing_drafts_v1 (id, payload, updated_at)
     SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM listing_drafts_v1) < ?`,
    draft.id,
    JSON.stringify(draft),
    now.toISOString(),
    maxDrafts,
  );
  return changes === 1 ? 'created' : 'full';
}

// Updates only. A save that arrives after a discard must not recreate the row.
export async function saveDraft(input: ListingDraft, now = new Date()) {
  const draft = listingDraftSchema.parse(input);
  const database = await getStore();
  const updatedAt = now.toISOString();
  const { changes } = await database.runAsync(
    'UPDATE listing_drafts_v1 SET payload = ?, updated_at = ? WHERE id = ?',
    JSON.stringify(draft),
    updatedAt,
    draft.id,
  );
  return changes === 1
    ? ({ status: 'saved', updatedAt } as const)
    : ({ status: 'missing' } as const);
}

export async function listDrafts() {
  const database = await getStore();
  const rows = await database.getAllAsync<Row>(
    `SELECT ${columns} FROM listing_drafts_v1 ORDER BY updated_at DESC, id`,
  );
  return rows.map(decode);
}

export async function readDraft(id: string) {
  const database = await getStore();
  const row = await database.getFirstAsync<Row>(
    `SELECT ${columns} FROM listing_drafts_v1 WHERE id = ?`,
    id,
  );
  return row ? decode(row) : null;
}

export async function discardDraft(id: string) {
  const database = await getStore();
  await database.runAsync('DELETE FROM listing_drafts_v1 WHERE id = ?', id);
}
