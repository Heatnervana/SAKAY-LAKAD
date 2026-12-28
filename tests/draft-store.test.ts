import {
  createDraft,
  discardDraft,
  listDrafts,
  readDraft,
  saveDraft,
} from '@/features/contributions/data/draft-store';
import {
  emptyDraft,
  patchPlace,
} from '@/features/contributions/domain/listing-draft';

import { sqlite } from './sqlite-test-double';

jest.mock('expo-sqlite', () => jest.requireActual('./sqlite-test-double'));
// node:sqlite has no SQLCipher, so these tests use the plain file.
jest.mock('@/platform/database-key', () => ({
  databaseKey: async () => null,
}));

const at = (minute: number) => new Date(Date.UTC(2026, 10, 27, 3, minute));

afterEach(async () => {
  for (const item of await listDrafts()) await discardDraft(item.id);
});

test('a draft is created, read back, saved again and listed newest first', async () => {
  const first = emptyDraft('draft-first');
  const second = emptyDraft('draft-second');
  expect(await createDraft(first, at(1))).toBe('created');
  expect(await createDraft(second, at(2))).toBe('created');
  expect(await readDraft('draft-first')).toEqual({
    state: 'ready',
    id: 'draft-first',
    draft: first,
    updatedAt: '2026-11-27T03:01:00.000Z',
  });
  expect((await listDrafts()).map((item) => item.id)).toEqual([
    'draft-second',
    'draft-first',
  ]);

  const renamed = patchPlace(first, { name: 'Demo Bakery' });
  expect(await saveDraft(renamed, at(3))).toEqual({
    status: 'saved',
    updatedAt: '2026-11-27T03:03:00.000Z',
  });
  expect(await readDraft('draft-first')).toMatchObject({
    draft: renamed,
    updatedAt: '2026-11-27T03:03:00.000Z',
  });
  expect((await listDrafts()).map((item) => item.id)).toEqual([
    'draft-first',
    'draft-second',
  ]);
  expect(await readDraft('draft-unknown')).toBeNull();
});

test('a late save cannot bring a discarded draft back', async () => {
  const draft = emptyDraft('draft-gone');
  await createDraft(draft, at(1));
  await discardDraft(draft.id);
  expect(await saveDraft(patchPlace(draft, { name: 'Late' }), at(2))).toEqual({
    status: 'missing',
  });
  expect(await readDraft(draft.id)).toBeNull();
  expect(await listDrafts()).toEqual([]);
});

test('a failed or invalid save keeps the last saved version', async () => {
  const draft = patchPlace(emptyDraft('draft-kept'), { name: 'Demo Bakery' });
  await createDraft(draft, at(1));
  const saved = await readDraft(draft.id);

  await expect(
    saveDraft(patchPlace(draft, { name: 'x'.repeat(161) }), at(2)),
  ).rejects.toThrow();
  sqlite.exec(`CREATE TRIGGER reject_draft_update BEFORE UPDATE ON listing_drafts_v1
    BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END`);
  try {
    await expect(
      saveDraft(patchPlace(draft, { name: 'Not committed' }), at(3)),
    ).rejects.toThrow('simulated write failure');
  } finally {
    sqlite.exec('DROP TRIGGER reject_draft_update');
  }
  expect(await readDraft(draft.id)).toEqual(saved);
});

test('capacity keeps all 50 drafts, refuses the 51st and frees room on discard', async () => {
  for (let index = 0; index < 50; index += 1)
    expect(await createDraft(emptyDraft(`draft-${index}`), at(index))).toBe(
      'created',
    );
  expect(await createDraft(emptyDraft('draft-extra'), at(59))).toBe('full');
  expect(await listDrafts()).toHaveLength(50);
  // A full store still saves edits to the drafts it holds.
  expect(
    await saveDraft(patchPlace(emptyDraft('draft-0'), { name: 'Edited' })),
  ).toMatchObject({ status: 'saved' });
  await discardDraft('draft-1');
  expect(await createDraft(emptyDraft('draft-extra'), at(59))).toBe('created');
});

test('an unreadable row stays visible as damaged until it is discarded', async () => {
  await createDraft(emptyDraft('draft-damaged'), at(1));
  await createDraft(emptyDraft('draft-renamed'), at(2));
  sqlite
    .prepare('UPDATE listing_drafts_v1 SET payload = ? WHERE id = ?')
    .run('not JSON', 'draft-damaged');
  sqlite
    .prepare('UPDATE listing_drafts_v1 SET payload = ? WHERE id = ?')
    .run(JSON.stringify(emptyDraft('draft-other')), 'draft-renamed');
  expect(await listDrafts()).toEqual([
    { state: 'damaged', id: 'draft-renamed' },
    { state: 'damaged', id: 'draft-damaged' },
  ]);
  expect(await readDraft('draft-damaged')).toEqual({
    state: 'damaged',
    id: 'draft-damaged',
  });
  await discardDraft('draft-damaged');
  expect(await readDraft('draft-damaged')).toBeNull();
});
