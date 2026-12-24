import { defineConfig, devices } from '@playwright/test';
import { hostedSuiteConfig } from '../../packages/bridge/testing/hall';
import { GPU_LAUNCH_ARGS } from '../../packages/bridge/testing/shots';

/**
 * Broadside (sail) inside the Hall. Run with `pnpm exec playwright test -c games/sail`; set
 * `HALL_PORT` when the Hall's usual port is taken. One worker: its scene is drawn in WebGL, and
 * the machine running these suites is often busy with other work.
 *
 * The Midshipman's School specs (e2e/school) open the game's own page, which the Hall's dev server
 * also serves at /play/sail/; `gamePath` tells their helpers where, so the same specs run here and
 * on the game's own server (e2e/school/local.config.ts).
 */
const { baseURL, webServer } = hostedSuiteConfig();

// `SHOTS=1` runs only the documentation screenshots.
const shots = Boolean(process.env.SHOTS);

export default defineConfig({
  testDir: './e2e',
  testMatch: shots ? '**/shots.spec.ts' : '**/*.spec.ts',
  testIgnore: shots ? [] : ['**/shots.spec.ts'],
  outputDir: 'test-results',
  metadata: { gamePath: '/play/sail' },
  timeout: 120_000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    viewport: { width: 1280, height: 720 },
    trace: 'retain-on-failure',
    // Headless Chromium draws WebGL in software unless pointed at the GPU; on a machine without
    // one the flags change nothing.
    launchOptions: { args: GPU_LAUNCH_ARGS },
  },
  webServer,
});
