import { defineProject } from 'vitest/config';

export default defineProject({
  test: { name: 'phantasia', include: ['src/**/*.test.ts'], environment: 'node' },
});
