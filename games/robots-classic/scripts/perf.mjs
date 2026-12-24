#!/usr/bin/env node
// Frame rate on the two heaviest moments, the chain collision and the Death Proof, on the real
// clock at 1920 × 1080, for each quality tier. Needs the game's static server (scripts/serve.mjs,
// port 5295). Prints the average fps and the 95th-percentile frame time per tier and moment.
//   node games/robots-classic/scripts/perf.mjs [high low lite]
import { chromium } from '@playwright/test';
import process from 'node:process';

const BASE = `http://localhost:${process.env.ROBOTS_CLASSIC_PORT ?? '5295'}/`;
const tiers = process.argv.slice(2).length ? process.argv.slice(2) : ['high', 'low', 'lite'];

function chain() {
  const robots = [];
  for (const b of [5, 6, 7]) {
    robots.push([9, 30 - b], [15, 30 - b], [9, 30 + b], [15, 30 + b]);
    robots.push([12 - b, 27], [12 - b, 33], [12 + b, 27], [12 + b, 33]);
  }
  robots.push([5, 37], [19, 23], [3, 8], [21, 52]);
  return { my: [12, 30], robots, heaps: [[8, 34, 2], [16, 26, 2]] };
}
const DEATH = { my: [12, 30], robots: [[12, 27], [10, 33], [4, 12], [18, 50], [20, 8], [3, 40]], heaps: [[14, 26, 2], [7, 44, 3]] };

// Records every animation frame's interval while `act` runs and for `ms` after it starts.
async function measure(page, act, ms) {
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (t) => { window.__frames.push(t - last); last = t; if (window.__measuring) requestAnimationFrame(tick); };
    window.__measuring = true;
    requestAnimationFrame(tick);
  });
  await act();
  await page.waitForTimeout(ms);
  const frames = await page.evaluate(() => { window.__measuring = false; return window.__frames.slice(2); });
  const avg = 1000 / (frames.reduce((a, b) => a + b, 0) / frames.length);
  const sorted = [...frames].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  return { fps: avg.toFixed(1), p95: p95.toFixed(1), frames: frames.length };
}

const browser = await chromium.launch({ args: [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const quality of tiers) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(`${BASE}?start=free&seed=5&quality=${quality}&theme=dark`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  await page.waitForTimeout(2500); // the level-in animation and shader warm-up
  await page.evaluate((c) => window.__pied.arrange(c), chain());
  await page.waitForTimeout(400);
  const chainRun = await measure(page, () => page.evaluate(() => { window.__pied.keys('w'); }), 3200);
  await page.goto(`${BASE}?start=free&seed=9&w=risky&quality=${quality}&theme=dark`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.evaluate((c) => window.__pied.arrange(c), DEATH);
  await page.waitForTimeout(400);
  const deathRun = await measure(page, () => page.evaluate(() => { window.__pied.keys('w'); }), 5200);
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
  process.stdout.write(`${quality.padEnd(5)} chain ${chainRun.fps} fps (p95 ${chainRun.p95} ms, ${chainRun.frames} frames) · death proof ${deathRun.fps} fps (p95 ${deathRun.p95} ms, ${deathRun.frames} frames) · ${gpu}\n`);
  await page.close();
}
await browser.close();
