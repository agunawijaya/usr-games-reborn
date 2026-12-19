import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'adventure',
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
    environment: 'node',
    // A do-nothing canvas, so rooms can be built and measured without a browser.
    setupFiles: ['src/test/paper-canvas.ts'],
  },
});
