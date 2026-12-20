import { expect, type Page, test } from '@playwright/test';
import {
  hurry,
  logOf,
  open,
  playPlan,
  resignGame,
  settle,
  startMatch,
  type RunView,
} from './helpers';

/**
 * The doubling cube in a three-point match against the Strategist: the person offering it, the
 * Strategist offering it (made to by a push on its mind, since it rarely wants to at a given
 * moment), Take and Pass both ways, and the reasons the Double button gives when it is shut.
 */

const kindOf = (page: Page) => settle(page);

/** Plays turns by mouse until the person is asked to roll with the cube open to them. */
async function toMyRoll(page: Page, limit = 40) {
  for (let i = 0; i < limit; i++) {
    const kind = await kindOf(page);
    if (kind === 'pre-roll') return;
    if (kind === 'move') {
      await playPlan(page, 'mouse');
      await page.getByTestId('hw-confirm').click();
      await page.waitForFunction(
        () => (window.__hw!.run() as unknown as RunView)?.waiting?.kind !== 'move',
      );
    } else if (kind === 'answer' || kind === 'next') throw new Error(`stopped at ${kind}`);
  }
  throw new Error('never my roll');
}

async function begin(page: Page, length: 1 | 3 = 3) {
  await open(page);
  await startMatch(page, { opponent: 'strategist', length, cube: length > 1, coach: false });
  await hurry(page);
}

/** Makes the Strategist's mind say what the test wants it to, from now on. */
const push = (page: Page, mind: { doubles?: boolean; takes?: boolean }) =>
  page.evaluate((wanted) => {
    const run = window.__hw!.run() as unknown as RunView;
    const strategist = run.minds[1]!;
    const { doubles, takes } = wanted;
    if (doubles !== undefined) strategist.wantsToDouble = () => doubles;
    if (takes !== undefined) strategist.takes = () => takes;
  }, mind);

const cubeOf = (page: Page) =>
  page.evaluate(() => {
    const state = (window.__hw!.run() as unknown as RunView).state;
    return {
      value: state.cube.value as number,
      owner: state.cube.owner as number | null,
      phase: state.phase as string,
    };
  });

test('I offer the cube and the Strategist takes: the cube is at 2 and it holds it', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await begin(page);
  await push(page, { takes: true });
  await toMyRoll(page);
  const double = page.getByTestId('hw-double');
  await expect(double).not.toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('d');
  await page.waitForFunction(() => {
    const state = (window.__hw!.run() as unknown as RunView).state;
    return state.cube.value === 2;
  });
  expect(await cubeOf(page)).toMatchObject({ value: 2, owner: 1 });
  await expect(page.locator('.hw-pad__note')).toHaveText(/Cube at 2, Strategist/);
  // It rolls on: the game goes on with the cube on the Strategist's side.
  expect(['move', 'roll']).toContain((await cubeOf(page)).phase);

  // At my next roll the cube is theirs: the button says so.
  await toMyRoll(page);
  await expect(double).toHaveAttribute('aria-disabled', 'true');
  await expect(double).toHaveAttribute('data-reason', /holds the cube/);
});

test('I offer the cube and the Strategist passes: I win the game at once', async ({ page }) => {
  test.setTimeout(180_000);
  await begin(page);
  await push(page, { takes: false });
  await toMyRoll(page);
  await page.getByTestId('hw-double').click();
  await page.waitForFunction(
    () => (window.__hw!.run() as unknown as RunView).waiting?.kind === 'next',
  );
  const state = await cubeOf(page);
  expect(state.phase).toBe('over');
  const banner = page.getByTestId('hw-banner');
  await expect(banner).toContainText('You win');
  await expect(banner).toContainText('1 point');
  const winner = await page.evaluate(() => (window.__hw!.run() as unknown as RunView).state.result);
  expect(winner).toMatchObject({ winner: 0, points: 1 });
  await expect(page.locator('.hw-pad')).toContainText('1');
});

test('the Strategist offers the cube and I take it: it is at 2 and mine', async ({ page }) => {
  test.setTimeout(180_000);
  await begin(page);
  await push(page, { doubles: true });
  let kind = '';
  for (let i = 0; i < 40 && kind !== 'answer'; i++) {
    kind = await kindOf(page);
    if (kind === 'pre-roll') await page.getByTestId('hw-roll').click();
    else if (kind === 'move') {
      await playPlan(page, 'mouse');
      await page.getByTestId('hw-confirm').click();
      await page.waitForFunction(
        () => (window.__hw!.run() as unknown as RunView)?.waiting?.kind !== 'move',
      );
    }
  }
  expect(kind).toBe('answer');
  const banner = page.getByTestId('hw-banner');
  await expect(banner).toContainText('offers the cube at 2');
  await expect(page.getByTestId('hw-take')).toBeVisible();
  await expect(page.getByTestId('hw-pass')).toBeVisible();
  await page.keyboard.press('t');
  await expect(banner).toBeHidden();
  expect(await cubeOf(page)).toMatchObject({ value: 2, owner: 0 });
  await expect(page.locator('.hw-pad__note')).toHaveText('Cube at 2, yours');
  await expect(page.locator('.hw-coach__lead')).toContainText('You take');
});

test('the Strategist offers the cube and I pass: it wins the game for 1', async ({ page }) => {
  test.setTimeout(180_000);
  await begin(page);
  await push(page, { doubles: true });
  let kind = '';
  for (let i = 0; i < 40 && kind !== 'answer'; i++) {
    kind = await kindOf(page);
    if (kind === 'pre-roll') await page.getByTestId('hw-roll').click();
    else if (kind === 'move') {
      await playPlan(page, 'mouse');
      await page.getByTestId('hw-confirm').click();
      await page.waitForFunction(
        () => (window.__hw!.run() as unknown as RunView)?.waiting?.kind !== 'move',
      );
    }
  }
  expect(kind).toBe('answer');
  await page.getByTestId('hw-pass').click();
  await page.waitForFunction(
    () => (window.__hw!.run() as unknown as RunView).waiting?.kind === 'next',
  );
  const banner = page.getByTestId('hw-banner');
  await expect(banner).toContainText('Strategist wins');
  await expect(banner).toContainText('1 point');
  const score = await page.evaluate(() => (window.__hw!.run() as unknown as RunView).match.score);
  expect(score).toEqual([0, 1]);
  expect(await cubeOf(page)).toMatchObject({ phase: 'over' });
});

test('Double says why not: the Crawford game, and a one-point game', async ({ page }) => {
  test.setTimeout(240_000);
  await begin(page);
  // Two games resigned put the Strategist one point short of the match: the next is Crawford.
  for (let game = 0; game < 2; game++) {
    const kind = await kindOf(page);
    expect(['pre-roll', 'move']).toContain(kind);
    await resignGame(page);
    await page.waitForFunction(
      () => (window.__hw!.run() as unknown as RunView).waiting?.kind === 'next',
      undefined,
      {
        timeout: 30_000,
      },
    );
    if (game === 1) await expect(page.getByTestId('hw-banner')).toContainText('Crawford');
    await page.getByTestId('hw-next').click();
    await page.waitForFunction(
      () => (window.__hw!.run() as unknown as RunView).waiting?.kind !== 'next',
    );
  }
  expect(await page.evaluate(() => (window.__hw!.run() as unknown as RunView).match.score)).toEqual(
    [0, 2],
  );
  await toMyRoll(page);
  const double = page.getByTestId('hw-double');
  await expect(double).toHaveAttribute('aria-disabled', 'true');
  await expect(double).toHaveAttribute('data-reason', /Crawford/);
  await expect(page.locator('.hw-pad__note')).toHaveText(/Crawford/);
  // The shut button does nothing when pressed.
  await page.keyboard.press('d');
  expect((await cubeOf(page)).value).toBe(1);
});

test('a one-point game has no cube, and the Double button says so', async ({ page }) => {
  test.setTimeout(120_000);
  await begin(page, 1);
  await toMyRoll(page);
  const double = page.getByTestId('hw-double');
  await expect(double).toHaveAttribute('aria-disabled', 'true');
  const reason = (await double.getAttribute('data-reason'))!;
  expect(reason).toBe('No cube in a one-point game');
  await expect(page.locator('.hw-pad__note')).toHaveText('No cube in a one-point game');
  expect(await page.evaluate(() => window.__hw!.stage().cube)).toBeNull();
  expect(await logOf(page, 'result')).toHaveLength(0);
});
