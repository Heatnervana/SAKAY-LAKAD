import type { SaveEvent } from '../domain/autosave';

export type SaveStatus =
  | { status: 'saved'; at: string }
  | { status: 'saving' }
  | { status: 'failed' }
  | { status: 'gone' };

type Outcome = { status: 'saved'; updatedAt: string } | { status: 'missing' };

// What the editor shows after a save event. A failure stays in view while the
// next attempt runs, so the message does not flicker with every keystroke.
export function nextSaveStatus(
  current: SaveStatus,
  event: SaveEvent<Outcome>,
): SaveStatus {
  if (event.status === 'saving')
    return current.status === 'saved' ? { status: 'saving' } : current;
  if (event.status === 'failed') return { status: 'failed' };
  return event.result.status === 'saved'
    ? { status: 'saved', at: event.result.updatedAt }
    : { status: 'gone' };
}
