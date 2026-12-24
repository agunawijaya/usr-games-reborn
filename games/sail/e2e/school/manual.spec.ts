import type { Page } from '@playwright/test';
import { expect, test, gameReady } from './helpers';

/** The Ship's Manual from an ordinary battle: the ? button, the ? key, Escape, and the one-line tip. */

async function battle(page: Page) {
  await page.goto('/?mission=first-command&cine=0');
  await gameReady(page);
  await page.waitForFunction(() => !!(window as any).__game.st);
  await expect(page.locator('#cmd')).toBeVisible();
  await page.locator('#cmd').blur();
}

test('the ? button opens the Manual and Escape closes it', async ({ page }) => {
  await battle(page);
  await page.locator('#btnHelp').click();
  await expect(page.locator('#help')).toHaveClass(/\bopen\b/);
  await expect(page.getByRole('heading', { name: 'The Ship’s Manual' })).toBeVisible();
  await expect(page.locator('#help .manual-entry').first()).toBeVisible();
  await expect(page.locator('#helpTitle')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#help')).not.toHaveClass(/\bopen\b/);
});

test('the ? key opens the Manual too, and Close puts the player back at the command line', async ({ page }) => {
  await battle(page);
  await page.keyboard.press('?');
  await expect(page.locator('#help')).toHaveClass(/\bopen\b/);
  await expect(page.locator('#helpTitle')).toBeFocused();
  await page.locator('#helpClose').click();
  await expect(page.locator('#help')).not.toHaveClass(/\bopen\b/);
  await expect(page.locator('#cmd')).toBeFocused();
});

test('Tab onto a value on the ship card shows its line in #manualTip', async ({ page }) => {
  await battle(page);
  const tip = page.locator('#manualTip');
  await expect(tip).toBeHidden();
  await page.locator('#btnHelp').focus();
  let found = false;
  for (let i = 0; i < 40 && !found; i++) {
    await page.keyboard.press('Tab');
    found = await page.evaluate(() => !!document.activeElement?.closest('#slate') && !!(document.activeElement as HTMLElement).dataset.manual);
  }
  expect(found, 'Tab reaches a value on the ship card').toBe(true);
  await expect(tip).toBeVisible();
  const line = await tip.innerText();
  expect(line.length).toBeGreaterThan(20);
  expect(line).toMatch(/Lesson \d+ ·/);
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
});
