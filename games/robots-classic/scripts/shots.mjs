#!/usr/bin/env node
// Screenshots of the real game for the critique rounds and the README hero frames. Stages a scene
// through the page's capture hooks (window.__pied in app/src/main.js) on a manual clock, so every
// frame is reproducible. Needs the game's static server:
//   node games/robots-classic/scripts/serve.mjs            (port 5295)
//   node games/robots-classic/scripts/shots.mjs [scene ...] [--theme dark|light|both] [--size 1920x1080] [--out dir]
// With no scene names it shoots the three hero scenes into docs/media/hero/.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Buffer } from 'node:buffer';
import process from 'node:process';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const outDir = opt('out', join(here, '..', 'docs', 'media', 'hero'));
const themes = { both: ['dark', 'light'], dark: ['dark'], light: ['light'] }[opt('theme', 'both')];
const [W, H] = opt('size', '1920x1080').split('x').map(Number);
const format = opt('format', 'webp');
const BASE = `http://localhost:${process.env.ROBOTS_CLASSIC_PORT ?? '5295'}/`;
mkdirSync(outDir, { recursive: true });

// A chain: pairs converge from four sides and meet two to four squares from you on one turn.
function chain() {
  const robots = [];
  const a = 3;
  for (const b of [5, 6, 7]) {
    robots.push([12 - a, 30 - b], [12 + a, 30 - b], [12 - a, 30 + b], [12 + a, 30 + b]);
    robots.push([12 - b, 30 - a], [12 - b, 30 + a], [12 + b, 30 - a], [12 + b, 30 + a]);
  }
  robots.push([5, 37], [19, 23], [3, 8], [21, 52]);
  return { my: [12, 30], robots, heaps: [[8, 34, 2], [16, 26, 2]] };
}
// Mid-game: a ring closing in under the lamp, so the pencil ghosts and the hatching have plenty to say.
const MIDGAME = {
  my: [12, 30],
  robots: [[9, 27], [9, 34], [15, 26], [15, 35], [12, 24], [8, 30], [16, 31], [12, 37], [6, 22], [18, 40], [4, 44], [20, 14], [7, 50], [17, 8], [3, 16], [21, 52]],
  heaps: [[10, 33, 2], [14, 29, 2], [11, 20, 3], [5, 38, 2]],
};
// A full forme late in a game: a sort beside you, the rest closing in, pie everywhere it fell.
const DEATH = {
  my: [12, 30],
  robots: [[12, 29], [9, 34], [6, 21], [15, 25], [4, 12], [18, 50], [20, 8], [3, 40], [8, 47], [17, 38], [5, 31], [19, 18], [14, 54], [10, 6], [21, 29], [2, 22]],
  heaps: [[14, 26, 2], [7, 44, 3], [10, 15, 2], [16, 45, 2], [5, 52, 2], [19, 33, 3], [3, 30, 2], [11, 39, 2], [13, 10, 2]],
};

const call = (page, fn, arg) => page.evaluate(fn, arg);
const settle = (page, ms) => call(page, (m) => window.__pied.settle(m), ms);

const SCENES = {
  desk: { url: '?manual=1&seed=5', run: async (page) => { await settle(page, 1500); } },
  midgame: {
    url: '?manual=1&start=free&seed=5',
    run: async (page) => {
      await call(page, (c) => window.__pied.arrange(c), MIDGAME);
      await call(page, () => { const g = window.__pied.host.game; g.score = 230; g.level = 2; window.__pied.refresh(); });
      await settle(page, 600);
    },
  },
  chain: {
    url: '?manual=1&start=free&seed=5',
    run: async (page) => {
      await call(page, (c) => window.__pied.arrange(c), chain());
      await settle(page, 400);
      await call(page, () => { window.__pied.keys('w'); });
      await settle(page, Number(process.env.CHAIN_MS ?? 520));
    },
  },
  death: {
    url: '?manual=1&start=free&seed=9&w=risky',
    run: async (page) => {
      await call(page, (c) => window.__pied.arrange(c), DEATH);
      // staged late in a game: the proof's colophon carries a score worth printing
      await call(page, () => { const g = window.__pied.host.game; g.score = 470; g.level = 3; window.__pied.refresh(); });
      await settle(page, 400);
      await call(page, () => { window.__pied.keys('w'); });
      await settle(page, Number(process.env.DEATH_MS ?? 3100));
    },
  },
  jobs: { url: '?manual=1', run: async (page) => { await call(page, () => window.__pied.showDesk('jobs')); await settle(page, 300); } },
  daily: { url: '?manual=1', run: async (page) => { await call(page, () => window.__pied.showDesk('daily')); await settle(page, 300); } },
  specimens: { url: '?manual=1', run: async (page) => { await call(page, () => window.__pied.showDesk('specimens')); await settle(page, 300); } },
  records: { url: '?manual=1', run: async (page) => { await call(page, () => window.__pied.showDesk('records')); await settle(page, 300); } },
  pause: {
    url: '?manual=1&start=free&seed=5',
    run: async (page) => { await call(page, (c) => window.__pied.arrange(c), MIDGAME); await call(page, () => window.__pied.pause()); await settle(page, 300); },
  },
  classic: {
    url: '?manual=1&start=free&seed=5&view=classic',
    run: async (page) => { await call(page, (c) => window.__pied.arrange(c), MIDGAME); await settle(page, 300); },
  },
  hints: {
    url: '?manual=1&start=free&seed=5',
    run: async (page) => { await call(page, (c) => window.__pied.arrange(c), MIDGAME); await call(page, () => window.__pied.ui('hints')); await settle(page, 400); },
  },
};

const wanted = args.length ? args : ['midgame', 'chain', 'death'];
const browser = await chromium.launch({ args: [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const name of wanted) {
  const scene = SCENES[name];
  if (!scene) { console.error(`no scene ${name}`); continue; }
  for (const theme of themes) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/bridge\.js/.test(m.text()) && !/404/.test(m.text())) errors.push(m.text()); });
    await page.goto(`${BASE}${scene.url}&theme=${theme}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    await scene.run(page);
    const file = join(outDir, `${name}-${theme}${W === 1920 ? '' : `-${W}`}.${format}`);
    if (format === 'webp') {
      const png = await page.screenshot();
      // re-encode the capture as WebP in the page itself: decode the PNG bytes from a Blob
      const data = await page.evaluate(async (b64) => {
        const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const c = new OffscreenCanvas(bitmap.width, bitmap.height);
        c.getContext('2d').drawImage(bitmap, 0, 0);
        const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.9 });
        const buf = new Uint8Array(await blob.arrayBuffer());
        let out = '';
        for (let i = 0; i < buf.length; i += 0x8000) out += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        return btoa(out);
      }, png.toString('base64'));
      (await import('node:fs')).writeFileSync(file, Buffer.from(data, 'base64'));
    } else await page.screenshot({ path: file });
    await page.close();
    if (errors.length) console.error(`  ! ${name}-${theme}: ${errors.join(' | ')}`);
    process.stdout.write(`  -> ${file}\n`);
  }
}
await browser.close();
