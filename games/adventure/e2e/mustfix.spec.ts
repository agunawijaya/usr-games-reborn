import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { command, play, settle, shootTo, TO_THE_BIRD } from './book';

/**
 * Phase B's four must-fix items (owner fixes 15 to 18), the "after" half of before/after; the
 * "before" frames are copied from the approved re-check. Run with `--grep @mustfix`.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-11-adventure/b-mustfix', import.meta.url),
);
const shoot = (page: Page, file: string) => shootTo(page, OUTPUT, file);
const TO_THE_FISSURE = [...TO_THE_BIRD, 'take bird', 'west', 'down', 'west'];
const TO_THE_KING = [...TO_THE_BIRD, 'take bird', 'west', 'down', 'down'];

async function atelier(page: Page, query: string): Promise<void> {
  await page.goto(`/atelier.html?${query}`, { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
}

for (const look of ['light', 'dark'] as const) {
  test(`@mustfix 15 the fissure as a chasm, ${look}`, async ({ page }) => {
    await play(page, `look=${look}`, TO_THE_FISSURE);
    await shoot(page, `after-15-fissure-${look}.webp`);
  });

  test(`@mustfix 17 dripstones in the Hall of the Mountain King, ${look}`, async ({ page }) => {
    await play(page, `look=${look}`, TO_THE_KING);
    await shoot(page, `after-17-mountain-king-${look}.webp`);
  });
}

test('@mustfix 16 the platinum pyramid on the treasure plate', async ({ page }) => {
  await atelier(page, 'plate=hoard&look=light');
  await shoot(page, 'after-16-treasures-light.webp');
});

test('@mustfix 16 the pyramid where the game leaves it, under the warm lamp', async ({ page }) => {
  await atelier(page, 'plate=room&loc=101&look=dark');
  await shoot(page, 'after-16-pyramid-in-the-dark-room-dark.webp');
});

test('@mustfix 17 dripstones below the grate (atelier plate)', async ({ page }) => {
  await atelier(page, 'plate=cave&look=dark');
  await shoot(page, 'after-17-below-the-grate-dark.webp');
});

test('@mustfix 18 the death page by lamplight, turning and landed', async ({ page }) => {
  await play(page, 'mode=storybook&look=dark', TO_THE_FISSURE);
  await command(page, 'jump');
  await page.waitForTimeout(120);
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = 400;
    }
  });
  await page.waitForTimeout(300);
  await shoot(page, 'after-18-death-page-turning-dark.webp');
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.finish();
  });
  await settle(page);
  await shoot(page, 'after-18-death-page-dark.webp');
});
