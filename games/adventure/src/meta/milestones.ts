import {
  conditionBitLocations,
  longDescriptions,
  objectLocations,
  objects,
} from '../data/index.ts';
import type { Adventure, GameEvent } from '../engine/index.ts';
import {
  BEAR,
  BIRD,
  DRAGON,
  FIRST_TREASURE,
  LAMP,
  MAXTRS,
  SNAKE,
  TROLL,
} from '../engine/constants.ts';
import type { UnderfoldPackageId } from './packages.ts';

/** The building: done.c score() counts a treasure as delivered when place[i] is 3. */
export const BUILDING = 3;

/**
 * Locations 1 to 8 are the surface (main.c answers "cave" differently below 8, and 8 is the
 * depression with the grate); 9, the chamber under the grate, is the first place inside.
 */
const FIRST_LOCATION_INSIDE = 9;

/** init.c: the fifteen treasure objects, found the way scoring finds them. */
export const TREASURE_OBJECTS: readonly number[] = Array.from(
  { length: MAXTRS - FIRST_TREASURE + 1 },
  (_, offset) => FIRST_TREASURE + offset,
).filter((object) => objects[object] !== undefined);

/** Property values the milestones read (see the lines in actions.ts that set them). */
const BIRD_CAGED = 1;
const SNAKE_DRIVEN_OFF = 1;
const DRAGON_SLAIN = 2;
/** Fed and friendly: 1 tame, 2 following, 3 left behind on the far side of the bridge. */
const BEAR_TAME = 1;

/** Locations whose long text says "all alike": the maze the player is meant to get lost in. */
const ALL_ALIKE: ReadonlySet<number> = new Set(
  Object.entries(longDescriptions)
    .filter(([, text]) => text.includes('all alike'))
    .map(([location]) => Number(location)),
);

/**
 * Every place that belongs to the maze region: the alike rooms plus the dead ends and pits around
 * them, which the data marks with condition bit 7. Stepping into one of those is not an escape.
 */
const MAZE_REGION: ReadonlySet<number> = new Set([
  ...ALL_ALIKE,
  ...(conditionBitLocations[7] ?? []),
]);

/** The two ends of the troll's bridge (init.c: plac[TROLL] and fixd[TROLL]). */
const BRIDGE_ENDS: readonly [number, number] = [
  objectLocations[TROLL]?.initialLocation ?? 0,
  objectLocations[TROLL]?.fixedLocation ?? 0,
];

/** What the milestones need to know about the game at one moment. */
export interface Glance {
  readonly location: number;
  readonly lampLit: boolean;
  readonly birdState: number;
  readonly snakeState: number;
  readonly dragonState: number;
  readonly bearState: number;
  /** Treasure objects lying in the building, unbroken (the ones scoring pays the bonus for). */
  readonly treasuresHome: readonly number[];
  /** The cave has closed and the player is in the repository. */
  readonly closed: boolean;
  /** The repository was blown up (main.c BLAST sets bonus to 133 to 135). */
  readonly blasted: boolean;
}

const FIRST_BLAST_BONUS = 133;

export function glanceAt(game: Adventure): Glance {
  const view = game.view();
  return {
    location: view.location,
    lampLit: view.carried.some((item) => item.object === LAMP && item.state === 1),
    birdState: game.objectState(BIRD),
    snakeState: game.objectState(SNAKE),
    dragonState: game.objectState(DRAGON),
    bearState: game.objectState(BEAR),
    treasuresHome: TREASURE_OBJECTS.filter(
      (object) => game.objectPlace(object) === BUILDING && game.objectState(object) === 0,
    ),
    closed: view.closing === 'closed',
    blasted: game.blastBonus >= FIRST_BLAST_BONUS,
  };
}

/** What has to be remembered between turns; small enough to keep beside a save. */
export interface MilestoneMemory {
  readonly metDwarf: boolean;
  readonly inTheMaze: boolean;
}

export const FRESH_MEMORY: MilestoneMemory = { metDwarf: false, inTheMaze: false };

export interface TurnObservation {
  readonly before: Glance;
  readonly after: Glance;
  readonly events: readonly GameEvent[];
}

export interface MilestoneOutcome {
  /** Packages this turn earned that were not in `alreadyEarned`, in the order of the list. */
  readonly earned: readonly UnderfoldPackageId[];
  readonly memory: MilestoneMemory;
}

export function observeTurn(
  turn: TurnObservation,
  memory: MilestoneMemory,
  alreadyEarned: ReadonlySet<string>,
): MilestoneOutcome {
  const { before, after, events } = turn;
  const died = events.some((event) => event.type === 'died');
  const moves = events.filter((event) => event.type === 'moved');

  const metDwarf = memory.metDwarf || events.some((event) => event.type === 'dwarf-appears');
  const leftTheMaze =
    !died && memory.inTheMaze && moves.length > 0 && !MAZE_REGION.has(after.location);
  const inTheMaze = !died && !leftTheMaze && (memory.inTheMaze || ALL_ALIKE.has(after.location));

  // The closing of the cave resets the bird, snake and the rest to fixed values (caveclose), which
  // must not read as something the player did.
  const playing = !after.closed;

  const met: Record<UnderfoldPackageId, boolean> = {
    'first-light': playing && after.lampLit && after.location >= FIRST_LOCATION_INSIDE,
    'magic-word': moves.some((move) => move.word === 'xyzzy' && move.from !== move.to),
    birdcatcher: playing && before.birdState !== BIRD_CAGED && after.birdState === BIRD_CAGED,
    'snake-charmer':
      playing && before.snakeState !== SNAKE_DRIVEN_OFF && after.snakeState === SNAKE_DRIVEN_OFF,
    'home-delivery': playing && after.treasuresHome.length > 0,
    'turned-the-tables':
      metDwarf && events.some((e) => e.type === 'dwarf-killed' || e.type === 'dwarf-dodged'),
    'troll-toll':
      !died &&
      moves.some(
        (move) =>
          BRIDGE_ENDS.includes(move.from) && BRIDGE_ENDS.includes(move.to) && move.from !== move.to,
      ),
    'bare-hands':
      playing && before.dragonState !== DRAGON_SLAIN && after.dragonState === DRAGON_SLAIN,
    'bear-friend': playing && before.bearState < BEAR_TAME && after.bearState >= BEAR_TAME,
    'twisty-escape': leftTheMaze,
    'full-hoard': playing && after.treasuresHome.length === TREASURE_OBJECTS.length,
    'the-repository': after.blasted && events.some((event) => event.type === 'game-over') && !died,
  };

  const earned = (Object.keys(met) as UnderfoldPackageId[]).filter(
    (id) => met[id] && !alreadyEarned.has(id),
  );
  return { earned, memory: { metDwarf, inTheMaze } };
}
