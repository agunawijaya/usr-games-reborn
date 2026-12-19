import { defineConfig } from 'vite';

/**
 * The workbench runs on its own on port 5302: `dev/` mounts the game and the frames page.
 * `RW_CAPTURE=1` starts a capture server instead: no hot reload, so a long frame-stepped capture
 * is never reloaded under its feet when someone saves a file.
 */
const capture = process.env.RW_CAPTURE === '1';

export default defineConfig({
  root: 'dev',
  server: {
    port: capture ? 5312 : 5302,
    strictPort: true,
    fs: { allow: ['../../..'] },
    hmr: capture ? false : undefined,
    // The repository lives on a Windows drive under WSL, where file events do not reach Vite.
    watch: { usePolling: true, interval: capture ? 60_000 : 400 },
  },
});
