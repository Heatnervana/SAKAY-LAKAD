export type SaveEvent<Result> =
  | { status: 'saving' }
  | { status: 'saved'; result: Result }
  | { status: 'failed' };

// Runs one write at a time. Edits made during a write collapse into a single
// follow-up write of the latest value, and only that last write reports
// “saved”. A failed value is kept so it can be retried.
export function createAutosaver<Value, Result>(
  write: (value: Value) => Promise<Result>,
  report: (event: SaveEvent<Result>) => void,
) {
  let waiting: { value: Value } | null = null;
  let failed: { value: Value } | null = null;
  let running = false;

  async function drain() {
    running = true;
    while (waiting) {
      const { value } = waiting;
      waiting = null;
      failed = null;
      report({ status: 'saving' });
      try {
        const result = await write(value);
        if (!waiting) report({ status: 'saved', result });
      } catch {
        if (!waiting) {
          failed = { value };
          report({ status: 'failed' });
        }
      }
    }
    running = false;
  }

  function start(next: { value: Value }) {
    waiting = next;
    if (!running) void drain();
  }

  return {
    push: (value: Value) => start({ value }),
    retry: () => {
      if (failed && !waiting) start(failed);
    },
  };
}
