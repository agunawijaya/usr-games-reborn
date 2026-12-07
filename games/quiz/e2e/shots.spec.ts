import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';

/**
 * The pictures in the game's own documentation (`docs/media/`), taken from the real game on the
 * workbench at 1920 × 1080: the game menu, a Classic question being typed, a Party at the four
 * podiums and the Learn page with its mastery wall. Run by name only:
 * `npx playwright test -c . --grep @shots`.
 */

type Look = 'day' | 'night';

async function open(page: Page, look: Look): Promise<void> {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/?game&sample=1&chrome=0&appearance=${look === 'night' ? 'dark' : 'light'}`);
  await page.waitForFunction(() => window.__ew?.phase() === 'title', undefined, {
    timeout: 60_000,
  });
  await page.waitForTimeout(700);
}

async function save(page: Page, name: string): Promise<void> {
  const target = new URL(`../docs/media/${name}.webp`, import.meta.url);
  const kb = await saveScreenshot(page, fileURLToPath(target));
  expect(kb).toBeLessThan(900);
}

const SHOTS: Record<string, { look: Look; run: (page: Page) => Promise<void> }> = {
  'menu-night': { look: 'night', run: async () => {} },
  'menu-day': { look: 'day', run: async () => {} },
  'classic-day': {
    look: 'day',
    run: async (page) => {
      await page.evaluate(() => window.__ew!.seed('docs-classic'));
      await page.keyboard.press('c');
      await page.getByTestId('ew-classic-start').click();
      await page.waitForFunction(() => window.__ew!.answer() !== null);
      await page.waitForTimeout(2600);
      const answer = (await page.evaluate(() => window.__ew!.answer())) ?? '';
      await page
        .locator('#ew-answer-input')
        .pressSequentially(answer.slice(0, Math.max(2, answer.length - 3)));
      await page.waitForTimeout(300);
    },
  },
  'classic-night': {
    look: 'night',
    run: async (page) => {
      await page.evaluate(() => window.__ew!.seed('docs-classic-2'));
      await page.keyboard.press('c');
      await page.getByTestId('ew-classic-start').click();
      await page.waitForFunction(() => window.__ew!.answer() !== null);
      await page.waitForTimeout(2600);
      const answer = (await page.evaluate(() => window.__ew!.answer())) ?? '';
      await page.locator('#ew-answer-input').fill(answer);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(450);
    },
  },
  'party-night': {
    look: 'night',
    run: async (page) => {
      await page.evaluate(() => window.__ew!.seed('docs-party'));
      await page.keyboard.press('p');
      await page.getByTestId('ew-party-start').click();
      await page.waitForFunction(() => window.__ew!.choosing());
      await page.waitForTimeout(1400);
    },
  },
  'learn-day': {
    look: 'day',
    run: async (page) => {
      await page.keyboard.press('l');
      await page.waitForTimeout(700);
    },
  },
};

for (const [name, shot] of Object.entries(SHOTS)) {
  test(`${name} @shots`, async ({ page }) => {
    await open(page, shot.look);
    await shot.run(page);
    await save(page, name);
  });
}
