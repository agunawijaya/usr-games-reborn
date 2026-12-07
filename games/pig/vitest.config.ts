import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'pig',
    include: ['src/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120_000,
  },
});
