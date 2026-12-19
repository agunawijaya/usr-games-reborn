import { defineConfig, devices } from '@playwright/test';
import { GPU_LAUNCH_ARGS } from '../../packages/bridge/testing/shots';

/**
 * Matches the `--port` in this game's dev script; the server is reused if already running.
 * `RW_PORT` points a run at a capture server instead (see vite.config.ts, `RW_CAPTURE`).
 */
const DEV_PORT = Number(process.env.RW_PORT ?? 5302);

/**
 * Phantasia style preview: a smoke test for the preview hooks and the capture run that writes the
 * review frames and the recording. One worker: the recording is frame-stepped and slow on a CPU
 * renderer, and the laptop runs one heavy job at a time.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results',
  timeout: 1_200_000,
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${DEV_PORT}`,
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    launchOptions: { args: GPU_LAUNCH_ARGS },
  },
  webServer: {
    command: 'pnpm --filter @usr-games/game-phantasia dev',
    url: `http://localhost:${DEV_PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
