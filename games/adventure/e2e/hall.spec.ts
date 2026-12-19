import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { shootTo } from './book';

/**
 * Underfold inside the Hall for checkpoint 4: the Hall's own pause menu over the book, with the
 * game's items, in both looks. It needs the Hall's dev server on port 5173 (`pnpm --filter
 * @usr-games/hall dev`), which this game's config does not start. Run with `--grep @hall`.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-19-adventure/c4', import.meta.url),
);
const HALL = 'http://localhost:5173';

for (const look of ['light', 'dark'] as const) {
  test(`@hall the pause menu over the book, ${look}`, async ({ page }) => {
    test.setTimeout(180_000);
    const params = new URLSearchParams({
      scene: 'console-home',
      appearance: look,
      route: '#/run/adventure',
    });
    await page.goto(`${HALL}/?${params}`, { waitUntil: 'commit' });
    // The game menu first: start a Storybook journey from it.
    await page.getByRole('button', { name: /new journey/i }).click({ timeout: 120_000 });
    await page
      .getByRole('button', { name: /storybook/i })
      .first()
      .click();
    const skip = page.getByRole('button', { name: /skip/i });
    if (await skip.isVisible({ timeout: 8000 }).catch(() => false)) await skip.click();
    await page.waitForTimeout(6000);
    await shootTo(page, OUTPUT, `c4-hall-play-${look}.webp`);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /resume/i })).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(800);
    await shootTo(page, OUTPUT, `c4-hall-pause-${look}.webp`);
  });
}
