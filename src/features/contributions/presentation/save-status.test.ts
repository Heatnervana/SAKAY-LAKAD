import { nextSaveStatus, type SaveStatus } from './save-status';

const saved: SaveStatus = { status: 'saved', at: '2026-11-27T01:00:00.000Z' };

test('a save in progress replaces the last saved time, then reports the new one', () => {
  expect(nextSaveStatus(saved, { status: 'saving' })).toEqual({
    status: 'saving',
  });
  expect(
    nextSaveStatus(
      { status: 'saving' },
      {
        status: 'saved',
        result: { status: 'saved', updatedAt: '2026-11-27T02:00:00.000Z' },
      },
    ),
  ).toEqual({ status: 'saved', at: '2026-11-27T02:00:00.000Z' });
});

test('a failed save is reported and stays in view while the next attempt runs', () => {
  const failed = nextSaveStatus({ status: 'saving' }, { status: 'failed' });
  expect(failed).toEqual({ status: 'failed' });
  expect(nextSaveStatus(failed, { status: 'saving' })).toEqual(failed);
  expect(
    nextSaveStatus(failed, {
      status: 'saved',
      result: { status: 'saved', updatedAt: saved.at },
    }),
  ).toEqual(saved);
});

test('a save that finds no draft means it was discarded, and that stays in view', () => {
  const gone = nextSaveStatus(
    { status: 'saving' },
    { status: 'saved', result: { status: 'missing' } },
  );
  expect(gone).toEqual({ status: 'gone' });
  expect(nextSaveStatus(gone, { status: 'saving' })).toEqual(gone);
});
