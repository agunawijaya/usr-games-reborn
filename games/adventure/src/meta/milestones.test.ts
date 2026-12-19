import { describe, expect, it } from 'vitest';
import { objectLocations } from '../data/index.ts';
import { Adventure, CLASSIC, STORYBOOK } from '../engine/index.ts';
import type { GameEvent, RandomSource } from '../engine/index.ts';
import {
  BEAR,
  BIRD,
  CAGE,
  FOOD,
  GRATE,
  LAMP,
  NUGGET,
  ROD2,
  SNAKE,
  TROLL,
} from '../engine/constants.ts';
import {
  FRESH_MEMORY,
  TREASURE_OBJECTS,
  glanceAt,
  observeTurn,
  type Glance,
  type MilestoneMemory,
} from './milestones.ts';
import type { UnderfoldPackageId } from './packages.ts';

const calm: RandomSource = { ran: (range) => range - 1 };

function newGame(rules = STORYBOOK): Adventure {
  const game = new Adventure({ rules, random: calm });
  game.begin();
  game.input('n');
  return game;
}

/** Plays one line and reports what the milestones make of it. */
function step(
  game: Adventure,
  line: string,
  memory: MilestoneMemory = FRESH_MEMORY,
  earned: ReadonlySet<string> = new Set(),
): { ids: readonly UnderfoldPackageId[]; memory: MilestoneMemory; events: readonly GameEvent[] } {
  const before = glanceAt(game);
  const turn = game.input(line);
  const outcome = observeTurn(
    { before, after: glanceAt(game), events: turn.events },
    memory,
    earned,
  );
  return { ids: outcome.earned, memory: outcome.memory, events: turn.events };
}

/** Tests that are not about First Light have it already, as a player this deep always would. */
const LIT = new Set(['first-light']);

const where = (object: number): number => objectLocations[object]?.initialLocation ?? 0;

const quiet: Glance = {
  location: 3,
  lampLit: false,
  birdState: 0,
  snakeState: 0,
  dragonState: 0,
  bearState: 0,
  treasuresHome: [],
  closed: false,
  blasted: false,
};

describe('treasures', () => {
  it('are fifteen objects', () => {
    expect(TREASURE_OBJECTS).toHaveLength(15);
  });
});

describe('earning packages through the engine', () => {
  it('First Light: stepping inside with the lamp burning, and not before', () => {
    const game = newGame();
    game.arrange({ location: 8, carried: [LAMP], states: { [LAMP]: 1, [GRATE]: 1 } });
    expect(step(game, 'look').ids).toEqual([]);
    expect(step(game, 'in').ids).toEqual(['first-light']);
  });

  it('First Light: not with the lamp dark', () => {
    const game = newGame();
    game.arrange({ location: 8, carried: [LAMP], states: { [LAMP]: 0, [GRATE]: 1 } });
    expect(step(game, 'in').ids).toEqual([]);
  });

  it('Magic Word: XYZZY that moves you, not one that does nothing', () => {
    const game = newGame();
    game.arrange({ location: 1 });
    expect(step(game, 'xyzzy').ids).toEqual([]);
    game.arrange({ location: 3 });
    expect(step(game, 'xyzzy').ids).toEqual(['magic-word']);
  });

  it('Birdcatcher and Snake Charmer: cage the bird, then loose it on the snake', () => {
    const game = newGame();
    game.arrange({ location: where(BIRD), carried: [CAGE, LAMP], states: { [LAMP]: 1 } });
    expect(step(game, 'catch bird', FRESH_MEMORY, LIT).ids).toEqual(['birdcatcher']);
    game.arrange({ location: where(SNAKE) });
    const release = step(game, 'drop bird', FRESH_MEMORY, LIT);
    expect(release.ids).toEqual(['snake-charmer']);
  });

  it('Home Delivery: the first treasure set down in the building', () => {
    const game = newGame();
    game.arrange({ location: 5, carried: [NUGGET], states: { [NUGGET]: 0 } });
    expect(step(game, 'drop gold').ids).toEqual([]);
    game.arrange({ location: 3, carried: [NUGGET] });
    expect(step(game, 'drop gold').ids).toEqual(['home-delivery']);
    expect(glanceAt(game).treasuresHome).toEqual([NUGGET]);
  });

  it('Troll Toll: paying with a treasure and crossing, not being refused', () => {
    const game = newGame();
    game.arrange({
      location: where(TROLL),
      carried: [LAMP, NUGGET],
      states: { [LAMP]: 1, [NUGGET]: 0 },
    });
    expect(step(game, 'cross', FRESH_MEMORY, LIT).ids).toEqual([]);
    game.input('throw gold');
    expect(step(game, 'cross', FRESH_MEMORY, LIT).ids).toEqual(['troll-toll']);
  });

  it('Bare Hands: the dragon vanquished', () => {
    const game = newGame();
    game.arrange({ location: 69, carried: [LAMP], states: { [LAMP]: 1 } });
    game.input('s');
    game.input('kill dragon');
    expect(step(game, 'yes', FRESH_MEMORY, LIT).ids).toEqual(['bare-hands']);
    expect(glanceAt(game).dragonState).toBe(2);
  });

  it('Bear Friend: feeding the bear', () => {
    const game = newGame();
    game.arrange({ location: where(BEAR), carried: [FOOD, LAMP], states: { [LAMP]: 1 } });
    expect(step(game, 'feed bear', FRESH_MEMORY, LIT).ids).toEqual(['bear-friend']);
  });

  it('The Repository: blowing the closed cave up ends the game', () => {
    const game = newGame(CLASSIC);
    game.arrange({
      location: 115,
      states: { [ROD2]: 0 },
      fields: { closed: 1, closng: 1 },
    });
    const done = step(game, 'blast');
    expect(done.events.some((event) => event.type === 'game-over')).toBe(true);
    expect(done.ids).toEqual(['the-repository']);
  });
});

describe('earning packages from synthetic turns', () => {
  const turn = (
    events: GameEvent[],
    after: Partial<Glance> = {},
    before: Partial<Glance> = {},
  ) => ({
    before: { ...quiet, ...before },
    after: { ...quiet, ...after },
    events,
  });

  it('Turned the Tables: only after a dwarf has been met', () => {
    const throwAtDwarf: GameEvent[] = [{ type: 'dwarf-killed' }];
    expect(observeTurn(turn(throwAtDwarf), FRESH_MEMORY, new Set()).earned).toEqual([]);
    const met = observeTurn(turn([{ type: 'dwarf-appears', count: 1 }]), FRESH_MEMORY, new Set());
    expect(met.memory.metDwarf).toBe(true);
    expect(observeTurn(turn(throwAtDwarf), met.memory, new Set()).earned).toEqual([
      'turned-the-tables',
    ]);
    expect(observeTurn(turn([{ type: 'dwarf-dodged' }]), met.memory, new Set()).earned).toEqual([
      'turned-the-tables',
    ]);
  });

  it('Twisty Escape: from an all-alike room out to a place beyond the maze', () => {
    const inMaze = observeTurn(turn([], { location: 42 }), FRESH_MEMORY, new Set());
    expect(inMaze.memory.inTheMaze).toBe(true);
    const out = turn([{ type: 'moved', from: 42, to: 3, word: 'out' }], { location: 3 });
    expect(observeTurn(out, FRESH_MEMORY, new Set()).earned).toEqual([]);
    const escape = observeTurn(out, inMaze.memory, new Set());
    expect(escape.earned).toEqual(['twisty-escape']);
    expect(escape.memory.inTheMaze).toBe(false);
  });

  it('Twisty Escape: dying in the maze and waking in the building is not an escape', () => {
    const lost: MilestoneMemory = { metDwarf: false, inTheMaze: true };
    const reborn = turn(
      [
        { type: 'died', cause: 'knife' },
        { type: 'reincarnated', location: 3 },
        { type: 'moved', from: 42, to: 3, word: '' },
      ],
      { location: 3 },
    );
    const outcome = observeTurn(reborn, lost, new Set());
    expect(outcome.earned).toEqual([]);
    expect(outcome.memory.inTheMaze).toBe(false);
  });

  it('Full Hoard: only when every treasure is home', () => {
    const almost = TREASURE_OBJECTS.slice(1);
    expect(
      observeTurn(turn([], { treasuresHome: almost }), FRESH_MEMORY, new Set()).earned,
    ).toEqual(['home-delivery']);
    expect(
      observeTurn(turn([], { treasuresHome: TREASURE_OBJECTS }), FRESH_MEMORY, new Set()).earned,
    ).toEqual(['home-delivery', 'full-hoard']);
  });

  it('skips packages already earned', () => {
    const outcome = observeTurn(
      turn([], { treasuresHome: TREASURE_OBJECTS }),
      FRESH_MEMORY,
      new Set(['home-delivery']),
    );
    expect(outcome.earned).toEqual(['full-hoard']);
  });

  it('does not count the closing of the cave as bird, snake or hoard deeds', () => {
    const closing = turn([{ type: 'closed' }], {
      closed: true,
      birdState: 1,
      snakeState: 1,
      treasuresHome: TREASURE_OBJECTS,
    });
    expect(observeTurn(closing, FRESH_MEMORY, new Set()).earned).toEqual([]);
  });
});
