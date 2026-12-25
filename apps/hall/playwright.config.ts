import { defineConfig, devices } from '@playwright/test';
import { GPU_LAUNCH_ARGS } from '../../packages/bridge/testing/shots';

/** Hall-scoped end-to-end tests. They run against the dev server on the Hall's own port. */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // The dev server compiles a style or a game the first time a test opens it, so waiting for a page
  // allows for that on a busy laptop.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:5173/',
    viewport: { width: 1280, height: 720 },
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        // As in the games' own suites. Without these flags Orchard Crawl's canvas hangs the page
        // on a machine whose GPU Chromium does not know, such as WSL.
        launchOptions: { args: GPU_LAUNCH_ARGS },
      },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    // See scripts/lib/catalog-dev-plugin.ts: a server for tests does not watch files.
    env: { HALL_WATCH: '0' },
    url: 'http://localhost:5173/',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
