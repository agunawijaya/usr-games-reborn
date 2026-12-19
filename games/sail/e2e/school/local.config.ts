import { defineConfig, devices } from '@playwright/test';
import { GPU_LAUNCH_ARGS } from '../../../../packages/bridge/testing/shots';

/**
 * Broadside's Midshipman's School, tested standalone (no Hall): the zero-build app is served by
 * `node app/scripts/serve.mjs 5303`, reused when one is already listening. One worker, since the
 * scene is drawn in WebGL. Run from the repo root:
 *   node_modules/.bin/playwright test -c games/sail/e2e/school/local.config.ts
 */
const use = {
  ...devices['Desktop Chrome'],
  baseURL: 'http://localhost:5303/',
  trace: 'retain-on-failure' as const,
  actionTimeout: 6_000,
  launchOptions: { args: GPU_LAUNCH_ARGS },
};

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/school',
  timeout: 90_000,
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  webServer: {
    command: 'node app/scripts/serve.mjs 5303',
    cwd: '../../app',
    url: 'http://localhost:5303/',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'hd', use: { ...use, viewport: { width: 1280, height: 720 } } },
    { name: 'fhd', use: { ...use, viewport: { width: 1920, height: 1080 } } },
  ],
});
