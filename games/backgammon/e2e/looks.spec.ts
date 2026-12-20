import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { hurry, open, quickResults, settle, startMatch, type RunView } from './helpers';

/**
 * How Homeward fits and reads: in both appearances at 1280 × 720 and 1920 × 1080, the title, a
 * match mid-turn, a lesson and the results card keep every panel inside the window, the right
 * column inside the window, and pass the colour-contrast rules; and the look follows the
 * Hall's appearance setting live.
 */

const SIZES = [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
] as const;
const LOOKS = [
  { appearance: 'light', look: 'cafe' },
  { appearance: 'dark', look: 'study' },
] as const;

/** Visible elements of the design sheet that stick out of the window; empty when all fit. */
async function overflowing(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('.hw-sheet *')) {
      if (el.closest('.hw-sr') || el.closest('[hidden]')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      // Anything inside a scrolling list (the move log) is clipped by its own box.
      const clipped = el.parentElement?.closest('.hw-log__list');
      if (clipped) continue;
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
        out.push(
          `${el.tagName.toLowerCase()}.${el.className} [${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.right)},${Math.round(r.bottom)}] in ${vw}x${vh}`,
        );
      }
    }
    return out;
  });
}

async function expectFits(page: Page, what: string) {
  const stuck = await overflowing(page);
  expect(stuck, `${what}: elements outside the window`).toEqual([]);
  const side = await page.evaluate(() => {
    const el = document.querySelector('.hw-side');
    if (!el || (el as HTMLElement).offsetParent === null) return null;
    const r = el.getBoundingClientRect();
    return {
      right: r.right,
      bottom: r.bottom,
      vw: document.documentElement.clientWidth,
      vh: document.documentElement.clientHeight,
    };
  });
  if (side) {
    expect(side.right, `${what}: .hw-side right edge`).toBeLessThanOrEqual(side.vw);
    expect(side.bottom, `${what}: .hw-side bottom edge`).toBeLessThanOrEqual(side.vh);
  }
}

async function expectContrast(page: Page, what: string) {
  const result = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
  const found = result.violations.flatMap((v) =>
    v.nodes.map((n) => `${n.target.join(' ')}: ${n.any[0]?.message ?? v.help}`),
  );
  if (found.length > 0) console.log(`contrast, ${what}:\n  ${found.join('\n  ')}`);
  expect(found, `${what}: colour contrast`).toEqual([]);
}

/** A match with the dice rolled and one checker in hand, for the mid-turn frame. */
async function midTurn(page: Page) {
  await startMatch(page, { opponent: 'gamekeeper', length: 3, coach: true });
  await hurry(page);
  for (let i = 0; i < 10; i++) {
    const kind = await settle(page);
    if (kind === 'move') break;
    if (kind === 'pre-roll') await page.getByTestId('hw-roll').click();
    else await page.getByTestId('hw-next').click();
  }
  const from = await page.evaluate(
    () => (window.__hw!.run() as unknown as RunView).plan.movableFrom()[0] as number,
  );
  await page.evaluate((point) => {
    window.__hw!.stage().selected = { side: 0, point };
  }, from);
}

for (const size of SIZES) {
  for (const { appearance } of LOOKS) {
    test.describe(`${appearance} at ${size.width} x ${size.height}`, () => {
      test.use({ viewport: size });

      test('the title and a match mid-turn fit and read', async ({ page }) => {
        test.setTimeout(120_000);
        await open(page, { appearance });
        await expectFits(page, 'title');
        await expectContrast(page, `title, ${appearance}, ${size.width}`);
        await page.getByTestId('hw-menu-match').click();
        await expectFits(page, 'match set-up');
        await expectContrast(page, `match set-up, ${appearance}, ${size.width}`);
        await page.keyboard.press('Escape');

        await midTurn(page);
        await expectFits(page, 'match mid-turn');
        await expectContrast(page, `mid-turn, ${appearance}, ${size.width}`);
      });

      test('a lesson and the results card fit and read', async ({ page }) => {
        test.setTimeout(120_000);
        await open(page, { appearance });
        await page.keyboard.press('l');
        await page.keyboard.press('2');
        await page.waitForFunction(() => window.__hw!.mode() === 'play');
        await page.waitForFunction(
          () => (window.__hw!.run() as unknown as RunView).phase === 'look',
        );
        await expectFits(page, 'lesson');
        await expectContrast(page, `lesson, ${appearance}, ${size.width}`);

        await open(page, { appearance });
        await quickResults(page);
        await expectFits(page, 'results card');
        await expectContrast(page, `results, ${appearance}, ${size.width}`);
      });
    });
  }
}

test('the look follows the appearance setting live', async ({ page }) => {
  await open(page, { appearance: 'light' });
  const app = page.locator('.hw-app');
  await expect(app).toHaveAttribute('data-look', 'cafe');
  await page.evaluate(() => window.__hwAppearance!(true));
  await expect(app).toHaveAttribute('data-look', 'study');
  await page.evaluate(() => window.__hwAppearance!(false));
  await expect(app).toHaveAttribute('data-look', 'cafe');

  // Mid-game too, with the table already set.
  await startMatch(page, { opponent: 'gamekeeper', length: 1, coach: false });
  await page.evaluate(() => window.__hwAppearance!(true));
  await expect(app).toHaveAttribute('data-look', 'study');
  expect(await page.evaluate(() => window.__hw!.mode())).toBe('play');
});
