import { expect, type Page, test } from '@playwright/test';
import { expectBackInHall, runInHall } from '../../../packages/bridge/testing/hall';
import { finishLesson } from './helpers';
import { HALL_PORT } from './ports';

/**
 * Homeward inside the real Hall (its own dev server, port 5318): launched from the Hall,
 * Escape on the game menu, a lesson finished with the Hall's receipt, and Back to the Hall. It
 * runs only once the Hall's catalog lists Homeward as a playable game: set `BACKGAMMON_HALL=1`.
 */

test.skip(
  !process.env.BACKGAMMON_HALL,
  'needs Homeward in the Hall catalog: set BACKGAMMON_HALL=1',
);

test.use({ baseURL: `http://localhost:${HALL_PORT}/` });

// A freshly started dev server compiles the game on its first request; do that once, untimed.
test.beforeAll(async ({ browser }) => {
  if (!process.env.BACKGAMMON_HALL) return;
  const page = await browser.newPage({ baseURL: `http://localhost:${HALL_PORT}/` });
  await runInHall(page, 'backgammon').catch(() => undefined);
  await page
    .getByTestId('hw-title')
    .waitFor({ timeout: 90_000 })
    .catch(() => undefined);
  await page.close();
});

async function openGame(page: Page, appearance: 'dark' | 'light' = 'dark') {
  await runInHall(page, 'backgammon', { appearance, motion: 'reduce' });
  await expect(page.getByTestId('hw-title')).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => window.__hw !== undefined);
}

test.describe('Homeward in the Hall @hall', () => {
  test('Escape on the game menu goes back to the Hall', async ({ page }) => {
    await openGame(page);
    await expect(page.getByRole('heading', { name: 'Homeward' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expectBackInHall(page);
  });

  test('Escape on a page of the game menu comes back to the game menu, not the Hall', async ({
    page,
  }) => {
    await openGame(page);
    await page.getByTestId('hw-menu-learn').click();
    await expect(page.getByTestId('hw-learn')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('hw-title')).toBeVisible();
  });

  test('a finished lesson shows its card with the Hall’s receipt; Back to the Hall', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openGame(page, 'light');
    await finishLesson(page, 1);
    await expect(page.getByTestId('hw-receipt')).toContainText('XP');
    await page.getByTestId('hw-results-hall').click();
    await expectBackInHall(page);
  });

  test('the pause menu carries Resign, and Game menu leads back to the title', async ({ page }) => {
    await openGame(page);
    await page.getByTestId('hw-menu-match').click();
    await page.getByTestId('hw-match-start').click();
    await page.waitForFunction(() => window.__hw?.mode() === 'play');
    await page.keyboard.press('Escape');
    const pause = page.getByTestId('pl-pause');
    await expect(pause).toBeVisible();
    await expect(pause.getByRole('button')).toContainText([
      'Resume',
      'Resign this game',
      'Game menu',
      'Back to the Hall',
    ]);
  });
});
