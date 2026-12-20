import { MONSTERS } from '../data/monsters.generated';
import { OBJECTS } from '../data/objects.generated';
import { diceFromSeed } from '../engine/dice';
import { visibleTiles } from '../engine/fov';
import { makeItem } from '../engine/objects';
import { makeMonster } from '../engine/spawn';
import { HEIGHT, WIDTH, type Floor, type GameEvent, type GameState, type Tile } from '../engine';
import './tutorial.css';

/**
 * The first-run walk-through, under ninety seconds: a small cellar of two rooms on the real
 * engine. Walk, open a shut door, pick up a bottle, give it a name, meet a rat, take the stairs.
 * A coach line says what to try next and moves on when it has been done; Skip ends it at once.
 */
const START = { x: 31, y: 10 };
const DOOR = { x: 36, y: 10 };
const BOTTLE = { x: 44, y: 9 };
const RAT = { x: 47, y: 12 };
const STAIRS = { x: 47, y: 8 };

/** The tutorial cellar, drawn by hand: room A with a shut door east, a corridor, room B. */
function tutorialFloor(base: Floor): Floor {
  const tiles: Tile[] = new Array<Tile>(WIDTH * HEIGHT).fill('rock');
  const set = (x: number, y: number, tile: Tile) => (tiles[y * WIDTH + x] = tile);
  const room = (lx: number, ly: number, hx: number, hy: number) => {
    for (let y = ly - 1; y <= hy + 1; y += 1)
      for (let x = lx - 1; x <= hx + 1; x += 1)
        set(x, y, x < lx || x > hx || y < ly || y > hy ? 'wall' : 'floor');
  };
  room(30, 8, 35, 12);
  room(42, 7, 48, 13);
  set(DOOR.x, DOOR.y, 'door');
  for (let x = 37; x <= 40; x += 1) set(x, 10, 'corridor');
  set(41, 10, 'doorway');
  set(START.x, START.y, 'stairsUp');
  set(STAIRS.x, STAIRS.y, 'stairsDown');
  return {
    ...base,
    tiles,
    closedDoors: [DOOR.y * WIDTH + DOOR.x],
    rooms: [
      { lx: 30, ly: 8, hx: 35, hy: 12, lit: true, doors: [DOOR] },
      { lx: 42, ly: 7, hx: 48, hy: 13, lit: true, doors: [{ x: 41, y: 10 }] },
    ],
    remembered: [],
    monsters: base.monsters
      .filter((m) => m.pet)
      .map((m) => ({ ...m, x: START.x + 1, y: START.y + 1 })),
    items: [],
    up: START,
    down: STAIRS,
    traps: [],
    layout: 'rooms',
  };
}

/** A new game turned into the tutorial: one floor, the hero on the up stairs, a bottle and a rat. */
export function tutorialState(start: GameState): GameState {
  const dice = diceFromSeed('deepwick-tutorial');
  const floor = tutorialFloor(start.floors[1]!);
  let nextId = start.nextId;
  const bottle = {
    ...makeItem(
      dice,
      OBJECTS.find((o) => o.key === 'potion:healing')!,
      start.mode,
    ),
    id: nextId++,
  };
  const rat = {
    ...makeMonster(
      dice,
      MONSTERS.find((m) => m.key === 'giant rat')!,
      false,
    ),
    id: nextId++,
    x: RAT.x,
    y: RAT.y,
    hp: 2,
    hpMax: 2,
  };
  const state: GameState = {
    ...start,
    nextId,
    depth: 1,
    floorCount: 1,
    hero: { ...start.hero, x: START.x, y: START.y },
    floors: {
      1: {
        ...floor,
        items: [{ item: bottle, x: BOTTLE.x, y: BOTTLE.y }],
        monsters: [...floor.monsters, rat],
      },
    },
  };
  // What the hero sees from the stairs is remembered from the start, as on any new floor, so the
  // first click on the floor already has somewhere to walk.
  state.floors[1]!.remembered = [...visibleTiles(state)];
  return state;
}

interface Step {
  line: string;
  done(events: readonly GameEvent[], state: GameState): boolean;
}

const STEPS: readonly Step[] = [
  {
    line: 'Walk with the arrow keys, or click the floor where you want to go.',
    done: (_, s) => Math.abs(s.hero.x - START.x) + Math.abs(s.hero.y - START.y) >= 3,
  },
  {
    line: 'Doors open when you walk into them. Try the one on the right.',
    done: (events) => events.some((e) => e.type === 'doorOpened'),
  },
  {
    line: 'A bottle lies in the next room. Stand on it and pick it up: the comma key, or Pick up.',
    done: (events) => events.some((e) => e.type === 'pickedUp'),
  },
  {
    line: 'Nobody knows what it is yet. Open your bag (i) and give the bottle a name of your own.',
    done: (_, s) => Boolean(s.discoveries['potion:healing']?.label),
  },
  {
    line: 'Something squeaks in the dark. Walk into it to fight.',
    done: (events, s) =>
      events.some((e) => e.type === 'killed') ||
      !s.floors[1]!.monsters.some((m) => m.kind === 'giant rat'),
  },
  { line: 'The stairs lead down. Stand on them and press > (or Go down).', done: () => false },
];

export interface Coach {
  /** After every action: move on when the current step is done. */
  observe(events: readonly GameEvent[], state: GameState): void;
  setAppearance(appearance: 'night' | 'day'): void;
  remove(): void;
}

export function createCoach(
  host: HTMLElement,
  appearance: 'night' | 'day',
  onSkip: () => void,
): Coach {
  const panel = document.createElement('aside');
  panel.className = `dw-coach dw-${appearance}`;
  panel.setAttribute('aria-live', 'polite');
  host.append(panel);
  let index = 0;
  const render = () => {
    panel.innerHTML = `
      <span class="dw-coach-step">${index + 1} of ${STEPS.length}</span>
      <p>${STEPS[index]!.line}</p>
      <button type="button" class="dw-coach-skip">Skip the walk-through</button>`;
  };
  panel.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('.dw-coach-skip')) onSkip();
  });
  render();
  return {
    observe(events, state) {
      let moved = false;
      while (index < STEPS.length - 1 && STEPS[index]!.done(events, state)) {
        index += 1;
        moved = true;
      }
      if (moved) render();
    },
    setAppearance(next) {
      panel.className = `dw-coach dw-${next}`;
    },
    remove: () => panel.remove(),
  };
}
