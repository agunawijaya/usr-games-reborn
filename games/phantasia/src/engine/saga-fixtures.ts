import { createRng, type Rng } from '@usr-games/kit';
import type { HeroSeed } from './adventurer';
import { testHero } from './combat-fixtures';
import { newSaga, perform, rollHero } from './saga';
import { sceneContents } from './scenes';
import type { Action, Cell, ClassId, Outcome, SagaState, SceneContents } from './types';
import { cellKey, circleOf, pointIn } from './world';

/** Shared setup for the saga, determinism and fuzz tests. */

export function heroSeedFor(classId: ClassId = 'fighter'): HeroSeed {
  const { look } = testHero();
  return { id: 'hero', name: 'Tester', classId, look: { ...look, classId } };
}

export function sagaFor(seed: string, classId: ClassId = 'fighter'): SagaState {
  return newSaga(seed, rollHero(seed, heroSeedFor(classId), 0));
}

/** A saga whose hero stands at a point of a cell, with that cell already seen and visited. */
export function sagaAt(
  seed: string,
  cell: Cell,
  u = 0.5,
  v = 0.5,
  heroOverrides: Partial<SagaState['hero']> = {},
): SagaState {
  const base = newSaga(seed, testHero(heroOverrides));
  const key = cellKey(cell);
  const point = pointIn(cell, u, v);
  return {
    ...base,
    hero: { ...base.hero, x: point.x, y: point.y },
    place: { cell, u, v },
    seen: [key],
    visits: { [key]: 1 },
  };
}

/** Cells within the open rings, nearest the throne first, that searches walk through. */
export function openCells(): Cell[] {
  const cells: Cell[] = [];
  for (let cx = -16; cx <= 16; cx++) {
    for (let cy = -16; cy <= 16; cy++) {
      if (circleOf(cx * 50, cy * 50) <= 6) cells.push({ cx, cy });
    }
  }
  return cells.sort((a, b) => Math.hypot(a.cx, a.cy) - Math.hypot(b.cx, b.cy));
}

export interface FoundScene {
  seed: string;
  cell: Cell;
  scene: SceneContents;
}

/** The first seed and cell, in a bounded search, whose first-visit scene satisfies `wanted`. */
export function findScene(wanted: (scene: SceneContents) => boolean, limit = 400): FoundScene {
  const cells = openCells();
  for (let n = 0; n < limit; n++) {
    const seed = `find-${n}`;
    for (const cell of cells) {
      const scene = sceneContents(seed, cell, 1);
      if (wanted(scene)) return { seed, cell, scene };
    }
  }
  throw new Error('no scene found within the search bound');
}

export function act(state: SagaState, action: Action): Outcome {
  return perform(state, action);
}

export function refused(outcome: Outcome): boolean {
  return outcome.happenings.some((h) => h.kind === 'refused');
}

/** Plays a fight's cards until the fight is over (or a dialog opens), always striking. */
export function strikeUntilDone(start: SagaState, limit = 80): SagaState {
  let state = start;
  for (let i = 0; i < limit && state.fight && !state.pending && !state.ended; i++) {
    state = perform(state, state.fight.wits ? { kind: 'wits-answer', option: 0 } : strike()).state;
  }
  return state;
}

export function strike(): Action {
  return { kind: 'card', card: 'strike' };
}

/** Answers or leaves whatever dialog is open, so a fight's treasure questions never block a test. */
export function clearPending(start: SagaState): SagaState {
  let state = start;
  for (let i = 0; i < 12 && state.pending; i++) state = perform(state, { kind: 'leave' }).state;
  return state;
}

/** The deterministic policy the replay tests use: it reads the state and a step counter only. */
export function botAction(state: SagaState, step: number): Action {
  const hero = state.hero;
  if (state.pending) return pendingAnswer(state);
  if (state.fight) {
    if (state.fight.wits) return { kind: 'wits-answer', option: 0 };
    if (hero.energy < hero.maxEnergy * 0.3) return { kind: 'card', card: 'slip' };
    const cards = ['strike', 'strike', 'feint', 'strike'] as const;
    return { kind: 'card', card: cards[step % cards.length]! };
  }
  if (hero.energy < hero.maxEnergy * 0.4) return { kind: 'rest' };
  return exploreStep(state, step);
}

function pendingAnswer(state: SagaState): Action {
  const pending = state.pending!;
  if (pending.kind === 'trading-post') return { kind: 'leave' };
  const open = pending.options.find((o) => o.available);
  return open ? { kind: 'choose', option: open.id } : { kind: 'leave' };
}

const EDGES = ['east', 'north', 'west', 'south'] as const;

/** Walk towards a landmark when the scene has one, otherwise head out by an open edge. */
function exploreStep(state: SagaState, step: number): Action {
  const scene = sceneAround(state);
  const landmark = scene.landmarks.find((l) => l.kind !== 'throne-hill');
  if (
    landmark &&
    step % 5 !== 0 &&
    Math.hypot(landmark.u - state.place.u, landmark.v - state.place.v) > 0.05
  ) {
    return { kind: 'walk', u: landmark.u, v: landmark.v };
  }
  if (landmark && step % 5 === 0) return { kind: 'visit', landmark: landmark.kind };
  const open = EDGES.filter((edge) => scene.exits[edge]);
  const edge = open[(step + state.visits[cellKey(state.place.cell)]!) % open.length]!;
  if (step % 3 === 0) return { kind: 'walk', u: 0.5, v: 0.5 };
  return { kind: 'cross', edge };
}

function sceneAround(state: SagaState): SceneContents {
  return sceneContents(state.seed, state.place.cell, state.visits[cellKey(state.place.cell)] ?? 1);
}

/** Any of the hero's reasonable moves, picked at random from what the state allows. */
export function randomAction(state: SagaState, rng: Rng): Action {
  if (state.ended) return { kind: 'rest' };
  const pending = state.pending;
  if (pending) {
    const open = pending.options.filter((o) => o.available);
    if (open.length === 0 || rng.next() < 0.15) return { kind: 'leave' };
    const option = rng.pick(open).id;
    return pending.kind === 'trading-post' && option.startsWith('buy:')
      ? { kind: 'choose', option, amount: rng.int(1, 3) }
      : { kind: 'choose', option };
  }
  if (state.fight) {
    if (state.fight.wits)
      return { kind: 'wits-answer', option: rng.int(-1, state.fight.wits.options.length - 1) };
    const card = rng.pick(['strike', 'strike', 'feint', 'slip', 'graze', 'wits'] as const);
    return { kind: 'card', card };
  }
  const scene = sceneAround(state);
  const roll = rng.next();
  if (roll < 0.3) return { kind: 'walk', u: rng.next(), v: rng.next() };
  if (roll < 0.55) return { kind: 'cross', edge: rng.pick(EDGES) };
  if (roll < 0.65) return { kind: 'rest' };
  if (roll < 0.72) return { kind: 'seek-fight' };
  if (roll < 0.82 && scene.landmarks.length > 0)
    return { kind: 'visit', landmark: rng.pick(scene.landmarks).kind };
  if (roll < 0.9) return { kind: 'journey', to: parseKey(rng.pick(state.seen)) };
  return { kind: 'leave' };
}

function parseKey(key: string): Cell {
  const [cx, cy] = key.split(',').map(Number);
  return { cx: cx!, cy: cy! };
}

export function rngFor(label: string): Rng {
  return createRng(label);
}
