import { defineConfig, devices } from '@playwright/test';
import { hostedSuiteConfig } from '../../packages/bridge/testing/hall';
import { GPU_LAUNCH_ARGS } from '../../packages/bridge/testing/shots';

/**
 * Pied Type (robots-classic), two projects:
 *
 *  - standalone: the zero-build page served by scripts/serve.mjs on port 5295 (reused when it is
 *    already running). Run from the repository root:
 *    `node_modules/.bin/playwright test -c games/robots-classic/playwright.config.ts --project=standalone`
 *  - hall: the same game inside the Hall (e2e/hall.spec.ts). Skipped unless ROBOTS_CLASSIC_HALL is
 *    set, because the game is not in the Hall's catalog until the director adds it; the Hall's dev
 *    server (port 5316, or HALL_PORT) is only started when the flag is set.
 *
 * One worker: the machine running these suites is often busy with other work.
 */
const STANDALONE_PORT = 5295;
const withHall = Boolean(process.env.ROBOTS_CLASSIC_HALL);
process.env.HALL_PORT ??= '5316';
const hall = hostedSuiteConfig();

const chromium = {
  ...devices['Desktop Chrome'],
  viewport: { width: 1280, height: 720 },
  // The forme is WebGL 2; on Windows the ANGLE/D3D11 flags give it the machine's GPU.
  launchOptions: { args: GPU_LAUNCH_ARGS },
};

export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results',
  timeout: 90_000,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    {
      name: 'standalone',
      testIgnore: ['**/hall.spec.ts'],
      use: { ...chromium, baseURL: `http://localhost:${STANDALONE_PORT}/` },
    },
    {
      name: 'hall',
      testMatch: ['**/hall.spec.ts'],
      use: { ...chromium, baseURL: hall.baseURL },
    },
  ],
  webServer: [
    {
      // Playwright starts it in this folder, whatever folder the run was started from.
      command: `node scripts/serve.mjs ${STANDALONE_PORT}`,
      url: `http://localhost:${STANDALONE_PORT}/`,
      reuseExistingServer: true,
      timeout: 30_000,
    },
    ...(withHall ? [hall.webServer] : []),
  ],
});
