import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { test, type Page } from '@playwright/test';
import { expectPainted } from './paint-check';
import { saveFrame } from './save';

/**
 * Phase B's ring images: every ring of the realm in the real game screen, light and dark, a hero
 * standing where play would put them. The hero is staged at a sturdy level (the outer rings would
 * otherwise end a new hero at once) and the painting's clock is held, so each run is the same.
 * `REVIEW_OUT` overrides the folder; `RINGS` picks some (comma-separated).
 */
const OUT =
  process.env.REVIEW_OUT ??
  fileURLToPath(new URL('../../../docs/review/2026-12-19-phantasia/phase-b', import.meta.url));
const ALL = ['heartland', 'ember-wood', 'stonefold', 'saltreach', 'frostwall', 'cinder-barrens', 'last-mile', 'beyond'];
const RINGS = process.env.RINGS ? process.env.RINGS.split(',') : ALL;
const LEVEL: Record<string, number> = {
  heartland: 1,
  'ember-wood': 3,
  stonefold: 8,
  saltreach: 15,
  frostwall: 30,
  'cinder-barrens': 60,
  'last-mile': 120,
  beyond: 200,
};

const run = (page: Page, expression: string) =>
  page.evaluate(`(() => { const d = window.__ringward.debug(); return ${expression}; })()`);

for (const look of ['light', 'dark'] as const) {
  for (const ring of RINGS) {
    test(`@rings ${ring}, ${look}`, async ({ page }) => {
      test.setTimeout(600_000);
      await page.goto(`/?fresh=1&quality=high&look=${look}&class=fighter&seed=rings-${ring}&ring=${ring}&chrome=0`);
      await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
      await run(page, 'd.hold()');
      await run(page, `d.grant({ level: ${LEVEL[ring] ?? 1} })`);
      await run(page, 'd.advance(3, 6)');
      const number = String(ALL.indexOf(ring) + 1).padStart(2, '0');
      await expectPainted(page);
      await saveFrame(page, join(OUT, `ring-${number}-${ring}-${look}.webp`));
    });
  }
}
