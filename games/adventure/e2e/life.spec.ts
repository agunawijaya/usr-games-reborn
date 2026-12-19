import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { globSync, mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { OPENING, play, settle, shootTo, type GameHooks } from './book';

/**
 * Phase C item 26, the breath of life: every creature idling in its own room, water and lava
 * flowing, drops falling, in the game as played. `@life` takes one still per room for the art
 * review; `@life-recording` is the frame-stepped recording (under 45 s) for the owner.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-19-adventure/c4', import.meta.url),
);

interface LifeHooks extends GameHooks {
  arrange(setup: { location: number }, line: string): void;
  moment(name: string): boolean;
}
const hooks = (page: Page) => page.evaluate.bind(page);

/** Each room with its creature or its moving water, reached by one real move from next door. */
const ROOMS = [
  { name: 'bird', from: 12, move: 'west', stay: 6 },
  { name: 'dragon', from: 69, move: 'south', stay: 7 },
  { name: 'troll', from: 118, move: 'up', stay: 6 },
  { name: 'bear', from: 129, move: 'east', stay: 5.5 },
  { name: 'dwarf', from: 14, move: 'down', stay: 5, moment: 'dwarf-stands' },
  { name: 'waterfall', from: 91, move: 'north', stay: 5 },
  { name: 'volcano', from: 122, move: 'view', stay: 5 },
] as const;

const LIT = [...OPENING, 'light lamp'];

async function arrive(page: Page, room: (typeof ROOMS)[number]): Promise<void> {
  await hooks(page)(
    ({ from, move }) =>
      (window as never as { __game: LifeHooks }).__game.arrange({ location: from }, move),
    { from: room.from, move: room.move },
  );
  if ('moment' in room) {
    await hooks(page)(
      (name) => (window as never as { __game: LifeHooks }).__game.moment(name),
      room.moment,
    );
  }
}

for (const room of ROOMS) {
  test(`@life ${room.name}`, async ({ page }) => {
    await play(page, 'look=light', LIT);
    await arrive(page, room);
    await settle(page);
    await page.waitForTimeout(2500);
    await shootTo(page, OUTPUT, `life-${room.name}-light.webp`);
  });
}

/** Playwright's own ffmpeg build, so the recording needs nothing installed on the machine. */
function bundledFfmpeg(): string {
  const cache =
    process.env.PLAYWRIGHT_BROWSERS_PATH ??
    (process.platform === 'win32'
      ? path.join(process.env.LOCALAPPDATA ?? homedir(), 'ms-playwright')
      : path.join(homedir(), '.cache', 'ms-playwright'));
  const binary = process.platform === 'win32' ? 'ffmpeg-win64.exe' : 'ffmpeg-linux';
  const newest = globSync(path.join(cache, 'ffmpeg-*', binary).replaceAll('\\', '/'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .at(-1);
  if (!newest)
    throw new Error('Playwright\'s ffmpeg was not found; run "npx playwright install ffmpeg".');
  return newest;
}

test('@life-recording the breath of life, room by room', async ({ page }) => {
  test.setTimeout(3_600_000);
  const FPS = 24;
  await page.setViewportSize({ width: 1280, height: 720 });
  await play(page, 'look=light', LIT);
  await hooks(page)(() => (window as never as { __game: LifeHooks }).__game.hold());
  mkdirSync(OUTPUT, { recursive: true });
  const target = path.join(OUTPUT, 'breath-of-life-light.webm');
  // The bundled ffmpeg reads JPEG frames and carries only the VP9 encoder.
  const ffmpeg = spawn(
    bundledFfmpeg(),
    [
      ...['-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg'],
      ...['-framerate', String(FPS), '-i', 'pipe:0', '-an', '-c:v', 'libvpx-vp9'],
      ...['-b:v', '0', '-crf', '30', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4'],
      ...['-threads', '4', '-y', target],
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const exited = once(ffmpeg, 'exit');
  let frames = 0;
  const run = async (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * FPS); i++) {
      await hooks(page)(
        (s) => (window as never as { __game: LifeHooks }).__game.advance(s),
        1 / FPS,
      );
      ffmpeg.stdin.write(await page.screenshot({ type: 'jpeg', quality: 88 }));
      frames++;
    }
  };
  for (const room of ROOMS) {
    await arrive(page, room);
    await run(room.stay);
  }
  ffmpeg.stdin.end();
  await exited;
  console.log(
    `saved breath-of-life-light.webm (${Math.round(statSync(target).size / 1024)} KB, ${frames} frames, ${(frames / FPS).toFixed(1)} s)`,
  );
});

/**
 * Frame rate with the breath of life running: each living room at 1920×1080, the book left to
 * run for a few seconds, then its own fps counter read. Headless Chrome is not capped by vsync,
 * so these are headroom numbers.
 */
test('@life-fps frame rate in the living rooms', async ({ page }) => {
  test.setTimeout(600_000);
  const rows: string[] = [];
  for (const look of ['light', 'dark'] as const) {
    await play(page, `look=${look}`, LIT);
    for (const room of ROOMS) {
      await arrive(page, room);
      await settle(page);
      await page.waitForTimeout(4000);
      const fps = await page.evaluate(() =>
        Math.round((window as never as { __game: { fps(): number } }).__game.fps()),
      );
      rows.push(`| ${room.name} | ${look} | ${fps} |`);
    }
  }
  console.log(['| Room | Look | fps |', '| --- | --- | --- |', ...rows].join('\n'));
});
