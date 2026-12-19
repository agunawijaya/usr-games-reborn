import { defineConfig, devices } from '@playwright/test';
import { GPU_LAUNCH_ARGS } from '../../packages/bridge/testing/shots';

/** Matches the `--port` in this game's dev script; the server is reused if already running. */
const DEV_PORT = 5300;

/**
 * Underfold's browser tests on the workbench: the functional journey suite (`@e2e`) and the
 * capture runs that write the owner's review frames and recordings (`@c4`, `@life`, `@polish` and
 * the earlier phases' tags). One worker, because the recordings are frame-stepped and slow on a
 * laptop GPU.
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
