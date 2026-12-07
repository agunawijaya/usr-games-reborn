import { expect, type Page, test as base } from '@playwright/test';
import { composeShare } from '../../../packages/kit/src/share/share';

/**
 * Either Way on its workbench (the game outside the Hall, with a stand-in for the Hall's
 * context): every mode played through the keyboard or the mouse as a player would, the flip, the
 * forgiven slip, the Daily and its share line, the ways out, and reduced motion. The development
 * hook `window.__ew` reads the game's state and speeds the show up; the workbench's
 * `window.__ewLog` collects what the game tells the Hall.
 */

/** Every test also fails on a page error or a console error. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console: ${message.text()}`);
      });
      await use(problems);
      expect(problems, 'no page or console errors').toEqual([]);
    },
    { auto: true },
  ],
});

type LogEntry = { kind: string; value: unknown };
type Phase = 'title' | 'page' | 'play' | 'results' | 'none';

const EUROPE = 'capitals-europe';
const FACE = '.ew-board__side[aria-hidden="false"]';

async function open(page: Page, query = '', speed = 8) {
  await page.goto(`/?game&fresh=1&appearance=dark${query}`);
  await page.waitForFunction(() => window.__ew?.phase() === 'title', undefined, {
    timeout: 60_000,
  });
  await page.evaluate((times) => window.__ew!.speed(times), speed);
}

const phase = (page: Page) => page.evaluate(() => window.__ew!.phase() as Phase);
const log = (page: Page, kind: string) =>
  page.evaluate(
    (wanted) => (window.__ewLog ?? []).filter((entry) => entry.kind === wanted) as LogEntry[],
    kind,
  );

async function waitForPhase(page: Page, wanted: Phase, timeout = 30_000) {
  await page.waitForFunction((p) => window.__ew!.phase() === p, wanted, { timeout });
}

/** Waits for a question to be open for an answer (between questions the hook says null). */
async function waitForQuestion(page: Page, timeout = 20_000) {
  await page.waitForFunction(() => window.__ew!.answer() !== null, undefined, { timeout });
}

async function waitForNoQuestion(page: Page) {
  await page.waitForFunction(() => window.__ew!.answer() === null, undefined, { timeout: 5_000 });
}

/** The question open now, or the end of the round. */
async function nextQuestionOrResults(page: Page): Promise<'question' | 'results'> {
  try {
    await page.waitForFunction(
      () => window.__ew!.answer() !== null || window.__ew!.phase() === 'results',
      undefined,
      { timeout: 30_000 },
    );
  } catch (error) {
    const where = await page.evaluate(() => ({ phase: window.__ew!.phase(), log: window.__ewLog }));
    throw new Error(`no question and no results; the game is at ${JSON.stringify(where)}`, {
      cause: error,
    });
  }
  return (await phase(page)) === 'results' ? 'results' : 'question';
}

const answerOf = (page: Page) => page.evaluate(() => window.__ew!.answer());

async function typeAnswer(page: Page, text: string) {
  await page.keyboard.press('Control+A');
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}

/** A choice by its number key, the way the board's tiles are named. */
async function pressRightDigit(page: Page) {
  const right = await page.evaluate(() => window.__ew!.rightChoice());
  expect(right, 'the board shows choices').not.toBeNull();
  await page.keyboard.press(`Digit${right! + 1}`);
}

const sign = (page: Page) => page.locator('.ew-header').getAttribute('aria-label');
const counter = (page: Page) => page.locator(`${FACE} .ew-face__counter`).first().textContent();
const prompt = (page: Page) => page.locator(`${FACE} .ew-face__prompt-text`).first().textContent();

async function readStats(page: Page): Promise<Record<string, string>> {
  return page.$$eval('.ew-stat', (items) =>
    Object.fromEntries(
      items.map((item) => [
        item.querySelector('dt')!.textContent!,
        item.querySelector('dd')!.textContent!,
      ]),
    ),
  );
}

async function useKeyboardOnRadio(page: Page, testid: string) {
  await page.getByTestId(testid).focus();
  await page.keyboard.press('Space');
}

/** Opens the Classic page and sets it up with the keyboard; Enter starts the round. */
async function startClassic(
  page: Page,
  options: {
    subject?: string;
    length?: 10 | 20 | 30;
    mode?: 'typed' | 'choice';
    seed?: string;
    mouse?: boolean;
  } = {},
) {
  await page.keyboard.press('c');
  await expect(page.getByTestId('ew-classic')).toBeVisible();
  if (options.subject)
    await page.getByTestId(`ew-subject-${options.subject}`).check({ force: true });
  if (options.mode === 'choice') await page.getByTestId('ew-mode-choice').check({ force: true });
  await useKeyboardOnRadio(page, `ew-length-${options.length ?? 10}`);
  await page.evaluate((seed) => window.__ew!.seed(seed), options.seed ?? 'e2e-classic');
  if (options.mouse) await page.getByTestId('ew-classic-start').click();
  else await page.keyboard.press('Enter');
  await waitForPhase(page, 'play');
}

/** Plays a round of typed right answers up to the results card. */
async function finishTypedRound(page: Page) {
  while ((await nextQuestionOrResults(page)) === 'question') {
    await typeAnswer(page, (await answerOf(page))!);
    await waitForNoQuestion(page);
  }
}

test.describe('Either Way on the workbench @game', () => {
  test('Classic, typed, keyboard only: the card counts what happened, as the original did', async ({
    page,
  }) => {
    await open(page);
    await startClassic(page, { subject: EUROPE, seed: 'e2e-card' });
    await expect(page.locator('#ew-answer-input')).toBeFocused();

    for (let i = 0; i < 10; i++) {
      await waitForQuestion(page);
      const right = (await answerOf(page))!;
      if (i === 2) {
        // A wrong guess costs an extra guess; the question stays open for the right one.
        await typeAnswer(page, 'zzzzzz');
        expect(await answerOf(page), 'the question is still open after a wrong guess').toBe(right);
        await typeAnswer(page, right);
      } else if (i === 5) {
        // Enter on an empty field shows the answer and spends the question.
        await page.keyboard.press('Enter');
        await expect(page.locator(`${FACE} .ew-verdict.is-reveal`)).toBeVisible();
      } else {
        await typeAnswer(page, right);
      }
      await waitForNoQuestion(page);
    }
    await waitForPhase(page, 'results');
    await expect(page.getByTestId('ew-results')).toBeVisible();

    const stats = await readStats(page);
    expect(stats['Rights']).toBe('9');
    expect(stats['Wrongs']).toBe('1');
    expect(stats['Extra guesses']).toBe('1');
    expect(stats['Answers shown']).toBe('1');
    const percent = Math.floor((9 * 100) / (9 + 1 + 1));
    expect(percent).toBe(81);
    await expect(page.locator('.ew-results__figure b')).toHaveText(`${percent}%`);

    const buttons = page.locator('.ew-actions button');
    await expect(buttons).toHaveCount(3);
    await expect(buttons.nth(0)).toContainText('Play again');
    await expect(buttons.nth(1)).toContainText('Game menu');
    await expect(buttons.nth(2)).toContainText('Back to the Hall');
    expect(
      await buttons.evaluateAll((items) =>
        items.map((item) => (item as HTMLElement).dataset.testid),
      ),
    ).toEqual(['ew-results-again', 'ew-results-menu', 'ew-results-hall']);

    const [result] = (await log(page, 'result')).map(
      (entry) => entry.value as { score: number; stats: { rights: number } },
    );
    expect(result!.score).toBe(percent);

    // Keys held from the last answer are ignored for a moment; R then plays again.
    await page.waitForTimeout(800);
    await page.keyboard.press('r');
    await waitForPhase(page, 'play');
    await waitForQuestion(page);
    expect(await counter(page)).toBe('1 / 10');
  });

  test('the flip reverses the direction without spending the question', async ({ page }) => {
    await open(page);
    await startClassic(page, { subject: EUROPE, seed: 'e2e-flip' });
    await waitForQuestion(page);
    await expect(page.locator('.ew-answer__label')).toContainText('Capital');
    const before = {
      sign: await sign(page),
      prompt: await prompt(page),
      counter: await counter(page),
    };
    expect(before.sign).toBe('Asking Country, answering Capital');
    expect(before.counter).toBe('1 / 10');

    await page.keyboard.press('ArrowUp');
    await expect.poll(() => sign(page)).toBe('Asking Capital, answering Country');
    await expect(page.locator('.ew-answer__label')).toContainText('Country');
    await expect.poll(() => prompt(page), { timeout: 10_000 }).not.toBe(before.prompt);
    expect(await counter(page), 'the flipped question was not spent').toBe('1 / 10');

    // While the answer field has focus F is a letter, not a flip.
    await expect(page.locator('#ew-answer-input')).toBeFocused();
    await page.keyboard.press('f');
    await expect(page.locator('#ew-answer-input')).toHaveValue('f');
    await page.waitForTimeout(300);
    expect(await sign(page)).toBe('Asking Capital, answering Country');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');

    // The board is still turning for a moment; the key is ignored until it has landed.
    await expect
      .poll(
        async () => {
          if ((await sign(page)) !== before.sign) await page.keyboard.press('ArrowDown');
          return sign(page);
        },
        { timeout: 15_000 },
      )
      .toBe(before.sign);
    await expect(page.locator('.ew-answer__label')).toContainText('Capital');
    expect(await counter(page)).toBe('1 / 10');
  });

  test('a forgiven slip is accepted with a note and earns its package', async ({ page }) => {
    await open(page);
    await startClassic(page, { subject: EUROPE, seed: 'e2e-typo', length: 30 });

    let forgiven = false;
    for (let guard = 0; guard < 25 && !forgiven; guard++) {
      await waitForQuestion(page);
      const right = (await answerOf(page))!;
      const plain = /^[A-Za-z]{5,}$/.test(right);
      if (plain) {
        // One letter missing, from the middle of the word.
        const slip = right.slice(0, 2) + right.slice(3);
        await typeAnswer(page, slip);
        const verdict = page.locator(`${FACE} .ew-verdict`);
        const accepted = await verdict
          .waitFor({ timeout: 700 })
          .then(() => true)
          .catch(() => false);
        if (accepted) {
          await expect(page.locator(`${FACE} .ew-verdict__note`)).toContainText(
            'accepted · did you mean',
          );
          await expect(page.locator(`${FACE} .ew-verdict__note`)).toContainText(right);
          forgiven = true;
          break;
        }
      }
      await typeAnswer(page, right);
      await waitForNoQuestion(page);
    }
    expect(forgiven, 'a one-letter slip on a 5+ letter capital was forgiven').toBe(true);
    await expect
      .poll(async () => (await log(page, 'package')).map((entry) => entry.value))
      .toContain('typo-forgiven');
  });

  test('multiple choice by mouse finishes a round', async ({ page }) => {
    await open(page);
    await startClassic(page, { subject: EUROPE, mode: 'choice', seed: 'e2e-choice', mouse: true });
    for (let i = 0; i < 10; i++) {
      await waitForQuestion(page);
      expect(await page.evaluate(() => window.__ew!.choosing())).toBe(true);
      const right = (await page.evaluate(() => window.__ew!.rightChoice()))!;
      const pick = i === 4 ? (right + 1) % 4 : right;
      await page.locator(`${FACE} .ew-option`).nth(pick).click();
      await waitForNoQuestion(page);
    }
    await waitForPhase(page, 'results');
    const stats = await readStats(page);
    expect(stats['Rights']).toBe('9');
    expect(stats['Wrongs']).toBe('1');
    expect(stats['Extra guesses']).toBe('0');
  });

  test('Learn: fifteen answers move the way round off zero', async ({ page }) => {
    await open(page);
    await page.keyboard.press('l');
    await expect(page.getByTestId('ew-learn')).toBeVisible();
    await page.getByTestId(`ew-subject-${EUROPE}`).check({ force: true });
    const pair = page.locator('.ew-pair').first();
    const pairId = await pair.getAttribute('data-testid');
    await expect(pair.locator('.ew-pair__value')).toContainText('0 %');
    await page.evaluate(() => window.__ew!.seed('e2e-learn'));
    await pair.click();
    await waitForPhase(page, 'play');

    for (let i = 0; i < 15; i++) {
      await waitForQuestion(page);
      if (i % 5 === 3) await page.keyboard.press('Enter');
      else await typeAnswer(page, (await answerOf(page))!);
      await waitForNoQuestion(page);
    }
    await waitForPhase(page, 'results');
    const stats = await readStats(page);
    expect(stats['Known first time']).toMatch(/^\d+ of 15$/);
    expect(stats['Mastery now']).toMatch(/^\d+ %$/);
    const now = Number.parseInt(stats['Mastery now']!, 10);
    expect(now).toBeGreaterThan(0);
    await expect(page.locator('.ew-results__figure b')).toHaveText(`${now}%`);

    await page.getByTestId('ew-results-menu').click();
    await expect(page.getByTestId('ew-title')).toBeVisible();
    await page.keyboard.press('l');
    await expect(page.getByTestId('ew-learn')).toBeVisible();
    const again = page.getByTestId(pairId!);
    await expect(again.locator('.ew-pair__value')).not.toContainText(/^0 %/);
  });

  test('Blitz: typed answers, one empty Enter then a digit, and the clock ends the round', async ({
    page,
  }) => {
    await open(page);
    await page.keyboard.press('b');
    await expect(page.getByTestId('ew-blitz')).toBeVisible();
    await page.evaluate(() => window.__ew!.seed('e2e-blitz'));
    await page.keyboard.press('Enter');
    await waitForPhase(page, 'play');

    let turned = false;
    let answered = 0;
    for (let guard = 0; guard < 400; guard++) {
      if ((await nextQuestionOrResults(page)) === 'results') break;
      const choosing = await page.evaluate(() => window.__ew!.choosing());
      try {
        if (choosing) {
          await pressRightDigit(page);
        } else if (!turned && answered >= 2) {
          // Enter on an empty field offers four choices, worth fewer points.
          turned = true;
          await page.keyboard.press('Enter');
          await page.waitForFunction(() => window.__ew!.choosing(), undefined, { timeout: 2_000 });
          await pressRightDigit(page);
        } else {
          await typeAnswer(page, (await answerOf(page)) ?? '');
        }
      } catch {
        // The clock ran out while this answer was being made.
        if ((await phase(page)) === 'results' || (await answerOf(page)) === null) continue;
        throw new Error('a Blitz answer failed while the clock was still running');
      }
      answered++;
      await page.waitForFunction(
        () => window.__ew!.answer() === null || window.__ew!.phase() === 'results',
        undefined,
        { timeout: 5_000 },
      );
    }
    await waitForPhase(page, 'results');
    expect(turned, 'the empty-Enter path was taken').toBe(true);
    await expect(page.getByTestId('ew-results')).toBeVisible();
    const [result] = (await log(page, 'result')).map(
      (entry) => entry.value as { stats: { rights: number } },
    );
    expect(result!.stats.rights).toBeGreaterThanOrEqual(3);
    const stats = await readStats(page);
    expect(Number(stats['Right'])).toBe(result!.stats.rights);
  });

  test('Party with two players: the turns alternate and the standings name both', async ({
    page,
  }) => {
    await open(page);
    await page.keyboard.press('p');
    await expect(page.getByTestId('ew-party')).toBeVisible();
    await page.getByTestId('ew-players-2').check({ force: true });
    await page.getByTestId('ew-party-name-0').fill('Ada');
    await page.getByTestId('ew-party-name-1').fill('Lin');
    await page.getByTestId('ew-party-name-1').press('Tab');
    await page.getByTestId('ew-rounds-3').check({ force: true });
    await page.evaluate(() => window.__ew!.seed('e2e-party'));
    await page.keyboard.press('Enter');
    await waitForPhase(page, 'play');

    const turns = 6;
    for (let turn = 0; turn < turns; turn++) {
      const name = turn % 2 === 0 ? 'Ada' : 'Lin';
      await waitForQuestion(page);
      await expect
        .poll(() => counter(page), { timeout: 10_000 })
        .toBe(`Round ${Math.floor(turn / 2) + 1} of 3 · ${name}`);
      expect(await page.evaluate(() => window.__ew!.choosing())).toBe(true);
      await pressRightDigit(page);
      await waitForNoQuestion(page);
    }
    await waitForPhase(page, 'results');
    const standings = page.locator('.ew-standings li');
    await expect(standings).toHaveCount(2);
    await expect(page.locator('.ew-standings')).toContainText('Ada');
    await expect(page.locator('.ew-standings')).toContainText('Lin');
    await expect(page.locator('.ew-results__title')).toContainText(/Ada|Lin/);
    expect(await log(page, 'result')).toHaveLength(1);
  });

  test('the Daily Ten: ten answers, a result for the day, a share line, and a played page', async ({
    page,
  }) => {
    const date = '2026-11-20';
    await open(page, `&date=${date}`);
    await page.keyboard.press('d');
    await expect(page.getByTestId('ew-daily')).toBeVisible();
    const number = Number(
      /#(\d+)/.exec((await page.locator('.ew-page__title').textContent())!)![1],
    );
    await page.keyboard.press('Enter');
    await waitForPhase(page, 'play');

    for (let i = 0; i < 10; i++) {
      await waitForQuestion(page);
      if (await page.evaluate(() => window.__ew!.choosing())) await pressRightDigit(page);
      else await typeAnswer(page, (await answerOf(page))!);
      await waitForNoQuestion(page);
    }
    await waitForPhase(page, 'results');
    await expect(page.locator('.ew-results__figure b')).toHaveText('10/10');

    const [result] = (await log(page, 'result')).map(
      (entry) => entry.value as { daily?: boolean; score: number; stats: { dailies?: number } },
    );
    expect(result!.daily).toBe(true);
    expect(result!.stats.dailies).toBe(1);
    expect(result!.score).toBe(10);

    await page.waitForTimeout(800);
    await page.keyboard.press('s');
    await expect.poll(async () => (await log(page, 'share')).length).toBe(1);
    const [shared] = (await log(page, 'share')).map(
      (entry) => entry.value as Parameters<typeof composeShare>[0],
    );
    const text = composeShare(shared!);
    expect(text.startsWith('Either Way #')).toBe(true);
    expect(text.startsWith(`Either Way #${number}`)).toBe(true);
    expect(text).toContain('/10 · ↔️');
    expect(text).toContain('⏱');

    await page.getByTestId('ew-results-menu').click();
    await page.keyboard.press('d');
    await expect(page.getByTestId('ew-daily')).toBeVisible();
    await expect(page.getByTestId('ew-daily-play')).toHaveCount(0);
    await expect(page.getByTestId('ew-daily')).toContainText('You played today’s ten: 10 of 10');
    await expect(page.getByTestId('ew-daily-share')).toBeVisible();
  });

  test('exits: Escape, H, and the pause stopping the Blitz clock', async ({ page }) => {
    await open(page);

    // Escape on a page goes to the game menu, not the Hall.
    await page.keyboard.press('c');
    await expect(page.getByTestId('ew-classic')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('ew-title')).toBeVisible();
    expect(await log(page, 'navigate')).toHaveLength(0);

    // Escape on the game menu leaves for the Hall.
    await page.keyboard.press('Escape');
    await expect
      .poll(async () => (await log(page, 'navigate')).map((entry) => entry.value))
      .toEqual(['hall']);

    // H on the results card does too.
    await startClassic(page, { subject: EUROPE, seed: 'e2e-exit' });
    await finishTypedRound(page);
    await waitForPhase(page, 'results');
    await page.waitForTimeout(800);
    await page.keyboard.press('h');
    await expect
      .poll(async () => (await log(page, 'navigate')).map((entry) => entry.value))
      .toEqual(['hall', 'hall']);

    // Pausing stops the Blitz clock: the counter does not move until the game is resumed.
    await page.getByTestId('ew-results-menu').click();
    await page.keyboard.press('b');
    await page.evaluate(() => window.__ew!.speed(1));
    await page.keyboard.press('Enter');
    await waitForPhase(page, 'play');
    await waitForQuestion(page);
    await expect.poll(() => counter(page)).toMatch(/^\d:\d\d$/);
    await page.evaluate(() => window.__ewPause!());
    await expect(page.getByTestId('workbench-pause')).toBeVisible();
    const frozen = await counter(page);
    await page.waitForTimeout(1_500);
    expect(await counter(page), 'the clock stands still while paused').toBe(frozen);
    await page.evaluate(() => window.__ewPause!());
    await expect.poll(() => counter(page), { timeout: 5_000 }).not.toBe(frozen);
  });

  test('reduced motion: the flip lands at once', async ({ page }) => {
    await open(page, '&reduced=1');
    await startClassic(page, { subject: EUROPE, seed: 'e2e-reduced' });
    await waitForQuestion(page);
    expect(await sign(page)).toBe('Asking Country, answering Capital');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.ew-header')).toHaveAttribute(
      'aria-label',
      'Asking Capital, answering Country',
      { timeout: 400 },
    );
    await expect(page.locator('.ew-answer__label')).toContainText('Country');
    expect(await counter(page)).toBe('1 / 10');
    for (let i = 0; i < 4; i++) {
      await waitForQuestion(page);
      await typeAnswer(page, (await answerOf(page))!);
      await waitForNoQuestion(page);
    }
  });
});
