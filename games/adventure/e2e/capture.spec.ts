import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, globSync, mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';

interface PreviewBook {
  command(text: string): void;
  hold(): void;
  advance(seconds: number): void;
  release(): void;
  skip(): void;
  state(): {
    room: string;
    places: { axe: 'nowhere' | 'bag' | { room: string; spot: string } };
    dwarfHasThrown: boolean;
    carried: string[];
    axeVisibleInRoom: string | null;
  };
  set(name: 'hit' | 'lowLamp' | 'dark' | 'reducedMotion', on: boolean): void;
}

/** The page installs these hooks on `window.__book`; the smoke test reads the same declaration. */
declare global {
  interface Window {
    __ready?: boolean;
    __book: PreviewBook;
  }
}

const OUTPUT_FOLDER = fileURLToPath(
  new URL('../../../docs/review/2026-12-07-adventure', import.meta.url),
);
const RECORDING_FPS = 30;
const RECORDING_SECONDS = 18;

type Look = 'light' | 'dark';

const book = {
  command: (page: Page, text: string) => page.evaluate((t) => window.__book.command(t), text),
  skip: (page: Page) => page.evaluate(() => window.__book.skip()),
  hold: (page: Page) => page.evaluate(() => window.__book.hold()),
  release: (page: Page) => page.evaluate(() => window.__book.release()),
  advance: (page: Page, seconds: number) => page.evaluate((s) => window.__book.advance(s), seconds),
  state: (page: Page) => page.evaluate(() => window.__book.state()),
  set: (page: Page, name: 'hit' | 'lowLamp' | 'dark' | 'reducedMotion', on: boolean) =>
    page.evaluate(([n, value]) => window.__book.set(n as 'lowLamp', value as boolean), [
      name,
      on,
    ] as const),
};

async function openBook(page: Page, query: string): Promise<void> {
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => window.__ready === true);
}

async function capture(page: Page, fileName: string): Promise<void> {
  mkdirSync(OUTPUT_FOLDER, { recursive: true });
  const file = path.join(OUTPUT_FOLDER, fileName);
  await saveScreenshot(page, file);
  console.log(`saved ${fileName} (${statSync(file).size} bytes)`);
}

for (const look of ['light', 'dark'] as const satisfies readonly Look[]) {
  test(`@capture review frames, ${look} look`, async ({ page }) => {
    await openBook(page, `look=${look}`);
    await book.skip(page);
    await page.waitForTimeout(600);
    await capture(page, `scene1-road-${look}.webp`);

    await book.command(page, 'go south');
    await book.skip(page);
    await page.waitForTimeout(300);
    // Holding the clock lets the page turn and the axe throw be caught at an exact moment.
    await book.hold(page);
    await book.command(page, 'go down');
    await book.advance(page, 0.45);
    await capture(page, `scene2-page-turn-${look}.webp`);

    // A single large step ends the move; the dwarf's ambush starts at once, and 1.36 s in the axe is airborne.
    await book.advance(page, 3);
    await book.advance(page, 1.36);
    await capture(page, `scene3-axe-flight-${look}.webp`);

    await book.skip(page);
    await book.command(page, 'take axe');
    await book.skip(page);
    await book.release(page);
    await page.waitForTimeout(600);
    await capture(page, `scene3-axe-taken-${look}.webp`);
    await expect(page.locator('.bag-count')).toHaveText('1');
    expect((await book.state(page)).places.axe).toBe('bag');

    await book.command(page, 'go west');
    await book.skip(page);
    await page.waitForTimeout(800);
    await capture(page, `scene4-snake-tilted-${look}.webp`);

    await book.set(page, 'lowLamp', true);
    await page.waitForTimeout(1500);
    await capture(page, `scene4-low-lamp-${look}.webp`);
  });
}

interface Cue {
  at: number;
  run: (page: Page) => Promise<unknown>;
}

const RECORDING_CUES: Cue[] = [
  { at: 2.6, run: (page) => book.command(page, 'go south') },
  { at: 5.0, run: (page) => book.command(page, 'go down') },
  { at: 10.2, run: (page) => book.command(page, 'take axe') },
  { at: 11.6, run: (page) => book.command(page, 'go west') },
  { at: 14.4, run: (page) => book.set(page, 'lowLamp', true) },
  { at: 16.2, run: (page) => book.command(page, 'drop axe') },
];

/** Playwright's own ffmpeg build, so the recording needs nothing installed on the machine. */
function findBundledFfmpeg(): string {
  const cache =
    process.env.PLAYWRIGHT_BROWSERS_PATH ?? path.join(homedir(), '.cache', 'ms-playwright');
  const candidates = globSync(path.join(cache, 'ffmpeg-*', 'ffmpeg-linux'));
  const newest = candidates.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
  if (!newest) {
    throw new Error(
      `Playwright's ffmpeg was not found under ${cache}; run "npx playwright install ffmpeg".`,
    );
  }
  return newest;
}

test('@capture recording, light look', async ({ page }) => {
  mkdirSync(OUTPUT_FOLDER, { recursive: true });
  const output = path.join(OUTPUT_FOLDER, 'path-light.webm');
  const ffmpeg = spawn(
    findBundledFfmpeg(),
    [
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-c:v',
      'mjpeg',
      '-framerate',
      String(RECORDING_FPS),
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      // Playwright's own ffmpeg build carries only the VP9 encoder; still a .webm.
      'libvpx-vp9',
      '-b:v',
      '0',
      '-crf',
      '28',
      '-row-mt',
      '1',
      '-deadline',
      'good',
      '-cpu-used',
      '4',
      '-threads',
      '4',
      '-y',
      output,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const exited = once(ffmpeg, 'exit');

  await openBook(page, 'look=light&hold');

  // Every frame is stepped by hand, so the film is smooth at 30 fps however slowly the machine renders.
  let nextCue = 0;
  for (let frame = 0; frame <= RECORDING_SECONDS * RECORDING_FPS; frame++) {
    const now = frame / RECORDING_FPS;
    while (nextCue < RECORDING_CUES.length && RECORDING_CUES[nextCue]!.at <= now) {
      await RECORDING_CUES[nextCue]!.run(page);
      nextCue++;
    }
    await book.advance(page, 1 / RECORDING_FPS);
    const jpeg = await page.screenshot({ type: 'jpeg', quality: 88 });
    if (!ffmpeg.stdin.write(jpeg)) await once(ffmpeg.stdin, 'drain');
  }
  ffmpeg.stdin.end();

  const [exitCode] = await exited;
  expect(exitCode).toBe(0);
  expect(existsSync(output)).toBe(true);
  const { size } = statSync(output);
  console.log(`saved path-light.webm (${size} bytes)`);
  expect(RECORDING_SECONDS).toBeLessThan(30);
});
