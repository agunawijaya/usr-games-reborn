import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';

/**
 * The hero frames for the owner's checkpoint, 1920 × 1080, by day and by night, into the
 * collection's central review folder: Eavesdrop mid-gossip, Decode with the letters hopping,
 * and the dice game mid-turn. `HERO_SCENE` and `HERO_LOOK` narrow the run to one frame.
 */

const REVIEW = '../../../docs/review/2026-12-05-pig/';
const SCENES: readonly { scene: string; time: number }[] = [
  { scene: 'hero-eavesdrop', time: 2 },
  { scene: 'hero-decode', time: 2 },
  { scene: 'hero-dice', time: 0.3 },
];
const LOOKS = ['sunny', 'night'] as const;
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
      const kb = await saveScreenshot(
        page,
        fileURLToPath(new URL(`${REVIEW}${name}`, import.meta.url)),
      );
      console.log(`${name} ${kb} KB`);
      expect(kb).toBeLessThan(900);
    });
  }
}
