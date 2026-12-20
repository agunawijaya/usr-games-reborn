import { expect, test } from '@playwright/test';
import { collectErrors, openWorkbench, settled } from './workbench';

test('the bag lists what is carried and a name written on an unknown item sticks', async ({
  page,
}) => {
  const errors = collectErrors(page);
  // A mage starts with bottles and trinkets nobody has named.
  await openWorkbench(page, { role: 'mage', seed: 'e2e-bag' });
  await settled(page);

  const unknown = await page.evaluate(() => {
    const s = window.__dwRun!.state();
    const index = s.hero.inventory.findIndex((i) => !i.known && !s.discoveries[i.type]?.known);
    return { index, type: s.hero.inventory[index]?.type ?? null };
  });
  expect(unknown.index, 'a mage should carry something unidentified').toBeGreaterThanOrEqual(0);

  // The HUD slot opens the bag on that item.
  await page.locator(`button.dw-slot[data-slot="${unknown.index}"]`).click();
  const bag = page.locator('.dw-bag-panel');
  await expect(bag).toBeVisible();
  await expect(bag.locator('.dw-selected')).toHaveCount(1);
  await expect(bag.locator('.dw-your-label')).not.toContainText('Your label');

  // Label it by the page's button, with the text field that opens.
  await bag.locator('[data-command="label"]').click();
  const field = bag.locator('input[aria-label="Your label"]');
  await expect(field).toBeFocused();
  await field.fill('maybe healing?');
  await field.press('Enter');

  await expect(bag.locator('.dw-your-label')).toContainText('maybe healing?');
  const label = await page.evaluate(
    (type) => window.__dwRun!.state().discoveries[type!]?.label ?? null,
    unknown.type,
  );
  expect(label).toBe('maybe healing?');

  // Escape closes the bag and leaves the label on the item for the next visit.
  await page.keyboard.press('Escape');
  await expect(bag).toHaveCount(0);
  await page.keyboard.press('i');
  await expect(page.locator('.dw-bag-panel .dw-your-label')).toContainText('maybe healing?');
  expect(errors).toEqual([]);
});
