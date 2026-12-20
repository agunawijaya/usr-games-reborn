import { expect, type Page, test } from '@playwright/test';
import type { Position } from '../src/engine/board';
import { logOf, open, planComplete, nextStep, stepByMouse, type RunView } from './helpers';

/**
 * The Daily Position on a fixed date: the position is the same on every load of that date, the
 * best play of the plan can be played by mouse, and the results card carries Share and the
 * Hall's `daily` flag.
 */

const DATE = '2026-12-19';

async function openDaily(page: Page, date = DATE) {
  await open(page, { date });
  await page.getByTestId('hw-menu-daily').click();
  await expect(page.getByTestId('hw-daily')).toBeVisible();
  await page.getByTestId('hw-daily-play').click();
  // The puzzle is worked out in the coach's worker: it can take a while.
  await page.waitForFunction(
    () => {
      const run = window.__hw?.run() as unknown as RunView | null;
      return run?.phase === 'play' && run.plan;
    },
    undefined,
    { timeout: 90_000 },
  );
}

/** The set position and the dice, as one string. */
const puzzleKey = (page: Page) =>
  page.evaluate(() => {
    const run = window.__hw!.run() as unknown as RunView;
    const p = run.origin;
    return JSON.stringify([p.sides[0], p.sides[1], run.puzzle.dice]);
  });

test('play the first play of the plan by mouse, Confirm, and the card shares', async ({ page }) => {
  test.setTimeout(180_000);
  await openDaily(page);
  const plays = await page.evaluate(
    () => (window.__hw!.run() as unknown as RunView).plan.plays.length,
  );
  expect(plays).toBeGreaterThan(0);
  while (!(await planComplete(page))) {
    const step = await nextStep(page, true);
    expect(step).not.toBeNull();
    await stepByMouse(page, step!);
  }
  const first = await page.evaluate(() => {
    const plan = (window.__hw!.run() as unknown as RunView).plan;
    const key = (p: Position) => JSON.stringify([p.sides[0], p.sides[1]]);
    return key(plan.plays[0]!.result) === key(plan.position);
  });
  expect(first, 'the board shows the first play of the plan').toBe(true);

  await page.getByTestId('hw-confirm').click();
  // The answer is shown for a moment before the card.
  await expect(page.getByTestId('hw-results')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('hw-results-share')).toBeVisible();
  await expect(page.locator('.hw-results__subtitle')).toContainText('Daily Position');
  const results = (await logOf(page, 'result')) as {
    daily?: boolean;
    outcome: string;
    presentation: string;
  }[];
  expect(results).toHaveLength(1);
  expect(results[0]).toMatchObject({ daily: true, outcome: 'complete', presentation: 'game' });

  await page.getByTestId('hw-results-share').click();
  await page.waitForFunction(() => (window.__hwLog ?? []).some((e) => e.kind === 'share'));
  const shared = (await logOf(page, 'share'))[0] as string;
  expect(shared).toContain('Homeward');
  console.log(`share line: ${shared.replace(/\n/g, ' | ')}`);
});

test('the same date gives the same position twice, another date another', async ({ page }) => {
  test.setTimeout(240_000);
  await openDaily(page);
  const first = await puzzleKey(page);
  await openDaily(page);
  expect(await puzzleKey(page)).toBe(first);
  await openDaily(page, '2026-12-20');
  expect(await puzzleKey(page)).not.toBe(first);
});
