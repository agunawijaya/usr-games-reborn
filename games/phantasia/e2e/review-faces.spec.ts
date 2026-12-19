import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { test } from '@playwright/test';
import { expectPainted } from './paint-check';

/**
 * The six classes as they look on the new-hero screen, one close shot each, light and dark: the
 * face, shoulders and hands as the player first meets them. Each is the real screen with that
 * class chosen, clipped to the hero (the framing puts every class's head in the same place).
 * The PNGs go to `REVIEW_OUT/faces/`, one per class and look.
 */
const OUT =
  process.env.REVIEW_OUT ??
  fileURLToPath(new URL('../../../docs/review/2026-12-19-phantasia/c1', import.meta.url));
const CLASSES = ['fighter', 'mage', 'elf', 'dwarf', 'halfling', 'wildcard'];
const HERO_CLIP = { x: 700, y: 40, width: 700, height: 840 };

for (const look of ['light', 'dark']) {
  test(`@faces ${look}`, async ({ page }) => {
    test.setTimeout(300_000);
    mkdirSync(join(OUT, 'faces'), { recursive: true });
    await page.goto(`/?fresh=1&quality=high&chrome=0&look=${look}&seed=faces-1`);
    await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
    await page.click('[data-new]');
    for (const classId of CLASSES) {
      await page.click(`[data-class="${classId}"]`);
      // The camera eases to the chosen hero; let it settle before the picture.
      await page.waitForTimeout(2600);
      await expectPainted(page);
      await page.screenshot({
        path: join(OUT, 'faces', `${classId}-${look}.png`),
        clip: HERO_CLIP,
      });
    }
  });
}
