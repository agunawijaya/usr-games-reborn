import { expect, type Page, test } from '@playwright/test';
import { expectBackInHall, runInHall } from '../../../packages/bridge/testing/hall';
import { HALL_PORT } from './ports';

/**
 * Either Way inside the real Hall (its own dev server on port 5319): launched from the Hall,
 * Escape on the game menu and on a page, a short Classic round ending with the game's own results
 * card and the Hall's receipt, Play again, and H back to the Hall.
 */

test.use({ baseURL: `http://localhost:${HALL_PORT}/` });

// A freshly started dev server compiles the game on its first request; do that once, untimed.
test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage({ baseURL: `http://localhost:${HALL_PORT}/` });
  await runInHall(page, 'quiz').catch(() => undefined);
  await page
    .getByTestId('ew-title')
    .waitFor({ timeout: 90_000 })
    .catch(() => undefined);
  await page.close();
});

async function openGame(page: Page, appearance: 'dark' | 'light' = 'dark') {
  await runInHall(page, 'quiz', { appearance, motion: 'reduce' });
  await expect(page.getByTestId('ew-title')).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => window.__ew !== undefined, undefined, { timeout: 30_000 });
}

/** Ten typed questions on the first subject, the right answer to each. */
async function playShortRound(page: Page) {
  await page.keyboard.press('c');
  await expect(page.getByTestId('ew-classic')).toBeVisible();
  await page.getByTestId('ew-length-10').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__ew!.phase() === 'play', undefined, { timeout: 30_000 });
  await page.evaluate(() => window.__ew!.speed(8));
  for (let guard = 0; guard < 40; guard++) {
    await page.waitForFunction(
      () => window.__ew!.answer() !== null || window.__ew!.phase() === 'results',
      undefined,
      { timeout: 30_000 },
    );
    if ((await page.evaluate(() => window.__ew!.phase())) === 'results') return;
    const answer = await page.evaluate(() => window.__ew!.answer());
    await page.keyboard.press('Control+A');
    await page.keyboard.type(answer ?? '');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__ew!.answer() === null, undefined, { timeout: 5_000 });
  }
  throw new Error('the round did not end');
}

test.describe('Either Way in the Hall @game', () => {
  test('Escape on the game menu goes back to the Hall', async ({ page }) => {
    await openGame(page);
    await page.keyboard.press('Escape');
    await expectBackInHall(page);
  });

  test('Escape on a page of the game menu comes back to the game menu, not the Hall', async ({
    page,
  }) => {
    await openGame(page);
    await page.getByTestId('ew-menu-learn').click();
    await expect(page.getByTestId('ew-learn')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('ew-title')).toBeVisible();
  });

  test('a finished round shows its own results with the Hall’s receipt; H goes home', async ({
    page,
  }) => {
    await openGame(page, 'light');
    await playShortRound(page);
    await expect(page.getByTestId('ew-results')).toBeVisible();
    await expect(page.locator('.ew-footnotes')).toContainText('XP');
    await page.waitForTimeout(800);
    await page.keyboard.press('h');
    await expectBackInHall(page);
  });

  test('Play again starts a new round without leaving', async ({ page }) => {
    await openGame(page);
    await playShortRound(page);
    await page.waitForTimeout(800);
    await page.keyboard.press('r');
    await page.waitForFunction(() => window.__ew!.phase() === 'play', undefined, {
      timeout: 30_000,
    });
    await expect(page.getByTestId('ew-results')).toHaveCount(0);
  });
});
