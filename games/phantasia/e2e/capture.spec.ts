import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, globSync, mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';
import { advance, call, openPreview } from './hooks';

const OUTPUT_FOLDER = fileURLToPath(
  new URL('../../../docs/review/2026-12-08-phantasia', import.meta.url),
);
const RECORDING_FPS = 30;
const RECORDING_SECONDS = 38;
/** Game time spent before the recording starts, so the rival is about to stop on the ridge. */
const RIVAL_LEAD_IN = 23;

type Look = 'light' | 'dark';

async function capture(page: Page, fileName: string): Promise<void> {
  mkdirSync(OUTPUT_FOLDER, { recursive: true });
  const kilobytes = await saveScreenshot(page, path.join(OUTPUT_FOLDER, fileName));
  console.log(`saved ${fileName} (${kilobytes} KB)`);
}

/** Lets the walk, the creature or the duel play on until a condition holds. */
async function until(page: Page, check: () => Promise<boolean>, limitSeconds = 20): Promise<void> {
  for (let waited = 0; waited < limitSeconds; waited += 0.5) {
    if (await check()) return;
    await advance(page, 0.5, 2);
  }
  throw new Error('the preview did not reach the expected state in time');
}

const phase = async (page: Page) => (await call(page, 'state')).encounter?.phase;

for (const look of ['light', 'dark'] as const satisfies readonly Look[]) {
  test(`@capture review frames, ${look} look`, async ({ page }) => {
    await openPreview(page, `look=${look}&hold&scene=1`);
    await call(page, 'hidePanel');

    // Scene 1: the hero at the waymarker while the rival stops on the ridge to look.
    await advance(page, RIVAL_LEAD_IN + 4.5, 12);
    await capture(page, `scene1-waymarker-${look}.webp`);
    await call(page, 'propose', -3.6, -8);
    await advance(page, 0.3, 1);
    await capture(page, `scene1-path-marker-${look}.webp`);

    await call(page, 'map', true);
    await advance(page, 0.2, 1);
    await capture(page, `world-map-${look}.webp`);

    // Scene 2: travel, then walk into the wood among the falling leaves.
    await call(page, 'travel', 'ember-wood');
    await advance(page, 2, 8);
    await call(page, 'walkTo', 1.0, -9);
    await advance(page, 3.2, 8);
    await capture(page, `scene2-walk-${look}.webp`);
    await until(page, async () => (await phase(page)) === 'emerging');
    await advance(page, 2.6, 8);
    await capture(page, `scene2-boar-steps-out-${look}.webp`);
    await until(page, async () => (await phase(page)) === 'choosing');

    // Mid-fight: the moment the first blow lands, with the card bar showing.
    await call(page, 'play', 'strike');
    await advance(page, 0.42, 3);
    await capture(page, `scene2-fight-${look}.webp`);
    await expect(page.locator('.cards')).toBeVisible();

    // Scene 3: the standing stones and the choice.
    await call(page, 'jump', 'last-mile');
    await call(page, 'walkTo', 0, -9.6);
    await advance(page, 12, 20);
    expect((await call(page, 'state')).choosing).toBe(true);
    await advance(page, 2, 6);
    await capture(page, `scene3-stones-choice-${look}.webp`);
  });
}

interface Cue {
  at: number;
  run: (page: Page) => Promise<unknown>;
}

/** The scripted path: a walk, the map, one ring travel, the encounter and the whole fight. */
const RECORDING_CUES: Cue[] = [
  { at: 0.8, run: (page) => call(page, 'propose', -2.4, -3.2) },
  { at: 1.9, run: (page) => call(page, 'confirm') },
  { at: 5.2, run: (page) => call(page, 'map', true) },
  { at: 6.6, run: (page) => call(page, 'travel', 'ember-wood') },
  { at: 8.4, run: (page) => call(page, 'propose', 1.0, -9) },
  { at: 9.2, run: (page) => call(page, 'confirm') },
];

/** Plays Strike whenever the duel is waiting for a choice: the seeded fight is won in five. */
async function fightOn(page: Page): Promise<void> {
  if ((await phase(page)) === 'choosing') await call(page, 'play', 'strike');
}

/** Playwright's own ffmpeg build, so the recording needs nothing installed on the machine. */
function findBundledFfmpeg(): string {
  const cache =
    process.env.PLAYWRIGHT_BROWSERS_PATH ?? path.join(homedir(), '.cache', 'ms-playwright');
  const newest = globSync(path.join(cache, 'ffmpeg-*', 'ffmpeg-linux'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .at(-1);
  if (!newest)
    throw new Error(
      `Playwright's ffmpeg was not found under ${cache}; run "npx playwright install ffmpeg".`,
    );
  return newest;
}

test('@capture recording, light look', async ({ page }) => {
  mkdirSync(OUTPUT_FOLDER, { recursive: true });
  const output = path.join(OUTPUT_FOLDER, 'scripted-path-light.webm');
  // Playwright's own ffmpeg build carries only the VP9 encoder; still a .webm.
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
      'libvpx-vp9',
      '-b:v',
      '0',
      '-crf',
      '42',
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

  await openPreview(page, 'look=light&hold&scene=1');
  await call(page, 'hidePanel');
  await advance(page, RIVAL_LEAD_IN, 8);

  // Every frame is stepped by hand, so the film is smooth at 30 fps however slowly the machine renders.
  let nextCue = 0;
  for (let frame = 0; frame <= RECORDING_SECONDS * RECORDING_FPS; frame++) {
    const now = frame / RECORDING_FPS;
    while (nextCue < RECORDING_CUES.length && RECORDING_CUES[nextCue]!.at <= now) {
      await RECORDING_CUES[nextCue]!.run(page);
      nextCue++;
    }
    if (frame % 6 === 0) await fightOn(page);
    await call(page, 'advance', 1 / RECORDING_FPS, 1);
    const jpeg = await page.screenshot({ type: 'jpeg', quality: 86 });
    if (!ffmpeg.stdin.write(jpeg)) await once(ffmpeg.stdin, 'drain');
  }
  ffmpeg.stdin.end();

  const [exitCode] = await exited;
  expect(exitCode).toBe(0);
  expect(existsSync(output)).toBe(true);
  const state = await call(page, 'state');
  console.log(
    `saved scripted-path-light.webm (${statSync(output).size} bytes); encounter ${JSON.stringify(state.encounter)}`,
  );
  expect(state.encounter?.phase).toBe('won');
  expect(RECORDING_SECONDS).toBeLessThanOrEqual(40);
});
