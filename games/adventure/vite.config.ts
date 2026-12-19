import { defineConfig } from 'vite';

/**
 * The workbench on port 5300: `dev/play.html` mounts the game through a stand-in for the Hall,
 * `dev/attract.html` shows the attract book and the poster, and the older preview and atelier
 * pages stay for the art. The Hall itself loads `src/index.ts`.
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
