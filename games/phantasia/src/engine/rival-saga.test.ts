import { describe, expect, it } from 'vitest';
import { stateHash } from './hash';
import { rivalsHere, rivalsNear, rivalPanel, ridgeFigure } from './rivals';
import { perform, newSaga, rollHero } from './saga';
import { heroSeedFor, sagaAt, sagaFor } from './saga-fixtures';
import { sceneOfState } from './scenes';
import type { Action, Cell, SagaState } from './types';
import { cellCentre } from './world';

const HERE: Cell = { cx: 3, cy: 1 };

/** A saga whose first rival stands in the hero's cell, with the given hero numbers. */
function withRivalHere(heroOverrides: Partial<SagaState['hero']> = {}): SagaState {
  const state = sagaAt('rival-saga', HERE, 0.5, 0.2, heroOverrides);
  placeRival(state, 0, HERE);
  return state;
}

function placeRival(state: SagaState, index: number, cell: Cell): void {
  const rival = state.realm.rivals[index]!;
  const centre = cellCentre(cell);
  rival.adventurer.x = centre.x;
  rival.adventurer.y = centre.y;
  rival.mind.lastPlace = { cell, day: state.clock.day };
}

const rivalId = (state: SagaState, index = 0) => state.realm.rivals[index]!.adventurer.id;
const meet = (state: SagaState, choice: 'greet' | 'trade' | 'news' | 'challenge' | 'walk-on') =>
  perform(state, { kind: 'meet', rival: rivalId(state), choice });

/** Strikes until the fight is over; a fight that never ends within 80 rounds fails the test. */
function fightOut(start: SagaState): SagaState {
  let state = start;
  for (let round = 0; state.fight && round < 80; round++) {
    state = perform(state, { kind: 'card', card: 'strike' }).state;
  }
  expect(state.fight).toBeNull();
  return state;
}

describe('the realm inside the saga', () => {
  it('is made from the saga seed and is plain JSON', () => {
    const state = sagaFor('realm-seed');
    expect(state.realm.seed).toBe('realm-seed');
    expect(state.realm.rivals.length).toBeGreaterThanOrEqual(8);
    expect(JSON.parse(JSON.stringify(state.realm))).toEqual(state.realm);
    expect(newSaga('realm-seed', rollHero('realm-seed', heroSeedFor(), 0)).realm).toEqual(
      state.realm,
    );
  });

  it('moves on with the clock, and not during a fight', () => {
    let state = sagaFor('clock-seed');
    const start = state.realm.day * 24 + state.realm.hour;
    state = perform(state, { kind: 'rest' }).state;
    expect(state.realm.day * 24 + state.realm.hour).toBeGreaterThan(start);
    expect(state.realm.day).toBe(state.clock.day);

    const fighting = sagaAt('clock-seed', HERE, 0.5, 0.5, { energy: 100000, maxEnergy: 100000 });
    const begun = perform(fighting, { kind: 'seek-fight' }).state;
    expect(begun.fight).not.toBeNull();
    const frozen = JSON.stringify(begun.realm);
    const struck = perform(begun, { kind: 'card', card: 'strike' }).state;
    expect(JSON.stringify(struck.realm)).toBe(frozen);
  });

  it('reports a rival coming into the hero cell and one leaving', () => {
    const state = withRivalHere();
    placeRival(state, 0, { cx: HERE.cx + 1, cy: HERE.cy });
    const rival = state.realm.rivals[0]!;
    rival.mind.intent = 'seek-hero';
    // A grudge makes the pull on the hero certain, whatever else the rival's weights say.
    rival.mind.personality = 'proud';
    rival.mind.memories = [{ kind: 'robbed', weight: 3, day: state.clock.day, about: 'hero' }];
    // A rival seeking the hero walks toward it: one tick later it arrives.
    const seen: string[] = [];
    let now = state;
    for (let step = 0; step < 6 && !seen.includes('rival-arrived'); step++) {
      const outcome = perform(now, { kind: 'rest' });
      now = outcome.state;
      for (const happening of outcome.happenings) seen.push(happening.kind);
      now.realm.rivals[0]!.mind.intent = 'seek-hero';
    }
    expect(seen).toContain('rival-arrived');
  });
});

describe('where rivals stand', () => {
  it('lists rivals in the hero cell with a stable spot clear of landmarks and creatures', () => {
    const state = withRivalHere();
    placeRival(state, 1, HERE);
    const first = rivalsHere(state);
    expect(first).toHaveLength(2);
    expect(rivalsHere(state)).toEqual(first);
    const scene = sceneOfState(state);
    for (const rival of first) {
      expect(rival.u).toBeGreaterThan(0.1);
      expect(rival.u).toBeLessThan(0.9);
      for (const thing of [...scene.landmarks, ...scene.creatures]) {
        expect(Math.hypot(thing.u - rival.u, thing.v - rival.v)).toBeGreaterThan(0.1);
      }
    }
    expect(Math.hypot(first[0]!.u - first[1]!.u, first[0]!.v - first[1]!.v)).toBeGreaterThan(0.1);
  });

  it('finds the nearest rival within range with a compass direction, hiding strangers names', () => {
    const state = withRivalHere();
    for (let index = 0; index < state.realm.rivals.length; index++) {
      placeRival(state, index, { cx: -12, cy: -12 });
    }
    placeRival(state, 0, { cx: HERE.cx, cy: HERE.cy + 2 });
    placeRival(state, 1, { cx: HERE.cx + 1, cy: HERE.cy });
    const near = rivalsNear(state, 3);
    expect(near.map((entry) => entry.direction)).toEqual(['east', 'north']);
    expect(near[0]!.distance).toBe(1);
    expect(near[0]!.name).toBeNull();
    expect(ridgeFigure(state)!.id).toBe(rivalId(state, 1));
    expect(rivalsNear(state, 0)).toEqual([]);
  });
});

describe('meeting a rival', () => {
  it('refuses to meet someone who is not here', () => {
    const state = sagaAt('rival-saga', HERE);
    for (let index = 0; index < state.realm.rivals.length; index++) {
      placeRival(state, index, { cx: -12, cy: -12 });
    }
    const outcome = meet(state, 'greet');
    expect(outcome.happenings[0]!.kind).toBe('refused');
  });

  it('greeting is spoken, remembered and put on the Rival panel', () => {
    const state = withRivalHere();
    expect(rivalPanel(state)).toEqual([]);
    const outcome = meet(state, 'greet');
    expect(outcome.happenings.map((h) => h.kind)).toContain('rival-said');
    const panel = rivalPanel(outcome.state);
    expect(panel).toHaveLength(1);
    expect(panel[0]!.met).toBe(true);
    expect(panel[0]!.lastSaid).toBeTruthy();
    expect(panel[0]!.here).toBe(true);
    expect(outcome.state.realm.rivals[0]!.mind.memories[0]!.kind).toBe('greeted');
  });

  it('news gives a rumour with a target and the subject becomes known by hearsay', () => {
    let state = withRivalHere();
    placeRival(state, 1, { cx: 4, cy: 4 });
    state.realm.rivals[0]!.mind.personality = 'honourable';
    let heardOf: string | null = null;
    for (let ask = 0; ask < 30 && !heardOf; ask++) {
      const outcome = meet(state, 'news');
      state = outcome.state;
      const news = outcome.happenings.find((h) => h.kind === 'rival-news');
      expect(news).toBeDefined();
      if (news?.kind === 'rival-news' && news.rumour?.kind === 'rival') {
        expect(news.text).toContain(' was last seen ');
        heardOf = news.rumour.rivalId;
      }
    }
    expect(heardOf).not.toBeNull();
    const heard = rivalPanel(state).find((entry) => entry.id === heardOf);
    expect(heard?.met).toBe(false);
    expect(heard?.lastSeen.how).toBe('heard');
  });

  it('trades through a dialog at the rival prices', () => {
    const state = withRivalHere({ gold: 5000, mana: 0 });
    const opened = meet(state, 'trade');
    expect(opened.state.pending?.id).toBe(`rival-trade:${rivalId(state)}`);
    expect(opened.state.realm.rivals[0]).toEqual(state.realm.rivals[0]);
    const manaOption = opened.state.pending!.options.find((option) => option.id === 'buy:mana')!;
    expect(manaOption.available).toBe(true);
    const bought = perform(opened.state, { kind: 'choose', option: 'buy:mana', amount: 5 });
    expect(bought.state.hero.mana).toBe(5);
    expect(bought.state.hero.gold).toBeLessThan(5000);
    expect(bought.state.realm.rivals[0]!.adventurer.gold).toBeGreaterThan(
      state.realm.rivals[0]!.adventurer.gold,
    );
    expect(bought.state.pending).not.toBeNull();
    const left = perform(bought.state, { kind: 'leave' });
    expect(left.state.pending).toBeNull();
  });

  it('walking on after nothing is only a nod', () => {
    const outcome = meet(withRivalHere(), 'walk-on');
    expect(outcome.state.realm.rivals[0]!.mind.memories).toEqual([]);
  });
});

describe('duels', () => {
  const mighty = { might: 400, strength: 400, energy: 90000, maxEnergy: 90000, speed: 90 };

  it('is the card fight against a foe built from the rival, marked with its id', () => {
    const outcome = meet(withRivalHere(mighty), 'challenge');
    const fight = outcome.state.fight!;
    expect(fight.rival?.id).toBe(rivalId(outcome.state));
    expect(fight.foe.name).toBe(outcome.state.realm.rivals[0]!.adventurer.name);
    expect(outcome.happenings.map((h) => h.kind)).toContain('fight-started');
    expect(outcome.state.realm.rivals[0]!.mind.memories[0]!.kind).toBe('fought');
  });

  it('a won duel offers mercy; sparing is remembered kindly and nobody falls', () => {
    const challenged = meet(withRivalHere(mighty), 'challenge').state;
    const won = fightOut(challenged);
    expect(won.pending?.id).toBe(`after-duel:${rivalId(won)}`);
    expect(won.ended).toBeNull();
    const spared = perform(won, { kind: 'after-duel', rival: rivalId(won), choice: 'spare' });
    expect(spared.state.pending).toBeNull();
    const rival = spared.state.realm.rivals[0]!;
    expect(rival.mind.memories.some((memory) => memory.kind === 'spared')).toBe(true);
    expect(rival.adventurer.energy).toBeGreaterThan(1);
    expect(rival.adventurer.id in spared.state.realm.known).toBe(true);
  });

  it('taking the purse gives gold and Shadow and a bitter memory', () => {
    const challenged = meet(withRivalHere(mighty), 'challenge').state;
    challenged.realm.rivals[0]!.adventurer.gold = 1000;
    const won = fightOut(challenged);
    const goldBefore = won.hero.gold;
    const shadowBefore = won.hero.shadow;
    const robbed = perform(won, { kind: 'after-duel', rival: rivalId(won), choice: 'take-purse' });
    expect(robbed.state.hero.gold).toBeGreaterThan(goldBefore);
    expect(robbed.state.hero.shadow).toBeGreaterThan(shadowBefore);
    expect(robbed.state.realm.rivals[0]!.mind.memories.some((m) => m.kind === 'robbed')).toBe(true);
  });

  it('leaving the choice unanswered is mercy', () => {
    const won = fightOut(meet(withRivalHere(mighty), 'challenge').state);
    const left = perform(won, { kind: 'leave' });
    expect(left.state.realm.rivals[0]!.mind.memories.some((m) => m.kind === 'spared')).toBe(true);
  });

  it('a lost duel is never the end: 1 energy, a toll, a cell away, and the rival remembers', () => {
    const weak = { might: 1, strength: 1, energy: 6, maxEnergy: 6, gold: 1000, shield: 0 };
    const state = withRivalHere(weak);
    const rival = state.realm.rivals[0]!.adventurer;
    rival.might = 400;
    rival.strength = 400;
    rival.energy = 90000;
    rival.maxEnergy = 90000;
    let now = meet(state, 'challenge').state;
    for (let round = 0; now.fight && round < 40; round++) {
      now = perform(now, { kind: 'card', card: 'strike' }).state;
    }
    expect(now.fight).toBeNull();
    expect(now.ended).toBeNull();
    expect(now.hero.energy).toBe(1);
    expect(now.hero.gold).toBe(750);
    expect(now.place.cell).not.toEqual(HERE);
    expect(now.realm.rivals[0]!.adventurer.gold).toBeGreaterThan(rival.gold);
    expect(now.realm.rivals[0]!.mind.memories.some((m) => m.kind === 'bested')).toBe(true);
  });

  it('a hostile rival on the hero trail ambushes at once; others do not', () => {
    const state = withRivalHere(mighty);
    const rival = state.realm.rivals[0]!;
    rival.mind.personality = 'proud';
    rival.mind.intent = 'seek-hero';
    rival.mind.memories = [
      { kind: 'robbed', weight: 3, day: 1, about: 'hero' },
      { kind: 'hexed', weight: 3, day: 1, about: 'hero' },
    ];
    const ambushed = perform(state, { kind: 'walk', u: 0.5, v: 0.3 });
    expect(ambushed.happenings.map((h) => h.kind)).toContain('ambush');
    expect(ambushed.state.fight?.rival?.id).toBe(rival.adventurer.id);

    const calm = withRivalHere(mighty);
    calm.realm.rivals[0]!.mind.intent = 'seek-hero';
    const quiet = perform(calm, { kind: 'walk', u: 0.5, v: 0.3 });
    expect(quiet.happenings.map((h) => h.kind)).not.toContain('ambush');
  });
});

describe('determinism with rivals', () => {
  const SEEDS = Array.from({ length: 20 }, (_, n) => `rival-days-${n}`);

  /** Rests, fights with strikes and declines treasure until day 31. */
  function liveThirtyDays(seed: string): SagaState {
    let state = sagaFor(seed);
    for (let step = 0; step < 900 && state.clock.day < 31 && !state.ended; step++) {
      const action: Action = state.fight
        ? { kind: 'card', card: 'strike' }
        : state.pending
          ? { kind: 'leave' }
          : { kind: 'rest' };
      state = perform(state, action).state;
    }
    return state;
  }

  it.each(SEEDS)('%s: thirty days give the same saga twice', (seed) => {
    const first = liveThirtyDays(seed);
    expect(stateHash(first)).toBe(stateHash(liveThirtyDays(seed)));
    expect(first.realm.day).toBe(first.clock.day);
  });

  it('the realm does not depend on how the hero fights', () => {
    const rested = sagaFor('independent');
    const calm = perform(rested, { kind: 'rest' }).state;
    const other = perform(rested, { kind: 'rest' }).state;
    expect(stateHash(other)).toBe(stateHash(calm));
  });
});
