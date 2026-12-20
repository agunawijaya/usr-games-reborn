import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import type { GameHooks } from './book';

/**
 * Owner item 30: memory over a long journey. The whole 350-point game (the differential test's
 * `full` script, with the original's own dice replayed) is played through the book in the
 * browser, and every 20 lines the page is garbage-collected and measured: the JS heap, and what
 * the renderer holds on the graphics card. Run with `--grep @memory`; the numbers go to NOTES.md.
 */

interface MemoryHooks extends GameHooks {
  memory(): { geometries: number; textures: number; rooms: number };
  view(): { location: number };
}

const LINES = readFileSync(
  fileURLToPath(new URL('../src/engine/fixtures/full.commands.txt', import.meta.url)),
  'utf8',
)
  .split(/\r?\n/)
  .filter((line) => line.trim() !== '');

test('@memory the 350-point journey keeps its memory bounded', async ({ page }) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/play.html?fresh&mode=classic&replay=full&look=light', { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');

  const samples: {
    line: number;
    heapMB: number;
    geometries: number;
    textures: number;
    rooms: number;
  }[] = [];
  const sample = async (line: number) => {
    // A few frames so the latest room reaches the graphics card, then a full collection.
    await page.waitForTimeout(400);
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize } = await cdp.send('Runtime.getHeapUsage');
    const gpu = await page.evaluate(() =>
      (window as unknown as { __game: MemoryHooks }).__game.memory(),
    );
    samples.push({ line, heapMB: Math.round((usedSize / 2 ** 20) * 10) / 10, ...gpu });
  };

  await sample(0);
  for (const [i, line] of LINES.entries()) {
    await page.evaluate((l) => {
      const hooks = (window as unknown as { __game: MemoryHooks }).__game;
      hooks.command(l);
      hooks.skip();
    }, line);
    await page.waitForTimeout(30);
    if ((i + 1) % 20 === 0 || i === LINES.length - 1) await sample(i + 1);
  }

  writeFileSync(test.info().outputPath('memory.json'), JSON.stringify(samples));
  console.log(JSON.stringify(samples));
  // The journey really is the whole game: it ends with the full score.
  await expect(page.locator('body')).toContainText('350');
  // Rooms forgotten and built again never break the book.
  expect(errors).toEqual([]);
  // Bounded: never more rooms than the book keeps, and well under what the journey held when
  // every room was kept (149 MB of heap and 9,346 geometries at the end, before item 30). The
  // late rooms are simply bigger (the repository is the largest page), so the budget is a
  // ceiling, not a ratio.
  expect(Math.max(...samples.map((each) => each.rooms))).toBeLessThanOrEqual(12);
  expect(Math.max(...samples.map((each) => each.heapMB))).toBeLessThan(90);
  expect(Math.max(...samples.map((each) => each.geometries))).toBeLessThan(4500);
});

test('@memory going back and forth between two rooms holds no more each time', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('/play.html?fresh&mode=storybook&look=light&script=no', { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  const measure = async () => {
    await page.waitForTimeout(400);
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize } = await cdp.send('Runtime.getHeapUsage');
    const gpu = await page.evaluate(() =>
      (window as unknown as { __game: MemoryHooks }).__game.memory(),
    );
    return { heapMB: Math.round((usedSize / 2 ** 20) * 10) / 10, ...gpu };
  };
  const walk = async (times: number) => {
    for (let i = 0; i < times; i++)
      for (const line of ['in', 'out'])
        await page.evaluate((l) => {
          const hooks = (window as unknown as { __game: MemoryHooks }).__game;
          hooks.command(l);
          hooks.skip();
        }, line);
  };
  await walk(10);
  const before = await measure();
  await walk(100);
  const after = await measure();
  console.log(JSON.stringify({ before, after }));
  // One piece either way: a cutout can be mid-fold when the count is taken.
  expect(Math.abs(after.geometries - before.geometries)).toBeLessThanOrEqual(2);
  expect(after.heapMB).toBeLessThan(before.heapMB + 4);
});

test('@memory rooms forgotten and built again hold no more each round', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('/play.html?fresh&mode=storybook&look=light&script=no', { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  // Twenty rooms in a ring, more than the book keeps, so every round rebuilds each of them.
  const ring = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 23, 24, 25, 26, 27, 28, 29, 30, 33];
  const round = () =>
    page.evaluate(async (rooms) => {
      const hooks = (window as unknown as { __game: MemoryHooks & { room(l: number): void } })
        .__game;
      for (const location of rooms) {
        hooks.room(location);
        hooks.skip();
        await new Promise((done) => requestAnimationFrame(done));
      }
    }, ring);
  const measure = async () => {
    await page.waitForTimeout(400);
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize } = await cdp.send('Runtime.getHeapUsage');
    const gpu = await page.evaluate(() =>
      (window as unknown as { __game: MemoryHooks }).__game.memory(),
    );
    return { heapMB: Math.round((usedSize / 2 ** 20) * 10) / 10, ...gpu };
  };
  await round();
  const first = await measure();
  for (let i = 0; i < 4; i++) await round();
  const fifth = await measure();
  console.log(JSON.stringify({ first, fifth }));
  expect(fifth.rooms).toBe(first.rooms);
  // A handful either way: a room's variant can differ from round to round.
  expect(Math.abs(fifth.geometries - first.geometries)).toBeLessThan(first.geometries * 0.02);
  expect(fifth.heapMB).toBeLessThan(first.heapMB + 4);
});
