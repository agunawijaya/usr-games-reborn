import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { globSync, mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { play, settle, shootTo, TO_THE_BIRD } from './book';

/**
 * The vertical slice for the owner's second checkpoint (prompt 21, phase A2): six review images
 * of the game being played, and a recording of a journey from the road down through the grate
 * into the cave. Run with `npx playwright test -c . --grep @slice`.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-11-adventure/a2', import.meta.url),
);
const shoot = (page: Page, file: string) => shootTo(page, OUTPUT, file);

test('@slice 1 the end of the road: doorway to the ground, the outlet in the side wall', async ({
  page,
}) => {
  await page.goto('/atelier.html?plate=road&look=light', { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
  await page.waitForTimeout(1200);
  await shoot(page, 'a2-01-end-of-road-light.webp');
});

test('@slice 2 the glimpse keeps step: lamp and keys taken, gone from the shelf', async ({
  page,
}) => {
  await play(page, 'look=light', ['no', 'in', 'take keys', 'take lamp', 'out']);
  await page.evaluate(() =>
    (window as unknown as { __game: { lookCloser(view: string): void } }).__game.lookCloser('door'),
  );
  await page.waitForTimeout(1500);
  await shoot(page, 'a2-02-well-house-door-after-taking-light.webp');
});

test('@slice 3 inside the well house, played', async ({ page }) => {
  await play(page, 'look=light', ['no', 'in']);
  await shoot(page, 'a2-03-inside-the-well-house-light.webp');
});

test('@slice 4 the bird chamber, with a tag on the bird', async ({ page }) => {
  await play(page, 'look=dark', TO_THE_BIRD);
  const stage = page.locator('main.stage');
  const box = (await stage.boundingBox())!;
  await settle(page);
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.67);
  await page.waitForTimeout(600);
  await shoot(page, 'a2-04-bird-chamber-dark.webp');
});

test('@slice 5 the Hall of the Mountain King, with the snake', async ({ page }) => {
  await play(page, 'look=dark', [...TO_THE_BIRD, 'take bird', 'west', 'down', 'down']);
  await shoot(page, 'a2-05-mountain-king-dark.webp');
});

test('@slice 6 Classic: the 1977 rules, the instructions question answered', async ({ page }) => {
  await play(page, 'mode=classic&look=light', ['yes']);
  await shoot(page, 'a2-06-classic-instructions-light.webp');
});

/** Playwright's own ffmpeg build, so the recording needs nothing installed on the machine. */
function bundledFfmpeg(): string {
  const cache =
    process.env.PLAYWRIGHT_BROWSERS_PATH ?? path.join(homedir(), '.cache', 'ms-playwright');
  const newest = globSync(path.join(cache, 'ffmpeg-*', 'ffmpeg-linux'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .at(-1);
  if (!newest)
    throw new Error('Playwright\'s ffmpeg was not found; run "npx playwright install ffmpeg".');
  return newest;
}

type Game = { command(line: string): void; hold(): void; advance(seconds: number): void };

/** Frame-stepped recording: the clock is held and stepped, each frame piped to the encoder. */
test('@slice-recording a journey from the road into the cave', async ({ page }) => {
  test.setTimeout(3_600_000);
  const FPS = 24;
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/play.html?fresh&look=light', { waitUntil: 'commit' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
  await page.evaluate(() => (window as unknown as { __game: Game }).__game.hold());
  mkdirSync(OUTPUT, { recursive: true });
  const target = path.join(OUTPUT, 'a2-journey-light.webm');
  // Playwright's ffmpeg build reads JPEG frames and carries only the VP9 encoder.
  const ffmpeg = spawn(
    bundledFfmpeg(),
    [
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-c:v',
      'mjpeg',
      '-framerate',
      String(FPS),
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libvpx-vp9',
      '-b:v',
      '0',
      '-crf',
      '30',
      '-row-mt',
      '1',
      '-deadline',
      'good',
      '-cpu-used',
      '4',
      '-threads',
      '4',
      '-y',
      target,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const exited = once(ffmpeg, 'exit');
  let frames = 0;
  const run = async (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * FPS); i++) {
      await page.evaluate(
        (s) => (window as unknown as { __game: Game }).__game.advance(s),
        1 / FPS,
      );
      ffmpeg.stdin.write(await page.screenshot({ type: 'jpeg', quality: 88 }));
      frames++;
    }
  };
  await run(2.5);
  for (const [line, seconds] of [
    ['no', 2.0],
    ['in', 2.6],
    ['take lamp', 1.4],
    ['take keys', 1.4],
    ['out', 2.6],
    ['south', 2.4],
    ['south', 2.4],
    ['south', 2.6],
    ['unlock grate', 1.6],
    ['down', 3.4],
    ['west', 2.6],
    ['light lamp', 1.6],
    ['west', 2.8],
    ['up', 1.2],
    ['west', 2.8],
    ['west', 3.0],
  ] as const) {
    await page.evaluate((l) => (window as unknown as { __game: Game }).__game.command(l), line);
    await run(seconds);
  }
  ffmpeg.stdin.end();
  await exited;
  console.log(
    `saved a2-journey-light.webm (${Math.round(statSync(target).size / 1024)} KB, ${frames} frames)`,
  );
});

/** The screens round the book, for the art review of the slice. */
test.describe('@slice-extras', () => {
  test('title screen', async ({ page }) => {
    await page.goto('/play.html?look=light', { waitUntil: 'commit' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
    await page.waitForTimeout(1800);
    await shoot(page, 'extras/title-light.webp');
  });

  test('onboarding', async ({ page }) => {
    await page.goto('/play.html?fresh&mode=storybook&tour&look=light', { waitUntil: 'commit' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120_000 });
    await settle(page);
    await shoot(page, 'extras/onboarding-light.webp');
  });

  test('map, hint and bag after the first rooms', async ({ page }) => {
    await play(page, 'mode=storybook&look=light', TO_THE_BIRD);
    await page.evaluate(() =>
      (window as unknown as { __game: { openMap(): void } }).__game.openMap(),
    );
    await page.waitForTimeout(900);
    await shoot(page, 'extras/map-light.webp');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Hint' }).click();
    await page.waitForTimeout(700);
    await shoot(page, 'extras/hint-light.webp');
    await page.keyboard.press('Escape');
    await page.locator('.bag').click();
    await page.waitForTimeout(700);
    await shoot(page, 'extras/bag-light.webp');
  });

  test('the death page, after a jump at the fissure', async ({ page }) => {
    await play(page, 'mode=storybook&look=dark', [
      ...TO_THE_BIRD,
      'take bird',
      'west',
      'down',
      'west',
      'jump',
    ]);
    await page.waitForTimeout(2200);
    await shoot(page, 'extras/death-dark.webp');
  });
});
