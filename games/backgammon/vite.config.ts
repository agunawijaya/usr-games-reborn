import { defineConfig } from 'vite';

/**
 * Homeward's own workbench on port 5288: `dev/` stages scenes (hero frames, screens) with the
 * real renderer, outside the Hall. The Hall bundles the game from `src/index.ts` instead.
 */
export default defineConfig({
  root: 'dev',
  server: { port: 5288, strictPort: true, fs: { allow: ['../../..'] } },
});
