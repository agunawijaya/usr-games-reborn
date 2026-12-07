import { expect, type Page, test } from '@playwright/test';
import { expectBackInHall, runInHall } from '../../../packages/bridge/testing/hall';
import type { DrillRun } from '../src/play/drill-run';
import { HALL_PORT } from './ports';

/**
 * Oinkway inside the real Hall (its own dev server on port 5328): launched from the Hall, a
 * quick Decode round with the Hall's receipt, Play again, and every way back out. It runs only
 * once the Hall's catalog lists Oinkway as a playable game.
 */

test.use({ baseURL: `http://localhost:${HALL_PORT}/` });

// A freshly started dev server compiles the game on its first request; do that once, untimed.
test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage({ baseURL: `http://localhost:${HALL_PORT}/` });
  await runInHall(page, 'pig').catch(() => undefined);
  await page
    .getByTestId('ok-title')
    .waitFor({ timeout: 90_000 })
    .catch(() => undefined);
  await page.close();
});

async function openGame(page: Page, appearance: 'dark' | 'light' = 'dark') {
  await runInHall(page, 'pig', { appearance, motion: 'reduce' });
  await expect(page.getByTestId('ok-title')).toBeVisible({ timeout: 30_000 });
}

/** Ten wrong answers, each moved on with the Next button: the quickest way to a results card. */
async function playQuickRound(page: Page) {
  await page.keyboard.press('d');
  await expect(page.getByTestId('ok-decode')).toBeVisible();
  await page.keyboard.press('c');
  await page.waitForFunction(() => window.__ok?.mode() === 'play');
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId('ok-progress')).toContainText(`${i + 1} of 10`);
    await page.evaluate(() => (window.__ok!.run() as DrillRun).submit('?'));
    await page.getByTestId('ok-drill-next').click();
  }
  await expect(page.getByTestId('ok-results')).toBeVisible();
  await page.waitForTimeout(700);
}

test.describe('Oinkway in the Hall @hall', () => {
  test('Escape on the game menu goes back to the Hall', async ({ page }) => {
    await openGame(page);
    await expect(page.getByRole('heading', { name: 'Oinkway' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expectBackInHall(page);
  });

  test('Escape on a page of the game menu comes back to the game menu, not the Hall', async ({
    page,
  }) => {
    await openGame(page);
    await page.getByTestId('ok-menu-album').click();
    await expect(page.getByTestId('ok-album')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('ok-title')).toBeVisible();
  });

  test('a finished round shows its own results with the Hall’s receipt; Play again starts another', async ({
    page,
  }) => {
    await openGame(page, 'light');
    await playQuickRound(page);
    await expect(page.getByRole('heading', { name: '0 of 10 right' })).toBeVisible();
    await expect(page.locator('.ok-footnotes')).toContainText('XP');
    await page.keyboard.press('r');
    await expect(page.getByTestId('ok-progress')).toContainText('1 of 10');
  });

  test('Back to the Hall from the results card', async ({ page }) => {
    await openGame(page);
    await playQuickRound(page);
    await page.getByTestId('ok-results-hall').click();
    await expectBackInHall(page);
  });

  test('the pause menu carries Back to the Hall', async ({ page }) => {
    await openGame(page);
    await page.keyboard.press('d');
    await page.keyboard.press('c');
    await page.waitForFunction(() => window.__ok?.mode() === 'play');
    await page.keyboard.press('Escape');
    const pause = page.getByTestId('pl-pause');
    await expect(pause).toBeVisible();
    await expect(pause.getByRole('button')).toContainText([
      'Resume',
      'Game menu',
      'Back to the Hall',
    ]);
    await pause.getByRole('button', { name: 'Back to the Hall' }).click();
    // Mid-round the Hall asks before leaving.
    const confirm = page.getByTestId('pl-confirm');
    if (await confirm.isVisible()) await confirm.getByRole('button', { name: 'Leave' }).click();
    else await page.getByRole('button', { name: 'Leave' }).click();
    await expectBackInHall(page);
  });
});
