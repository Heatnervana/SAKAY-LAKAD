import { createAutosaver } from './autosave';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

function harness() {
  const writes: { value: string; done: ReturnType<typeof deferred> }[] = [];
  const events: string[] = [];
  const saver = createAutosaver(
    async (value: string) => {
      const done = deferred();
      writes.push({ value, done });
      await done.promise;
      return `stored ${value}`;
    },
    (event) =>
      events.push(
        event.status === 'saved' ? `saved: ${event.result}` : event.status,
      ),
  );
  return { writes, events, saver };
}

test('writes run one at a time and edits made meanwhile collapse into the latest', async () => {
  const { writes, events, saver } = harness();
  saver.push('a');
  saver.push('ab');
  saver.push('abc');
  await settle();
  expect(writes.map((write) => write.value)).toEqual(['a']);

  writes[0].done.resolve();
  await settle();
  expect(writes.map((write) => write.value)).toEqual(['a', 'abc']);
  // The first write is not the latest text, so it is not reported as saved.
  expect(events).toEqual(['saving', 'saving']);

  writes[1].done.resolve();
  await settle();
  expect(events).toEqual(['saving', 'saving', 'saved: stored abc']);
});

test('a failed write is reported, and retry sends the same value again', async () => {
  const { writes, events, saver } = harness();
  saver.push('draft');
  await settle();
  writes[0].done.reject(new Error('disk full'));
  await settle();
  expect(events).toEqual(['saving', 'failed']);

  saver.retry();
  await settle();
  expect(writes.map((write) => write.value)).toEqual(['draft', 'draft']);
  writes[1].done.resolve();
  await settle();
  expect(events).toEqual(['saving', 'failed', 'saving', 'saved: stored draft']);

  // Nothing is left to retry after a successful save.
  saver.retry();
  await settle();
  expect(writes).toHaveLength(2);
});

test('an edit made after a failure replaces the failed value', async () => {
  const { writes, events, saver } = harness();
  saver.push('old');
  await settle();
  writes[0].done.reject(new Error('disk full'));
  await settle();
  saver.push('new');
  await settle();
  writes[1].done.resolve();
  await settle();
  expect(writes.map((write) => write.value)).toEqual(['old', 'new']);
  expect(events).toEqual(['saving', 'failed', 'saving', 'saved: stored new']);
  saver.retry();
  await settle();
  expect(writes).toHaveLength(2);
});

test('a failure is not reported while a newer edit is waiting to be written', async () => {
  const { writes, events, saver } = harness();
  saver.push('first');
  await settle();
  saver.push('second');
  writes[0].done.reject(new Error('busy'));
  await settle();
  writes[1].done.resolve();
  await settle();
  expect(events).toEqual(['saving', 'saving', 'saved: stored second']);
});
