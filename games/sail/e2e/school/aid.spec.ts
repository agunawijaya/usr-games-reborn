import { expect, test, gameReady, LESSONS_1_TO_12, schoolSave, seed } from './helpers';
import type { Page } from '@playwright/test';

/** The Gunnery aid (the hit-chance gauge) in ordinary battles: default, switch, memory, the Daily. */

async function battle(page: Page, mission: string) {
  await page.goto(`/?mission=${mission}&cine=0`);
  await gameReady(page);
  await page.waitForFunction(() => !!(window as any).__game.st);
  await expect(page.locator('#cmd')).toBeVisible();
  await page.locator('#cmd').blur();
}
const gaugeOn = async (page: Page) => {
  await expect(page.locator('body')).toHaveClass(/show-gauge/);
  await expect(page.locator('#gauge')).toBeVisible();
  await expect(page.locator('#btnAid')).toHaveAttribute('aria-pressed', 'true');
};
const gaugeOff = async (page: Page) => {
  await expect(page.locator('body')).not.toHaveClass(/show-gauge/);
  await expect(page.locator('#gauge')).toBeHidden();
  await expect(page.locator('#btnAid')).toHaveAttribute('aria-pressed', 'false');
};

test('in a Sea Service battle the aid is on by default; the button and G switch it off and on, and the choice survives a reload', async ({ page }) => {
  await battle(page, 'first-command');
  await gaugeOn(page);
  await expect(page.locator('#btnAid')).toBeEnabled();

  await page.locator('#btnAid').click();
  await gaugeOff(page);
  await page.reload();
  await gameReady(page);
  await page.waitForFunction(() => !!(window as any).__game.st);
  await gaugeOff(page);

  await page.locator('#cmd').blur();
  await page.keyboard.press('g');
  await gaugeOn(page);
  await page.reload();
  await gameReady(page);
  await page.waitForFunction(() => !!(window as any).__game.st);
  await gaugeOn(page);

  await page.locator('#cmd').blur();
  await page.keyboard.press('G');
  await gaugeOff(page);
});

test('after graduation the aid is off by default, and can still be called for', async ({ page }) => {
  await seed(page, schoolSave(LESSONS_1_TO_12.concat('graduation'), true));
  await battle(page, 'first-command');
  await gaugeOff(page);
  await page.locator('#btnAid').click();
  await gaugeOn(page);
});

test('in the Daily Engagement the gauge is hidden and the Aid button disabled, even when the aid is wanted', async ({ page }) => {
  await seed(page, { 'broadside.aid': 'on' });
  await battle(page, 'daily');
  expect(await page.evaluate(() => (window as any).__game.plan.mode)).toBe('daily');
  await expect(page.locator('body')).not.toHaveClass(/show-gauge/);
  await expect(page.locator('#gauge')).toBeHidden();
  await expect(page.locator('#btnAid')).toBeDisabled();
  await expect(page.locator('#btnAid')).toHaveAttribute('title', /Daily Engagement/);
  // G does nothing there
  await page.keyboard.press('g');
  await expect(page.locator('body')).not.toHaveClass(/show-gauge/);
});
