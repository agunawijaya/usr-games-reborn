import { expect, game, openGame, test } from './pied';

test.describe('Pied Type standalone: boot', () => {
  test('opens on the game menu with the lead button focused', async ({ page }) => {
    await openGame(page);
    await expect(page).toHaveTitle('Pied Type');
    await expect(page.locator('#desk h1')).toContainText('Pied Type');
    await expect(page.getByRole('navigation', { name: 'Game menu' })).toBeVisible();
    const lead = page.locator('#desk .menu button[data-lead]');
    await expect(lead).toBeFocused();
    await expect(lead).toContainText('Start the apprenticeship');
    await expect(lead).toContainText('Handbill');
    expect((await game(page)).mode).toBe('desk');
  });

  test('the menu offers every way in, and no way to the Hall outside it', async ({ page }) => {
    await openGame(page);
    const labels = await page.locator('#desk .menu button .label').allTextContents();
    expect(labels).toEqual([
      'Start the apprenticeship',
      'The apprenticeship',
      'The Daily Sheet',
      'The Open press',
      'Day book',
      'Specimen book',
      'Records',
      'How to play',
      'Settings',
    ]);
  });

  test('draws a live forme behind the menu', async ({ page }) => {
    await openGame(page);
    const stage = await page.evaluate(() => ({
      webgl: window.__pied.host.webgl,
      attract: window.__pied.host.attract,
      canvas: document.querySelector<HTMLCanvasElement>('#scene')!.width,
    }));
    expect(stage.webgl).toBe(true);
    expect(stage.attract).toBe(true);
    expect(stage.canvas).toBeGreaterThan(0);
  });
});
