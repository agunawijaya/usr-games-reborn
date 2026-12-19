import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { play, shootTo } from './book';

/**
 * Phase B review images (checkpoint 3), grown as the phase goes. Run with `--grep @phaseb`.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-11-adventure/b', import.meta.url),
);
const shoot = (page: Page, file: string) => shootTo(page, OUTPUT, file);

for (const look of ['light', 'dark'] as const) {
  test(`@phaseb ui the settings sheet over the book, ${look}`, async ({ page }) => {
    await play(page, `look=${look}`, ['no']);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.waitForTimeout(700);
    await shoot(page, `ui-settings-${look}.webp`);
  });
}

test('@phaseb ui autocomplete shows the rest of the word in grey', async ({ page }) => {
  await play(page, 'look=light', ['no']);
  await page.locator('#command').pressSequentially('ta', { delay: 60 });
  await page.waitForTimeout(400);
  await shoot(page, 'ui-autocomplete-light.webp');
});

/** Rooms as the atelier builds them from their recipes, things in place: `--grep "@phaseb room"`. */
const ROOMS: [number, string][] = [
  [11, 'debris-room'],
  [33, 'y2'],
  [100, 'plover-room'],
  [92, 'giant-room'],
  [66, 'swiss-cheese'],
  [108, 'witts-end'],
  [96, 'soft-room'],
  [103, 'shell-room'],
  [97, 'oriental-room'],
  [130, 'barren-room'],
  [127, 'chamber-of-boulders'],
  [95, 'waterfall-cavern'],
  [109, 'mirror-canyon'],
  [126, 'breath-taking-view'],
  [122, 'troll-far-side'],
  [119, 'dragon-canyon'],
  [140, 'vending-machine'],
  [115, 'repository-ne'],
  [116, 'repository-sw'],
  // One room for each region not covered above.
  [1, 'end-of-road'],
  [15, 'hall-of-mists'],
  [19, 'mountain-king'],
  [46, 'maze-alike'],
  [23, 'two-pit'],
  [35, 'pit-window'],
  [117, 'troll-bridge'],
];

for (const [location, name] of ROOMS) {
  for (const look of ['light', 'dark'] as const) {
    test(`@phaseb room ${location} ${name}, ${look}`, async ({ page }) => {
      await page.goto(`/atelier.html?plate=room&loc=${location}&look=${look}`, {
        waitUntil: 'commit',
      });
      await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
      await page.waitForTimeout(1500);
      await shoot(page, `rooms/${String(location).padStart(3, '0')}-${name}-${look}.webp`);
    });
  }
}
