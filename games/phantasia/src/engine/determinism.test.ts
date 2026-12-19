import { describe, expect, it } from 'vitest';
import { stateHash } from './hash';
import { newSaga, perform, rollHero } from './saga';
import { botAction, heroSeedFor, sagaAt, sagaFor } from './saga-fixtures';
import { sceneContents } from './scenes';
import type { Action, Cell, SagaState } from './types';
import { cellOf } from './world';

const SEEDS = Array.from({ length: 20 }, (_, n) => `fixed-realm-${n}`);

function nearbyCells(state: SagaState, count: number): Cell[] {
  const { cell } = state.place;
  const cells: Cell[] = [];
  for (let ring = 0; cells.length < count; ring++) {
    for (let dx = -ring; dx <= ring && cells.length < count; dx++) {
      for (let dy = -ring; dy <= ring && cells.length < count; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === ring) {
          cells.push({ cx: cell.cx + dx, cy: cell.cy + dy });
        }
      }
    }
  }
  return cells;
}

function playBot(seed: string, actions: number): SagaState {
  let state = sagaFor(seed);
  for (let step = 0; step < actions && !state.ended; step++) {
    state = perform(state, botAction(state, step)).state;
  }
  return state;
}

describe('the same seed gives the same realm', () => {
  it.each(SEEDS)('%s: hero and first twelve scenes match between two runs', (seed) => {
    const first = sagaFor(seed);
    const second = newSaga(seed, rollHero(seed, heroSeedFor(), 0));
    expect(second.hero).toEqual(first.hero);
    expect(stateHash(second)).toBe(stateHash(first));
    expect(cellOf(first.hero.x, first.hero.y)).toEqual(first.place.cell);

    const scenes = (state: SagaState) =>
      nearbyCells(state, 12).map((cell) => sceneContents(state.seed, cell, 1));
    expect(scenes(second)).toEqual(scenes(first));
  });

  it('re-rolls give different heroes', () => {
    const hero = (reroll: number) => rollHero('reroll', heroSeedFor(), reroll);
    expect(hero(1)).not.toEqual(hero(0));
    expect(hero(1)).toEqual(hero(1));
  });

  it('different seeds give different realms', () => {
    expect(stateHash(sagaFor('one'))).not.toBe(stateHash(sagaFor('two')));
  });
});

describe('a scripted bot', () => {
  it.each(SEEDS)('%s: 200 actions end on the same state hash twice', (seed) => {
    expect(stateHash(playBot(seed, 200))).toBe(stateHash(playBot(seed, 200)));
  });

  it('actually plays: it fights, travels and takes time', () => {
    const end = playBot(SEEDS[0]!, 200);
    expect(end.stats.fights).toBeGreaterThan(0);
    expect(end.seen.length).toBeGreaterThan(1);
    expect(end.clock.day).toBeGreaterThan(1);
  });
});

describe('state hash', () => {
  it('ignores key order and notices any change', () => {
    const state = sagaFor('hash');
    const reordered = JSON.parse(
      JSON.stringify(Object.fromEntries(Object.entries(state).reverse())),
    );
    expect(stateHash(reordered)).toBe(stateHash(state));
    const changed = structuredClone(state);
    changed.hero.gold += 1;
    expect(stateHash(changed)).not.toBe(stateHash(state));
  });
});

/** One fight: seek it, strike and feint until it ends, then decline whatever treasure asks. */
const FIGHT_BLOCK: Action[] = [
  { kind: 'seek-fight' },
  { kind: 'card', card: 'strike' },
  { kind: 'card', card: 'feint' },
  { kind: 'card', card: 'strike' },
  { kind: 'card', card: 'strike' },
  { kind: 'card', card: 'graze' },
  { kind: 'card', card: 'strike' },
  { kind: 'card', card: 'strike' },
  { kind: 'card', card: 'strike' },
  { kind: 'leave' },
  { kind: 'leave' },
];

/** A fixed opening: walk, cross, fight, rest, visit, journey. Actions that do not apply are refused. */
const REPLAY: Action[] = [
  { kind: 'walk', u: 0.3, v: 0.7 },
  { kind: 'walk', u: 0.7, v: 0.3 },
  { kind: 'rest' },
  { kind: 'cross', edge: 'east' },
  { kind: 'cross', edge: 'north' },
  ...FIGHT_BLOCK,
  { kind: 'rest' },
  { kind: 'walk', u: 0.5, v: 0.5 },
  { kind: 'cross', edge: 'west' },
  { kind: 'cross', edge: 'south' },
  ...FIGHT_BLOCK,
  { kind: 'rest' },
  { kind: 'cross', edge: 'east' },
  { kind: 'cross', edge: 'east' },
  { kind: 'walk', u: 0.2, v: 0.8 },
  { kind: 'journey', to: { cx: 0, cy: 0 } },
  { kind: 'rest' },
  ...FIGHT_BLOCK,
  { kind: 'walk', u: 0.9, v: 0.1 },
  { kind: 'cross', edge: 'north' },
];

/**
 * The state hash after `REPLAY` on a fixed seed. A change here means a rule changed (or a stream
 * is drawn in a different order); update the constant only knowingly, after checking why.
 * Last changed for B0: the log's words changed (a win no longer prints its raw experience, and
 * a fall reads "an imp", not "a imp"); no rule changed.
 * Changed again when rivals arrived (save version 3): the state now holds the realm, so the hash
 * covers it. The hero's own dice did not move: without the realm and the version the same run
 * still ends on the earlier hash, which the next test checks.
 * Changed a third time for titles (save version 4): the realm gained its throne, tax pot, traps,
 * decrees and the Grail, and the hero a `taxPaid` tally. Again no hero die moved; the check below
 * strips those and still lands on the original hash.
 * Changed a fourth time for the open realm (save version 5): the state gained `hutDays`, so the
 * whole-state hash moved while every die stayed where it was (the opening never crosses far, uses
 * a cloak or meets a hut). The check below strips `hutDays` too and still lands on the same
 * hash as before rivals existed. New draws (far-journey legs, the hermit huts' cells, the seven
 * moral choices) are covered by `realm.test.ts`, not by this opening.
 * Changed a fifth time for the balance pass: the realm's rivals now start seasoned (a different
 * roster of numbers), so the whole-state hash moved. No hero die moved in this opening.
 */
const REPLAY_SEED = 'replay-seed-0';
const REPLAY_HASH = 'c251842ab397e6f0';
const REPLAY_HASH_BEFORE_RIVALS = 'b620025bd1f2c59b';

describe('replay', () => {
  it('a fixed seed and a fixed action list end on the stored state hash', () => {
    let state = sagaFor(REPLAY_SEED);
    for (const action of REPLAY) state = perform(state, action).state;
    expect(state.stats.fights).toBeGreaterThan(2);
    expect(stateHash(state)).toBe(REPLAY_HASH);
    const { realm: _realm, hutDays: _hutDays, ...withoutRealm } = state;
    const { taxPaid: _taxPaid, ...heroBefore } = withoutRealm.hero;
    expect(
      stateHash({ ...withoutRealm, hero: heroBefore, version: 2 } as unknown as SagaState),
    ).toBe(REPLAY_HASH_BEFORE_RIVALS);
  });
});

/**
 * The open realm's own opening: raise the cloak, make a far journey, drop it, teleport, rest and
 * find the hut of the ring we land in. Its hash is stored separately from `REPLAY_HASH` because
 * these draws (journey legs and stops, the huts' cells) did not exist when that opening was fixed.
 */
const REALM_REPLAY: Action[] = [
  { kind: 'cloak', on: true },
  { kind: 'journey', to: { cx: 40, cy: 9 } },
  { kind: 'cloak', on: false },
  { kind: 'journey', to: { cx: -60, cy: 70 } },
  ...FIGHT_BLOCK,
  { kind: 'teleport', x: 900, y: -400 },
  { kind: 'rest' },
  { kind: 'journey', to: { cx: 400, cy: 400 } },
  ...FIGHT_BLOCK,
];
const REALM_REPLAY_HASH = 'b9b525cb2fc30fd3';

describe('the open realm replay', () => {
  const play = (): SagaState => {
    let state = sagaAt('realm-replay', { cx: 1, cy: 0 }, 0.5, 0.5, {
      level: 30,
      magicLevel: 80,
      mana: 5000,
    });
    for (const action of REALM_REPLAY) state = perform(state, action).state;
    return state;
  };

  it('ends on the stored hash and the same state every time', () => {
    const end = play();
    expect(stateHash(end)).toBe(stateHash(play()));
    expect(end.stats.farthestCircle).toBeGreaterThan(6);
    expect(stateHash(end)).toBe(REALM_REPLAY_HASH);
  });
});
