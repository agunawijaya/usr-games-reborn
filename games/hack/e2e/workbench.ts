import type { Page } from '@playwright/test';
import type { GameState } from '../src/engine';
import type { Run } from '../src/game/run';

declare global {
  interface Window {
    __dwRun?: Run;
    __dwLog?: { kind: string; value: unknown }[];
    __stage?: {
      camera: { position: { constructor: new (x: number, y: number, z: number) => unknown } };
      canvas: HTMLCanvasElement;
    };
  }
}

export interface Logged {
  kind: string;
  value: unknown;
}

/**
 * Opens the workbench on a fresh memory store. `play` skips the menu and starts a run at once;
 * without it the title screen shows and the spec clicks or types its way in.
 */
export async function openWorkbench(
  page: Page,
  params: Record<string, string> = {},
  play = true,
): Promise<void> {
  const query = new URLSearchParams({
    fresh: '1',
    mute: '1',
    appearance: 'dark',
    quality: 'low',
    reduced: '1',
    ...(play ? { play: '1' } : {}),
    ...params,
  });
  await page.goto(`/?game&${query.toString()}`);
  await page.waitForFunction(() => Boolean((window as { __ready?: unknown }).__ready), null, {
    timeout: 120_000,
  });
  if (play) await waitForRun(page);
}

/** Waits for a run that can be played: while a new one is being made, the last one is still set. */
export async function waitForRun(page: Page): Promise<void> {
  await page.waitForFunction(
    () => Boolean(window.__dwRun) && !document.querySelector('.dw-loading'),
    null,
    { timeout: 120_000 },
  );
}

/** Waits until nothing is queued or animating, so the next key lands on a settled turn. */
export async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__dwRun?.busy() === false, null, { timeout: 60_000 });
}

export function logged(page: Page, kind: string): Promise<Logged[]> {
  return page.evaluate((k) => (window.__dwLog ?? []).filter((e) => e.kind === k), kind);
}

/** Collects uncaught script errors so a spec can assert on them at its end. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

export interface Snapshot {
  x: number;
  y: number;
  hp: number;
  gold: number;
  turn: number;
  depth: number;
  status: GameState['status'];
}

export function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const s = window.__dwRun!.state();
    return {
      x: s.hero.x,
      y: s.hero.y,
      hp: s.hero.hp,
      gold: s.hero.gold,
      turn: s.turn,
      depth: s.depth,
      status: s.status,
    };
  });
}

/**
 * One step along the shortest open path toward `goal` (a tile, or the nearest tile for which
 * `goal` returns true), performed on the run. Returns false when there is nowhere to step.
 * The test sees the whole map: it stands in for a person who knows the way.
 */
export function stepToward(
  page: Page,
  target:
    { x: number; y: number } | { adjacentTo: { x: number; y: number } } | 'stairs' | 'outside',
): Promise<boolean> {
  return page.evaluate((to) => {
    const run = window.__dwRun!;
    const s = run.state();
    const floor = s.floors[s.depth]!;
    const WIDTH = 80;
    const open = new Set(['floor', 'doorway', 'door', 'corridor', 'stairsUp', 'stairsDown']);
    const blocked = new Set(floor.monsters.filter((m) => !m.pet).map((m) => m.y * WIDTH + m.x));
    const room = floor.rooms.find((r) => r.kind === 'shop');
    const reached = (x: number, y: number): boolean => {
      if (typeof to === 'object' && 'x' in to) {
        const t = to as { x: number; y: number };
        return x === t.x && y === t.y;
      }
      if (to === 'stairs') return floor.down?.x === x && floor.down?.y === y;
      if (to === 'outside')
        return !!room && (x < room.lx - 1 || x > room.hx + 1 || y < room.ly - 1 || y > room.hy + 1);
      const a = (to as { adjacentTo: { x: number; y: number } }).adjacentTo;
      return Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) === 1 && (x === a.x || y === a.y);
    };
    const start = s.hero.y * WIDTH + s.hero.x;
    const came = new Map<number, number>([[start, start]]);
    const queue = [start];
    let found = -1;
    while (queue.length > 0 && found < 0) {
      const at = queue.shift()!;
      const x = at % WIDTH;
      const y = Math.floor(at / WIDTH);
      if (at !== start && reached(x, y)) {
        found = at;
        break;
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nx = x + dx;
        const ny = y + dy;
        const next = ny * WIDTH + nx;
        if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= 21 || came.has(next)) continue;
        const tile = floor.tiles[next];
        if (!tile || !open.has(tile)) continue;
        const goalTile = reached(nx, ny);
        if (blocked.has(next) && !goalTile) continue;
        came.set(next, at);
        queue.push(next);
      }
    }
    if (found < 0) return false;
    let step = found;
    while (came.get(step) !== start) step = came.get(step)!;
    run.perform({
      type: 'move',
      dx: (step % WIDTH) - s.hero.x,
      dy: Math.floor(step / WIDTH) - s.hero.y,
    });
    return true;
  }, target);
}

/** Walks one settled step at a time until `done` holds; fails after `limit` steps. */
export async function walkUntil(
  page: Page,
  target: Parameters<typeof stepToward>[1],
  done: (at: Snapshot) => boolean,
  limit = 120,
): Promise<void> {
  for (let i = 0; i < limit; i += 1) {
    await settled(page);
    if (done(await snapshot(page))) return;
    if (!(await stepToward(page, target))) {
      await page.evaluate(() => window.__dwRun!.perform({ type: 'wait' }));
    }
  }
  const here = await page.evaluate(() => {
    const s = window.__dwRun!.state();
    const floor = s.floors[s.depth]!;
    const keeper = floor.monsters.find((m) => m.shop);
    return {
      hero: [s.hero.x, s.hero.y],
      keeper: keeper ? [keeper.x, keeper.y, keeper.peaceful] : null,
      door: keeper?.shop?.door ?? null,
      post: keeper?.shop?.post ?? null,
      closedDoors: floor.closedDoors.map((i) => [i % 80, Math.floor(i / 80)]),
    };
  });
  throw new Error(
    `did not reach ${JSON.stringify(target)} in ${limit} steps: ${JSON.stringify(here)}`,
  );
}

/** Pixel position of a tile's centre on the canvas, from the live camera. */
export function pixelOfTile(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([tx, ty]) => {
      const stage = window.__stage!;
      const camera = stage.camera as unknown as {
        updateMatrixWorld(): void;
      } & {
        position: {
          constructor: new (
            a: number,
            b: number,
            c: number,
          ) => { project(c: unknown): { x: number; y: number } };
        };
      };
      camera.updateMatrixWorld();
      const point = new camera.position.constructor(tx!, 0, ty!).project(camera);
      const rect = stage.canvas.getBoundingClientRect();
      return {
        x: rect.left + ((point.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - point.y) / 2) * rect.height,
      };
    },
    [x, y] as const,
  );
}

/**
 * Plays a frail hero to the tombstone: walks up to what it can reach and lets it strike, otherwise heads for the stairs
 * and goes down, since deeper floors bite harder. Fails if the card has not come in `limit` turns.
 */
export async function dieByFighting(page: Page, limit = 400): Promise<void> {
  const card = page.locator('.dw-results');
  for (let i = 0; i < limit; i += 1) {
    if (await card.isVisible()) return;
    await settled(page).catch(() => undefined);
    if (await card.isVisible()) return;
    const foe = await page.evaluate(() => {
      const s = window.__dwRun!.state();
      const foes = s.floors[s.depth]!.monsters.filter((m) => !m.pet && !m.peaceful && !m.shop);
      foes.sort(
        (a, b) =>
          Math.hypot(a.x - s.hero.x, a.y - s.hero.y) - Math.hypot(b.x - s.hero.x, b.y - s.hero.y),
      );
      return foes[0] ? { x: foes[0].x, y: foes[0].y } : null;
    });
    // Standing next to a foe and only waiting is the quickest way for a 3-hit-point hero to fall.
    const beside = foe
      ? await page.evaluate((f) => {
          const hero = window.__dwRun!.state().hero;
          return Math.max(Math.abs(f.x - hero.x), Math.abs(f.y - hero.y)) <= 1;
        }, foe)
      : false;
    if (beside) {
      await page.keyboard.press('.');
      continue;
    }
    const moved = foe ? await stepToward(page, foe) : false;
    if (moved) continue;
    const onStairs = await page.evaluate(() => {
      const s = window.__dwRun!.state();
      const down = s.floors[s.depth]!.down;
      return Boolean(down && down.x === s.hero.x && down.y === s.hero.y);
    });
    if (onStairs) await page.keyboard.press('>');
    else if (!(await stepToward(page, 'stairs'))) await page.keyboard.press('.');
  }
  throw new Error('the frail hero did not reach the tombstone');
}
