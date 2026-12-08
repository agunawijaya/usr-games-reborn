import type { Page } from '@playwright/test';

/** The preview's test hooks, installed on `window.__phantasia` by `dev/main.ts`. */
export interface PreviewHooks {
  hold(): void;
  release(): void;
  advance(seconds: number, steps?: number): void;
  skip(): void;
  jump(ring: string): void;
  propose(x: number, z: number): void;
  confirm(): void;
  walkTo(x: number, z: number): void;
  map(open: boolean): void;
  travel(ring: string): void;
  play(move: string): void;
  choose(choice: 'cross' | 'turn'): void;
  replayEncounter(): void;
  look(value: 'light' | 'dark'): void;
  painterly(on: boolean): void;
  quality(level: 'high' | 'balanced'): void;
  hidePanel(): void;
  state(): PreviewState;
  fps(): number;
}

export interface PreviewState {
  ring: string;
  hero: { x: number; z: number };
  walking: boolean;
  proposal: { x: number; z: number; name: string } | null;
  encounter: { phase: string; turn: number; outcome: string } | null;
  choosing: boolean;
  travelling: boolean;
  status: { energy: number; gold: number; xp: number };
}

declare global {
  interface Window {
    __ready?: boolean;
    __phantasia: PreviewHooks;
  }
}

/** Calls one hook by name inside the page. */
export function call<K extends keyof PreviewHooks>(
  page: Page,
  name: K,
  ...args: Parameters<PreviewHooks[K]>
): Promise<ReturnType<PreviewHooks[K]>> {
  return page.evaluate(
    ([hook, values]) => (window.__phantasia[hook] as (...a: unknown[]) => unknown)(...values),
    [name, args] as const,
  ) as Promise<ReturnType<PreviewHooks[K]>>;
}

export async function openPreview(page: Page, query: string): Promise<void> {
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120_000 });
}

/** Steps the held clock: `seconds` of game time drawn as `steps` frames. */
export function advance(
  page: Page,
  seconds: number,
  steps = Math.max(1, Math.round(seconds * 4)),
): Promise<void> {
  return call(page, 'advance', seconds, steps);
}
