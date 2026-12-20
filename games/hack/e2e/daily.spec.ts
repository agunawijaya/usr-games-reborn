import { expect, test } from '@playwright/test';
import { collectErrors, dieByFighting, logged, openWorkbench } from './workbench';

test('the Daily Dungeon ends with a share line and a Share button', async ({ page }) => {
  const errors = collectErrors(page);
  // No `play=1` and no seed: the Daily is chosen on the menu and plays the day's own dungeon.
  await openWorkbench(page, { frail: '1', depth: '3', date: '2026-12-10' }, false);

  await page.locator('[data-go="daily"]').click();
  await expect(page.locator('[data-mode="daily"]')).toHaveAttribute('aria-checked', 'true');
  await page.locator('[data-go="start"]').click();
  await page.locator('[data-go="run"]').click();
  await page.waitForFunction(() => Boolean(window.__dwRun));

  await dieByFighting(page);
  const card = page.locator('.dw-results');
  await expect(card.locator('.dw-share-line')).toBeVisible();
  await expect(card.locator('.dw-share-line')).toContainText(/^Deepwick #\d+/);

  const results = await logged(page, 'result');
  expect(results[0]!.value).toMatchObject({ daily: true });

  const share = card.locator('button[data-go="share"]');
  await expect(share).toContainText('Share');
  await share.click();
  await expect(share).toHaveText(/^(Shared|Copied|Could not share)$/);
  const shares = await logged(page, 'share');
  expect(shares).toHaveLength(1);
  expect(errors).toEqual([]);
});
