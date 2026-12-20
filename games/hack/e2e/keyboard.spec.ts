import { expect, test } from '@playwright/test';
import { collectErrors, openWorkbench, settled, snapshot, waitForRun } from './workbench';

test('a short run with the keyboard alone, from the title screen on', async ({ page }) => {
  const errors = collectErrors(page);
  await openWorkbench(page, { seed: 'e2e-keys' }, false);

  // Title: Enter takes New run; Enter again goes down; the first-run offer is answered by Tab + Enter.
  await expect(page.locator('.dw-title-card')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dw-new-run')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dw-offer')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-go="run"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await waitForRun(page);
  await settled(page);

  // Walk until the hero has moved a few tiles: any direction that is open will do.
  const origin = await snapshot(page);
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'l', 'j', 'h', 'k'];
  let moves = 0;
  for (let i = 0; i < 24 && moves < 4; i += 1) {
    const before = await snapshot(page);
    await page.keyboard.press(keys[i % keys.length]!);
    await settled(page);
    const after = await snapshot(page);
    if (after.x !== before.x || after.y !== before.y) moves += 1;
  }
  expect(moves).toBeGreaterThanOrEqual(2);
  const walked = await snapshot(page);
  expect(walked.turn).toBeGreaterThan(origin.turn);

  // Search, wait, and the bag by letter: each costs or shows something, none needs the mouse.
  const turn = walked.turn;
  await page.keyboard.press('s');
  await settled(page);
  await page.keyboard.press('.');
  await settled(page);
  expect((await snapshot(page)).turn).toBeGreaterThan(turn);

  await page.keyboard.press('i');
  await expect(page.locator('.dw-bag-panel')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.dw-bag-panel .dw-selected')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.dw-bag-panel')).toHaveCount(0);

  // Escape with the bag shut belongs to the Hall: the workbench pauses and Escape resumes.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('workbench-pause')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('workbench-pause')).toBeHidden();
  const resumed = await snapshot(page);
  await page.keyboard.press(keys[0]!);
  await page.keyboard.press(keys[1]!);
  await settled(page);
  expect((await snapshot(page)).turn).toBeGreaterThanOrEqual(resumed.turn);
  expect(errors).toEqual([]);
});
