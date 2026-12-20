import { defineConfig, devices } from '@playwright/test';

/**
 * Deepwick's browser runs on its own workbench (port 5301), started if it is not running. One
 * worker and generous timeouts: the 3D world draws in software on machines without a GPU, and
 * other sessions share the machine. The hero frames run only with `--grep @hero`.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results',
  timeout: 180_000,
  expect: { timeout: 30_000 },
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:5301',
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist'] },
  },
  webServer: {
    command: 'corepack pnpm --filter @usr-games/game-hack dev',
    url: 'http://localhost:5301',
    reuseExistingServer: true,
    timeout: 90_000,
  },
});
