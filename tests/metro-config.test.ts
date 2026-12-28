// metro.config.js reads NODE_ENV once, as Expo sets it before loading the file.
function blockListFor(mode: 'development' | 'production') {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = mode;
  try {
    let blockList: RegExp[] = [];
    jest.isolateModules(() => {
      blockList = [require('../metro.config').resolver.blockList].flat();
    });
    return blockList;
  } finally {
    process.env.NODE_ENV = previous;
  }
}

const blocked = (blockList: RegExp[], path: string) =>
  blockList.some((pattern) => pattern.test(path));

const route = ['src', 'app', 'readiness.tsx'];
const paths = [
  route.join('/'),
  ['C:', 'project', ...route].join('\\'),
  ['', 'home', 'project', ...route].join('/'),
];

test('production bundles leave the readiness route out', () => {
  const blockList = blockListFor('production');
  for (const path of paths) expect(blocked(blockList, path)).toBe(true);
  // Only that route: the screen it loads and other routes stay visible.
  expect(blocked(blockList, 'src/app/_layout.tsx')).toBe(false);
  expect(blocked(blockList, 'src/app/readiness-guide.tsx')).toBe(false);
  expect(blocked(blockList, 'tests/native/readiness.tsx')).toBe(false);
  // Expo's own entries are kept.
  expect(blockList.length).toBe(blockListFor('development').length + 1);
});

test('development bundles keep the readiness route', () => {
  const blockList = blockListFor('development');
  for (const path of paths) expect(blocked(blockList, path)).toBe(false);
});
