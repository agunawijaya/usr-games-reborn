import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Half the cores: starting a worker per core at once timed out on the laptop (C2), and the
    // crew's rule is one heavy job at a time with room left for everything else.
    maxWorkers: '50%',
    projects: [
      'packages/kit',
      'packages/bridge',
      'packages/words',
      'apps/hall',
      'scripts',
      // Native games join automatically once they ship a vitest config.
      'games/*/vitest.config.ts',
    ],
  },
});
