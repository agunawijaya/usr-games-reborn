import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'backgammon',
    include: ['src/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120_000,
  },
});
