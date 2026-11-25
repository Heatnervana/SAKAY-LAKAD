module.exports = {
  preset: 'jest-expo',
  testTimeout: 60_000,
  testMatch: [
    '<rootDir>/src/**/*.test.ts?(x)',
    '<rootDir>/tests/**/*.test.ts?(x)',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@contracts/(.*)$': '<rootDir>/supabase/functions/_shared/contracts/$1',
  },
};
