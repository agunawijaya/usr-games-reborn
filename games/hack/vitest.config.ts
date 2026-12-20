import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'hack',
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
