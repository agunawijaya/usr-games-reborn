import { defineConfig } from '@playwright/test';
import base from '../playwright.config';

/**
 * The same runs as `playwright.config.ts` against a workbench that is already running on its
 * port, with no Hall server started for them: `playwright test -c e2e/local.config.ts <file>`.
 * The specs that need the Hall (`hall.spec.ts`) use the main config and `BACKGAMMON_HALL=1`.
 */
export default defineConfig({
  ...base,
  testDir: '.',
  outputDir: '../test-results',
  webServer: undefined,
});
