import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, globSync, mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/**
 * The vertical slice on film: under a minute of a real session in the light look. A new hero
 * sets out, reads the waymarker, wins a fight with a battle of wits, plans a journey on the map,
 * trades at a post and walks on into the Ember Wood. Every frame is stepped by hand at 30 fps, so
 * the film is smooth however slowly the machine renders; the session itself adapts to whatever
 * the dice bring (a creature on the road is fought).
 */
const OUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-11-phantasia/slice', import.meta.url),
);
const FPS = 30;
const LIMIT_SECONDS = 58;
const SEED = process.env.RECORDING_SEED ?? 'slice-review';

type Snapshot = {
  cell: { cx: number; cy: number };
  hero: { x: number; z: number };
  fight: { foe: string; wits: boolean } | null;
  pending: string | null;
  busy: boolean;
  walking: boolean;
  mapOpen: boolean;
  landmarks: { kind: string; x: number; z: number }[];
  creatures: { id: string; x: number; z: number; visible: boolean }[];
  ended: unknown;
};

function bundledFfmpeg(): string {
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

test('@recording slice session, light', async ({ page }) => {
  test.setTimeout(2_400_000);
  mkdirSync(OUT, { recursive: true });
  const output = path.join(OUT, 'slice-session-light.webm');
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
      '40',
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
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/?fresh=1&look=light&seed=${SEED}`);
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
  await page.waitForTimeout(800);

  const run = (expression: string) =>
    page.evaluate(`(() => { const d = window.__ringward.debug(); return ${expression}; })()`);
  const snapshot = () => run('d.snapshot()') as Promise<Snapshot>;
  let frames = 0;
  const film = async (seconds: number) => {
    const count = Math.round(seconds * FPS);
    for (let k = 0; k < count && frames < LIMIT_SECONDS * FPS; k++, frames++) {
      await run(`d.advance(${1 / FPS}, 1)`);
      const jpeg = await page.screenshot({ type: 'jpeg', quality: 88 });
      if (!ffmpeg.stdin.write(jpeg)) await once(ffmpeg.stdin, 'drain');
    }
  };
  /** Films until nothing is playing out, up to a limit. */
  const filmUntilIdle = async (limit = 8) => {
    for (let waited = 0; waited < limit; waited += 0.5) {
      const s = await snapshot();
      if (!s.busy && !s.walking) return;
      await film(0.5);
    }
  };
  const fightOn = async () => {
    for (let k = 0; k < 12; k++) {
      const s = await snapshot();
      if (s.pending && s.pending !== 'trading-post' && s.pending !== 'cart') {
        await page.keyboard.press('1');
        await film(0.8);
        continue;
      }
      if (!s.fight || s.ended) return;
      await page.keyboard.press('1');
      await film(0.3);
      await filmUntilIdle();
    }
  };

  await run('d.hold()');
  await page.click('[data-new]');
  await film(2.4);
  await page.click('[data-word="Ruler"]');
  await page.click('[data-begin]');
  await film(2.6);

  // The waymarker: a path shown, then walked, then read.
  const start = await snapshot();
  const stone = start.landmarks.find((l) => l.kind === 'waymarker');
  if (stone) {
    await run(`d.propose(${stone.x}, ${stone.z})`);
    await film(1.2);
    await run(`d.walk(${stone.x}, ${stone.z})`);
    await filmUntilIdle(10);
    await film(1.6);
  }

  // A creature in the meadow: Strike, then a battle of wits, solved.
  const creature = (await snapshot()).creatures.find((c) => c.visible);
  if (creature) {
    await run(`d.walk(${creature.x}, ${creature.z})`);
    await filmUntilIdle(10);
  } else {
    await run(`d.send({ kind: 'seek-fight' })`);
    await filmUntilIdle();
  }
  await film(0.8);
  if ((await snapshot()).fight) {
    await page.keyboard.press('6');
    await film(2.2);
    const answer = (await run('d.state().fight?.wits?.answer ?? 0')) as number;
    await page.keyboard.press(String(answer + 1));
    await film(0.3);
    await filmUntilIdle();
  }
  await fightOn();
  await film(1);

  // The map: a journey planned to a place the hero knows, then the cloud-rise there.
  await page.keyboard.press('m');
  await film(1.4);
  await page.keyboard.press('Tab');
  await film(1.6);
  await page.keyboard.press('Enter');
  await film(0.3);
  if ((await snapshot()).mapOpen) {
    await page.keyboard.press('Escape');
    await film(0.4);
  }
  await filmUntilIdle();
  await fightOn();
  await film(1.5);

  // The trading post, found on the way out: a sale, then on.
  const postCell = (await run(`d.findLandmark('trading-post')`)) as {
    cx: number;
    cy: number;
  } | null;
  if (postCell) {
    await run(`d.journey(${JSON.stringify(postCell)})`);
    await film(0.3);
    await filmUntilIdle();
    await fightOn();
  }
  const here = await snapshot();
  const post = here.landmarks.find((l) => l.kind === 'trading-post');
  if (post) {
    await run(`d.walk(${post.x}, ${post.z})`);
    await filmUntilIdle(10);
    await fightOn();
    await film(1.4);
    if ((await snapshot()).pending === 'trading-post') {
      await page.click('.rw-stock__item:first-child .rw-button');
      await film(1.2);
      await page.keyboard.press('Escape');
      await film(0.6);
    }
  }

  // On into the Ember Wood among the falling leaves.
  await run(`d.journey({ cx: 5, cy: 3 })`);
  await film(0.3);
  await filmUntilIdle();
  await fightOn();
  const wood = await snapshot();
  await run(`d.walk(${wood.hero.x + 2}, ${wood.hero.z - 12})`);
  await film(LIMIT_SECONDS);

  ffmpeg.stdin.end();
  const [exitCode] = await exited;
  expect(exitCode).toBe(0);
  expect(existsSync(output)).toBe(true);
  console.log(
    `saved slice-session-light.webm (${Math.round(statSync(output).size / 1024)} KB, ${frames} frames)`,
  );
  expect(frames).toBeLessThanOrEqual(60 * FPS);
});
