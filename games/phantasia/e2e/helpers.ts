import type { Page } from '@playwright/test';

/** What the workbench host logs to `window.__ringwardLog` (see `dev/game-host.ts`). */
export interface LogEntry {
  kind: string;
  value: unknown;
}

export interface Snapshot {
  busy: boolean;
  walking: boolean;
  fight: { foe: string; energy: number; wits: boolean } | null;
  pending: string | null;
  cell: { cx: number; cy: number };
  mapOpen: boolean;
  ended: unknown;
  day: number;
  gold: number;
  landmarks: { kind: string; x: number; z: number }[];
}

/** Runs an expression against the app's debug hooks (`d`), the way the review specs do. */
export const run = <T = unknown>(page: Page, expression: string): Promise<T> =>
  page.evaluate(
    `(() => { const d = window.__ringward.debug(); return ${expression}; })()`,
  ) as Promise<T>;

export const snapshot = (page: Page) => run<Snapshot>(page, 'd.snapshot()');

export const logOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __ringwardLog: LogEntry[] }).__ringwardLog);

/** Opens the workbench and waits for the app. The painting's clock is held so runs do not drift. */
export async function open(page: Page, query: string, hold = true): Promise<void> {
  await page.goto(`/?fresh=1&look=light&chrome=0&${query}`);
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
  if (hold) await run(page, 'd.hold()');
}

/** Steps the held clock until nothing is moving or waiting (animations, walks, travel). */
export async function settle(page: Page): Promise<Snapshot> {
  for (let k = 0; k < 160; k++) {
    const s = await snapshot(page);
    if (!s.busy && !s.walking) return s;
    await run(page, 'd.advance(0.25, 2)');
  }
  return snapshot(page);
}

/** Journeys to a cell, slipping out of any fight and leaving any question met on the way. */
export async function reachCell(page: Page, cell: { cx: number; cy: number }): Promise<void> {
  for (let k = 0; k < 8; k++) {
    const s = await settle(page);
    if (s.cell.cx === cell.cx && s.cell.cy === cell.cy && !s.fight && !s.pending) return;
    if (s.fight) await run(page, `d.card('slip')`);
    else if (s.pending) await run(page, `d.send({ kind: 'leave' })`);
    else await run(page, `d.journey(${JSON.stringify(cell)})`);
  }
}
