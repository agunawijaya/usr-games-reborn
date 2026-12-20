import { expect, type Page, test } from '@playwright/test';
import type { Position } from '../src/engine/board';
import type { Play, Step } from '../src/engine/moves';
import {
  hurry,
  logOf,
  open,
  planComplete,
  planKey,
  playPlan,
  screenPoint,
  settle,
  startMatch,
  stateKey,
  stepsPlayed,
  nextStep,
  type RunView,
} from './helpers';

/**
 * Homeward played the way a person plays it, against the Gamekeeper in a one-point game:
 * whole games by mouse and by the Notation box, whole turns by keyboard, dragging, the
 * gamekeeper's reasons, Undo and the Confirm button's reason. Reduced motion keeps the flights
 * out of the way; the opponent's thinking time is cut to a tenth so a whole game is quick.
 */

const TURN_LIMIT = 220;

async function begin(page: Page, options: { coach?: boolean } = {}) {
  await open(page);
  await startMatch(page, { opponent: 'gamekeeper', length: 1, coach: options.coach ?? false });
  await hurry(page);
}

/** What one finished single game must have told the Hall. */
async function expectOneGameResult(page: Page) {
  await expect(page.getByTestId('hw-results')).toBeVisible();
  const results = (await logOf(page, 'result')) as { outcome: string; presentation: string }[];
  expect(results).toHaveLength(1);
  expect(['win', 'loss']).toContain(results[0]!.outcome);
  expect(results[0]!.presentation).toBe('game');
}

/** Every turn the person is asked for, until the results card shows; `humanTurn` plays one. */
async function playOut(page: Page, humanTurn: () => Promise<void>) {
  let turns = 0;
  for (let i = 0; i < TURN_LIMIT; i++) {
    const kind = await settle(page);
    if (kind === 'results') return turns;
    if (kind === 'pre-roll') await page.getByTestId('hw-roll').click();
    else if (kind === 'move') {
      await humanTurn();
      turns++;
    } else if (kind === 'next') await page.getByTestId('hw-next').click();
    else throw new Error(`unexpected question: ${kind}`);
  }
  throw new Error(`no result after ${TURN_LIMIT} asks`);
}

/** Checks a played-out turn was legal: the board shown is one of the plan's own legal results. */
async function confirmTurn(page: Page) {
  const legal = await page.evaluate(() => {
    const run = window.__hw!.run() as unknown as RunView;
    const key = (p: Position) => JSON.stringify([p.sides[0], p.sides[1]]);
    const shown = key(run.plan.position);
    return { shown, ok: run.plan.plays.some((play: Play) => key(play.result) === shown) };
  });
  expect(legal.ok, 'the position built by hand is one of the legal results').toBe(true);
  const log = await page.evaluate(() => (window.__hw!.run() as unknown as RunView).log.length);
  await page.getByTestId('hw-confirm').click();
  await page.waitForFunction(
    (n) =>
      (window.__hw!.run() as unknown as RunView)?.log.length > n ||
      document.querySelector('[data-testid=hw-results]'),
    log,
  );
  return legal.shown;
}

test.describe('a whole game', () => {
  test('by mouse: click a checker, click the lit point, Confirm', async ({ page }) => {
    test.setTimeout(300_000);
    await begin(page);
    const turns = await playOut(page, async () => {
      await playPlan(page, 'mouse');
      await confirmTurn(page);
    });
    expect(turns).toBeGreaterThan(5);
    await expectOneGameResult(page);
    console.log(`by mouse: ${turns} turns of mine`);
  });

  test('by keyboard: Space, arrows and Enter, digits for the dice, Enter to confirm', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await begin(page);
    let turns = 0;
    const seen: string[] = [];
    while (turns < 3) {
      const kind = await settle(page);
      expect(kind).not.toBe('results');
      if (kind === 'pre-roll') await page.keyboard.press(' ');
      else if (kind === 'move') {
        const before = await page.evaluate(() => {
          const run = window.__hw!.run() as unknown as RunView;
          const p = run.plan.start;
          return JSON.stringify([p.sides[0], p.sides[1]]);
        });
        const steps = await playPlan(page, 'keyboard');
        // The cursor still sits on a point: Enter must nevertheless confirm the finished turn.
        const log = await page.evaluate(
          () => (window.__hw!.run() as unknown as RunView).log.length,
        );
        const shown = await planKey(page);
        const legal = await page.evaluate(() => {
          const run = window.__hw!.run() as unknown as RunView;
          const key = (p: Position) => JSON.stringify([p.sides[0], p.sides[1]]);
          return run.plan.plays.some((play: Play) => key(play.result) === key(run.plan.position));
        });
        expect(legal).toBe(true);
        if (steps > 0) expect(shown).not.toBe(before);
        await page.keyboard.press('Enter');
        await page.waitForFunction(
          (n) => (window.__hw!.run() as unknown as RunView).log.length > n,
          log,
          {
            timeout: 10_000,
          },
        );
        seen.push(shown);
        turns++;
      } else if (kind === 'next') await page.keyboard.press('Enter');
    }
    expect(new Set(seen).size).toBe(3);
  });

  test('by notation: the 1980 language typed into the Notation box', async ({ page }) => {
    test.setTimeout(300_000);
    await open(page);
    await page.getByTestId('hw-menu-classic').click();
    await page.waitForFunction(() => window.__hw!.mode() === 'play');
    await hurry(page);
    const input = page.locator('#hw-notation-input');
    const message = page.locator('.hw-notation__message[data-tone=error]');
    let sawIllegal = false;
    let sawShorthand = false;
    const turns = await playOut(page, async () => {
      const turnNo = await page.evaluate(
        () => (window.__hw!.run() as unknown as RunView).log.length,
      );
      const plays = await page.evaluate(() => {
        const plan = (window.__hw!.run() as unknown as RunView).plan;
        const name = (point: number) => (point === 25 ? 'b' : point === 0 ? 'h' : String(point));
        return plan.plays.map((play: Play) =>
          play.steps.map((s: Step) => ({
            from: s.from,
            to: s.to,
            die: s.die,
            text: `${name(s.from)}-${name(s.to)}`,
          })),
        ) as { from: number; to: number; die: number; text: string }[][];
      });
      await page.keyboard.press('n');
      await expect(input).toBeFocused();

      if (!sawIllegal) {
        sawIllegal = true;
        await input.fill('1-2');
        await input.press('Enter');
        await expect(message).toBeVisible();
        const words = (await message.textContent())!;
        expect(words.length).toBeGreaterThan(10);
        expect(words).toMatch(/[a-z]{3,} [a-z]{2,}/i);
        await input.fill('');
      }

      // Two checkers from one point by two different dice, written as `13/34`, when a play has them.
      const twin = plays.find(
        (steps) =>
          steps.length === 2 &&
          steps[0]!.from === steps[1]!.from &&
          steps[0]!.from <= 24 &&
          steps[0]!.die !== steps[1]!.die,
      );
      let attempts = plays;
      if (twin && !sawShorthand) {
        sawShorthand = true;
        // No second chance: the shorthand itself must be accepted.
        attempts = [twin];
        await input.fill(`${twin[0]!.from}/${twin[0]!.die}${twin[1]!.die}`);
      } else if (plays[0]!.length === 0) {
        await input.fill('');
      } else {
        await input.fill(attempts[0]!.map((s) => s.text).join(','));
      }
      await input.press('Enter');
      const done = () =>
        page.waitForFunction(
          (n) =>
            (window.__hw!.run() as unknown as RunView)?.log.length > n ||
            document.querySelector('[data-testid=hw-results]'),
          turnNo,
          {
            timeout: 4000,
          },
        );
      // The first reading may be refused (an order the rules want the other way round): then
      // the next legal plays are tried, which is still typing and nothing else.
      for (let i = 1; ; i++) {
        try {
          await done();
          break;
        } catch {
          if (i >= attempts.length)
            throw new Error('no legal play was accepted from the Notation box');
          await input.fill(attempts[i]!.map((s) => s.text).join(','));
          await input.press('Enter');
        }
      }
      await input.blur();
    });
    expect(turns).toBeGreaterThan(5);
    expect(sawShorthand, 'a two-checker shorthand turn came up').toBe(true);
    await expectOneGameResult(page);
    const playsLogged = await logOf(page, 'result');
    console.log(
      `by notation: ${turns} turns of mine, ${JSON.stringify(playsLogged[0]).slice(0, 80)}`,
    );
  });
});

test.describe('the hand', () => {
  test('a checker dragged onto a lit point; an illegal drop is explained', async ({ page }) => {
    test.setTimeout(120_000);
    await begin(page, { coach: true });
    let kind = await settle(page);
    while (kind !== 'move') {
      if (kind === 'pre-roll') await page.getByTestId('hw-roll').click();
      else if (kind === 'next') await page.getByTestId('hw-next').click();
      kind = await settle(page);
    }
    const drag = async (from: number, to: number) => {
      const a = await screenPoint(page, from);
      const b = await screenPoint(page, to);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 6 });
      await page.mouse.move(b.x, b.y, { steps: 6 });
      await page.mouse.up();
    };

    // An illegal drop first: back to a point behind the checker, or the one beside it.
    const first = (await nextStep(page))!;
    const wrong = await page.evaluate((from) => {
      const run = window.__hw!.run() as unknown as RunView;
      const lit = run.plan.destinations(from).map((d: { to: number }) => d.to);
      for (let to = from + 1; to <= 24; to++) if (!lit.includes(to)) return to;
      for (let to = from - 1; to >= 1; to--) if (!lit.includes(to)) return to;
      return -1;
    }, first.from);
    expect(wrong).toBeGreaterThan(0);
    await drag(first.from, wrong);
    const detail = page.locator('.hw-coach__detail');
    await expect(page.locator('.hw-coach__lead')).toHaveText('Not there.');
    await expect(detail).not.toBeEmpty();
    const reason = (await detail.textContent())!;
    expect(reason.length).toBeGreaterThan(15);
    expect(await stepsPlayed(page)).toBe(0);
    console.log(`illegal drop (${first.from} to ${wrong}): ${reason}`);

    // A legal drop on the lit point plays the step.
    await drag(first.from, first.to);
    await page.waitForFunction(
      () => (window.__hw!.run() as unknown as RunView).plan.steps.length === 1,
    );
    const moved = await page.evaluate(
      () => (window.__hw!.run() as unknown as RunView).plan.steps[0],
    );
    expect(moved!.from).toBe(first.from);
    expect(moved!.to).toBe(first.to);
    // The drop leaves the board where the checker was put.
    expect(await page.evaluate(() => window.__hw!.stage().held)).toBeNull();
  });

  test('Undo within a turn restores the position; Confirm waits for the dice', async ({ page }) => {
    test.setTimeout(180_000);
    await begin(page);
    // Find a turn with two or more steps to play, passing the short ones through.
    let found = false;
    for (let i = 0; i < 60 && !found; i++) {
      const kind = await settle(page);
      if (kind === 'pre-roll') await page.getByTestId('hw-roll').click();
      else if (kind === 'next') await page.getByTestId('hw-next').click();
      else if (kind === 'move') {
        const needed = await page.evaluate(
          () => (window.__hw!.run() as unknown as RunView).plan.stepsNeeded,
        );
        if (needed >= 2) found = true;
        else {
          await playPlan(page, 'mouse');
          await page.getByTestId('hw-confirm').click();
          await page.waitForFunction(
            () => (window.__hw!.run() as unknown as RunView)?.waiting?.kind !== 'move',
          );
        }
      }
    }
    expect(found).toBe(true);
    const confirm = page.getByTestId('hw-confirm');
    const undo = page.getByTestId('hw-undo');
    const start = await planKey(page);
    expect(await stateKey(page)).toBe(start);
    await expect(undo).toHaveAttribute('aria-disabled', 'true');
    await expect(undo).toHaveAttribute('data-reason', /nothing moved/i);
    await expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await expect(confirm).toHaveAttribute('data-reason', /still to play/);

    // Clicking a disabled Confirm does nothing.
    await confirm.click({ force: true });
    expect(
      await page.evaluate(() => (window.__hw!.run() as unknown as RunView).waiting?.kind),
    ).toBe('move');

    const step = (await nextStep(page))!;
    const { stepByMouse } = await import('./helpers');
    await stepByMouse(page, step);
    expect(await planKey(page)).not.toBe(start);
    expect(await planComplete(page)).toBe(false);
    await expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await expect(confirm).toHaveAttribute('data-reason', /still to play/);
    await expect(undo).not.toHaveAttribute('aria-disabled', 'true');

    await undo.click();
    await page.waitForFunction(
      () => (window.__hw!.run() as unknown as RunView).plan.steps.length === 0,
    );
    expect(await planKey(page)).toBe(start);
    // The drawn board agrees with the plan, not just the numbers.
    expect(
      await page.evaluate(() => {
        const p = window.__hw!.stage().position;
        return JSON.stringify([p.sides[0], p.sides[1]]);
      }),
    ).toBe(start);
    await expect(undo).toHaveAttribute('aria-disabled', 'true');

    // Play it out again, and the button opens.
    await playPlan(page, 'mouse');
    await expect(confirm).not.toHaveAttribute('aria-disabled', 'true');
  });
});
