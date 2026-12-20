import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { saveFrame } from './save';

/**
 * The vertical slice's review images: seven moments of a real session, in light and dark, saved to
 * the day's review folder. The painting's clock is held and stepped, so every run gives the same
 * pictures however fast the machine renders. Each frame first checks the game is showing what the
 * frame is named for, so a missed dialog or an unopened map fails instead of being photographed.
 * `REVIEW_OUT` overrides the folder.
 */
const OUT =
  process.env.REVIEW_OUT ??
  fileURLToPath(new URL('../../../docs/review/2026-12-11-phantasia/slice-r2', import.meta.url));
const SEED = process.env.REVIEW_SEED ?? 'slice-review';

type Snapshot = {
  cell: { cx: number; cy: number };
  hero: { x: number; z: number };
  fight: { foe: string; wits: boolean } | null;
  pending: string | null;
  busy: boolean;
  walking: boolean;
  landmarks: { kind: string; x: number; z: number }[];
  creatures: { id: string; x: number; z: number; visible: boolean }[];
  ended: unknown;
  mapOpen: boolean;
};

const run = (page: Page, expression: string) =>
  page.evaluate(`(() => { const d = window.__ringward.debug(); return ${expression}; })()`);
const snapshot = (page: Page) => run(page, 'd.snapshot()') as Promise<Snapshot>;
const advance = (page: Page, seconds: number, steps = 1) =>
  run(page, `d.advance(${seconds}, ${steps})`);

/** Steps the clock until nothing is playing out. */
async function settle(page: Page, limit = 40): Promise<void> {
  for (let k = 0; k < limit; k++) {
    const s = await snapshot(page);
    if (!s.busy && !s.walking) return;
    await advance(page, 0.25, 3);
  }
}

/** Says yes to whatever the road asks (a purse in the grass, a find to inspect). */
async function answer(page: Page): Promise<void> {
  for (let k = 0; k < 4; k++) {
    const s = await snapshot(page);
    if (!s.pending || s.pending === 'trading-post' || s.pending === 'cart') return;
    await page.keyboard.press('1');
    await settle(page);
  }
}

/** Wins whatever fight is on with plain strikes, answering any treasure question after. */
async function fightOut(page: Page): Promise<void> {
  for (let k = 0; k < 20; k++) {
    await answer(page);
    const s = await snapshot(page);
    if (!s.fight || s.ended) break;
    await run(page, `d.card('strike')`);
    await settle(page);
  }
  await answer(page);
}

/** Journeys to a cell, fighting through anything on the road, until the hero is there. */
async function reach(page: Page, cell: { cx: number; cy: number }): Promise<void> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const s = await snapshot(page);
    if (s.cell.cx === cell.cx && s.cell.cy === cell.cy && !s.fight) return;
    await run(page, `d.journey(${JSON.stringify(cell)})`);
    await advance(page, 0.25, 2);
    await settle(page);
    await fightOut(page);
  }
}

/** Goes to a landmark's cell and walks up to it until its dialog opens. */
async function visit(page: Page, cell: { cx: number; cy: number }, kind: string): Promise<void> {
  await reach(page, cell);
  for (let k = 0; k < 6; k++) {
    const s = await snapshot(page);
    if (s.pending === kind) return;
    if (s.fight) {
      await fightOut(page);
      continue;
    }
    await answer(page);
    const spot = s.landmarks.find((l) => l.kind === kind);
    if (!spot) return;
    await run(page, `d.walk(${spot.x}, ${spot.z})`);
    await settle(page);
  }
}

async function shoot(page: Page, name: string, look: string): Promise<void> {
  await saveFrame(page, join(OUT, `${name}-${look}.webp`));
}

for (const look of ['light', 'dark'] as const) {
  test(`@review slice, ${look}`, async ({ page }) => {
    test.setTimeout(1_200_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/?fresh=1&look=${look}&seed=${SEED}`);
    await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
    await page.waitForTimeout(800);
    await run(page, 'd.hold()');

    // 1. A new hero: the classes in the clearing, the chosen one forward.
    await page.click('[data-new]');
    await page.click('[data-class="elf"]');
    await page.click('[data-class="fighter"]');
    await advance(page, 2.5, 6);
    await shoot(page, '01-new-hero', look);

    // 2. The Heartland, the first steps: the coach, the waymarker and a path to it.
    await page.click('[data-word="Ruler"]');
    await page.click('[data-begin]');
    await advance(page, 2.5, 6);
    const start = await snapshot(page);
    const stone = start.landmarks.find((l) => l.kind === 'waymarker');
    if (stone) {
      // Close enough that the stone and the path to it share the frame.
      await run(page, `d.walk(${stone.x * 0.55 + start.hero.x * 0.45}, ${stone.z + 6})`);
      await settle(page);
      await run(page, `d.propose(${stone.x}, ${stone.z})`);
    }
    await advance(page, 0.6, 2);
    await shoot(page, '02-heartland-first-steps', look);
    if (stone) {
      await run(page, `d.walk(${stone.x}, ${stone.z})`);
      await settle(page);
    }

    // 3. The Ember Wood: a fight, the cards, and a battle of wits on the table.
    await reach(page, { cx: 5, cy: 3 });
    for (let k = 0; k < 6 && !(await snapshot(page)).fight; k++) {
      await run(page, `d.send({ kind: 'seek-fight' })`);
      await settle(page);
    }
    expect((await snapshot(page)).fight).not.toBeNull();
    await run(page, `d.card('wits')`);
    await advance(page, 0.8, 3);
    expect((await snapshot(page)).fight?.wits).toBe(true);
    await shoot(page, '03-ember-wood-fight-wits', look);
    await page.keyboard.press('1');
    await settle(page);
    await fightOut(page);

    // 4. A trading post: the stall, its keeper and the price list.
    const post = (await run(page, `d.findLandmark('trading-post')`)) as {
      cx: number;
      cy: number;
    } | null;
    expect(post).not.toBeNull();
    await visit(page, post!, 'trading-post');
    await advance(page, 1.5, 4);
    expect((await snapshot(page)).pending).toBe('trading-post');
    await shoot(page, '04-trading-post', look);
    await page.keyboard.press('Escape');
    await advance(page, 0.5, 2);
    expect((await snapshot(page)).pending).toBeNull();

    // 5. The overturned cart: help, take, or walk on.
    const cart = (await run(page, `d.findLandmark('cart')`)) as { cx: number; cy: number } | null;
    expect(cart).not.toBeNull();
    await visit(page, cart!, 'cart');
    await advance(page, 1, 3);
    expect((await snapshot(page)).pending).toBe('cart');
    await shoot(page, '05-cart-choice', look);
    await page.keyboard.press('1');
    await settle(page);
    await answer(page);

    // 6. The map: the way walked so far, the rings named, a journey planned to a place known.
    await run(page, 'd.map(true)');
    await advance(page, 0.5, 2);
    expect((await snapshot(page)).mapOpen).toBe(true);
    await page.keyboard.press('Tab');
    await advance(page, 1.2, 4);
    await shoot(page, '06-map-journey', look);
    await page.keyboard.press('Escape');
    await advance(page, 0.5, 2);
    expect((await snapshot(page)).mapOpen).toBe(false);

    // 7. The end of a tale: the results card.
    for (let k = 0; k < 80; k++) {
      const s = await snapshot(page);
      if (s.ended) break;
      if (s.pending) await page.keyboard.press(s.pending === 'trading-post' ? 'Escape' : '1');
      else if (!s.fight) await run(page, `d.send({ kind: 'seek-fight' })`);
      else await run(page, `d.card('graze')`);
      await settle(page);
    }
    expect((await snapshot(page)).ended).not.toBeNull();
    await advance(page, 2, 4);
    await shoot(page, '07-results', look);
    expect(errors, errors.join('\n')).toEqual([]);
  });
}
