import { fileURLToPath } from 'node:url';
import { type Page, test } from '@playwright/test';
import { saveScreenshot } from '../../../packages/bridge/testing/shots';

/**
 * The documentation and review screens, by day and by night, into `docs/media/screens/`, with
 * the ones the owner reviews copied into the collection's review folder. Every round is fixed by
 * a seed (and the dice by `rigNext`), so the pictures come out the same each run. `SHOT`
 * narrows the run to one screen; `SMALL=1` adds 1280 × 720 copies for checking small windows.
 */

const MEDIA = '../docs/media/screens/';
const REVIEW = '../../../docs/review/2026-12-05-pig/';
const LOOKS = [
  { id: 'sunny', appearance: 'light' },
  { id: 'night', appearance: 'dark' },
] as const;
const SIZES = process.env.SMALL
  ? [
      { width: 1920, height: 1080 },
      { width: 1280, height: 720 },
    ]
  : [{ width: 1920, height: 1080 }];
const only = process.env.SHOT;
/** The screens the owner sees in the review folder, at 1920 × 1080 in both looks. */
const FOR_REVIEW = new Set([
  'game-menu',
  'eavesdrop-question',
  'eavesdrop-finale',
  'decode-hop',
  'dice-slip',
  'dice-win',
]);

async function open(page: Page, appearance: string) {
  await page.goto(`/?game&fresh=1&date=2026-12-05&appearance=${appearance}&chrome=0`);
  await page.getByTestId('ok-title').waitFor();
  await page.waitForTimeout(500);
}

async function toQuestion(page: Page): Promise<{ answer: number } | null> {
  for (let i = 0; i < 60; i++) {
    const question = await page.evaluate(() => {
      const run = window.__ok?.run() as {
        currentQuestion?: () => { answer: number } | null;
      } | null;
      return run?.currentQuestion?.() ?? null;
    });
    if (question) return question;
    await page.evaluate(() => (window.__ok?.run() as { skip?: () => void } | null)?.skip?.());
    await page.waitForTimeout(60);
  }
  return null;
}

async function eavesdrop(page: Page, appearance: string) {
  await open(page, appearance);
  await page.evaluate(() => window.__ok!.nextSeed('docs-boots-2'));
  await page.keyboard.press('e');
  await page.getByTestId('ok-quiz').waitFor({ state: 'attached' });
}

async function startDice(page: Page, appearance: string) {
  await open(page, appearance);
  await page.getByTestId('ok-switch-dice').click();
  await page.getByTestId('ok-menu-new').click();
  await page.getByTestId('ok-choice-target-50').check();
  for (const animal of ['goat', 'fox'])
    await page.getByTestId(`ok-choice-opponent-${animal}`).check();
  await page.evaluate(() => window.__ok!.nextSeed('docs-dice-3'));
  await page.getByTestId('ok-new-start').click();
  await page.waitForFunction(
    () => (window.__ok?.run() as { isYourTurn?: () => boolean } | null)?.isYourTurn?.() === true,
  );
}

async function rigAndRoll(page: Page, dice: number[]) {
  await page.waitForFunction(
    () => (window.__ok?.run() as { isYourTurn?: () => boolean } | null)?.isYourTurn?.() === true,
    undefined,
    {
      timeout: 60_000,
    },
  );
  await page.evaluate(
    (next) => (window.__ok!.run() as unknown as { rigNext(d: number[]): void }).rigNext(next),
    dice,
  );
  await page.keyboard.press('Space');
}

const SCREENS: Record<string, (page: Page, appearance: string) => Promise<void>> = {
  'game-menu': async (page, appearance) => open(page, appearance),
  'dice-menu': async (page, appearance) => {
    await open(page, appearance);
    await page.getByTestId('ok-switch-dice').click();
    await page.waitForTimeout(400);
  },
  'eavesdrop-whisper': async (page, appearance) => {
    await eavesdrop(page, appearance);
    await page.evaluate(() => (window.__ok!.run() as unknown as { skip(): void }).skip());
    await page.waitForTimeout(2600);
  },
  'eavesdrop-question': async (page, appearance) => {
    await eavesdrop(page, appearance);
    await toQuestion(page);
    await page.waitForTimeout(400);
  },
  'eavesdrop-finale': async (page, appearance) => {
    await eavesdrop(page, appearance);
    for (let n = 0; n < 10; n++) {
      const question = await toQuestion(page);
      if (!question) break;
      await page.keyboard.press(String(question.answer + 1));
      await page.waitForTimeout(1350);
    }
    await page.waitForTimeout(1800);
  },
  'decode-hop': async (page, appearance) => {
    await open(page, appearance);
    await page.evaluate(() => window.__ok!.nextSeed('docs-decode-1'));
    await page.keyboard.press('d');
    await page.keyboard.press('c');
    const input = page.getByTestId('ok-drill-input');
    await input.waitFor();
    // Four answers in, so the fifth word (a cluster) is the one that hops.
    for (let i = 0; i < 5; i++) {
      const english = await page.evaluate(
        () =>
          (window.__ok!.run() as unknown as { current(): { english: string } }).current().english,
      );
      await input.fill(english);
      await page.keyboard.press('Enter');
      if (i < 4)
        await page.waitForFunction(
          () =>
            !(document.querySelector('[data-testid="ok-drill-input"]') as HTMLInputElement)
              .disabled,
          undefined,
          { timeout: 10_000 },
        );
    }
    await page.waitForTimeout(560);
  },
  'encode-wrong': async (page, appearance) => {
    await open(page, appearance);
    await page.evaluate(() => window.__ok!.nextSeed('docs-encode-1'));
    await page.keyboard.press('n');
    await page.keyboard.press('c');
    await page.getByTestId('ok-drill-input').fill('oops');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1400);
  },
  notes: async (page, appearance) => {
    await open(page, appearance);
    await page.keyboard.press('w');
    await page.getByTestId('ok-notes').waitFor();
    await page.evaluate(() =>
      (window.__ok!.run() as unknown as { write(t: string): void }).write(
        'Meet me by the big red barn after lunch. Do not tell the farmer!',
      ),
    );
    await page.waitForTimeout(500);
  },
  'dice-coach': async (page, appearance) => {
    await startDice(page, appearance);
    await rigAndRoll(page, [4]);
    await page.waitForTimeout(2600);
    await rigAndRoll(page, [6]);
    await page.waitForTimeout(2600);
  },
  'dice-throw': async (page, appearance) => {
    await startDice(page, appearance);
    await rigAndRoll(page, [5]);
    await page.waitForTimeout(260);
  },
  'dice-slip': async (page, appearance) => {
    await startDice(page, appearance);
    await rigAndRoll(page, [1]);
    await page.waitForFunction(
      () =>
        (window.__ok!.run() as unknown as { snapshot(): { turns: unknown[] } }).snapshot().turns
          .length > 0,
      undefined,
      {
        timeout: 15_000,
      },
    );
    await page.waitForTimeout(1000);
  },
  'dice-win': async (page, appearance) => {
    await startDice(page, appearance);
    for (let i = 0; i < 9; i++) {
      await rigAndRoll(page, [6]);
      await page.waitForTimeout(250);
    }
    await page.waitForFunction(
      () => (window.__ok?.run() as { isYourTurn?: () => boolean } | null)?.isYourTurn?.() === true,
    );
    await page.getByTestId('ok-hold').click();
    await page.waitForTimeout(1300);
  },
};

for (const [name, stage] of Object.entries(SCREENS)) {
  if (only && only !== name) continue;
  for (const look of LOOKS) {
    for (const size of SIZES) {
      test(`${name} ${look.id} ${size.width} @shots`, async ({ page }) => {
        await page.setViewportSize(size);
        await stage(page, look.appearance);
        const file = `${name}-${look.id}${size.width === 1920 ? '' : `-${size.width}`}.webp`;
        await saveScreenshot(page, fileURLToPath(new URL(`${MEDIA}${file}`, import.meta.url)));
        if (FOR_REVIEW.has(name) && size.width === 1920) {
          await saveScreenshot(
            page,
            fileURLToPath(new URL(`${REVIEW}stage2-${file}`, import.meta.url)),
          );
        }
      });
    }
  }
}
