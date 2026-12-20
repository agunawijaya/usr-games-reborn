import { expect, type Page, test } from '@playwright/test';
import { open, settle, startMatch, type RunView } from './helpers';

/**
 * Frame rate at 1920 × 1080 with full motion, over two seconds of a dice throw and of the home
 * celebration. Headless Chromium on a shared machine is slower than a player's browser, so the
 * bar is 50 frames a second and the numbers are printed.
 */

test.use({ viewport: { width: 1920, height: 1080 } });

const MIN_FPS = 50;

/** Counts animation frames over two seconds, starting by running `kickOff` in the same task. */
const measure = (page: Page, kickOff: string) =>
  page.evaluate(
    (script) =>
      new Promise<{ fps: number; worst: number }>((resolve) => {
        new Function(script)();
        let frames = 0;
        let last = performance.now();
        let worst = 0;
        const start = last;
        const tick = (now: number) => {
          frames++;
          worst = Math.max(worst, now - last);
          last = now;
          if (now - start < 2000) requestAnimationFrame(tick);
          else resolve({ fps: (frames * 1000) / (now - start), worst });
        };
        requestAnimationFrame(tick);
      }),
    kickOff,
  );

test('@perf the opening throw of the dice', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, { reduced: false });
  await page.getByTestId('hw-menu-match').click();
  await page.getByTestId('hw-opponent-gamekeeper').click();
  const result = await measure(
    page,
    "document.querySelector('[data-testid=hw-match-start]').click()",
  );
  console.log(
    `dice throw (opening): ${result.fps.toFixed(1)} fps, longest frame ${result.worst.toFixed(1)} ms`,
  );
  expect(result.fps).toBeGreaterThanOrEqual(MIN_FPS);
});

test('@perf a throw at my own roll, and the board after it', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, { reduced: false });
  await startMatch(page, { opponent: 'gamekeeper', length: 1, coach: false });
  let kind = await settle(page);
  if (kind === 'move') {
    // I started: play the opening move at once with the plan's first play, then wait for my roll.
    await page.evaluate(() => {
      const run = window.__hw!.run() as unknown as RunView;
      run.waiting!.resolve(run.plan.plays[0]);
    });
  }
  for (let i = 0; i < 12 && kind !== 'pre-roll'; i++) kind = await settle(page);
  expect(kind).toBe('pre-roll');
  const result = await measure(page, "window.__hw.run().action('roll')");
  console.log(
    `dice throw (my roll): ${result.fps.toFixed(1)} fps, longest frame ${result.worst.toFixed(1)} ms`,
  );
  expect(result.fps).toBeGreaterThanOrEqual(MIN_FPS);
});

test('@perf the home celebration, with a gammon', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, { reduced: false });
  await startMatch(page, { opponent: 'gamekeeper', length: 1, coach: false });
  await settle(page);
  const result = await measure(page, 'void window.__hw.stage().celebrate(true)');
  console.log(
    `home celebration: ${result.fps.toFixed(1)} fps, longest frame ${result.worst.toFixed(1)} ms`,
  );
  expect(result.fps).toBeGreaterThanOrEqual(MIN_FPS);
});
