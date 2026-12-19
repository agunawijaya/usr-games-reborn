import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';
import { saveFrame } from './save';

/**
 * Hero frames for the owner's checkpoint. `FRAMES=lineup,heartland LOOKS=light,dark
 * FRAMES_OUT=<folder>` picks what to shoot and where; by default every frame in both looks goes
 * to this phase's review folder.
 */
const ALL_FRAMES = ['lineup'];
const frames = (process.env.FRAMES ?? ALL_FRAMES.join(',')).split(',').filter(Boolean);
const looks = (process.env.LOOKS ?? 'light,dark').split(',').filter(Boolean);
const [width, height] = (process.env.VIEWPORT ?? '1920x1080').split('x').map(Number);
test.use({ viewport: { width: width!, height: height! } });
const suffix =
  (width === 1920 ? '' : `-${width}x${height}`) +
  (process.env.QUALITY === 'balanced' ? '-balanced' : '');
const output =
  process.env.FRAMES_OUT ??
  fileURLToPath(new URL('../../../docs/review/2026-12-11-phantasia', import.meta.url));

for (const frame of frames) {
  for (const look of looks) {
    test(`@frames ${frame} ${look}`, async ({ page }) => {
      page.on('console', (message) => {
        if (message.type() === 'error') console.log(`[${frame} ${look}] ${message.text()}`);
      });
      page.on('pageerror', (error) => console.log(`[${frame} ${look}] ${error.message}`));
      const [name, query] = frame.split('?');
      const quality = process.env.QUALITY ?? 'high';
      await page.goto(
        `/frames.html?frame=${name}&look=${look}&quality=${quality}${query ? `&${query}` : ''}`,
      );
      // A script error stops the capture at once instead of waiting out the timeout.
      const failed = new Promise<never>((_, reject) => page.on('pageerror', reject));
      await Promise.race([
        page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true, null, {
          timeout: 180_000,
        }),
        failed,
      ]);
      mkdirSync(output, { recursive: true });
      const file = path.join(output, `${frame.replace(/[?&=]/g, '-')}-${look}${suffix}.webp`);
      const kilobytes = await saveFrame(page, file, process.env.KEEP_PNG === '1');
      console.log(`saved ${file} (${kilobytes} KB)`);
    });
  }
}
