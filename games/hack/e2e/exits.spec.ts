import { expect, test } from '@playwright/test';
import { collectErrors, dieByFighting, logged, openWorkbench } from './workbench';

test.describe('both ways out', () => {
  test('Back to the Hall and Escape from the title, and Game menu from a new-run screen', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openWorkbench(page, {}, false);

    await page.locator('[data-go="new"]').click();
    await expect(page.locator('.dw-new-run')).toBeVisible();
    await page.locator('[data-go="title"]').click();
    await expect(page.locator('.dw-title-card')).toBeVisible();

    await page.locator('.dw-back[data-go="hall"]').click();
    expect(await logged(page, 'navigate')).toEqual([{ kind: 'navigate', value: 'hall' }]);

    await page.keyboard.press('Escape');
    expect(await logged(page, 'navigate')).toHaveLength(2);
    expect(errors).toEqual([]);
  });

  test('from the results card: Back to the Hall leaves, Game menu returns to the title', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openWorkbench(page, { frail: '1', depth: '3', seed: 'e2e-exits', goto: 'eyes' });
    await dieByFighting(page);

    const card = page.locator('.dw-results');
    await card.locator('[data-go="hall"]').click();
    expect((await logged(page, 'navigate')).map((n) => n.value)).toEqual(['hall']);

    await card.locator('[data-go="menu"]').click();
    await expect(card).toHaveCount(0);
    await expect(page.locator('.dw-title-card')).toBeVisible();
    await expect(page.locator('nav[aria-label="Game menu"]')).toBeVisible();

    await page.locator('.dw-back[data-go="hall"]').click();
    const navigations = await logged(page, 'navigate');
    expect(navigations.map((n) => n.value)).toEqual(['hall', 'hall']);
    expect(errors).toEqual([]);
  });
});
