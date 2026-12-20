import { defineConfig } from 'vite';

/**
 * Deepwick's workbench on port 5301: `dev/` stages single moments with the real renderer for the
 * hero frames, and later mounts the whole game with a stand-in for the Hall's context. The Hall
 * bundles the game from `src/index.ts` instead.
 */
export default defineConfig({
  root: 'dev',
  server: {
    port: 5301,
    strictPort: true,
    fs: { allow: ['../../..'] },
    // The repository lives on a Windows drive under WSL, where file events do not arrive.
    watch: { usePolling: true, interval: 400 },
  },
});
