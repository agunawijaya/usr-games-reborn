import { expect, type Page } from '@playwright/test';
import type { Position } from '../src/engine/board';
import type { GameState } from '../src/engine/game';
import type { MatchState } from '../src/engine/match';
import type { Step } from '../src/engine/moves';
import type { TurnPlan } from '../src/engine/turn';
import type { LogLine } from '../src/ui/hud';

/**
 * What the Homeward browser runs share: opening the workbench, reading the running table through
 * the development hook `window.__hw`, finding board positions on screen, and playing a turn by
 * mouse or by keyboard. The runs' private state (`waiting`, `plan`, `state`) is read at runtime.
 */

/**
 * The private fields of a running table, lesson or Daily that the runs read, as the page holds
 * them. `window.__hw.run()` is typed as the run classes, whose fields are private: this view
 * is cast over it once, inside each `evaluate`.
 */
export interface RunView {
  waiting: { kind: string; resolve(value: unknown): void } | null;
  busy: boolean;
  plan: TurnPlan;
  state: GameState;
  match: MatchState;
  log: LogLine[];
  options: { seed: string; length: number; lesson: { steps: unknown[] } };
  minds: [Mind | null, Mind | null];
  phase: string;
  index: number;
  step: { task: { correct?: number } };
  origin: Position;
  puzzle: { dice: [number, number] };
  action(id: string): void;
}

interface Mind {
  wantsToDouble(): boolean;
  takes(): boolean;
}

export interface OpenOptions {
  appearance?: 'light' | 'dark';
  reduced?: boolean;
  date?: string;
  fresh?: boolean;
}

export async function open(page: Page, options: OpenOptions = {}) {
  const query = new URLSearchParams({ game: '' });
  if (options.fresh !== false) query.set('fresh', '1');
  query.set('appearance', options.appearance ?? 'light');
  if (options.reduced !== false) query.set('reduced', '1');
  if (options.date) query.set('date', options.date);
  await page.goto(`/?${query.toString().replace('game=', 'game')}`);
  await expect(page.getByTestId('hw-title')).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => window.__hw !== undefined);
}

export const logOf = (page: Page, kind: string) =>
  page.evaluate(
    (wanted) => (window.__hwLog ?? []).filter((e) => e.kind === wanted).map((e) => e.value),
    kind,
  );

export const mode = (page: Page) => page.evaluate(() => window.__hw!.mode());

/** `run.waiting.kind`: pre-roll, move, answer, next or resign; null while the table is busy. */
export const waitingKind = (page: Page) =>
  page.evaluate(() => {
    const run = window.__hw!.run() as unknown as RunView;
    return (run?.waiting?.kind ?? null) as string | null;
  });

/** Waits until the person at the table is asked for something, or the results card is up. */
export async function settle(page: Page, timeout = 90_000): Promise<string> {
  await page.waitForFunction(
    () => {
      if (document.querySelector('[data-testid=hw-results]')) return true;
      const run = window.__hw?.run() as unknown as RunView | null;
      return Boolean(run?.waiting && !run.busy);
    },
    undefined,
    { timeout },
  );
  return (await waitingKind(page)) ?? 'results';
}

/** Makes the table's own waits (an opponent's thinking) a tenth as long, so a whole game is quick. */
export const hurry = (page: Page) =>
  page.evaluate(() => {
    const stage = window.__hw!.stage();
    const wait = stage.wait.bind(stage);
    stage.wait = (seconds: number) => wait(seconds / 10);
  });

export async function openMatchSetup(page: Page) {
  await page.getByTestId('hw-menu-match').click();
  await expect(page.getByTestId('hw-match-setup')).toBeVisible();
}

export interface MatchOptions {
  opponent?: 'gamekeeper' | 'strategist' | 'champion';
  length?: 1 | 3 | 5 | 7;
  cube?: boolean;
  coach?: boolean;
}

/** Sets a match up on its page and starts it. */
export async function startMatch(page: Page, options: MatchOptions = {}) {
  await openMatchSetup(page);
  if (options.opponent) await page.getByTestId(`hw-opponent-${options.opponent}`).click();
  if (options.length) await page.getByTestId(`hw-length-${options.length}`).click();
  if (options.cube !== undefined && (options.length ?? 3) > 1)
    await page.getByTestId('hw-toggle-cube').setChecked(options.cube);
  if (options.coach !== undefined)
    await page.getByTestId('hw-toggle-coach').setChecked(options.coach);
  await page.getByTestId('hw-match-start').click();
  await page.waitForFunction(() => window.__hw!.mode() === 'play');
}

/** Resigns the running game from the pause menu's item and answers Yes. */
export async function resignGame(page: Page) {
  await page.evaluate(() =>
    window.__hwItems!()
      .find((item) => item.id === 'resign')!
      .run(),
  );
  await expect(page.getByTestId('hw-banner')).toContainText('Resign this game?');
  await page.keyboard.press('y');
}

/** The quickest way to a results card: a one-point game, resigned at once. */
export async function quickResults(page: Page) {
  await startMatch(page, { opponent: 'gamekeeper', length: 1, coach: false });
  await hurry(page);
  const kind = await settle(page);
  expect(['pre-roll', 'move']).toContain(kind);
  await resignGame(page);
  await page.waitForFunction(
    () => (window.__hw!.run() as unknown as RunView)?.waiting?.kind === 'next',
    undefined,
    {
      timeout: 30_000,
    },
  );
  await page.getByTestId('hw-next').click();
  await expect(page.getByTestId('hw-results')).toBeVisible();
  // Keys on the card are read by the card itself; give the focus a beat to settle on it.
  await page.waitForFunction(() => document.activeElement?.closest('[data-testid=hw-results]'));
}

// —— the board on screen ——

/** Page coordinates of one of the mover's own points: 1–24, the bar (25) or the tray (0). */
export async function screenPoint(page: Page, own: number) {
  const spot = await page.evaluate((point) => {
    const stage = window.__hw!.stage();
    const local = window.__hw!.point(point);
    const rect = stage.canvas.getBoundingClientRect();
    const x = rect.left + local.x;
    const y = rect.top + local.y;
    const top = document.elementFromPoint(x, y);
    return { x, y, onCanvas: top === stage.canvas };
  }, own);
  expect(spot.onCanvas, `point ${own} at ${spot.x},${spot.y} is on the canvas`).toBe(true);
  return { x: spot.x, y: spot.y };
}

export interface NextStep {
  from: number;
  to: number;
  die: number;
}

/**
 * The next single step of the turn on the plan: the one the plan's first legal play wants when
 * `prefer` is set and it is still on offer, else the first step that keeps a legal play in reach.
 */
export const nextStep = (page: Page, prefer = false) =>
  page.evaluate((followFirstPlay) => {
    const run = window.__hw!.run() as unknown as RunView;
    const plan = run.plan;
    const options = plan.nextSteps();
    const wanted = followFirstPlay ? plan.plays[0]?.steps[plan.steps.length] : undefined;
    const step =
      (wanted &&
        options.find(
          (s: Step) => s.from === wanted.from && s.to === wanted.to && s.die === wanted.die,
        )) ||
      options[0];
    return step ? { from: step.from, to: step.to, die: step.die } : null;
  }, prefer) as Promise<NextStep | null>;

export const stepsPlayed = (page: Page) =>
  page.evaluate(() => (window.__hw!.run() as unknown as RunView).plan?.steps.length ?? -1);

async function waitForStepsAbove(page: Page, count: number) {
  await page.waitForFunction((before) => {
    const run = window.__hw!.run() as unknown as RunView;
    return !run.busy && (run.plan?.steps.length ?? 0) > before;
  }, count);
}

/** One step by two real clicks: the checker, then the lit point it goes to. */
export async function stepByMouse(page: Page, step: NextStep) {
  const before = await stepsPlayed(page);
  const from = await screenPoint(page, step.from);
  await page.mouse.click(from.x, from.y);
  await page.waitForFunction(
    (point) => (window.__hw!.stage().selected?.point ?? -1) === point,
    step.from,
  );
  const to = await screenPoint(page, step.to);
  await page.mouse.click(to.x, to.y);
  await waitForStepsAbove(page, before);
}

/** The keys that walk the keyboard cursor from one point to another, as the hand reads them. */
export function cursorKeys(from: number, to: number): string[] {
  const walk = (point: number, key: string) => {
    const bottom = point <= 12;
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      if ((key === 'ArrowUp') === bottom) return 25 - point;
      return point;
    }
    const rightward = key === 'ArrowRight';
    if (bottom) return rightward ? Math.max(1, point - 1) : Math.min(12, point + 1);
    return rightward ? Math.min(24, point + 1) : Math.max(13, point - 1);
  };
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  const seen = new Map<number, string[]>([[from, []]]);
  const queue = [from];
  while (queue.length > 0) {
    const point = queue.shift()!;
    if (point === to) return seen.get(point)!;
    for (const key of keys) {
      const next = walk(point, key);
      if (!seen.has(next)) {
        seen.set(next, [...seen.get(point)!, key]);
        queue.push(next);
      }
    }
  }
  throw new Error(`no way from ${from} to ${to}`);
}

/** One step by keys: the cursor and Enter (or B), then the die's digit (or O to bear off). */
export async function stepByKeyboard(page: Page, step: NextStep) {
  const before = await stepsPlayed(page);
  if (step.from === 25) await page.keyboard.press('b');
  else {
    let cursor = await page.evaluate(() => window.__hw!.stage().cursor);
    if (cursor === null) {
      // The first arrow only wakes the cursor on the first movable point, so use one that stays put.
      await page.keyboard.press('ArrowUp');
      cursor = await page.evaluate(() => window.__hw!.stage().cursor);
    }
    for (const key of cursorKeys(cursor!, step.from)) await page.keyboard.press(key);
    await page.waitForFunction((point) => window.__hw!.stage().cursor === point, step.from);
    await page.keyboard.press('Enter');
  }
  await page.waitForFunction(
    (point) => (window.__hw!.stage().selected?.point ?? -1) === point,
    step.from,
  );
  await page.keyboard.press(step.to === 0 ? 'o' : String(step.die));
  await waitForStepsAbove(page, before);
}

export const planComplete = (page: Page) =>
  page.evaluate(() => Boolean((window.__hw!.run() as unknown as RunView).plan?.complete));

/** A key for a position: the two sides' counts, as `positionKey` writes them. */
export const planKey = (page: Page) =>
  page.evaluate(() => {
    const p = (window.__hw!.run() as unknown as RunView).plan.position;
    return JSON.stringify([p.sides[0], p.sides[1]]);
  });

export const stateKey = (page: Page) =>
  page.evaluate(() => {
    const run = window.__hw!.run() as unknown as RunView;
    const p = run.state.position;
    return JSON.stringify([p.sides[0], p.sides[1]]);
  });

/**
 * Plays the turn waiting on the plan, step by step, then leaves it complete (Confirm not yet
 * pressed). Returns how many steps were played.
 */
export async function playPlan(page: Page, how: 'mouse' | 'keyboard', prefer = false) {
  let count = 0;
  while (!(await planComplete(page))) {
    const step = await nextStep(page, prefer);
    if (!step) throw new Error('the turn is incomplete yet has no step to play');
    if (how === 'mouse') await stepByMouse(page, step);
    else await stepByKeyboard(page, step);
    count++;
    if (count > 8) throw new Error('more steps than four dice allow');
  }
  return count;
}

// —— lessons ——

/** Plays one lesson, opened from Learn by its number, to its results card. Returns the steps taken. */
export async function finishLesson(page: Page, number: number) {
  await page.keyboard.press('l');
  await expect(page.getByTestId('hw-learn')).toBeVisible();
  await page.keyboard.press(String(number));
  await page.waitForFunction(() => window.__hw!.mode() === 'play');
  const total = await page.evaluate(
    () => (window.__hw!.run() as unknown as RunView).options.lesson.steps.length,
  );
  const kinds: string[] = [];
  for (let guard = 0; guard < total * 4 + 10; guard++) {
    await page.waitForFunction(
      () => {
        if (document.querySelector('[data-testid=hw-results]')) return true;
        const p = (window.__hw!.run() as unknown as RunView)?.phase;
        return p === 'look' || p === 'choose' || p === 'play' || p === 'praise';
      },
      undefined,
      { timeout: 30_000 },
    );
    if (await page.getByTestId('hw-results').isVisible()) break;
    const now = await page.evaluate(() => {
      const run = window.__hw!.run() as unknown as RunView;
      return {
        phase: run.phase as string,
        index: run.index as number,
        correct: run.step.task.correct as number | undefined,
      };
    });
    if (now.phase === 'look') {
      kinds.push('look');
      await page.keyboard.press('Enter');
    } else if (now.phase === 'choose') {
      kinds.push('choose');
      await page.keyboard.press(String(now.correct! + 1));
      await page.waitForFunction(
        () => (window.__hw!.run() as unknown as RunView).phase === 'praise',
      );
    } else if (now.phase === 'play') {
      kinds.push('play');
      await page.keyboard.press('s');
      // "Show me" plays the book answer; it is Confirm's turn once the checkers have flown.
      await page.waitForFunction(() => {
        const run = window.__hw!.run() as unknown as RunView;
        return run.phase === 'play' && run.plan?.complete;
      });
      await page.keyboard.press('Enter');
      await page.waitForFunction(
        () => {
          const run = window.__hw!.run() as unknown as RunView;
          return !run || run.phase === 'praise' || run.phase === 'done';
        },
        undefined,
        { timeout: 30_000 },
      );
    } else if (now.phase === 'praise') {
      kinds.push('praise');
      await page.keyboard.press('Enter');
    }
  }
  await expect(page.getByTestId('hw-results')).toBeVisible();
  await expect(page.locator('#hw-results-title')).toHaveText(`Lesson ${number} done`);
  return { total, kinds };
}
