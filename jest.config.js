const moduleNameMapper = {
  '^@/(.*)$': '<rootDir>/src/$1',
  '^@contracts/(.*)$': '<rootDir>/supabase/functions/_shared/contracts/$1',
};

module.exports = {
  testTimeout: 60_000,
  projects: [
    {
      displayName: 'native',
      preset: 'jest-expo',
      testMatch: [
        '<rootDir>/src/**/*.test.ts?(x)',
        '<rootDir>/tests/**/*.test.ts?(x)',
      ],
      testPathIgnorePatterns: ['/node_modules/', '\\.web\\.test\\.tsx?$'],
      moduleNameMapper,
    },
    {
      // What react-native-web puts on the page, rendered into jsdom.
      displayName: 'web',
      preset: 'jest-expo/web',
      testMatch: ['<rootDir>/src/**/*.web.test.ts?(x)'],
      moduleNameMapper,
    },
  ],
};
