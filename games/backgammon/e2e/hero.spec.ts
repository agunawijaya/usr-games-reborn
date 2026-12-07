import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';

/**
 * The hero frames for the owner's checkpoint, 1920 × 1080, in the café and the study: a turn
 * with a checker in hand, its legal targets lit and the Coach's note; the dice in the air; and
 * the last checker coming home. `HERO_SCENE` and `HERO_LOOK` narrow the run to one frame.
 */

const SCENES: readonly { scene: string; time: number }[] = [
  { scene: 'hero-play', time: 2 },
  { scene: 'hero-roll', time: 0.17 },
  { scene: 'hero-home', time: 2 },
];
const LOOKS = ['cafe', 'study'] as const;
const only = process.env.HERO_SCENE;
const onlyLook = process.env.HERO_LOOK;

for (const { scene, time } of SCENES) {
  if (only && only !== scene) continue;
  for (const look of LOOKS) {
    if (onlyLook && onlyLook !== look) continue;
    test(`${scene} ${look} @hero`, async ({ page }) => {
      await page.goto(`/?scene=${scene}&look=${look}&time=${time}`);
      await page.waitForFunction(() => window.__sceneReady === true, undefined, {
        timeout: 90_000,
      });
      await page.waitForTimeout(300);
      const name = `${scene.replace('hero-', '')}-${look}.webp`;
      const target = new URL(`../docs/media/hero/${name}`, import.meta.url);
      const kb = await saveScreenshot(page, fileURLToPath(target));
      console.log(`${name} ${kb} KB`);
      expect(kb).toBeLessThan(900);
    });
  }
}
