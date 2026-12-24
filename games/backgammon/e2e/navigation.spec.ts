import { expect, type Page, test } from '@playwright/test';
import {
  hurry,
  logOf,
  open,
  playPlan,
  quickResults,
  resignGame,
  settle,
  startMatch,
  stateKey,
  type RunView,
} from './helpers';

/**
 * Every way in and out of Homeward as the Hall's player would use it: Escape on the title and
 * on each page of the game menu, the results card's three buttons and Play again, the pause
 * menu's items, a paused clock, and a match picked up again after a reload.
 */

const navigations = async (page: Page) => (await logOf(page, 'navigate')) as string[];

test('Escape on the title goes back to the Hall; on a page it goes back to the title', async ({
  page,
}) => {
  await open(page);
  await page.keyboard.press('Escape');
  expect(await navigations(page)).toEqual(['hall']);

  const pages: { key: string; testid: string }[] = [
    { key: 'm', testid: 'hw-match-setup' },
    { key: 'l', testid: 'hw-learn' },
    { key: 'd', testid: 'hw-daily' },
    { key: '?', testid: 'hw-help' },
    { key: 's', testid: 'hw-settings' },
  ];
  for (const { key, testid } of pages) {
    await page.keyboard.press(key);
    await expect(page.getByTestId(testid), `${key} opens ${testid}`).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('hw-title')).toBeVisible();
    await expect(page.getByTestId(testid)).toHaveCount(0);
  }
  // None of those Escapes left the game.
  expect(await navigations(page)).toEqual(['hall']);

  // The page's own back button does the same, with the mouse.
  await page.getByTestId('hw-menu-learn').click();
  await page.getByTestId('hw-page-back').click();
  await expect(page.getByTestId('hw-title')).toBeVisible();
});

test('Escape from a focused radio or switch goes back to the title', async ({ page }) => {
  await open(page);
  await page.getByTestId('hw-menu-match').click();
  await page.locator('#hw-opponent-strategist').focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('hw-title')).toBeVisible();

  await page.getByTestId('hw-menu-settings').click();
  await expect(page.getByTestId('hw-settings')).toBeVisible();
  await page.locator('[data-testid=hw-settings] input[type=checkbox]').first().focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('hw-title')).toBeVisible();
});

test.describe('the results card', () => {
  test('Game menu goes to the title', async ({ page }) => {
    await open(page);
    await quickResults(page);
    await page.getByTestId('hw-results-menu').click();
    await expect(page.getByTestId('hw-title')).toBeVisible();
    await expect(page.getByTestId('hw-results')).toHaveCount(0);
    expect(await logOf(page, 'result')).toHaveLength(1);
  });

  test('Back to the Hall asks the Hall to go back', async ({ page }) => {
    await open(page);
    await quickResults(page);
    await page.getByTestId('hw-results-hall').click();
    expect(await navigations(page)).toEqual(['hall']);
  });

  test('Play again (R) starts the same kind of game again', async ({ page }) => {
    await open(page);
    await quickResults(page);
    const before = await page.evaluate(
      () => (window.__hw!.run() as unknown as RunView).options.seed,
    );
    await page.keyboard.press('r');
    await expect(page.getByTestId('hw-results')).toHaveCount(0);
    await page.waitForFunction(
      () => window.__hw!.mode() === 'play' && (window.__hw!.run() as unknown as RunView)?.waiting,
    );
    const after = await page.evaluate(() => {
      const run = window.__hw!.run() as unknown as RunView;
      return { seed: run.options.seed, length: run.options.length, score: run.match.score };
    });
    expect(after.seed).not.toBe(before);
    expect(after.length).toBe(1);
    expect(after.score).toEqual([0, 0]);
  });
});

test('the pause menu carries the coach and Resign; Resign asks first, then ends the game', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page);
  await startMatch(page, { opponent: 'gamekeeper', length: 1 });
  await hurry(page);
  await settle(page);
  const labels = await page.evaluate(() => window.__hwItems!().map((item) => item.label));
  expect(labels).toEqual(['Turn the coach off', 'Resign this game']);

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('workbench-pause')).toContainText('Resign this game');
  await page.keyboard.press('Escape');

  // The coach item turns the coach off and renames itself.
  await page.evaluate(() => window.__hwItems!()[0]!.run());
  expect(await page.evaluate(() => window.__hwItems!().map((item) => item.label))).toEqual([
    'Turn the coach on',
    'Resign this game',
  ]);
  await expect(page.locator('.hw-coach__title')).toHaveText('Gamekeeper');

  // Resign: a question first; "N" keeps playing.
  await page.evaluate(() =>
    window.__hwItems!()
      .find((item) => item.id === 'resign')!
      .run(),
  );
  const banner = page.getByTestId('hw-banner');
  await expect(banner).toContainText('Resign this game?');
  await page.keyboard.press('n');
  await expect(banner).toBeHidden();
  expect(
    await page.evaluate(() => (window.__hw!.run() as unknown as RunView).state.phase),
  ).not.toBe('over');
  expect(await logOf(page, 'result')).toHaveLength(0);

  await resignGame(page);
  await page.waitForFunction(
    () => (window.__hw!.run() as unknown as RunView).waiting?.kind === 'next',
    undefined,
    {
      timeout: 30_000,
    },
  );
  await page.getByTestId('hw-next').click();
  await expect(page.getByTestId('hw-results')).toBeVisible();
  const results = (await logOf(page, 'result')) as { outcome: string }[];
  expect(results).toHaveLength(1);
  expect(results[0]!.outcome).toBe('loss');
});

test('a paused game does not move its clock', async ({ page }) => {
  await open(page);
  await startMatch(page, { opponent: 'gamekeeper', length: 1 });
  const now = () => page.evaluate(() => window.__hw!.stage().now);
  const running = await now();
  await page.waitForFunction((t) => window.__hw!.stage().now > t + 0.3, running);

  await page.evaluate(() => window.__hwPause!());
  const stopped = await now();
  await page.waitForTimeout(700);
  expect(await now()).toBe(stopped);

  await page.evaluate(() => window.__hwPause!());
  await page.waitForFunction((t) => window.__hw!.stage().now > t + 0.3, stopped);
});

test('Continue: a match left after a turn is there on the title and picks up where it was', async ({
  page,
}) => {
  test.setTimeout(120_000);
  // Browser storage that is not wiped on reload, cleared once at the start.
  await open(page, { fresh: false });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId('hw-title')).toBeVisible();
  await expect(page.getByTestId('hw-menu-continue')).toHaveCount(0);

  await startMatch(page, { opponent: 'gamekeeper', length: 3, cube: true, coach: false });
  await hurry(page);
  // One turn each, then the person is at the roll: the checkpoint is taken there.
  for (let i = 0; i < 20; i++) {
    const kind = await settle(page);
    const log = await page.evaluate(() => (window.__hw!.run() as unknown as RunView).log.length);
    if (kind === 'pre-roll' && log >= 2) break;
    if (kind === 'pre-roll') await page.getByTestId('hw-roll').click();
    else if (kind === 'move') {
      await playPlan(page, 'mouse');
      await page.getByTestId('hw-confirm').click();
      await page.waitForFunction(
        () => (window.__hw!.run() as unknown as RunView)?.waiting?.kind !== 'move',
      );
    }
  }
  const left = await page.evaluate(() => {
    const run = window.__hw!.run() as unknown as RunView;
    return {
      log: run.log.length,
      turn: run.state.turn,
      score: run.match.score,
      seed: run.options.seed,
    };
  });
  const leftKey = await stateKey(page);
  expect(left.log).toBeGreaterThanOrEqual(2);

  await page.reload();
  await expect(page.getByTestId('hw-title')).toBeVisible();
  const resume = page.getByTestId('hw-menu-continue');
  await expect(resume).toBeVisible();
  await expect(resume).toContainText('Match to 3');
  await expect(resume).toContainText('You 0');

  // A new match over the saved one asks first; keeping the saved match leaves things as they were.
  const asked: string[] = [];
  page.once('dialog', (dialog) => {
    asked.push(dialog.message());
    void dialog.dismiss();
  });
  await page.getByTestId('hw-menu-match').click();
  await page.getByTestId('hw-match-start').click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('saved match');
  await expect(page.getByTestId('hw-match-setup')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(resume).toBeVisible();

  await resume.click();
  await page.waitForFunction(
    () => (window.__hw!.run() as unknown as RunView)?.waiting?.kind === 'pre-roll',
  );
  const back = await page.evaluate(() => {
    const run = window.__hw!.run() as unknown as RunView;
    return {
      log: run.log.length,
      turn: run.state.turn,
      score: run.match.score,
      seed: run.options.seed,
    };
  });
  expect(back).toEqual(left);
  expect(await stateKey(page)).toBe(leftKey);
  await expect(page.locator('.hw-pad__title')).toHaveText('Match to 3');
  await expect(page.locator('.hw-log__list li')).toHaveCount(left.log);
});
