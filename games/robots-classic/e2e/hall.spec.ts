import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import {
  describeWaysOut,
  expectBackInHall,
  gameFrame,
  inGame,
  runInHall,
  waitForGame,
  watchForeignRequests,
  type HallSeed,
} from '../../../packages/bridge/testing/hall';

/**
 * Pied Type inside the Hall. The game is not in the Hall's catalog until the director adds it at
 * the end of its wave, so this file is skipped unless ROBOTS_CLASSIC_HALL is set:
 *
 *   ROBOTS_CLASSIC_HALL=1 node_modules/.bin/playwright test -c games/robots-classic/playwright.config.ts --project=hall
 *
 * The project's Hall dev server runs on port 5316 (or HALL_PORT).
 */
test.skip(
  !process.env.ROBOTS_CLASSIC_HALL,
  'Pied Type is not in the Hall catalog yet; set ROBOTS_CLASSIC_HALL=1 to run the Hall suite.',
);

const ID = 'robots-classic';
const READY = 'Boolean(window.__ready && document.body.classList.contains("on-desk"))';

async function openInHall(page: Page, seed: HallSeed = {}): Promise<FrameLocator> {
  const frame = await runInHall(page, ID, seed);
  await waitForGame(page, 'Boolean(window.__ready)');
  return frame;
}

async function startHandbill(page: Page, frame: FrameLocator) {
  await frame.locator('#desk [data-lead]').click();
  await waitForGame(page, 'window.__pied.host.mode === "play"');
}

test.describe('Pied Type in the Hall', () => {
  test('opens on its game menu, with a way back and no requests beyond the Hall', async ({
    page,
  }) => {
    const foreign = watchForeignRequests(page);
    const frame = await openInHall(page);
    await waitForGame(page, READY);
    await expect(frame.locator('#desk h1')).toContainText('Pied Type');
    await expect(frame.getByRole('button', { name: /Back to the Hall/ })).toBeVisible();
    await expect(page.locator('.pl-page')).toHaveClass(/is-on-title/);
    await page.waitForTimeout(1500);
    expect(foreign()).toEqual([]);
  });

  test('the menu’s Back to the Hall button leaves for the Hall', async ({ page }) => {
    const frame = await openInHall(page);
    await frame.getByRole('button', { name: /Back to the Hall/ }).click();
    await expectBackInHall(page);
  });

  test('a run takes the game off its title screen', async ({ page }) => {
    const frame = await openInHall(page);
    await startHandbill(page, frame);
    await expect(page.locator('.pl-page')).not.toHaveClass(/is-on-title/);
  });

  test('the pause menu ends with Back to the Hall, which asks first and then leaves', async ({
    page,
  }) => {
    const frame = await openInHall(page);
    await startHandbill(page, frame);
    await page.keyboard.press('Escape');
    await expect(frame.locator('#pause')).toBeVisible();
    const labels = await frame.locator('#pause .menu button .label').allTextContents();
    expect(labels).toEqual([
      'Resume',
      'Show the hint panel',
      'View: forme',
      'Override…',
      'How to play',
      'Settings',
      'Game menu',
      'Back to the Hall',
    ]);
    await frame.getByRole('button', { name: 'Back to the Hall' }).click();
    const confirm = frame.getByRole('alertdialog');
    await expect(confirm).toContainText('Leave this job?');
    await confirm.getByRole('button', { name: 'Keep setting' }).click();
    await expect(frame.locator('#pause')).toBeVisible();
    await frame.getByRole('button', { name: 'Back to the Hall' }).click();
    await frame.getByRole('alertdialog').getByRole('button', { name: 'Back to the Hall' }).click();
    await expectBackInHall(page);
  });

  test('H on the results leaves for the Hall', async ({ page }) => {
    const frame = await openInHall(page);
    await startHandbill(page, frame);
    await page.keyboard.press('q');
    await page.keyboard.press('y');
    await expect(frame.locator('#results-title')).toHaveText('Left the forme');
    await expect(frame.locator('#results [data-r=hall]')).toBeVisible();
    await page.keyboard.press('h');
    await expectBackInHall(page);
  });

  describeWaysOut({ id: ID, ready: READY, titleScreen: true });
});

test.describe('The Hall’s own settings reach the game', () => {
  test('the Hall’s light appearance becomes dawn in the shop', async ({ page }) => {
    await openInHall(page, { appearance: 'light' });
    await expect(gameFrame(page).locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await inGame<string>(page, 'window.__pied.host.stage.appearance')).toBe('light');
  });

  test('the Hall’s dark appearance becomes night in the shop', async ({ page }) => {
    await openInHall(page, { appearance: 'dark' });
    await expect(gameFrame(page).locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await inGame<string>(page, 'window.__pied.host.stage.appearance')).toBe('dark');
  });

  test('the Hall’s mute silences the game, and its volume lets it speak', async ({ page }) => {
    await openInHall(page, { muted: true });
    await expect.poll(() => inGame<boolean>(page, 'window.__pied.settings.sound')).toBe(false);
    await page.goto('about:blank');
    await openInHall(page, { muted: false, volume: 0.6 });
    await expect.poll(() => inGame<boolean>(page, 'window.__pied.settings.sound')).toBe(true);
  });

  test('the Hall’s reduced motion reaches the game', async ({ page }) => {
    const frame = await openInHall(page, { motion: 'reduce' });
    await expect(frame.locator('body')).toHaveClass(/reduce-motion/);
  });
});
