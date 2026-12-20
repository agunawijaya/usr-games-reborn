import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { expectPainted } from './paint-check';
import { saveFrame } from './save';

/**
 * Phase C's frames for checkpoint 3, light and dark, lossless: the title, a new hero, a Daily
 * Quest's results with its share line, the poster, the attract mode, and the pause menu inside
 * the real Hall (which draws it). The Hall frames need the Hall's dev server on 5173
 * (`apps/hall`: `vite --port 5173`); `FRAMES` picks some (comma-separated).
 */
const OUT =
  process.env.REVIEW_OUT ??
  fileURLToPath(new URL('../../../docs/review/2026-12-19-phantasia/phase-c', import.meta.url));
const ALL = ['title', 'new-hero', 'daily-results', 'poster', 'demo', 'pause'];
const FRAMES = process.env.FRAMES ? process.env.FRAMES.split(',') : ALL;
const HALL = 'http://localhost:5173';

const run = (page: Page, expression: string) =>
  page.evaluate(`(() => { const d = window.__ringward.debug(); return ${expression}; })()`);

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
}

/** Steps the held clock until nothing is moving or waiting. */
async function settle(page: Page): Promise<void> {
  for (let k = 0; k < 80; k++) {
    const s = (await run(page, 'd.snapshot()')) as { busy: boolean; walking: boolean } | null;
    if (!s || (!s.busy && !s.walking)) return;
    await run(page, 'd.advance(0.25, 2)');
  }
}

const STAGES: Record<string, (page: Page, look: string) => Promise<string>> = {
  async title(page, look) {
    await page.goto(`/?fresh=1&quality=high&chrome=0&look=${look}&seed=title-1`);
    await ready(page);
    await page.waitForTimeout(2500);
    return '01-title';
  },

  async 'new-hero'(page, look) {
    await page.goto(`/?fresh=1&quality=high&chrome=0&look=${look}&seed=hero-1`);
    await ready(page);
    await page.click('[data-new]');
    await page.waitForTimeout(3000);
    return '02-new-hero';
  },

  /** The day's quest run out by resting until its days are gone: the results card and its line. */
  async 'daily-results'(page, look) {
    await page.goto(`/?fresh=1&quality=high&chrome=0&look=${look}`);
    await ready(page);
    await page.click('[data-daily]');
    await page.waitForTimeout(1500);
    await page.click('[data-word="Ruler"]');
    await page.click('[data-begin]');
    await page.waitForTimeout(1500);
    await run(page, 'd.hold()');
    for (let k = 0; k < 120; k++) {
      const s = (await run(page, 'd.snapshot()')) as {
        ended: unknown;
        fight: unknown;
        pending: string | null;
      };
      if (s.ended) break;
      if (s.fight) await run(page, `d.card('slip')`);
      else if (s.pending) await run(page, `d.send({ kind: 'leave' })`);
      else await run(page, 'd.rest()');
      await settle(page);
    }
    await run(page, 'd.advance(2, 6)');
    await expect(page.locator('.rw-results__share code')).toContainText('Ringward #');
    return '03-daily-results';
  },

  async poster(page, look) {
    await page.goto(`/showpiece.html?look=${look}`);
    await ready(page);
    return '04-poster';
  },

  async demo(page, look) {
    await page.goto(`/showpiece.html?show=demo&look=${look}&hold=13`);
    await ready(page);
    return '05-attract-demo';
  },

  /** In the real Hall: log in, pick the look, start a saga, and pause it with Escape. */
  async pause(page, look) {
    await page.goto(`${HALL}/#/login`);
    await page.waitForTimeout(2500);
    await page.locator('input').first().fill('wren');
    await page
      .getByRole('button', { name: /continue/i })
      .first()
      .click();
    await page.waitForTimeout(2000);
    await page
      .getByRole('radio', { name: look === 'dark' ? 'Night' : 'Day', exact: true })
      .first()
      .check();
    await page.getByRole('button', { name: /start with/i }).click();
    await page.waitForTimeout(2000);
    await page.goto(`${HALL}/#/run/phantasia`);
    await page.waitForTimeout(8000);
    await page.click('[data-new]');
    await page.waitForTimeout(2500);
    await page.click('[data-word="Ruler"]');
    await page.click('[data-begin]');
    await page.waitForTimeout(6000);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1500);
    return '06-pause-in-the-hall';
  },
};

for (const look of ['light', 'dark']) {
  for (const frame of FRAMES) {
    test(`@phase-c ${frame}, ${look}`, async ({ page }) => {
      test.setTimeout(900_000);
      const name = await STAGES[frame]!(page, look);
      // The showpiece page and the Hall carry no workbench hooks; the game's own screens are checked.
      if (!['poster', 'demo', 'pause'].includes(frame)) await expectPainted(page);
      await saveFrame(page, join(OUT, `${name}-${look}.webp`));
    });
  }
}
