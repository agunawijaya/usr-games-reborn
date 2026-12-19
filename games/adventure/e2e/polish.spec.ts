import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { command, OPENING, play, settle, shootTo, TO_THE_BIRD, type GameHooks } from './book';

/**
 * The owner's checkpoint-3 polish round (items 19 to 25), the "after" half of before/after; the
 * "before" frames are copied from the phase B review. Every frame is the game being played: rooms
 * deep in the cave are reached with the dev page's `arrange` hook (the engine is set down next door
 * and one real move is played), so the words beside each picture are the original's own.
 * Run with `--grep @polish`.
 */

const OUTPUT = fileURLToPath(
  new URL('../../../docs/review/2026-12-19-adventure/c3-polish', import.meta.url),
);
const shoot = (page: Page, file: string) => shootTo(page, OUTPUT, file);

interface PolishHooks extends GameHooks {
  arrange(
    setup: {
      location: number;
      carried?: number[];
      states?: Record<number, number>;
      fields?: Record<string, number>;
    },
    line: string,
  ): void;
  moment(name: string): boolean;
}
const game = (page: Page) => page.evaluate.bind(page);

const LIT = [...OPENING, 'light lamp'];
const TO_THE_HALL = [...TO_THE_BIRD, 'take bird', 'west', 'down'];
const TO_THE_FISSURE = [...TO_THE_HALL, 'west'];

/** Plays `lines`, then sets the engine down at `from` and plays `move` into the room wanted. */
async function arriveBy(
  page: Page,
  query: string,
  lines: readonly string[],
  setup: { location: number; fields?: Record<string, number> },
  move: string,
): Promise<void> {
  await play(page, query, lines);
  await game(page)(
    ({ setup, move }) => (window as never as { __game: PolishHooks }).__game.arrange(setup, move),
    { setup, move },
  );
  await settle(page);
}

/** Plays one line with the book's clock held, then shows the moment `seconds` into it. */
async function freezeInto(page: Page, line: string, seconds: number): Promise<void> {
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.hold());
  await command(page, line);
  await game(page)((t) => (window as never as { __game: PolishHooks }).__game.advance(t), seconds);
  await page.waitForTimeout(400);
}

for (const look of ['light', 'dark'] as const) {
  test(`@polish 19 the fissure, the page split in two, ${look}`, async ({ page }) => {
    await play(page, `look=${look}`, TO_THE_FISSURE);
    await shoot(page, `after-19-fissure-${look}.webp`);
  });

  test(`@polish 20 the Hall of Mists staircase and openings, ${look}`, async ({ page }) => {
    await play(page, `look=${look}`, TO_THE_HALL);
    await shoot(page, `after-20-hall-of-mists-${look}.webp`);
  });

  test(`@polish 21 the dragon on its rug, ${look}`, async ({ page }) => {
    await arriveBy(page, `look=${look}`, LIT, { location: 69 }, 'south');
    await shoot(page, `after-21-dragon-${look}.webp`);
  });

  test(`@polish 22 the Giant Room inscription, ${look}`, async ({ page }) => {
    await arriveBy(page, `look=${look}`, LIT, { location: 93 }, 'south');
    await shoot(page, `after-22-giant-room-${look}.webp`);
  });
}

test('@polish 21 the dragon vanquished, as the original says it', async ({ page }) => {
  await arriveBy(page, 'look=light', LIT, { location: 69 }, 'south');
  await command(page, 'kill dragon');
  await settle(page);
  await freezeInto(page, 'yes', 0.95);
  await shoot(page, 'after-21-dragon-dies-light.webp');
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.release());
  await settle(page);
  await shoot(page, 'after-21-dragon-body-light.webp');
});

test('@polish 23 a long room scrolls inside its column', async ({ page }) => {
  await arriveBy(page, 'look=light', LIT, { location: 122 }, 'view');
  await shoot(page, 'after-23-breath-taking-view-light.webp');
});

test('@polish 24 the beanstalk grows in folded stages', async ({ page }) => {
  const WITH_WATER = ['no', 'in', 'take keys', 'take lamp', 'take bottle', 'out', 'light lamp'];
  await arriveBy(page, 'look=light', WITH_WATER, { location: 23 }, 'down');
  await freezeInto(page, 'water plant', 1.05);
  await shoot(page, 'after-24-beanstalk-first-water-light.webp');
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.release());
  await settle(page);
  // The bottle is empty after the first watering and the pit holds no water, so it is set down
  // full again (state 0) rather than walked to the stream and back.
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.hold());
  await game(page)(() =>
    (window as never as { __game: PolishHooks }).__game.arrange(
      { location: 25, states: { 20: 0 } },
      'water plant',
    ),
  );
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.advance(0.85));
  await page.waitForTimeout(400);
  await shoot(page, 'after-24-beanstalk-second-water-light.webp');
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.release());
  await settle(page);
  await shoot(page, 'after-24-beanstalk-grown-light.webp');
});

test('@polish 24 the pirate snatches the treasure', async ({ page }) => {
  await play(page, 'mode=storybook&look=light', TO_THE_HALL);
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.hold());
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.moment('pirate'));
  for (const [at, name] of [
    [0.55, 'reach'],
    [0.85, 'snatch'],
  ] as const) {
    await game(page)(
      (t) => (window as never as { __game: PolishHooks }).__game.advance(t),
      at - (name === 'snatch' ? 0.55 : 0),
    );
    await page.waitForTimeout(400);
    await shoot(page, `after-24-pirate-${name}-light.webp`);
  }
});

const INTO_THE_CLOSING = 1.05;

test('@polish 24 the cave begins to close', async ({ page }) => {
  await play(page, 'look=light', LIT);
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.hold());
  // Every treasure found (tally 0) and the last turn of clock 1: the next turn in the cave is the
  // one in which the original announces the closing.
  await game(page)(() =>
    (window as never as { __game: PolishHooks }).__game.arrange(
      { location: 15, fields: { tally: 0, clock1: 1 } },
      'west',
    ),
  );
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.hold());
  // Past the page turn into the fissure (the closing marks the page as it starts), then on into
  // the middle of the closing itself.
  for (let step = 0; step < 80; step++) {
    const started = await page.evaluate(() =>
      document.querySelector('.text-page')?.classList.contains('closing'),
    );
    if (started) break;
    await game(page)(() => (window as never as { __game: PolishHooks }).__game.advance(0.25));
  }
  await game(page)(
    (t) => (window as never as { __game: PolishHooks }).__game.advance(t),
    INTO_THE_CLOSING,
  );
  await page.waitForTimeout(400);
  await shoot(page, 'after-24-closing-darkness-light.webp');
  await game(page)(() => (window as never as { __game: PolishHooks }).__game.release());
  await settle(page);
  await shoot(page, 'after-24-closing-light.webp');
});
