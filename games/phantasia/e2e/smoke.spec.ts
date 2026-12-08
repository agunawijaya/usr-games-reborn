import { expect, test } from '@playwright/test';
import { advance, call, openPreview } from './hooks';

test('@smoke the preview opens on the Heartland and walks to a spot', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => pageErrors.push(error));

  await openPreview(page, 'look=light&hold');
  await expect(page.locator('.badge')).toContainText('Wayfarer');
  expect((await call(page, 'state')).ring).toBe('heartland');

  await call(page, 'propose', -3.6, -8);
  await expect(page.locator('.path-label')).toContainText('Stepping stones');
  await expect(page.locator('.path-label')).toContainText('Calm');
  await call(page, 'confirm');
  await advance(page, 8, 16);
  const arrived = await call(page, 'state');
  expect(arrived.walking).toBe(false);
  expect(Math.hypot(arrived.hero.x + 3.6, arrived.hero.z + 8)).toBeLessThan(0.3);

  expect(pageErrors).toEqual([]);
});
