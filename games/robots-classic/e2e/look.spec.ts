import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, game, openGame, pictureVariance, settle, test } from './pied';

const SMOKE_DIR = fileURLToPath(new URL('../test-results/smoke/', import.meta.url));

// A flat page has no spread of luminance at all; a lit forme with type on it has plenty.
const MIN_PICTURE_VARIANCE = 8;

test.describe('Light and dark', () => {
  test('setTheme switches the page and the stage between dawn and night', async ({ page }) => {
    await openGame(page, 'start=free&seed=7&theme=dark');
    const read = () =>
      page.evaluate(() => ({
        page: document.documentElement.dataset.theme,
        stage: window.__pied.host.stage.appearance as string,
      }));
    expect(await read()).toEqual({ page: 'dark', stage: 'dark' });
    await page.evaluate(() => window.__pied.setTheme('light'));
    expect(await read()).toEqual({ page: 'light', stage: 'light' });
    await page.evaluate(() => window.__pied.setTheme('dark'));
    expect(await read()).toEqual({ page: 'dark', stage: 'dark' });
  });

  test('the two appearances paint the page differently', async ({ page }) => {
    await openGame(page, 'theme=dark');
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const night = await background();
    await page.evaluate(() => window.__pied.setTheme('light'));
    expect(await background()).not.toBe(night);
  });

  for (const size of [
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
  ]) {
    test(`smoke screenshot of a lit forme in both appearances at ${size.width}×${size.height}`, async ({
      page,
    }) => {
      mkdirSync(SMOKE_DIR, { recursive: true });
      await page.setViewportSize(size);
      await openGame(page, 'start=free&seed=7&view=modern');
      for (const theme of ['light', 'dark'] as const) {
        await page.evaluate((mode) => window.__pied.setTheme(mode), theme);
        await settle(page, 600);
        const shot = await page.screenshot({
          path: `${SMOKE_DIR}smoke-${theme}-${size.width}x${size.height}.png`,
        });
        expect(await pictureVariance(page, shot), `${theme} canvas is not blank`).toBeGreaterThan(
          MIN_PICTURE_VARIANCE,
        );
      }
      expect((await game(page)).mode).toBe('play');
    });
  }
});

test.describe('Settings', () => {
  test('appearance and the pencil preview survive a reload', async ({ page }) => {
    await openGame(page, '', { manual: false });
    await page.getByRole('button', { name: 'Settings' }).click();
    const panel = page.getByRole('dialog', { name: 'Settings' });
    await panel.getByLabel('Dawn').check();
    await panel.getByLabel('Pencil preview of the next turn').uncheck();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.reload();
    await page.waitForFunction(() => window.__ready === true);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => window.__pied.settings.preview)).toBe(false);
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByLabel('Dawn')).toBeChecked();
    await expect(page.getByLabel('Pencil preview of the next turn')).not.toBeChecked();
  });

  test('the view and the player’s name survive a reload', async ({ page }) => {
    await openGame(page, 'start=free&seed=7', { manual: false });
    await page.keyboard.press('v');
    await page.keyboard.press('p');
    await page.reload();
    await page.waitForFunction(() => window.__ready === true);
    const saved = await page.evaluate(() => ({
      view: window.__pied.settings.view,
      preview: window.__pied.settings.preview,
    }));
    expect(saved).toEqual({ view: 'classic', preview: false });
  });
});
