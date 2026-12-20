import { expect, test, type Page } from '@playwright/test';
import { OPENING, play, settle, type GameHooks } from './book';

/**
 * Owner item 28 (prompt 21 §3.5) in the browser: a real mouse click on a dark opening walks that
 * way, and a click on the rock examines it. Run with `--grep @clicks`.
 */

interface ClickHooks extends GameHooks {
  clickAt(x: number, y: number): string | null;
  view(): { location: number };
  arrange(
    setup: { location: number; carried?: number[]; states?: Record<number, number> },
    line: string,
  ): void;
}

/** The first point of the screen where a click would do `wanted` (matched from the start). */
async function pointFor(
  page: Page,
  wanted: string,
): Promise<{ x: number; y: number; what: string }> {
  const found = await page.evaluate((prefix) => {
    const game = (window as unknown as { __game: ClickHooks }).__game;
    const canvas = document.querySelector('canvas')!.getBoundingClientRect();
    for (let y = canvas.top + 20; y < canvas.bottom - 20; y += 24)
      for (let x = canvas.left + 20; x < canvas.right - 20; x += 24) {
        const what = game.clickAt(x, y);
        if (what?.startsWith(prefix)) return { x, y, what };
      }
    return null;
  }, wanted);
  if (!found) throw new Error(`nothing on screen does "${wanted}"`);
  return found;
}

const where = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: ClickHooks }).__game.view().location);

test('@e2e @clicks clicking a dark opening walks, clicking rock examines it', async ({ page }) => {
  await play(page, 'look=light', OPENING);
  // The Hall of Mists, lamp lit: four dark ways out and plenty of rock.
  await page.evaluate(() =>
    (window as unknown as { __game: ClickHooks }).__game.arrange(
      { location: 15, carried: [2], states: { 2: 1 } },
      'look',
    ),
  );
  await settle(page);

  const way = await pointFor(page, 'way west');
  await page.mouse.click(way.x, way.y);
  await settle(page);
  // West from the Hall of Mists is the east bank of the fissure.
  expect(await where(page)).toBe(17);

  const rock = await pointFor(page, 'examine ');
  await page.mouse.click(rock.x, rock.y);
  await settle(page);
  // The click types the same line the reader could have typed, and the scenery answers it.
  await expect(page.locator('body')).toContainText(rock.what);
  expect(await where(page)).toBe(17);
});
