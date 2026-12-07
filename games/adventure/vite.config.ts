import { defineConfig } from 'vite';

/**
 * The style preview runs on its own on port 5300: `dev/` mounts the pop-up book. The full build
 * will add `src/index.ts` for the Hall; this preview has no Hall entry yet.
 */
export default defineConfig({
  root: 'dev',
  server: {
    port: 5300,
    strictPort: true,
    fs: { allow: ['../../..'] },
    // The repository lives on a Windows drive under WSL, where file events do not reach Vite.
    watch: { usePolling: true, interval: 400 },
  },
});
