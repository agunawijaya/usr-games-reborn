#!/usr/bin/env node
// Hero-frame screenshots for the prompt 16 checkpoint (not the final shots
// script — that comes with the Hall integration in a later stage). Stages a
// scene in the harness page (app/src/main.js's window.__hero), waits for the
// stage to settle, and saves a PNG. Requires the harness's dev server:
//   npx --no-install vite --port 5295 --strictPort   (run from games/robots-classic/app)
//   node games/robots-classic/scripts/snap.mjs
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'docs', 'media', 'hero');
mkdirSync(outDir, { recursive: true });
const PORT = process.env.ROBOTS_CLASSIC_PORT ?? '5295';
const BASE = `http://localhost:${PORT}/`;

async function ready(page) {
  await page.waitForFunction(() => window.__heroReady === true, { timeout: 15000 });
}

// A staged chain: pairs converge from four sides and meet two to four
// squares from you on the same turn (the same recipe as the source port's
// scripts/scenes.mjs CHAIN scene — a legal position of the original rules).
function chain() {
  const robots = [];
  const a = 3;
  for (const b of [5, 6, 7]) {
    robots.push([12 - a, 30 - b], [12 + a, 30 - b]);
    robots.push([12 - a, 30 + b], [12 + a, 30 + b]);
    robots.push([12 - b, 30 - a], [12 - b, 30 + a]);
    robots.push([12 + b, 30 - a], [12 + b, 30 + a]);
  }
  robots.push([5, 37], [19, 23], [3, 8], [21, 52]);
  return { my: [12, 30], robots, heaps: [[8, 34, 2], [16, 26, 2]] };
}
const CHAIN = chain();

// Mid-game: a scattered forme with an escape path, so the pencil-ghost
// preview and the danger hatching both have something to say.
const MIDGAME = { my: [12, 30], robots: [[8, 28], [8, 32], [15, 22], [16, 40], [5, 12], [19, 50], [3, 45], [20, 8], [11, 20], [13, 42]], heaps: [[11, 36, 2]] };

// The Death Proof: a ring close enough that waiting ends the game within a
// few turns (risky `w`, the original's semantics — see NOTES.md).
const DEATH = { my: [12, 30], robots: [[12, 27], [10, 33], [4, 12], [18, 50], [20, 8], [3, 40]], heaps: [[14, 26, 2], [7, 44, 3]] };

const SCENES = {
  midgame: { seed: 5, w: 'safe', run: async (page) => { await page.evaluate((c) => window.__hero.arrange(c), MIDGAME); await page.evaluate(() => window.__hero.settle(500)); } },
  // Several waiting turns in a row (the same recipe as the source port's
  // own 'chain' scene): the first turn's crash lands, then two more turns
  // of robots still converging on the wreckage, building up the multi-wave
  // splatter the prompt calls "several robots crashing in one turn".
  chain: {
    seed: 5, w: 'safe',
    run: async (page) => {
      await page.evaluate((c) => window.__hero.arrange(c), CHAIN);
      await page.evaluate(() => window.__hero.settle(600));
      await page.evaluate(() => window.__hero.turnNoWait('w'));
      await page.evaluate(() => window.__hero.settle(500));
      await page.evaluate(() => window.__hero.turnNoWait(''));
      await page.evaluate(() => window.__hero.settle(500));
      await page.evaluate(() => window.__hero.turnNoWait(''));
      await page.evaluate(() => window.__hero.settle(500));
    },
  },
  death: {
    seed: 9, w: 'risky',
    run: async (page) => {
      await page.evaluate((c) => window.__hero.arrange(c), DEATH);
      await page.evaluate(() => window.__hero.settle(400));
      await page.evaluate(() => window.__hero.runToDeath());
      await page.evaluate(() => window.__hero.settle(400));
    },
  },
};

async function shoot(browser, name, scene, theme) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${BASE}?manual=1&seed=${scene.seed}&w=${scene.w}`);
  await ready(page);
  await page.evaluate((t) => window.__hero.setTheme(t), theme);
  await scene.run(page);
  const path = join(outDir, `${name}-${theme}.png`);
  await page.screenshot({ path });
  await page.close();
  if (errors.length) console.error(`  ! ${name}-${theme}: ${errors.join(' | ')}`);
  console.log(`  -> ${path}`);
}

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, scene] of Object.entries(SCENES)) {
  for (const theme of ['dark', 'light']) {
    await shoot(browser, name, scene, theme);
  }
}
await browser.close();
