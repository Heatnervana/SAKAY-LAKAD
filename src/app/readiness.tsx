import NotFound from './+not-found';

// Native readiness probes (roadmap I00) for development builds. Production
// bundles leave this file out (see metro.config.js), so release builds have no
// such address. A dev server asked for a non-development bundle still folds
// __DEV__ to false and drops the require, showing the not-found page.
const Readiness: () => React.ReactNode = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('../../tests/native/readiness').default
  : NotFound;

export default Readiness;
