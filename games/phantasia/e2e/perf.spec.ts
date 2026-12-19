import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';

/**
 * Frame rates per ring and quality, on the real game screen at 1920×1080 with the clock running:
 * the hero walks across the scene while eight one-second samples are taken after six seconds of
 * warm-up, and the median is kept. On the owner's Windows laptop headless Chrome holds to 60, so
 * a 60 says the target is met, not how much room is left. Light only: the dark looks cost the
 * same (Phase A measured both).
 * `RINGS` picks some (comma-separated); the table goes to `test-results/fps.json`.
 */
const ALL = [
  'heartland',
  'ember-wood',
  'stonefold',
  'saltreach',
  'frostwall',
  'cinder-barrens',
  'last-mile',
  'beyond',
];
const RINGS = process.env.RINGS ? process.env.RINGS.split(',') : ALL;
const QUALITIES = ['balanced', 'high'] as const;
const results: Record<string, Record<string, number>> = {};

const run = (page: Page, expression: string) =>
  page.evaluate(`(() => { const d = window.__ringward.debug(); return ${expression}; })()`);

test.describe.configure({ mode: 'serial' });

for (const ring of RINGS) {
  for (const quality of QUALITIES) {
    test(`@perf ${ring}, ${quality}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.goto(`/?fresh=1&look=light&class=fighter&seed=perf-${ring}&ring=${ring}&chrome=0`);
      await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
      await run(page, `d.quality('${quality}')`);
      await run(page, `d.grant({ level: 200 })`);
      await run(page, 'd.walk(-14, -10)');
      await page.waitForTimeout(6000);
      const samples: number[] = [];
      for (let k = 0; k < 8; k++) {
        await page.waitForTimeout(1000);
        samples.push(Number(await run(page, 'd.fps()')));
      }
      samples.sort((a, b) => a - b);
      const median = Math.round((samples[3]! + samples[4]!) / 2);
      (results[ring] ??= {})[quality] = median;
      console.log(
        `fps ${ring} ${quality}: median ${median} (${samples.map(Math.round).join(' ')})`,
      );
    });
  }
}

test.afterAll(() => {
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/fps.json', JSON.stringify(results, null, 2));
});
