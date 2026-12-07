import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'quiz',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
