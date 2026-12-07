import { type Page, test } from '@playwright/test';

/**
 * Working pictures for the art review: the game on the workbench walked through its screens, one
 * picture each, in the look and at the size asked for (`LOOK=day|night`, `LOOK_SIZE=1280x720`,
 * `LOOK_OUT` for the folder, `LOOK_ONLY` for a comma-separated list of shots). Run only by name:
 * `npx playwright test -c . --grep @look`.
 */

const look = process.env.LOOK ?? 'night';
const size = (process.env.LOOK_SIZE ?? '1920x1080').split('x').map(Number) as [number, number];
const out = process.env.LOOK_OUT ?? 'test-results/look';
const only = process.env.LOOK_ONLY?.split(',');

async function open(page: Page, extra = ''): Promise<void> {
  await page.setViewportSize({ width: size[0], height: size[1] });
  await page.goto(`/?game&fresh=1&appearance=${look === 'night' ? 'dark' : 'light'}${extra}`);
  await page.waitForFunction(() => window.__ew?.phase() === 'title', undefined, {
    timeout: 60_000,
  });
  await page.waitForTimeout(600);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `${out}/${name}-${look}-${size[0]}.png` });
}

const SHOTS: Record<string, (page: Page) => Promise<void>> = {
  title: async (page) => {
    await open(page);
    await shot(page, 'title');
  },
  classic: async (page) => {
    await open(page);
    await page.keyboard.press('c');
    await page.waitForTimeout(500);
    await shot(page, 'classic-page');
    await page.getByTestId('ew-classic-start').click();
    await page.waitForTimeout(900);
    await page.keyboard.type('Reyk');
    await shot(page, 'classic-typing');
    const answer = await page.evaluate(() => window.__ew!.answer());
    await page.fill('#ew-answer-input', answer ?? '');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    await shot(page, 'classic-right');
    await page.waitForTimeout(1300);
    await page.fill('#ew-answer-input', 'zzzz');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    await shot(page, 'classic-wrong');
    await page.fill('#ew-answer-input', '');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await shot(page, 'classic-reveal');
    await page.waitForTimeout(2300);
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(420);
    await shot(page, 'classic-flipping');
    await page.waitForTimeout(900);
    await shot(page, 'classic-flipped');
  },
  results: async (page) => {
    await open(page);
    await page.evaluate(() => window.__ew!.speed(6));
    await page.keyboard.press('c');
    await page.getByTestId('ew-length-10').check({ force: true });
    await page.getByTestId('ew-classic-start').click();
    for (let i = 0; i < 12; i++) {
      await page.waitForFunction(
        () => window.__ew!.answer() !== null || window.__ew!.phase() === 'results',
        undefined,
        { timeout: 20_000 },
      );
      if ((await page.evaluate(() => window.__ew!.phase())) === 'results') break;
      const answer = await page.evaluate(() => window.__ew!.answer());
      if (i === 3) {
        await page.fill('#ew-answer-input', 'nowhere');
        await page.keyboard.press('Enter');
      }
      await page.fill('#ew-answer-input', i === 6 ? '' : (answer ?? ''));
      await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
    }
    await page.waitForFunction(() => window.__ew!.phase() === 'results', undefined, {
      timeout: 20_000,
    });
    await page.waitForTimeout(400);
    await shot(page, 'classic-results');
  },
  learn: async (page) => {
    await open(page);
    await page.keyboard.press('l');
    await page.waitForTimeout(500);
    await shot(page, 'learn-page');
  },
  blitz: async (page) => {
    await open(page);
    await page.keyboard.press('b');
    await page.waitForTimeout(400);
    await shot(page, 'blitz-page');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(900);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    await shot(page, 'blitz-choices');
  },
  party: async (page) => {
    await open(page);
    await page.keyboard.press('p');
    await page.waitForTimeout(400);
    await page.getByTestId('ew-players-4').check({ force: true });
    await page.waitForTimeout(200);
    await shot(page, 'party-page');
    await page.getByTestId('ew-party-start').click();
    await page.waitForTimeout(1200);
    await shot(page, 'party-turn');
  },
  daily: async (page) => {
    await open(page);
    await page.evaluate(() => window.__ew!.speed(4));
    await page.keyboard.press('d');
    await page.waitForTimeout(300);
    await shot(page, 'daily-page');
    await page.keyboard.press('Enter');
    for (let i = 0; i < 14; i++) {
      await page.waitForFunction(
        () => window.__ew!.answer() !== null || window.__ew!.phase() === 'results',
        undefined,
        { timeout: 20_000 },
      );
      if ((await page.evaluate(() => window.__ew!.phase())) === 'results') break;
      const answer = await page.evaluate(() => window.__ew!.answer());
      if (await page.evaluate(() => window.__ew!.choosing())) {
        const right = await page.evaluate(() => window.__ew!.rightChoice());
        await page.keyboard.press(`Digit${(right ?? 0) + 1}`);
      } else {
        await page.fill('#ew-answer-input', answer ?? '');
        await page.keyboard.press('Enter');
      }
      await page.waitForFunction(() => window.__ew!.answer() === null, undefined, {
        timeout: 5_000,
      });
    }
    await shot(page, 'daily-perfect');
    await page.waitForFunction(() => window.__ew!.phase() === 'results', undefined, {
      timeout: 30_000,
    });
    await page.waitForTimeout(400);
    await shot(page, 'daily-results');
  },
};

for (const [name, run] of Object.entries(SHOTS)) {
  if (only && !only.includes(name)) continue;
  test(`${name} @look`, async ({ page }) => {
    await run(page);
  });
}
