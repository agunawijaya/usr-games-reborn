import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { command, lookCloser, openMap, play, settle, shootTo, TO_THE_BIRD } from './book';

/**
 * The owner's re-check after checkpoint 2 (fixes 8 to 13), every image from the game being played
 * unless it says otherwise. Run with `npx playwright test -c . --grep @recheck`.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-11-adventure/a2-recheck', import.meta.url),
);
const shoot = (page: Page, file: string) => shootTo(page, OUTPUT, file);

const TO_THE_MISTS = [...TO_THE_BIRD, 'take bird', 'west', 'down'];
const TO_THE_KING = [...TO_THE_MISTS, 'down'];
const TO_THE_FISSURE = [...TO_THE_MISTS, 'west'];

for (const look of ['light', 'dark'] as const) {
  test(`@recheck 8 inside the well house, ${look}`, async ({ page }) => {
    await play(page, `look=${look}`, ['no', 'in']);
    await shoot(page, `r08-inside-the-well-house-${look}.webp`);
  });
}

test('@recheck 8 things put down again land on the floor', async ({ page }) => {
  await play(page, 'look=light', ['no', 'in', 'take lamp', 'take food', 'drop lamp', 'drop food']);
  await shoot(page, 'r08-lamp-and-food-dropped-light.webp');
});

test('@recheck 8 the doorway from the road after taking the keys and lamp', async ({ page }) => {
  await play(page, 'look=light', ['no', 'in', 'take keys', 'take lamp', 'out']);
  await lookCloser(page, 'door');
  await page.waitForTimeout(1500);
  await shoot(page, 'r08-door-glimpse-after-taking-light.webp');
});

for (const look of ['light', 'dark'] as const) {
  test(`@recheck 9 the bird chamber, ${look}`, async ({ page }) => {
    await play(page, `look=${look}`, TO_THE_BIRD);
    await shoot(page, `r09-bird-chamber-${look}.webp`);
  });

  test(`@recheck 10 and 11 the Hall of the Mountain King and the map, ${look}`, async ({
    page,
  }) => {
    await play(page, `look=${look}`, TO_THE_KING);
    await shoot(page, `r10-mountain-king-${look}.webp`);
    await openMap(page);
    // The first level below ground, where most of the slice's rooms are.
    await page.getByRole('button', { name: 'Depth 1' }).click();
    await page.waitForTimeout(900);
    await shoot(page, `r11-map-${look}.webp`);
  });
}

test('@recheck 12 and 13 the fissure, then the death page turning and landed, light', async ({
  page,
}) => {
  await play(page, 'mode=storybook&look=light', TO_THE_FISSURE);
  await shoot(page, 'r13-fissure-hall-of-mists-light.webp');
  await command(page, 'jump');
  // Catch the leaf half way over: every animation on the page is paused at the same moment.
  await page.waitForTimeout(120);
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = 400;
    }
  });
  await page.waitForTimeout(300);
  await shoot(page, 'r12-death-page-turning-light.webp');
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.finish();
  });
  await settle(page);
  await shoot(page, 'r12-death-page-light.webp');
});

test('@recheck 12 the death page, dark', async ({ page }) => {
  await play(page, 'mode=storybook&look=dark', [...TO_THE_FISSURE, 'jump']);
  await page.waitForTimeout(2600);
  await shoot(page, 'r12-death-page-dark.webp');
});

test('@recheck 13 the gold nugget where the game leaves it', async ({ page }) => {
  await play(page, 'look=light', [...TO_THE_MISTS, 'south']);
  await shoot(page, 'r13-nugget-room-light.webp');
});

test('@recheck 13 the fifteen treasures (atelier plate)', async ({ page }) => {
  await page.goto('/atelier.html?plate=hoard&look=light', { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  await shoot(page, 'r13-fifteen-treasures-light.webp');
});
