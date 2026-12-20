import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { expectPainted } from './paint-check';
import { saveFrame } from './save';

/**
 * Phase B's moments for checkpoint 2, in the real game at 1920×1080 on High, light and dark: a
 * rival meeting, the Rival panel, the coronation with rivals kneeling, the Circle of Sages'
 * welcome, the Grail and the settings. The painting's clock is held and stepped, so every run is the same.
 * The rings themselves are `review-rings.spec.ts`. `REVIEW_OUT` overrides the folder; `MOMENTS`
 * picks some (comma-separated).
 */
const OUT =
  process.env.REVIEW_OUT ??
  fileURLToPath(new URL('../../../docs/review/2026-12-19-phantasia/phase-b', import.meta.url));
const ALL = ['meeting', 'panel', 'coronation', 'circle', 'grail', 'settings'];
const MOMENTS = process.env.MOMENTS ? process.env.MOMENTS.split(',') : ALL;
const LOOKS = (process.env.LOOKS ?? 'light,dark').split(',');

const run = (page: Page, expression: string) =>
  page.evaluate(`(() => { const d = window.__ringward.debug(); return ${expression}; })()`);

interface Snapshot {
  busy: boolean;
  walking: boolean;
  fight: unknown;
  pending: string | null;
  cell: { cx: number; cy: number };
}

/** Steps the held clock until nothing is moving or waiting. */
async function settle(page: Page): Promise<void> {
  for (let k = 0; k < 80; k++) {
    const s = (await run(page, 'd.snapshot()')) as Snapshot;
    if (!s.busy && !s.walking) return;
    await run(page, 'd.advance(0.25, 2)');
  }
}

/** Journeys to a cell, slipping out of any fight and leaving any question on the way. */
async function reach(page: Page, cell: { cx: number; cy: number }): Promise<void> {
  for (let k = 0; k < 8; k++) {
    await settle(page);
    const s = (await run(page, 'd.snapshot()')) as Snapshot;
    if (s.cell.cx === cell.cx && s.cell.cy === cell.cy && !s.fight && !s.pending) return;
    if (s.fight) await run(page, `d.card('slip')`);
    else if (s.pending) await run(page, `d.send({ kind: 'leave' })`);
    else await run(page, `d.journey(${JSON.stringify(cell)})`);
  }
}

async function open(page: Page, look: string, query: string): Promise<void> {
  await page.goto(`/?fresh=1&quality=high&chrome=0&look=${look}&${query}`);
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true);
  await run(page, 'd.hold()');
}

const STAGES: Record<string, (page: Page, look: string) => Promise<string>> = {
  /** A rival met on the road: the meeting's choices, the rival standing in the scene. */
  async meeting(page, look) {
    await open(page, look, 'class=elf&seed=meet-1');
    await run(page, 'd.grant({ level: 12 })');
    await run(page, 'd.gather(2, 1)');
    const here = (await run(page, 'd.rivalsHere()')) as { id: string }[];
    expect(here.length, 'a rival stands in the scene').toBeGreaterThan(0);
    await run(page, 'd.advance(2.5, 8)');
    await run(page, `d.meet('${here[0]!.id}')`);
    // The rival walks over to stand by the hero; the staging put them across the meadow.
    await run(page, 'd.advance(14, 70)');
    return '09-rival-meeting';
  },

  /** The Rival panel after a few meetings: portraits, classes, last seen, a word for the feeling. */
  async panel(page, look) {
    await open(page, look, 'class=mage&seed=panel-1');
    await run(page, 'd.grant({ level: 20 })');
    await run(page, 'd.gather(4, 2)');
    const here = (await run(page, 'd.rivalsHere()')) as { id: string }[];
    for (const rival of here.slice(1)) {
      await run(page, `d.send({ kind: 'meet', rival: '${rival.id}', choice: 'greet' })`);
      await settle(page);
    }
    // The last met in person, so they stand by the hero while the panel is read.
    await run(page, `d.meet('${here[0]!.id}')`);
    await run(page, 'd.advance(2.5, 10)');
    await page.keyboard.press('1');
    await settle(page);
    await run(page, 'd.rivalPanel()');
    await run(page, 'd.advance(0.6, 3)');
    return '10-rival-panel';
  },

  /** The coronation as the crown settles: the camera mid-circle, friends kneeling, one turning away. */
  async coronation(page, look) {
    // A queen chosen on the new-hero screen, with the long hair and softer face of the part.
    await open(page, look, 'class=fighter&seed=crown-1&word=Queen&hair=long&face=heart');
    await run(page, 'd.grant({ level: 12, crowns: 1, gold: 500 })');
    await run(page, 'd.gather(4, 3, { cx: 0, cy: 0 })');
    await reach(page, { cx: 0, cy: 0 });
    expect(await run(page, 'd.state().hero.title')).toBe('ruler');
    await run(page, 'd.advance(6.2, 40)');
    return '11-coronation';
  },

  /** The Circle's welcome: seven lights walking round the new sage. */
  async circle(page, look) {
    await open(page, look, 'class=dwarf&seed=circle-1&ring=ember-wood');
    await run(page, `d.grant({ level: 40, title: 'sage' })`);
    await run(page, 'd.advance(2, 6)');
    await run(page, 'd.welcomeSage()');
    await run(page, 'd.advance(3.4, 24)');
    return '12-circle-of-sages';
  },

  /** The Grail found: the dawn line running out across every ring of the map. */
  async grail(page, look) {
    await open(page, look, 'class=fighter&seed=grail-1&at=grail');
    await run(page, `d.grant({ level: 400, title: 'sage', shadow: 0 })`);
    const spot = (await run(page, 'd.grailSpot()')) as { x: number; z: number } | null;
    expect(spot, 'the Grail stands in the scene').not.toBeNull();
    await run(page, `d.walk(${spot!.x}, ${spot!.z + 1})`);
    await settle(page);
    await run(page, `d.send({ kind: 'choose', option: 'touch' })`);
    await run(page, 'd.advance(4.2, 30)');
    return '13-grail-dawn';
  },

  /** Ringward's own settings over the title: sound sliders, the Gentle start, reading options. */
  async settings(page, look) {
    await open(page, look, 'seed=title-1');
    await run(page, 'd.advance(2, 6)');
    await page.click('[data-settings]');
    await run(page, 'd.advance(0.4, 2)');
    await expect(page.locator('.rw-settings [data-name="gentleStart"]').first()).toBeVisible();
    return '14-settings';
  },
};

for (const look of LOOKS) {
  for (const moment of MOMENTS) {
    test(`@phase-b ${moment}, ${look}`, async ({ page }) => {
      test.setTimeout(900_000);
      const name = await STAGES[moment]!(page, look);
      await expectPainted(page);
      await saveFrame(page, join(OUT, `${name}-${look}.webp`));
    });
  }
}
