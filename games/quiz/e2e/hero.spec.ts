import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';

/**
 * The hero frames for the owner's checkpoint, full screens at 1920 × 1080 in the Daytime Show and
 * the Late Night Show: a Classic question being typed, the flip that reverses the direction, and a
 * Party round with four podiums. They go to the review folder the owner reads
 * (`docs/review/<date>-quiz/`). `HERO_SCENE`, `HERO_LOOK` and `HERO_SIZE` narrow the run.
 */

const SCENES = ['hero-classic', 'hero-flip', 'hero-party', 'host-closeup'] as const;
const LOOKS = ['day', 'night'] as const;
const REVIEW = process.env.HERO_REVIEW ?? '2026-12-05-quiz';
const only = process.env.HERO_SCENE;
const onlyLook = process.env.HERO_LOOK;
const size = (process.env.HERO_SIZE ?? '1920x1080').split('x').map(Number) as [number, number];

for (const scene of SCENES) {
  if (only ? only !== scene : scene === 'host-closeup') continue;
  for (const look of LOOKS) {
    if (onlyLook && onlyLook !== look) continue;
    test(`${scene} ${look} @hero`, async ({ page }) => {
      await page.setViewportSize({ width: size[0], height: size[1] });
      await page.goto(`/?scene=${scene}&look=${look}&time=2`);
      await page.waitForFunction(() => window.__sceneReady === true, undefined, {
        timeout: 90_000,
      });
      await page.waitForTimeout(250);
      const suffix = size[0] === 1920 ? '' : `-${size[0]}`;
      const name = `${scene.replace('hero-', '')}-${look}${suffix}.webp`;
      const target = new URL(`../../../docs/review/${REVIEW}/${name}`, import.meta.url);
      const kb = await saveScreenshot(page, fileURLToPath(target));
      console.log(`${name} ${kb} KB`);
      expect(kb).toBeLessThan(900);
    });
  }
}
