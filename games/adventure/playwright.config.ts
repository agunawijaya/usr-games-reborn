import { defineConfig, devices } from '@playwright/test';
import { GPU_LAUNCH_ARGS } from '../../packages/bridge/testing/shots';

/** Matches the `--port` in this game's dev script; the server is reused if already running. */
const DEV_PORT = 5300;

/**
 * Colossal Cave style preview: a smoke test for the preview hooks and the capture run that
 * writes the review frames and the recording. One worker, because the recording is frame-stepped
 * and slow on a CPU renderer.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results',
  timeout: 900_000,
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
    command: 'pnpm --filter @usr-games/game-adventure dev',
    url: `http://localhost:${DEV_PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
