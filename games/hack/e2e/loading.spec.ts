import { expect, test } from '@playwright/test';
import { collectErrors, logged, openWorkbench, settled, snapshot, waitForRun } from './workbench';

/** A scene takes seconds to make; the page has to keep listening while it does. */
test.describe('while the cellar is being made', () => {
  test('the title can be left with Escape, and no menu appears before its scene', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openWorkbench(page, { quality: 'high' }, false);
    await expect(page.locator('.dw-loading [role="status"]')).toHaveText(
      'Finding the cellar steps…',
    );
    await expect(page.locator('.dw-menu')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(await logged(page, 'navigate')).toEqual([{ kind: 'navigate', value: 'hall' }]);

    await expect(page.locator('.dw-title-card')).toBeVisible();
    await expect(page.locator('.dw-loading')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a run paused before it begins stays paused, and plays once resumed', async ({ page }) => {
    const errors = collectErrors(page);
    await openWorkbench(page, { seed: 'e2e-loading' }, false);
    await page.keyboard.press('Enter');
    await expect(page.locator('.dw-title-card')).toBeVisible();
    await page.locator('[data-go="new"]').click();
    await page.locator('[data-go="start"]').click();
    await page.locator('[data-go="run"]').click();
    await expect(page.locator('.dw-loading')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('workbench-pause')).toBeVisible();

    await waitForRun(page);
    const { turn } = await snapshot(page);
    await page.keyboard.press('.');
    expect((await snapshot(page)).turn).toBe(turn);

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('workbench-pause')).toBeHidden();
    await page.keyboard.press('.');
    await settled(page);
    expect((await snapshot(page)).turn).toBeGreaterThan(turn);
    expect(errors).toEqual([]);
  });
});
