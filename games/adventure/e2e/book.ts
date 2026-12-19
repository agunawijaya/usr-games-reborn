import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';

/** Driving the playable book from a spec: play lines, wait for stillness, save review images. */

export const OPENING = ['no', 'in', 'take keys', 'take lamp', 'out'];
export const TO_THE_BIRD = [
  ...OPENING,
  'south',
  'south',
  'south',
  'unlock grate',
  'down',
  'light lamp',
  'west',
  'take cage',
  'west',
  'west',
  'west',
];

/** The book's dev hooks, as dev/play.ts sets them on window. */
export interface GameHooks {
  command(line: string): void;
  skip(): void;
  busy(): boolean;
  lookCloser(view: string | null): void;
  openMap(): void;
  hold(): void;
  release(): void;
  advance(seconds: number): void;
}

export const command = (page: Page, line: string) =>
  page.evaluate((l) => (window as unknown as { __game: GameHooks }).__game.command(l), line);
export const lookCloser = (page: Page, view: string) =>
  page.evaluate((v) => (window as unknown as { __game: GameHooks }).__game.lookCloser(v), view);
export const openMap = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: GameHooks }).__game.openMap());

/** Opens a fresh journey and plays `lines`, skipping each unfolding, then waits for stillness. */
export async function play(page: Page, query: string, lines: readonly string[]): Promise<void> {
  await page.goto(`/play.html?fresh&${query}`, { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
  for (const line of lines) {
    await page.evaluate(
      (l) => (window as unknown as { __game: GameHooks }).__game.command(l),
      line,
    );
    await page.evaluate(() => (window as unknown as { __game: GameHooks }).__game.skip());
  }
  await settle(page);
}

/** Skips whatever is still unfolding until the book is still, then lets the page catch up. */
export async function settle(page: Page): Promise<void> {
  let quiet = 0;
  for (let i = 0; i < 60 && quiet < 4; i++) {
    const busy = await page.evaluate(() => {
      const game = (window as unknown as { __game: GameHooks }).__game;
      if (game.busy()) game.skip();
      return game.busy();
    });
    quiet = busy ? 0 : quiet + 1;
    await page.waitForTimeout(250);
  }
  // Then wait for the page's own fades (replies arriving, sheets sliding) to finish; endless
  // ones (a breathing lamp) are left alone.
  await page.waitForFunction(
    () =>
      document
        .getAnimations()
        .every(
          (animation) =>
            animation.playState !== 'running' ||
            animation.effect?.getComputedTiming().endTime === Infinity,
        ),
    null,
    { timeout: 10_000 },
  );
  await page.waitForTimeout(600);
}

export async function shootTo(page: Page, folder: string, file: string): Promise<void> {
  mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
  const target = path.join(folder, file);
  await saveScreenshot(page, target);
  console.log(`saved ${file} (${Math.round(statSync(target).size / 1024)} KB)`);
}
