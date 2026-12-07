import { expect, test } from '@playwright/test';

test('@smoke the axe travels from the dwarf to the bag through the preview hooks', async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => pageErrors.push(error));

  await page.goto('/?look=light');
  await page.waitForFunction(() => window.__ready === true);
  await page.evaluate(() => window.__book.skip());

  for (const move of ['go south', 'go down']) {
    await page.evaluate((text) => window.__book.command(text), move);
    await page.evaluate(() => window.__book.skip());
  }
  const afterAmbush = await page.evaluate(() => window.__book.state());
  expect(afterAmbush.places.axe).toEqual({ room: 'cave', spot: 'axe-landing' });
  expect(afterAmbush.axeVisibleInRoom).toBe('cave');

  await page.evaluate(() => window.__book.command('take axe'));
  await page.evaluate(() => window.__book.skip());
  const afterTaking = await page.evaluate(() => window.__book.state());
  expect(afterTaking.places.axe).toBe('bag');
  expect(afterTaking.axeVisibleInRoom).toBeNull();
  expect(afterTaking.carried).toEqual(['axe']);
  await expect(page.locator('.bag-count')).toHaveText('1');

  await page.evaluate(() => window.__book.command('dance'));
  await expect(page.locator('.story')).toContainText('Not in this preview.');

  expect(pageErrors).toEqual([]);
});
