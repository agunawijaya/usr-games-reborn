import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';
import { shootTo } from './book';

/**
 * The Hall's attract book and the poster, on the workbench page `attract.html`, for the art
 * review of checkpoint 4. Run with `--grep @attract`.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-19-adventure/c4', import.meta.url),
);

for (const look of ['light', 'dark'] as const) {
  test(`@attract the attract book and the posters, ${look}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.goto(`/attract.html?demo=${look}`, { waitUntil: 'commit' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
    // Seconds to wait before each shot, as the attract journey reaches each moment.
    for (const [wait, name] of [
      [9, 'riffle'],
      [7, 'first-light'],
      [10, 'bird'],
    ] as const) {
      await page.waitForTimeout(wait * 1000);
      await shootTo(page, OUTPUT, `attract-${name}-${look}.webp`);
    }
  });
}
