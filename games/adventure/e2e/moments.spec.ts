import { expect, test, type Page } from '@playwright/test';
import { OPENING, play, settle, shootTo, type GameHooks } from './book';

/**
 * The signature moments for the owner's checkpoint: each shown in the room where it happens and
 * frozen part-way through, so the motion can be judged from a still.
 */

const FOLDER = '../../docs/review/2026-12-11-adventure/b/moments';

interface MomentHooks extends GameHooks {
  room(location: number): void;
  moment(name: string): boolean;
}

const MOMENTS: { name: string; room: number; at: number; look?: 'light' | 'dark' }[] = [
  { name: 'long-riffle', room: 115, at: 0.9 },
  { name: 'closing', room: 15, at: 0.3 },
  { name: 'first-light', room: 15, at: 0.5, look: 'dark' },
  { name: 'axe', room: 15, at: 0.55 },
  { name: 'pirate', room: 15, at: 0.9 },
  { name: 'troll-leaves', room: 117, at: 0.5 },
  { name: 'bridge-collapse', room: 117, at: 1.0 },
  { name: 'dragon-dies', room: 119, at: 0.35 },
  { name: 'beanstalk-grows', room: 25, at: 0.35 },
];

const hooks = (page: Page) =>
  page.evaluate(() => Object.keys((window as never as { __game: object }).__game));

/** The real thing: XYZZY said in the building riffles the book down to the debris room. */
for (const look of ['light', 'dark'] as const) {
  test(`@moments xyzzy from the building, ${look}`, async ({ page }) => {
    await play(page, `mode=storybook&look=${look}`, [...OPENING, 'in']);
    await page.evaluate(() => (window as never as { __game: MomentHooks }).__game.hold());
    await page.evaluate(() => (window as never as { __game: MomentHooks }).__game.command('xyzzy'));
    await page.evaluate(() => (window as never as { __game: MomentHooks }).__game.advance(0.45));
    await page.waitForTimeout(300);
    await shootTo(page, FOLDER, `xyzzy-riffle-${look}.webp`);
  });
}

for (const moment of MOMENTS) {
  const look = moment.look ?? 'light';
  test(`@moments ${moment.name} in ${moment.room}, ${look}`, async ({ page }) => {
    await play(page, `mode=storybook&look=${look}`, OPENING);
    expect(await hooks(page)).toContain('room');
    await page.evaluate(
      (at) => (window as never as { __game: MomentHooks }).__game.room(at),
      moment.room,
    );
    await settle(page);
    await page.evaluate(() => (window as never as { __game: MomentHooks }).__game.hold());
    const shown = await page.evaluate(
      (name) => (window as never as { __game: MomentHooks }).__game.moment(name),
      moment.name,
    );
    expect(shown).toBe(true);
    await page.evaluate(
      (t) => (window as never as { __game: MomentHooks }).__game.advance(t),
      moment.at,
    );
    await page.waitForTimeout(300);
    await shootTo(page, FOLDER, `${moment.name}-${moment.room}-${look}.webp`);
  });
}
