import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';

/**
 * The hero frames for the owner's first checkpoint (prompt 21, phase A1): every plate of the
 * atelier on the full game screen, by day and by night, plus the proofs the review asked for (a
 * close look through the well-house door, the page turn into the cave, the weak lamp, and the
 * card a browser without WebGL gets). Run with `npx playwright test -c . --grep @hero`.
 */

const OUTPUT = fileURLToPath(new URL('../../../docs/review/2026-12-11-adventure', import.meta.url));

interface Shot {
  file: string;
  query: string;
  size?: { width: number; height: number };
}

const LOOKS = ['light', 'dark'] as const;

const SHOTS: Shot[] = [
  ...LOOKS.flatMap((look): Shot[] => [
    { file: `01-end-of-road-${look}.webp`, query: `plate=road&look=${look}` },
    { file: `02-well-house-door-${look}.webp`, query: `plate=road&view=door&look=${look}` },
    { file: `03-fissure-hall-of-mists-${look}.webp`, query: `plate=mists&look=${look}` },
    { file: `04-hall-of-the-mountain-king-${look}.webp`, query: `plate=king&look=${look}` },
    { file: `05-troll-bridge-${look}.webp`, query: `plate=troll&look=${look}` },
    { file: `06-puppet-line-up-${look}.webp`, query: `plate=cast&look=${look}` },
    { file: `07-fifteen-treasures-${look}.webp`, query: `plate=hoard&look=${look}` },
    {
      file: `08-page-turn-into-the-cave-${look}.webp`,
      query: `plate=turn-down&at=0.48&look=${look}`,
    },
  ]),
  { file: '09-low-lamp-dark.webp', query: 'plate=mists&lamp=low&look=dark' },
  { file: '10-no-webgl-card-light.webp', query: 'plate=road&nowebgl&look=light' },
  {
    file: '11-end-of-road-light-1280.webp',
    query: 'plate=road&look=light',
    size: { width: 1280, height: 720 },
  },
  {
    file: '12-troll-bridge-dark-1280.webp',
    query: 'plate=troll&look=dark',
    size: { width: 1280, height: 720 },
  },
];

for (const shot of SHOTS) {
  test(`@hero ${shot.file}`, async ({ page }) => {
    if (shot.size) await page.setViewportSize(shot.size);
    await page.goto(`/atelier.html?${shot.query}`);
    // The card for a browser without WebGL never reaches the ready flag; it is ready on sight.
    if (shot.query.includes('nowebgl')) await page.waitForSelector('.book-notice h1');
    else await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
    // Let the lamp settle into its beam and the mist into its sway.
    await page.waitForTimeout(1200);
    mkdirSync(OUTPUT, { recursive: true });
    const file = path.join(OUTPUT, shot.file);
    await saveScreenshot(page, file);
    console.log(`saved ${shot.file} (${Math.round(statSync(file).size / 1024)} KB)`);
  });
}
