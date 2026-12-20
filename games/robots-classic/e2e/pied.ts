import { expect, test as base, type Page } from '@playwright/test';

/**
 * Shared moves for Pied Type's suite. The game is a zero-build page whose host exposes test hooks
 * on `window.__pied`. With `?manual=1` its animation clock only moves when a test steps it, so
 * turns, the proof press and forme changes are deterministic: stage a position with `arrange`,
 * feed keys with `send`, then `settle` (or `settleUntil`) to let the animation play out.
 */

declare global {
  interface Window {
    // The hooks are plain JavaScript in the page; their shape is documented in src/main.js.
    __pied: any; // eslint-disable-line @typescript-eslint/no-explicit-any
    __ready?: boolean;
  }
}

export type Square = [number, number];
export interface Staging {
  my: Square;
  robots?: Square[];
  heaps?: [number, number, number][];
}

/** A lone sort three squares away and one at a distance: the original wait walks into them. */
export const DEATH_STAGING: Staging = {
  my: [12, 30],
  robots: [
    [12, 27],
    [10, 33],
  ],
};
/** Two sorts that step into each other before they reach the player. */
export const CRASH_STAGING: Staging = {
  my: [12, 30],
  robots: [
    [4, 28],
    [4, 32],
  ],
};
/** Two sorts that wreck each other, then a third that walks along the row and catches the player: a death with a score. */
export const SCORING_DEATH_STAGING: Staging = {
  my: [12, 30],
  robots: [
    [4, 28],
    [4, 32],
    [12, 22],
  ],
};

/**
 * Every test starts from a clean save. The script runs again on a reload, so it clears only the
 * first time a tab loads (settings that must survive a reload are tested with it).
 */
const FRESH_SAVE = () => {
  try {
    if (!window.sessionStorage.getItem('pied-test-seeded')) {
      window.localStorage.clear();
      window.sessionStorage.setItem('pied-test-seeded', '1');
    }
  } catch {
    /* storage unavailable: the game plays on with defaults */
  }
};

/** The test with a clean save and a watch for page errors, failed requests and console errors. */
export const test = base.extend<{ watch: void }>({
  watch: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('console', (message) => {
        // A failed request is reported once below, with its URL.
        if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) {
          problems.push(`console error: ${message.text()}`);
        }
      });
      page.on('response', (response) => {
        const url = response.url();
        // The bridge script only exists inside the Hall.
        if (response.status() >= 400 && !/bridge\/bridge\.js|favicon/.test(url)) {
          problems.push(`${response.status()} ${url}`);
        }
      });
      await page.addInitScript(FRESH_SAVE);
      await use();
      expect(problems, 'errors seen by the page').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Opens the page and waits for the boot to finish. `manual` steps the animation clock by hand. */
export async function openGame(page: Page, query = '', { manual = true } = {}) {
  const params = new URLSearchParams(query);
  if (manual) params.set('manual', '1');
  await page.goto(`/?${params.toString()}`);
  await page.waitForFunction(() => window.__ready === true);
}

/** Lets the manual clock run for `ms` of animation time. */
export function settle(page: Page, ms: number) {
  return page.evaluate((span) => window.__pied.settle(span, 40), ms);
}

/**
 * Settles in slices until `done` is true inside the page; returns the animation time it took.
 * Fails the test if `limitMs` of animation time pass first.
 */
export async function settleUntil(
  page: Page,
  done: () => boolean,
  { limitMs = 30_000, sliceMs = 200 } = {},
): Promise<number> {
  let elapsed = 0;
  while (elapsed <= limitMs) {
    if (await page.evaluate(done)) return elapsed;
    await settle(page, sliceMs);
    elapsed += sliceMs;
  }
  throw new Error(`The game was still busy after ${limitMs} ms of animation time.`);
}

/** Types into the game's queue, as a player's keys would; does not wait for the turns to play. */
export function send(page: Page, keys: string) {
  return page.evaluate((text) => {
    void window.__pied.keys(text);
  }, keys);
}

export function arrange(page: Page, staging: Staging) {
  return page.evaluate((spec) => window.__pied.arrange(spec), staging);
}

export const reachedResults = () => window.__pied.host.mode === 'over';

export async function waitForResults(page: Page, limitMs = 30_000) {
  await settleUntil(page, reachedResults, { limitMs });
  await expect(page.locator('#results')).toBeVisible();
}

/** Stages a sort next to be reached and waits (with the original, risky wait) until it is caught. */
export async function dieByWaiting(page: Page) {
  await arrange(page, DEATH_STAGING);
  await send(page, 'w');
  await waitForResults(page);
}

export function game(page: Page) {
  return page.evaluate(() => {
    const host = window.__pied.host;
    const g = host.game;
    return {
      mode: host.mode as string,
      paused: host.paused as boolean,
      attract: host.attract as boolean,
      view: window.__pied.settings.view as string,
      turn: (g?.turn ?? 0) as number,
      level: (g?.level ?? 0) as number,
      numRobots: (g?.numRobots ?? 0) as number,
      score: (g?.score ?? 0) as number,
      my: g ? { y: g.my.y as number, x: g.my.x as number } : null,
      robots: g
        ? (g.robots as { y: number; x: number }[])
            .filter((r) => r.y >= 0)
            .map((r) => `${r.y},${r.x}`)
        : [],
      opts: g ? { ...g.opts } : null,
    };
  });
}

export function pauseLabels(page: Page) {
  return page.locator('#pause .menu button .label').allTextContents();
}

/** Resolves once the real-time turn loop has nothing queued and nothing animating. */
export async function waitForIdle(page: Page) {
  await page.waitForFunction(() => {
    const host = window.__pied.host;
    return !host.pumping && host.queue.length === 0;
  });
}

export function toastText(page: Page) {
  return page.locator('#toast');
}

/**
 * The share of the canvas that is not one flat colour: the standard deviation of luminance over
 * a screenshot of the page, 0 for a blank page.
 */
export async function pictureVariance(page: Page, shot: Buffer): Promise<number> {
  return page.evaluate(async (b64) => {
    // decode the screenshot's bytes from a Blob rather than an inline URL
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const scratch = document.createElement('canvas');
    scratch.width = image.width;
    scratch.height = image.height;
    const context = scratch.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, scratch.width, scratch.height);
    let sum = 0;
    let sumSquares = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4 * 97) {
      const luminance = 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!;
      sum += luminance;
      sumSquares += luminance * luminance;
      count++;
    }
    const mean = sum / count;
    return Math.sqrt(Math.max(0, sumSquares / count - mean * mean));
  }, shot.toString('base64'));
}

/** Like `dieByWaiting`, but two sorts are wrecked first so the run has a score worth recording. */
export async function dieWithAScore(page: Page) {
  await arrange(page, SCORING_DEATH_STAGING);
  await send(page, 'w');
  await waitForResults(page);
}
