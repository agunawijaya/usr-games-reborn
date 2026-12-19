import { describe, expect, it } from 'vitest';
import { START_HOUR } from './clock';
import { REST_HOURS } from './pace';
import { currentScene, heroCircle, perform } from './saga';
import { sceneContents } from './scenes';
import {
  clearPending,
  findScene,
  refused,
  sagaAt,
  sagaFor,
  strike,
  strikeUntilDone,
} from './saga-fixtures';
import type { Action, Cell, SagaState } from './types';
import { cellKey, cellOf, pointIn } from './world';

const THRONE: Cell = { cx: 0, cy: 0 };

function hoursOf(state: SagaState): number {
  return state.clock.day * 24 + state.clock.hour;
}

/** Strikes, and answers or declines every treasure question, until the fight is over. */
function finishFight(start: SagaState): SagaState {
  let state = start;
  for (let i = 0; i < 200 && state.fight && !state.ended; i++) {
    state = state.pending ? clearPending(state) : strikeUntilDone(state);
  }
  return state;
}

/** The first of a bounded run of seeds whose state, built by `setup`, satisfies `wanted`. */
function searchSeeds<T>(setup: (seed: string) => T | null, limit = 120): T {
  for (let n = 0; n < limit; n++) {
    const found = setup(`seek-${n}`);
    if (found) return found;
  }
  throw new Error('no seed found within the search bound');
}

describe('a new saga', () => {
  it('places the hero in its cell and starts on day 1 at dawn', () => {
    const state = sagaFor('new-saga');
    const key = cellKey(state.place.cell);
    expect(state.place.cell).toEqual(cellOf(state.hero.x, state.hero.y));
    expect(pointIn(state.place.cell, state.place.u, state.place.v).x).toBeCloseTo(state.hero.x);
    expect(pointIn(state.place.cell, state.place.u, state.place.v).y).toBeCloseTo(state.hero.y);
    expect(state.seen).toEqual([key]);
    expect(state.visits).toEqual({ [key]: 1 });
    expect(state.clock).toEqual({ day: 1, hour: START_HOUR });
    expect(state.fight).toBeNull();
    expect(state.pending).toBeNull();
    expect(state.ended).toBeNull();
    expect(state.stats.fights).toBe(0);
    expect(state.stats.farthestCircle).toBe(heroCircle(state));
  });

  it('never changes the state it is given', () => {
    const before = sagaAt('pure', { cx: 1, cy: 0 });
    const copy = structuredClone(before);
    perform(before, { kind: 'rest' });
    expect(before).toEqual(copy);
  });
});

describe('walking', () => {
  it('moves the hero inside its cell and lets time pass', () => {
    const { seed, cell } = findScene(
      (scene) => scene.creatures.length === 0 && scene.landmarks.length === 0 && scene.circle <= 2,
    );
    const start = sagaAt(seed, cell, 0.2, 0.2);
    const { state } = perform(start, { kind: 'walk', u: 0.8, v: 0.2 });
    expect(state.place.u).toBeCloseTo(0.8);
    expect(state.place.v).toBeCloseTo(0.2);
    expect(state.hero.x).toBeCloseTo(pointIn(cell, 0.8, 0.2).x);
    expect(hoursOf(state)).toBeGreaterThan(hoursOf(start));
  });

  it('starts a fight with a creature the path passes close to', () => {
    const { seed, cell, scene } = findScene((s) => s.creatures.length > 0 && s.circle <= 2);
    const creature = scene.creatures[0]!;
    const start = sagaAt(seed, cell, 0.02, 0.02);
    const { state, happenings } = perform(start, { kind: 'walk', u: creature.u, v: creature.v });
    expect(state.fight).not.toBeNull();
    expect(scene.creatures.map((c) => c.id)).toContain(state.fightCreature);
    expect(happenings.some((h) => h.kind === 'fight-started' && h.creature)).toBe(true);
    expect(state.stats.fights).toBe(1);
    expect(happenings.filter((h) => h.kind === 'fight-started')).toHaveLength(1);
    expect(state.place.u).toBeLessThan(creature.u);
  });

  it('clears a creature that is beaten and counts the win', () => {
    const { seed, cell, scene } = findScene((s) => s.creatures.length > 0 && s.circle <= 2);
    const creature = scene.creatures[0]!;
    const fighting = perform(sagaAt(seed, cell, 0.02, 0.02), {
      kind: 'walk',
      u: creature.u,
      v: creature.v,
    }).state;
    const id = fighting.fightCreature!;
    const after = finishFight(fighting);
    expect(after.fight).toBeNull();
    expect(after.fightCreature).toBeNull();
    expect(after.stats.won).toBe(1);
    expect(after.cleared).toContain(id);
  });

  it('can slip away, which moves the hero a little', () => {
    const slipped = searchSeeds((seed) => {
      let state = perform(sagaAt(seed, { cx: 1, cy: 0 }), { kind: 'seek-fight' }).state;
      const startX = state.hero.x;
      for (let i = 0; i < 12 && state.fight; i++) {
        const outcome = perform(state, { kind: 'card', card: 'slip' });
        state = outcome.state;
        if (outcome.happenings.some((h) => h.kind === 'fled')) return { state, startX };
      }
      return null;
    });
    expect(slipped.state.fight).toBeNull();
    expect(slipped.state.hero.x).toBeGreaterThan(slipped.startX);
    expect(slipped.state.hero.x - slipped.startX).toBeLessThan(10);
  });
});

describe('crossing an edge', () => {
  it('enters the neighbour as a new visit, resets what was cleared and grows the seen list', () => {
    const start = { ...sagaAt('cross', { cx: 1, cy: 0 }, 0.5, 0.5), cleared: ['old'] };
    const { state, happenings } = perform(start, { kind: 'cross', edge: 'east' });
    expect(state.place.cell).toEqual({ cx: 2, cy: 0 });
    expect(state.visits['2,0']).toBe(1);
    expect(state.seen).toEqual(['1,0', '2,0']);
    expect(state.cleared).not.toContain('old');
    expect(happenings.some((h) => h.kind === 'entered')).toBe(true);
    expect(hoursOf(state)).toBeGreaterThan(hoursOf(start));
  });

  it('counts a return as another visit, with its own scene', () => {
    const there = perform(sagaAt('return', { cx: 1, cy: 0 }), {
      kind: 'cross',
      edge: 'east',
    }).state;
    const back = clearPending(finishFight(there));
    const home = perform(back, { kind: 'cross', edge: 'west' }).state;
    expect(home.place.cell).toEqual({ cx: 1, cy: 0 });
    expect(home.visits['1,0']).toBe(2);
    expect(currentScene(home).creatures.map((c) => c.id)).toEqual(
      sceneContents('return', { cx: 1, cy: 0 }, 2).creatures.map((c) => c.id),
    );
  });

  it('crosses past the old slice edge: every ring is open', () => {
    const start = sagaAt('open', { cx: 15, cy: 0 });
    const outcome = perform(start, { kind: 'cross', edge: 'east' });
    expect(refused(outcome)).toBe(false);
    expect(outcome.state.place.cell).toEqual({ cx: 16, cy: 0 });
  });
});

describe('journeys', () => {
  const FAR: Cell = { cx: 6, cy: 0 };

  function seenJourney(seed: string): SagaState {
    const base = sagaAt(seed, { cx: 1, cy: 0 });
    return { ...base, seen: [...base.seen, cellKey(FAR)] };
  }

  it('goes to unseen places too, and they are seen afterwards', () => {
    const outcome = perform(sagaAt('journey', { cx: 1, cy: 0 }), { kind: 'journey', to: FAR });
    expect(refused(outcome)).toBe(false);
    expect(outcome.state.seen).toContain(cellKey(outcome.state.place.cell));
  });

  it('refuses a journey to where the hero already is', () => {
    const start = sagaAt('journey', { cx: 1, cy: 0 });
    expect(refused(perform(start, { kind: 'journey', to: { cx: 1, cy: 0 } }))).toBe(true);
  });

  it('is sometimes cut short by a wandering creature and sometimes arrives', () => {
    let arrived = 0;
    let interrupted = 0;
    for (let n = 0; n < 40; n++) {
      const { state, happenings } = perform(seenJourney(`road-${n}`), {
        kind: 'journey',
        to: FAR,
      });
      const trip = happenings.find((h) => h.kind === 'journeyed');
      if (trip?.kind === 'journeyed' && trip.interrupted) {
        interrupted++;
      } else {
        arrived++;
        expect(state.place.cell).toEqual(FAR);
      }
    }
    expect(arrived).toBeGreaterThan(0);
    expect(interrupted).toBeGreaterThan(0);
  });
});

describe('resting and seeking', () => {
  it('restores energy and mana and takes the rest hours', () => {
    const weary = sagaAt('rest', THRONE, 0.5, 0.5, { energy: 100, mana: 0 });
    const { state } = perform(weary, { kind: 'rest' });
    expect(state.hero.energy).toBeGreaterThan(100);
    expect(state.hero.mana).toBeGreaterThan(0);
    expect(hoursOf(state) - hoursOf(weary)).toBeCloseTo(REST_HOURS);
  });

  it('refuses to seek a fight on the Throne Hill', () => {
    const outcome = perform(sagaAt('hill', THRONE), { kind: 'seek-fight' });
    expect(refused(outcome)).toBe(true);
    expect(outcome.state.fight).toBeNull();
    expect(outcome.state.stats.fights).toBe(0);
  });

  it('starts a fight anywhere else', () => {
    const { state } = perform(sagaAt('seek', { cx: 2, cy: 1 }), { kind: 'seek-fight' });
    expect(state.fight).not.toBeNull();
    expect(state.stats.fights).toBe(1);
    expect(state.hero.shadow).toBeGreaterThan(2);
  });

  it('refuses explore actions during a fight and cards outside one', () => {
    const fighting = perform(sagaAt('refuse', { cx: 2, cy: 1 }), { kind: 'seek-fight' }).state;
    expect(refused(perform(fighting, { kind: 'rest' }))).toBe(true);
    expect(refused(perform(sagaAt('refuse', THRONE), strike()))).toBe(true);
  });
});

describe('the trading post', () => {
  const POST: Cell = { cx: 2, cy: 2 };

  it('opens a dialog, trades, refreshes it and closes on leave', () => {
    const rich = sagaAt('post', POST, 0.5, 0.5, { gold: 5000, gems: 4 });
    const opened = perform(rich, { kind: 'visit', landmark: 'trading-post' }).state;
    expect(opened.pending?.kind).toBe('trading-post');

    const buyId = opened.pending!.options.find((o) => o.id.startsWith('buy:') && o.available)!.id;
    const bought = perform(opened, { kind: 'choose', option: buyId });
    expect(bought.happenings.some((h) => h.kind === 'traded')).toBe(true);
    expect(bought.state.hero.gold).toBeLessThan(5000);
    expect(bought.state.pending?.kind).toBe('trading-post');

    const sold = perform(bought.state, { kind: 'choose', option: 'sell:gems', amount: 2 });
    expect(sold.state.hero.gems).toBe(2);
    expect(sold.state.pending?.options.find((o) => o.id === 'sell:gems')?.available).toBe(true);

    const left = perform(sold.state, { kind: 'leave' }).state;
    expect(left.pending).toBeNull();
  });

  it('turns away an item the trader does not deal in', () => {
    const opened = perform(sagaAt('post', POST), { kind: 'visit', landmark: 'trading-post' }).state;
    const outcome = perform(opened, { kind: 'choose', option: 'bogus' });
    expect(refused(outcome)).toBe(true);
    expect(outcome.state.pending).not.toBeNull();
  });

  it('shows level-ups as happenings and writes them to the log', () => {
    const green = sagaAt('levels', POST, 0.5, 0.5, { level: 0, experience: 5000, gems: 1 });
    const opened = perform(green, { kind: 'visit', landmark: 'trading-post' }).state;
    const { state, happenings } = perform(opened, { kind: 'choose', option: 'sell:gems' });
    expect(happenings).toContainEqual({ kind: 'level-up', level: 2 });
    expect(state.hero.level).toBe(2);
    expect(state.log.some((entry) => entry.text.includes('level 2'))).toBe(true);
  });
});

describe('the overturned cart', () => {
  const found = findScene((s) => s.landmarks.some((l) => l.kind === 'cart'));

  function atCart(): SagaState {
    return sagaAt(found.seed, found.cell, 0.5, 0.5, { gold: 100, shadow: 2 });
  }

  it('opens a moral choice, and helping counts as helped', () => {
    const opened = perform(atCart(), { kind: 'visit', landmark: 'cart' }).state;
    expect(opened.pending).toMatchObject({ kind: 'choice', id: 'cart' });
    const { state } = perform(opened, { kind: 'choose', option: 'help' });
    expect(state.stats.helped).toBe(1);
    expect(state.pending).toBeNull();
    expect(state.hero.shadow).toBe(2);
  });

  it('taking pays gold and deepens the Shadow', () => {
    const opened = perform(atCart(), { kind: 'visit', landmark: 'cart' }).state;
    const { state } = perform(opened, { kind: 'choose', option: 'take' });
    expect(state.hero.gold).toBeGreaterThan(100);
    expect(state.hero.shadow).toBeGreaterThan(2);
    expect(state.stats.helped).toBe(0);
  });

  it('cannot be visited again in the same visit', () => {
    const opened = perform(atCart(), { kind: 'visit', landmark: 'cart' }).state;
    const after = perform(opened, { kind: 'choose', option: 'help' }).state;
    expect(refused(perform(after, { kind: 'visit', landmark: 'cart' }))).toBe(true);
  });
});

describe('treasure questions', () => {
  it('become a pending dialog that the answer resolves', () => {
    const offered = searchSeeds((seed) => {
      let state = perform(sagaAt(seed, { cx: 3, cy: 0 }), { kind: 'seek-fight' }).state;
      for (let i = 0; i < 60 && state.fight && !state.ended; i++) {
        if (state.pending) return state;
        state = perform(
          state,
          state.fight.wits ? { kind: 'wits-answer', option: 0 } : strike(),
        ).state;
      }
      return null;
    }, 200);
    expect(offered.pending?.kind).toBe('choice');
    expect(offered.pending?.id.startsWith('treasure:')).toBe(true);
    expect(offered.fight?.treasureOffer).not.toBeNull();

    const options = offered.pending!.options.map((o) => o.id);
    const answered = perform(offered, { kind: 'choose', option: options[0]! }).state;
    expect(answered.pending?.id).not.toBe(offered.pending?.id);
    const finished = finishFight(answered);
    expect(finished.fight).toBeNull();
  });
});

describe('falling', () => {
  const frail = { energy: 1, maxEnergy: 1, shield: 0, strength: 1, might: 1, sword: 0, level: 0 };

  /** Plays a frail hero through fights until the saga ends, or a spent life brings it back up. */
  function fallenOn(seed: string, overrides: Partial<SagaState['hero']>) {
    const start = sagaAt(seed, { cx: 4, cy: 0 }, 0.5, 0.5, { ...frail, ...overrides });
    let { state } = perform(start, { kind: 'seek-fight' });
    let fell = 0;
    for (let i = 0; i < 30 && state.fight && !state.ended; i++) {
      if (state.pending) {
        state = clearPending(state);
        continue;
      }
      const outcome = perform(
        state,
        state.fight.wits ? { kind: 'wits-answer', option: 0 } : strike(),
      );
      fell += outcome.happenings.filter((h) => h.kind === 'fell').length;
      state = outcome.state;
    }
    return state.ended || state.hero.lives < (overrides.lives ?? 0) ? { state, fell } : null;
  }

  it('ends the saga, says so once, and refuses everything afterwards', () => {
    const seed = searchSeeds((candidate) => (fallenOn(candidate, {}) ? candidate : null));
    const { state: dead, fell } = fallenOn(seed, {})!;
    expect(dead.ended).toMatchObject({ day: dead.clock.day });
    expect(dead.ended!.cause.length).toBeGreaterThan(0);
    expect(fell).toBe(1);
    const actions: Action[] = [
      { kind: 'rest' },
      { kind: 'walk', u: 0.3, v: 0.3 },
      { kind: 'cross', edge: 'east' },
      { kind: 'seek-fight' },
      strike(),
      { kind: 'leave' },
    ];
    for (const action of actions) {
      const outcome = perform(dead, action);
      expect(refused(outcome)).toBe(true);
      expect(outcome.state).toEqual(dead);
    }
  });

  it('spends a life instead when the hero has one', () => {
    const seed = searchSeeds((candidate) => (fallenOn(candidate, {}) ? candidate : null));
    const { state: risen, fell } = fallenOn(seed, { lives: 1 })!;
    expect(risen.ended).toBeNull();
    expect(risen.hero.lives).toBe(0);
    expect(risen.hero.energy).toBeGreaterThan(0);
    expect(fell).toBe(0);
  });
});

describe('the log', () => {
  it('keeps only the newest 60 lines', () => {
    let state = sagaAt('log', THRONE);
    for (let i = 0; i < 90; i++) state = perform(state, { kind: 'rest' }).state;
    expect(state.log).toHaveLength(60);
  });
});
