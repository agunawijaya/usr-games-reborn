import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { dailyNumber } from '@usr-games/kit';
import type { DiceRun } from '../src/play/dice-run';
import type { DrillRun } from '../src/play/drill-run';
import type { EavesdropRun } from '../src/play/eavesdrop-run';

/**
 * Oinkway on its workbench (the game outside the Hall, with a stand-in for the Hall's context):
 * a Decode round by keyboard, an Eavesdrop game, a game of Pig by mouse and its Continue, the
 * settings, both Dailies with their share lines, Secret Notes, every way out, reduced motion
 * and the accessibility check. The development hook `window.__ok` reads the running mode; the
 * dice are rigged with `rigNext` and the whispers skipped, so each test stays short.
 */

const TODAY = '2026-12-05';

async function open(page: Page, query = '') {
  await page.goto(`/?game&fresh=1&appearance=light${query}`);
  await expect(page.getByTestId('ok-title')).toBeVisible();
  await page.waitForFunction(() => window.__ok !== undefined);
}

const log = (page: Page, kind: string) =>
  page.evaluate(
    (wanted) => (window.__okLog ?? []).filter((e) => e.kind === wanted).map((e) => e.value),
    kind,
  );

const mode = (page: Page) => page.evaluate(() => window.__ok!.mode());

async function waitForMode(page: Page, wanted: string, timeout = 60_000) {
  await page.waitForFunction((m) => window.__ok!.mode() === m, wanted, { timeout });
}

/** Keys on the results card are held off for a moment so a key held from play cannot land. */
async function settleResults(page: Page) {
  await expect(page.getByTestId('ok-results')).toBeVisible();
  await page.waitForTimeout(700);
}

// —— Decode and Encode ——

const prompt = (page: Page) => page.evaluate(() => (window.__ok!.run() as DrillRun).current());

async function startRound(page: Page, key: 'd' | 'n', pace: 'c' | 'r' = 'c') {
  await page.keyboard.press(key);
  await expect(page.getByTestId(key === 'd' ? 'ok-decode' : 'ok-encode')).toBeVisible();
  await page.keyboard.press(pace);
  await waitForMode(page, 'play');
  await expect(page.getByTestId('ok-drill-input')).toBeVisible();
}

/** Ten wrong answers, each moved on with the Next button: the quickest way to a results card. */
async function passThroughRound(page: Page) {
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId('ok-progress')).toContainText(`${i + 1} of 10`);
    await page.evaluate(() => (window.__ok!.run() as DrillRun).submit('?'));
    await page.getByTestId('ok-drill-next').click();
  }
  await waitForMode(page, 'results');
}

// —— Eavesdrop ——

const question = (page: Page) =>
  page.evaluate(() => {
    const q = (window.__ok!.run() as EavesdropRun | null)?.currentQuestion?.();
    return q ? { answer: q.answer, options: q.options.length } : null;
  });

/** Skips whispers and answers every question; `byKey` presses 1–4 the way a player would. */
async function playEavesdrop(page: Page, byKey: boolean, onFirstQuestion?: () => Promise<void>) {
  let first = true;
  for (let guard = 0; guard < 1500; guard++) {
    if ((await mode(page)) === 'results') return;
    const q = await question(page);
    if (!q) {
      await page.evaluate(() => (window.__ok!.run() as EavesdropRun | null)?.skip());
      await page.waitForTimeout(60);
      continue;
    }
    if (first && onFirstQuestion) await onFirstQuestion();
    first = false;
    const again = await question(page);
    if (!again) continue;
    if (byKey) {
      await page.getByTestId('ok-app').focus();
      await page.keyboard.press(String(again.answer + 1));
    } else {
      await page.evaluate((a) => (window.__ok!.run() as EavesdropRun).answer(a), again.answer);
    }
    await page.waitForTimeout(100);
  }
  throw new Error('the Eavesdrop game did not end');
}

// —— the dice game ——

type DiceSnapshot = ReturnType<DiceRun['snapshot']>;
const dice = (page: Page) =>
  page.evaluate(() => (window.__ok!.run() as DiceRun).snapshot() as DiceSnapshot);

async function waitForYourTurn(page: Page, timeout = 60_000) {
  await page.waitForFunction(
    () => (window.__ok!.run() as DiceRun | null)?.isYourTurn() === true,
    undefined,
    {
      timeout,
    },
  );
}

async function rollRigged(page: Page, faces: number[]) {
  await waitForYourTurn(page);
  const before = (await dice(page)).turnRolls.length;
  await page.evaluate((d) => (window.__ok!.run() as DiceRun).rigNext(d), faces);
  await page.getByTestId('ok-roll').click();
  await page.waitForFunction(
    (n) => {
      const state = (window.__ok!.run() as DiceRun | null)?.snapshot();
      return state === undefined || state.turnRolls.length !== n || state.currentPlayer !== 0;
    },
    before,
    { timeout: 15_000 },
  );
}

/** Sixes until the turn total reaches `needed`, then Hold. */
async function sixesThenHold(page: Page, needed: number) {
  while ((await dice(page)).turnTotal < needed) await rollRigged(page, [6]);
  await waitForYourTurn(page);
  await page.getByTestId('ok-hold').click();
}

async function setChoice(page: Page, testid: string, wanted: boolean) {
  const box = page.getByTestId(testid);
  if ((await box.isChecked()) !== wanted) await page.getByTestId(testid).click();
  expect(await page.getByTestId(testid).isChecked()).toBe(wanted);
}

async function startDiceGame(
  page: Page,
  animals: ('hen' | 'goat' | 'cow' | 'fox')[],
  target: 50 | 100 = 50,
) {
  await page.getByTestId('ok-switch-dice').click();
  await page.getByTestId('ok-menu-new').click();
  await expect(page.getByTestId('ok-new')).toBeVisible();
  await page.getByTestId(`ok-choice-target-${target}`).click();
  for (const animal of ['hen', 'goat', 'cow', 'fox'] as const) {
    if (animals.includes(animal)) await setChoice(page, `ok-choice-opponent-${animal}`, true);
  }
  for (const animal of ['hen', 'goat', 'cow', 'fox'] as const) {
    if (!animals.includes(animal)) await setChoice(page, `ok-choice-opponent-${animal}`, false);
  }
  await page.evaluate(() => window.__ok!.nextSeed('e2e-dice'));
  await page.getByTestId('ok-new-start').click();
  await waitForMode(page, 'play');
  await page.waitForFunction(() => (window.__ok!.run() as DiceRun | null)?.snapshot !== undefined);
}

test.describe('Oinkway on its workbench @game', () => {
  test('a Decode round by keyboard: a wrong answer shows its rule, Enter goes on', async ({
    page,
  }) => {
    await open(page);
    await page.evaluate(() => window.__ok!.nextSeed('e2e-decode'));
    await startRound(page, 'd');
    for (let i = 0; i < 10; i++) {
      await expect(page.getByTestId('ok-progress')).toContainText(`${i + 1} of 10`);
      const english = (await prompt(page)).english;
      const input = page.getByTestId('ok-drill-input');
      if (i === 3) {
        await input.fill('zzz');
        await page.keyboard.press('Enter');
        await expect(page.locator('.ok-answer__verdict')).toContainText('✗');
        expect(await page.locator('.ok-rule li').count()).toBeGreaterThanOrEqual(2);
        await expect(page.locator('.ok-rule li').last()).toContainText('→');
        // Enter on the focused Next button goes on to the next word.
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('ok-progress')).toContainText('5 of 10');
        continue;
      }
      await input.fill(english);
      await page.keyboard.press('Enter');
      await expect(page.locator('.ok-answer__verdict')).toContainText('✓');
    }
    await waitForMode(page, 'results');
    await expect(page.getByRole('heading', { name: '9 of 10 right' })).toBeVisible();
    const entries = (await log(page, 'result')) as { outcome: string; score: number }[];
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ outcome: 'complete', score: 9 });
    await settleResults(page);
    await page.keyboard.press('r');
    await waitForMode(page, 'play');
    await expect(page.getByTestId('ok-progress')).toContainText('1 of 10');
  });

  test('an Eavesdrop game: every question right, the album keeps the story', async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.__ok!.nextSeed('e2e-gossip'));
    await page.keyboard.press('e');
    await waitForMode(page, 'play');
    await playEavesdrop(page, true, async () => {
      const left = page.locator('.ok-quiz__left');
      await expect(left).toContainText('2 of 2 left');
      await page.getByTestId('ok-app').focus();
      await page.keyboard.press('a');
      // The round is whispered again, then the same question comes back with one hearing fewer.
      await expect(page.getByTestId('ok-quiz')).toBeHidden();
      for (let i = 0; i < 80 && !(await question(page)); i++) {
        await page.evaluate(() => (window.__ok!.run() as EavesdropRun).skip());
        await page.waitForTimeout(60);
      }
      await expect(left).toContainText('1 of 2 left');
    });
    await expect(page.getByRole('heading', { name: 'Every word caught!' })).toBeVisible();
    expect(await log(page, 'package')).toContain('eavesdropper');
    const kicker = (await page.locator('.ok-results .ok-kicker').textContent()) ?? '';
    const storyTitle = kicker.split(' · ')[1]!;
    await settleResults(page);
    await page.getByTestId('ok-results-menu').click();
    await page.getByTestId('ok-menu-album').click();
    await expect(page.getByTestId('ok-album')).toBeVisible();
    await expect(page.locator('.ok-story').first()).toContainText(storyTitle);
  });

  test('a game of Pig by mouse: a one passes the turn, sixes and Hold win', async ({ page }) => {
    await open(page);
    await startDiceGame(page, ['fox', 'goat']);
    await expect(page.getByTestId('ok-turn')).toBeVisible();
    await waitForYourTurn(page);
    expect((await dice(page)).scores).toHaveLength(3);
    await rollRigged(page, [1]);
    await page.waitForFunction(
      () => (window.__ok!.run() as DiceRun).snapshot().turns.length > 0,
      undefined,
      {
        timeout: 15_000,
      },
    );
    const afterBust = await dice(page);
    expect(afterBust.turns[0]).toMatchObject({ player: 0, result: 'busted' });
    expect(afterBust.scores[0]).toBe(0);
    expect(afterBust.currentPlayer).not.toBe(0);
    await waitForYourTurn(page, 90_000);
    await sixesThenHold(page, 50);
    await waitForMode(page, 'results', 30_000);
    await expect(page.getByRole('heading', { name: 'You win!' })).toBeVisible();
    expect(await log(page, 'package')).toContain('pig-out');
    const entries = (await log(page, 'result')) as { outcome: string }[];
    expect(entries.at(-1)).toMatchObject({ outcome: 'win' });
  });

  test('a game left part-way offers Continue with the same scores', async ({ page }) => {
    // The browser's own storage, so the game survives opening the page again.
    await page.goto('/?game&appearance=light');
    await page.waitForFunction(() => window.__ok !== undefined);
    await startDiceGame(page, ['hen']);
    await waitForYourTurn(page);
    await rollRigged(page, [6]);
    await waitForYourTurn(page);
    await rollRigged(page, [6]);
    await waitForYourTurn(page);
    await page.getByTestId('ok-hold').click();
    await page.waitForFunction(() => (window.__ok!.run() as DiceRun).snapshot().turns.length > 0);
    await waitForYourTurn(page, 60_000);
    const before = await dice(page);
    expect(before.scores[0]).toBeGreaterThanOrEqual(12);
    await page.reload();
    await page.waitForFunction(() => window.__ok !== undefined);
    await page.getByTestId('ok-switch-dice').click();
    const resume = page.getByTestId('ok-menu-continue');
    await expect(resume).toBeVisible();
    await expect(resume).toContainText(`You ${before.scores[0]}`);
    await resume.click();
    await waitForMode(page, 'play');
    await page.waitForFunction(
      () => (window.__ok!.run() as DiceRun | null)?.snapshot !== undefined,
    );
    expect((await dice(page)).scores).toEqual(before.scores);
  });

  test('settings: the dialect changes what Encode expects, the game switch changes the menu', async ({
    page,
  }) => {
    await open(page);
    await page.keyboard.press('s');
    await expect(page.getByTestId('ok-settings')).toBeVisible();
    await page.getByTestId('ok-choice-dialect-hay').click();
    await expect(page.getByTestId('ok-choice-dialect-hay')).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('ok-title')).toBeVisible();
    await page.evaluate(() => window.__ok!.nextSeed('e2e-hay'));
    await startRound(page, 'n');
    let found = false;
    for (let i = 0; i < 10 && !found; i++) {
      await expect(page.getByTestId('ok-progress')).toContainText(`${i + 1} of 10`);
      const p = await prompt(page);
      if (p.kind === 'word' && p.tags.includes('vowel')) {
        expect(p.pig.toLowerCase()).toMatch(/hay$/);
        await expect(page.locator('.ok-chip__sub')).toContainText('-hay');
        await page.getByTestId('ok-drill-input').fill(p.pig);
        await page.keyboard.press('Enter');
        await expect(page.locator('.ok-answer__verdict')).toContainText('✓');
        found = true;
        break;
      }
      await page.evaluate(() => (window.__ok!.run() as DrillRun).submit('?'));
      await page.getByTestId('ok-drill-next').click();
    }
    expect(found, 'a vowel word came up in ten prompts').toBe(true);

    await open(page);
    await page.keyboard.press('s');
    await page.getByTestId('ok-choice-game-dice').click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('ok-menu-new')).toBeVisible();
    await expect(page.getByTestId('ok-menu-daily-dice')).toBeVisible();
    await expect(page.getByTestId('ok-menu-eavesdrop')).toHaveCount(0);
  });

  test('Daily Gossip and Daily Dice share their results, with no Coach in the Daily', async ({
    page,
  }) => {
    const number = dailyNumber(TODAY);
    await open(page, `&date=${TODAY}&reduced=1`);

    await page.keyboard.press('t');
    await expect(page.getByTestId('ok-daily-gossip')).toBeVisible();
    await expect(page.getByTestId('ok-daily-today')).toHaveCount(0);
    await page.getByTestId('ok-daily-play').click();
    await waitForMode(page, 'play');
    await playEavesdrop(page, false);
    const gossipResults = (await log(page, 'result')) as { daily?: boolean }[];
    expect(gossipResults.at(-1)).toMatchObject({ daily: true });
    await settleResults(page);
    await page.getByTestId('ok-results-menu').click();
    await page.keyboard.press('t');
    const today = page.getByTestId('ok-daily-today');
    await expect(today).toContainText(/Today: decoded \d+\/\d+/);
    const [, right, of] = /decoded (\d+)\/(\d+)/.exec((await today.textContent()) ?? '')!;
    await page.getByTestId('ok-daily-share').click();
    await expect.poll(async () => (await log(page, 'share')).length).toBe(1);
    const gossipShare = (await log(page, 'share'))[0] as string;
    expect(gossipShare).toMatch(
      new RegExp(`^Oinkway #${number} · decoded ${right}/${of} · 🐷 \\d+:\\d\\d$`),
    );

    await page.keyboard.press('Escape');
    await page.getByTestId('ok-switch-dice').click();
    await page.keyboard.press('t');
    await expect(page.getByTestId('ok-daily-dice')).toBeVisible();
    await page.getByTestId('ok-daily-play').click();
    await waitForMode(page, 'play');
    await waitForYourTurn(page);
    await expect(page.getByTestId('ok-coach')).toBeHidden();
    await sixesThenHold(page, 100);
    await waitForMode(page, 'results', 30_000);
    await expect(page.getByRole('heading', { name: 'You win!' })).toBeVisible();
    await settleResults(page);
    await page.getByTestId('ok-results-menu').click();
    await page.keyboard.press('t');
    await expect(page.getByTestId('ok-daily-today')).toContainText(/Today: won \d+–\d+/);
    await page.getByTestId('ok-daily-share').click();
    await expect.poll(async () => (await log(page, 'share')).length).toBe(2);
    const diceShare = (await log(page, 'share'))[1] as string;
    expect(diceShare).toMatch(new RegExp(`^Oinkway Dice #${number} · won \\d+–\\d+$`));
  });

  test('Secret Notes: Pig Latin both ways, and a word too long to eat', async ({ page }) => {
    await open(page);
    await page.keyboard.press('w');
    await expect(page.getByTestId('ok-notes')).toBeVisible();
    const out = page.getByTestId('ok-note-out');
    await page.getByTestId('ok-note-text').fill('Meet the big red barn');
    await expect(out).toHaveText(/eetmay/i);
    const pig = (await out.textContent()) ?? '';
    expect(pig.toLowerCase()).toContain('igbay');
    await page.getByTestId('ok-note-to-english').click();
    await page.getByTestId('ok-note-text').fill(pig);
    await expect(out).toHaveText(/meet the big red barn/i);

    await page.getByTestId('ok-note-to-pig').click();
    await page.getByTestId('ok-note-text').fill('a'.repeat(1100));
    await expect(page.getByTestId('ok-live')).toHaveText('Pip says: ate too much!');
    await expect(page.locator('.ok-note__status')).toContainText('far too long');
    expect(await log(page, 'package')).toContain('ate-too-much');
  });

  test('every way out: Escape, the pause menu, the results card', async ({ page }) => {
    await open(page);
    await page.keyboard.press('Escape');
    await expect.poll(async () => await log(page, 'navigate')).toEqual(['hall']);

    await page.keyboard.press('a');
    await expect(page.getByTestId('ok-album')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('ok-title')).toBeVisible();
    expect(await log(page, 'navigate')).toEqual(['hall']);

    await startDiceGame(page, ['cow']);
    await waitForYourTurn(page);
    await page.evaluate(() => window.__okPause!());
    await expect(page.getByTestId('workbench-pause')).toBeVisible();
    const labels = await page.evaluate(() => window.__okItems!().map((i) => i.label));
    expect(labels).toEqual([expect.stringMatching(/^Coach o(n|ff)$/)]);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('workbench-pause')).toBeHidden();

    await open(page);
    await startRound(page, 'd');
    await passThroughRound(page);
    await settleResults(page);
    await page.keyboard.press('h');
    await expect.poll(async () => (await log(page, 'navigate')).includes('hall')).toBe(true);
    await page.getByTestId('ok-results-menu').click();
    await expect(page.getByTestId('ok-title')).toBeVisible();
  });

  test('reduced motion: a Decode answer and a dice throw still complete', async ({ page }) => {
    await open(page, '&reduced=1');
    await startRound(page, 'd');
    const english = (await prompt(page)).english;
    await page.getByTestId('ok-drill-input').fill(english);
    await page.keyboard.press('Enter');
    await expect(page.locator('.ok-answer__verdict')).toContainText('✓');
    await expect(page.getByTestId('ok-progress')).toContainText('2 of 10', { timeout: 5_000 });

    await open(page, '&reduced=1');
    await startDiceGame(page, ['cow']);
    await rollRigged(page, [3]);
    expect((await dice(page)).turnTotal).toBe(3);
  });

  test.describe('accessibility', () => {
    for (const appearance of ['light', 'dark'] as const) {
      test(`no serious accessibility problems, ${appearance}`, async ({ page }) => {
        const check = async (where: string) => {
          const results = await new AxeBuilder({ page })
            .include('.ok-app')
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze();
          const serious = results.violations.filter(
            (v) => v.impact === 'serious' || v.impact === 'critical',
          );
          expect(
            serious.map(
              (v) => `${where}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
            ),
          ).toEqual([]);
        };
        await page.goto(`/?game&fresh=1&appearance=${appearance}`);
        await page.waitForFunction(() => window.__ok !== undefined);
        await page.waitForTimeout(800);
        await check('game menu');
        await page.keyboard.press('s');
        await expect(page.getByTestId('ok-settings')).toBeVisible();
        await page.waitForTimeout(300);
        await check('settings');
        await page.keyboard.press('Escape');
        await page.evaluate(() => window.__ok!.nextSeed('axe-1'));
        await page.keyboard.press('e');
        await waitForMode(page, 'play');
        for (let i = 0; i < 400 && !(await question(page)); i++) {
          await page.evaluate(() => (window.__ok!.run() as EavesdropRun).skip());
          await page.waitForTimeout(60);
        }
        await page.waitForTimeout(500);
        await check('eavesdrop question');
        await page.goto(`/?game&fresh=1&appearance=${appearance}`);
        await page.waitForFunction(() => window.__ok !== undefined);
        await startDiceGame(page, ['cow']);
        await waitForYourTurn(page);
        await page.waitForTimeout(500);
        await check('dice game');
      });
    }
  });
});
