import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { ORIGINAL } from '../data/original-constants';
import { MONSTER_STATS } from '../data/monster-stats';
import { characterView, shadowView } from './character';
import { cardInfo, playCard, startFight } from './combat';
import { testHero as fightHero } from './combat-fixtures';
import { hoursPerCell } from './clock';
import { resolveChoice, rollEvent, wispPrice } from './events';
import { MIN_LEG_UNITS } from './pace';
import { CLOAKED_REST_MANA_SHARE, journeyRisk, perform } from './saga';
import { act, clearPending, findScene, refused, sagaAt, strikeUntilDone } from './saga-fixtures';
import { sceneContents } from './scenes';
import { interruptChance, journeyPlan, legUnits } from './travel';
import type { Cell, Happening, SagaState } from './types';
import { hermitCell, hermitCells, isBeyond, pinBeyond, pointIn, ringOf, RINGS } from './world';

const kinds = (happenings: Happening[], kind: Happening['kind']) =>
  happenings.filter((happening) => happening.kind === kind);

describe('far travel', () => {
  it('cuts a journey into legs of the hero move, never shorter than a cell', () => {
    expect(legUnits(0)).toBe(MIN_LEG_UNITS);
    expect(legUnits(10)).toBe(MIN_LEG_UNITS);
    expect(legUnits(100)).toBe(151);
    const plan = journeyPlan({ x: 0, y: 0 }, 0, { cx: 10, cy: 0 });
    expect(plan.legs).toBe(Math.ceil(plan.distance / 50));
    expect(plan.hours).toBeCloseTo(plan.legs * hoursPerCell(0));
  });

  it('shows the interruption chance as 1 - 0.8^min(legs, 5)', () => {
    expect(interruptChance(1)).toBeCloseTo(0.2);
    expect(interruptChance(2)).toBeCloseTo(0.36);
    expect(interruptChance(5)).toBeCloseTo(1 - 0.8 ** 5);
    expect(interruptChance(500)).toBeCloseTo(1 - 0.8 ** 5);
  });

  it('exposes the plan to the map, and a held cloak removes the risk', () => {
    const state = sagaAt('risk', { cx: 1, cy: 0 });
    const risk = journeyRisk(state, { cx: 9, cy: 0 });
    expect(risk.legs).toBeGreaterThan(1);
    expect(risk.interruptChance).toBeGreaterThan(0);
    const cloaked = { ...state, hero: { ...state.hero, cloaked: true } };
    expect(journeyRisk(cloaked, { cx: 9, cy: 0 }).interruptChance).toBe(0);
  });

  it('stops at most once and about as often as the shown chance says', () => {
    const goal: Cell = { cx: 9, cy: 0 };
    let stopped = 0;
    const runs = 300;
    for (let n = 0; n < runs; n++) {
      const start = sagaAt(`trip-${n}`, { cx: 1, cy: 0 }, 0.5, 0.5, { level: 0 });
      const chance = journeyRisk(start, goal).interruptChance;
      const { happenings, state } = perform(start, { kind: 'journey', to: goal });
      const trips = kinds(happenings, 'journeyed');
      expect(trips).toHaveLength(1);
      const trip = trips[0]!;
      if (trip.kind !== 'journeyed') continue;
      if (trip.interrupted) {
        stopped++;
        expect(trip.legs).toBeLessThanOrEqual(journeyRisk(start, goal).legs);
      } else {
        expect(state.place.cell).toEqual(goal);
      }
      expect(chance).toBeCloseTo(1 - 0.8 ** 5);
    }
    expect(stopped / runs).toBeGreaterThan(0.55);
    expect(stopped / runs).toBeLessThan(0.78);
  });

  it('crosses a whole ring in a handful of legs for a high-level hero', () => {
    const start = sagaAt('long', { cx: 0, cy: 1 }, 0.5, 0.5, { level: 1000 });
    const goal: Cell = { cx: 22010, cy: 40 };
    const plan = journeyRisk(start, goal);
    expect(plan.legs).toBeLessThan(800);
    const { state, happenings } = perform(start, { kind: 'journey', to: goal });
    expect(refused({ state, happenings })).toBe(false);
    expect(state.hero.x).toBeGreaterThan(0);
  });

  it('refuses a journey to the cell the hero stands in', () => {
    const start = sagaAt('here', { cx: 1, cy: 0 });
    expect(refused(act(start, { kind: 'journey', to: { cx: 1, cy: 0 } }))).toBe(true);
  });
});

describe('past the point of no return', () => {
  const D = ORIGINAL.beyondDistance;

  it('knows where Beyond begins', () => {
    expect(isBeyond(D - 1, 0)).toBe(false);
    expect(isBeyond(0, -D)).toBe(true);
    expect(ringOf(D, 5)).toBe('beyond');
    expect(ringOf(D - 10, D - 10)).toBe('last-mile');
  });

  it('pins a normal move that would bring both coordinates under the line', () => {
    const from = { x: D + 20, y: 100 };
    expect(pinBeyond(from, { x: D - 30, y: 130 })).toEqual({ x: D + 20, y: 130 });
    expect(pinBeyond(from, { x: D + 5, y: 130 })).toEqual({ x: D + 5, y: 130 });
    expect(pinBeyond({ x: 10, y: 10 }, { x: 20, y: 20 })).toEqual({ x: 20, y: 20 });
  });

  it('turns a crossing back when it would go nowhere, but lets the hero walk along the rim', () => {
    const cell: Cell = { cx: 22000, cy: 0 };
    const start = sagaAt('rim', cell, 0.9, 0.5);
    expect(isBeyond(start.hero.x, start.hero.y)).toBe(true);
    expect(refused(act(start, { kind: 'cross', edge: 'west' }))).toBe(true);
    const inner = sagaAt('rim', { cx: 22001, cy: 0 }, 0.5, 0.5);
    const back = act(inner, { kind: 'cross', edge: 'west' });
    expect(back.state.place.cell).toEqual({ cx: 22000, cy: 0 });
    const turned = act(sagaAt('rim', cell, 0.9, 0.5), { kind: 'cross', edge: 'north' });
    expect(refused(turned)).toBe(false);
    expect(isBeyond(turned.state.hero.x, turned.state.hero.y)).toBe(true);
    const wall = act(sagaAt('rim', { cx: 22000, cy: 0 }, 0.9, 0.5), {
      kind: 'cross',
      edge: 'west',
    });
    expect(wall.state.place.cell.cx).toBeGreaterThanOrEqual(22000);
    expect(isBeyond(wall.state.hero.x, wall.state.hero.y)).toBe(true);
  });

  it('lets a transporter ignore the mist', () => {
    const start = { ...sagaAt('mist', { cx: 22001, cy: 0 }), transporter: true };
    const out = act(start, { kind: 'teleport', x: 0, y: 0 });
    expect(refused(out)).toBe(false);
    expect(Math.hypot(out.state.hero.x, out.state.hero.y)).toBeLessThan(100);
    expect(out.state.transporter).toBe(false);
  });
});

describe('the cloak', () => {
  const cloaked = (seed: string, cell: Cell = { cx: 1, cy: 0 }, extra = {}): SagaState =>
    act(sagaAt(seed, cell, 0.5, 0.5, { level: 20, magicLevel: 80, mana: 500, ...extra }), {
      kind: 'cloak',
      on: true,
    }).state;

  it('costs 35 mana and the original level and magic to raise', () => {
    const raised = act(sagaAt('c1', { cx: 1, cy: 0 }), { kind: 'cloak', on: true });
    expect(raised.state.hero.cloaked).toBe(true);
    expect(raised.state.hero.mana).toBe(500 - ORIGINAL.cloak.mana);
    expect(kinds(raised.happenings, 'cloak')).toHaveLength(1);
    const weak = sagaAt('c1', { cx: 1, cy: 0 }, 0.5, 0.5, { level: 3 });
    expect(refused(act(weak, { kind: 'cloak', on: true }))).toBe(true);
    const dry = sagaAt('c1', { cx: 1, cy: 0 }, 0.5, 0.5, { mana: 10 });
    expect(refused(act(dry, { kind: 'cloak', on: true }))).toBe(true);
  });

  it('takes 3 mana at the end of every move and drops when mana runs thin', () => {
    const state = cloaked('c2');
    const walked = act(state, { kind: 'walk', u: 0.3, v: 0.3 }).state;
    expect(walked.hero.mana).toBe(state.hero.mana - 3);
    const thin = { ...walked, hero: { ...walked.hero, mana: 3 } };
    const dropped = act(thin, { kind: 'walk', u: 0.4, v: 0.4 });
    expect(dropped.state.hero.cloaked).toBe(false);
    expect(kinds(dropped.happenings, 'cloak')).toHaveLength(1);
  });

  it('passes creatures by, skips trading posts and the Grail, and mends half the mana at rest', () => {
    const found = findScene((scene) => scene.creatures.length > 0 && scene.circle <= 2);
    const creature = found.scene.creatures[0]!;
    const hidden = cloaked(found.seed, found.cell);
    const start = act(hidden, { kind: 'walk', u: 0.02, v: 0.02 }).state;
    const passed = act(start, { kind: 'walk', u: creature.u, v: creature.v });
    expect(passed.state.fight).toBeNull();
    expect(passed.state.place.u).toBeCloseTo(creature.u);

    const post = cloaked('post', { cx: 2, cy: 2 });
    expect(refused(act(post, { kind: 'visit', landmark: 'trading-post' }))).toBe(true);
    expect(refused(act(post, { kind: 'touch-grail' }))).toBe(true);

    const tired = { ...hidden, hero: { ...hidden.hero, energy: 10, mana: 100 } };
    const rested = act(tired, { kind: 'rest' }).state;
    expect(rested.hero.energy).toBeGreaterThan(10);
    const open = act({ ...tired, hero: { ...tired.hero, cloaked: false } }, { kind: 'rest' }).state;
    const openGain = open.hero.mana - tired.hero.mana;
    expect(openGain).toBeGreaterThan(10);
    // Half the open rest's mana, less the cloak's upkeep for the move.
    expect(rested.hero.mana).toBeCloseTo(tired.hero.mana + openGain * CLOAKED_REST_MANA_SHARE - 3, -0.5);
  });

  it('drops when the hero goes looking for a fight, and can be dropped at will', () => {
    const seeking = act(cloaked('c4', { cx: 2, cy: 1 }), { kind: 'seek-fight' });
    expect(seeking.state.hero.cloaked).toBe(false);
    expect(seeking.state.fight).not.toBeNull();
    const dropped = act(cloaked('c5'), { kind: 'cloak', on: false });
    expect(dropped.state.hero.cloaked).toBe(false);
    expect(refused(act(dropped.state, { kind: 'cloak', on: false }))).toBe(true);
  });

  it('is never stopped on a journey', () => {
    for (let n = 0; n < 30; n++) {
      const hidden = cloaked(`c6-${n}`, { cx: 1, cy: 0 }, { mana: 5000 });
      expect(hidden.hero.cloaked).toBe(true);
      const out = act(hidden, { kind: 'journey', to: { cx: 9, cy: 0 } });
      const trip = kinds(out.happenings, 'journeyed')[0];
      expect(trip?.kind === 'journeyed' && trip.interrupted).toBe(false);
      expect(out.state.fight).toBeNull();
    }
  });
});

describe('the teleport', () => {
  it('costs (distance / 75 + 1) * 20 mana and needs level 12 and magic 40', () => {
    const start = sagaAt('t1', { cx: 1, cy: 0 });
    const out = act(start, { kind: 'teleport', x: 750, y: 0 });
    const distance = Math.hypot(750 - start.hero.x, start.hero.y);
    const cost = Math.ceil((distance / 75 + 1) * 20);
    expect(refused(out)).toBe(false);
    expect(out.state.hero.mana).toBe(start.hero.mana - cost);
    expect(out.state.hero.x).toBeCloseTo(750, -1);
    const low = sagaAt('t1', { cx: 1, cy: 0 }, 0.5, 0.5, { level: 11 });
    expect(refused(act(low, { kind: 'teleport', x: 750, y: 0 }))).toBe(true);
  });

  it('limits range to (level + magic) * 20 except on the Throne Hill, and needs the mana', () => {
    const start = sagaAt('t2', { cx: 1, cy: 0 }, 0.5, 0.5, { mana: 1e9 });
    const reach = (20 + 80) * 20;
    expect(refused(act(start, { kind: 'teleport', x: reach + 300, y: 0 }))).toBe(true);
    const throne = sagaAt('t2', { cx: 0, cy: 0 }, 0.5, 0.5, { mana: 1e9 });
    expect(refused(act(throne, { kind: 'teleport', x: reach + 300, y: 0 }))).toBe(false);
    const dry = sagaAt('t2', { cx: 1, cy: 0 }, 0.5, 0.5, { mana: 20 });
    expect(refused(act(dry, { kind: 'teleport', x: 1500, y: 0 }))).toBe(true);
  });

  it('is free with a transporter, from a level 0 hero, and uses it up', () => {
    const start = {
      ...sagaAt('t3', { cx: 1, cy: 0 }, 0.5, 0.5, { level: 0, magicLevel: 1, mana: 0 }),
      transporter: true,
    };
    const out = act(start, { kind: 'teleport', x: 50000, y: -20000 });
    expect(refused(out)).toBe(false);
    expect(out.state.hero.mana).toBe(0);
    expect(out.state.transporter).toBe(false);
    expect(refused(act(out.state, { kind: 'teleport', x: 0, y: 0 }))).toBe(true);
  });
});

describe("the hermit's hut", () => {
  it('puts one hut in each ring, in its own ring, away from posts and the throne', () => {
    for (const seed of ['huts-a', 'huts-b', 'huts-c']) {
      const huts = hermitCells(seed);
      expect(huts).toHaveLength(RINGS.length);
      for (const { ring, cell } of huts) {
        const centre = pointIn(cell, 0.5, 0.5);
        expect(ringOf(centre.x, centre.y)).toBe(ring);
        expect(cell.cx === 0 && cell.cy === 0).toBe(false);
        const scene = sceneContents(seed, cell, 1);
        expect(scene.landmarks.some((l) => l.kind === 'hermit-hut')).toBe(true);
      }
      expect(hermitCell(seed, 'heartland')).toEqual(hermitCell(seed, 'heartland'));
    }
  });

  const hutSaga = (extra = {}): SagaState => {
    const cell = hermitCell('hut', 'heartland');
    return sagaAt('hut', cell, 0.5, 0.5, extra);
  };

  it('gives mana and a shield, or cures venom, and receives once a day', () => {
    const first = act(hutSaga({ shadow: 0, mana: 100, shield: 3 }), {
      kind: 'visit',
      landmark: 'hermit-hut',
    });
    expect(first.state.hero.mana).toBeGreaterThanOrEqual(150);
    expect(first.state.hero.shield).toBe(5);
    const again = act(first.state, { kind: 'visit', landmark: 'hermit-hut' });
    expect(refused(again)).toBe(true);
    const nextDay = {
      ...first.state,
      clock: { ...first.state.clock, day: first.state.clock.day + 1 },
    };
    expect(refused(act(nextDay, { kind: 'visit', landmark: 'hermit-hut' }))).toBe(false);

    const sick = act(hutSaga({ shadow: 0, venom: 3, mana: 100 }), {
      kind: 'visit',
      landmark: 'hermit-hut',
    });
    expect(sick.state.hero.venom).toBe(0);
    expect(sick.state.hero.shield).toBe(20);
  });

  it('turns away a very dark Shadow, and still counts the day', () => {
    const dark = act(hutSaga({ shadow: 1e9, venom: 2 }), { kind: 'visit', landmark: 'hermit-hut' });
    expect(dark.state.hero.venom).toBe(2);
    expect(dark.state.hero.shield).toBe(20);
    expect(refused(act(dark.state, { kind: 'visit', landmark: 'hermit-hut' }))).toBe(true);
  });
});

describe('rings in a fight', () => {
  const ringHero = (kind: 'fading' | 'unfading' | 'bad' | 'spoiled', duration = 5) =>
    fightHero({
      ring: { kind, duration, inUse: false },
      energy: 1e6,
      maxEnergy: 1e6,
      level: 30,
    });
  const open = (hero: ReturnType<typeof fightHero>, monster = 20, circle = 3) => {
    for (let n = 0; ; n++) {
      const started = startFight(hero, monster, circle, createRng(`ring-${n}`));
      if (!started.fight.ended) return started.fight;
    }
  };
  const spellOf = (info: ReturnType<typeof cardInfo>) =>
    info.find((card) => card.card === 'spell')!.spells!.find((spell) => spell.id === 'ring');

  it('offers the ring in the Spell hand only when there is one to wear', () => {
    const fight = open(ringHero('fading'));
    expect(spellOf(cardInfo(fight, ringHero('fading')))?.available).toBe(true);
    const bare = fightHero();
    expect(spellOf(cardInfo(open(bare), bare))).toBeUndefined();
    const spoiled = ringHero('spoiled');
    expect(spellOf(cardInfo(open(spoiled), spoiled))?.available).toBe(false);
  });

  it('adds might to strikes, ticks a fading ring once per press and not an unfading one', () => {
    const hero = ringHero('fading', 5);
    const fight = open(hero);
    const before = cardInfo(fight, hero).find((c) => c.card === 'strike')!.damage!;
    const out = playCard(fight, hero, 'spell', { spell: 'ring' });
    expect(out.some((h) => h.kind === 'ring' && h.what === 'put-on')).toBe(true);
    expect(hero.ring).toEqual({ kind: 'fading', duration: 4, inUse: true });
    const after = cardInfo(fight, hero).find((c) => c.card === 'strike')!.damage!;
    expect(after.min).toBeGreaterThan(before.min + hero.might / 2);
    const again = playCard(fight, hero, 'spell', { spell: 'ring' });
    expect(again[0]).toMatchObject({ kind: 'refused' });
    expect(hero.ring.duration).toBe(4);

    const forever = ringHero('unfading', 0);
    playCard(open(forever), forever, 'spell', { spell: 'ring' });
    expect(forever.ring.duration).toBe(0);
  });

  it('keeps the hero at full energy every round, and the ring ends with the fight', () => {
    const hero = ringHero('unfading', 0);
    hero.maxEnergy = 400;
    hero.energy = 100;
    const fight = open(hero, 50, 8);
    playCard(fight, hero, 'spell', { spell: 'ring' });
    expect(hero.energy).toBeGreaterThanOrEqual(400);
    let guard = 0;
    while (!fight.ended && guard++ < 60) playCard(fight, hero, 'strike');
    expect(hero.ring.inUse).toBe(false);
  });

  it('saves a good ring in use from a fall once, and a crown goes with it', () => {
    const hero = ringHero('fading', 5);
    hero.maxEnergy = 120;
    hero.energy = 120;
    hero.shield = 0;
    hero.crowns = 2;
    const dread = MONSTER_STATS.findIndex((stats) => stats.special === 'dread');
    const fight = open(hero, dread, 3);
    playCard(fight, hero, 'spell', { spell: 'ring' });
    hero.energy = 1;
    fight.heroFirst = false;
    const out = playCard(fight, hero, 'strike');
    expect(out.some((h) => h.kind === 'ring' && h.what === 'saved')).toBe(true);
    expect(hero.ring.kind).toBe('none');
    expect(hero.crowns).toBe(1);
    expect(fight.ended).not.toBe('fell');
  });

  it('does not save the hero when the ring is not in use, or is bad', () => {
    const hero = ringHero('bad', 5);
    hero.maxEnergy = 100;
    const fight = open(hero, 99, 3);
    fight.order.queue = Array.from({ length: 8 }, () => [0.99, 0.01] as [number, number]);
    hero.energy = 1;
    hero.ring.inUse = true;
    playCard(fight, hero, 'slip');
    expect(['fell', 'slipped']).toContain(fight.ended);
  });
});

describe('rings across a saga', () => {
  it('turns a bad ring on its owner once it runs out, then drains and crumbles', () => {
    const start = sagaAt('hex', { cx: 1, cy: 0 }, 0.5, 0.5, {
      ring: { kind: 'bad', duration: 0, inUse: false },
    });
    const first = act(start, { kind: 'rest' });
    expect(first.state.hero.ring.kind).toBe('spoiled');
    expect(first.happenings.some((h) => h.kind === 'ring' && h.what === 'hexed')).toBe(true);
    let state = first.state;
    let crumbled = false;
    for (let step = 0; step < 60 && !crumbled && !state.fight; step++) {
      const out = act(clearPending(state), { kind: 'walk', u: 0.4 + (step % 2) * 0.1, v: 0.3 });
      state = out.state;
      expect(state.hero.energy).toBeGreaterThanOrEqual(1);
      crumbled = out.happenings.some((h) => h.kind === 'ring' && h.what === 'crumbled');
      if (state.fight) state = strikeUntilDone(state);
    }
    expect(state.hero.ring.kind === 'none' || state.fight !== null || crumbled).toBe(true);
  });

  it('says when a fading ring runs out', () => {
    const start = sagaAt('fade', { cx: 1, cy: 0 }, 0.5, 0.5, {
      ring: { kind: 'fading', duration: 0, inUse: false },
    });
    const out = act(start, { kind: 'rest' });
    expect(out.state.hero.ring.kind).toBe('none');
    expect(out.happenings.some((h) => h.kind === 'ring' && h.what === 'faded')).toBe(true);
  });
});

describe('the moral choices', () => {
  const inputs = (extra = {}) => ({
    hero: fightHero({ gold: 100, wisp: false, ...extra }),
    stats: sagaAt('m', { cx: 1, cy: 0 }).stats,
    circle: 3,
  });

  it('prices every help by time or gold and every take by Shadow', () => {
    const shrine = resolveChoice(inputs(), 'shrine-bowl', 'help', createRng('s'));
    expect(shrine.hero.gold).toBeLessThanOrEqual(100 - 10 + 15);
    expect(shrine.hero.gold).toBeGreaterThanOrEqual(90);
    expect(shrine.hours).toBe(1);
    const poor = resolveChoice(inputs({ gold: 3 }), 'shrine-bowl', 'help', createRng('s'));
    expect(poor.happenings[0]!.kind).toBe('refused');
    const bridge = resolveChoice(inputs(), 'broken-bridge', 'help', createRng('b'));
    expect(bridge.hours).toBe(3);
    expect(bridge.stats.helped).toBe(1);
  });

  it('gives an item for the pedlar and gold for the others when taking', () => {
    const pedlar = resolveChoice(inputs(), 'sleeping-pedlar', 'take', createRng('p'));
    expect(pedlar.hero.amulets).toBe(1);
    expect(pedlar.hero.gold).toBe(100);
    expect(pedlar.hero.shadow).toBeGreaterThan(2);
    const bridge = resolveChoice(inputs(), 'broken-bridge', 'take', createRng('b'));
    expect(bridge.hero.gold).toBeGreaterThan(100);
  });

  it('keeps the dialog open when the shrine coin is out of reach', () => {
    const rich = sagaAt('shrine', { cx: 1, cy: 0 }, 0.5, 0.5, { gold: 3 });
    const { pending } = rollEventPending('shrine-bowl', rich);
    const open = { ...rich, pending };
    const out = act(open, { kind: 'choose', option: 'help' });
    expect(refused(out)).toBe(true);
    expect(out.state.pending?.id).toBe('shrine-bowl');
  });

  it("frees the Wisp from the lantern-seller's jar for gold, and leaves it on a walk-on", () => {
    const price = wispPrice(3);
    const freed = resolveChoice(inputs({ gold: 500 }), 'wisp-jar', 'free', createRng('j'));
    expect(freed.hero.wisp).toBe(true);
    expect(freed.hero.gold).toBe(500 - price);
    expect(freed.happenings.some((h) => h.kind === 'wisp-joined')).toBe(true);
    expect(freed.stats.helped).toBe(1);
    const poor = resolveChoice(inputs({ gold: 5 }), 'wisp-jar', 'free', createRng('j'));
    expect(poor.happenings[0]!.kind).toBe('refused');
    const left = resolveChoice(inputs(), 'wisp-jar', 'walk-on', createRng('j'));
    expect(left.hero.wisp).toBe(false);
  });

  it('never offers the jar to a hero who already has the Wisp', () => {
    for (let n = 0; n < 50; n++) {
      const rng = createRng('jar-' + n);
      const real = rng.next.bind(rng);
      let first = true;
      const rigged = {
        ...rng,
        next: () => {
          if (first) {
            first = false;
            return 0.035;
          }
          return real();
        },
      };
      const roll = rollEvent(
        fightHero({ wisp: true }),
        { circle: 3, onThrone: false, day: 1 },
        rigged,
      );
      expect(roll?.kind === 'pending' && roll.pending.id).not.toBe('wisp-jar');
    }
  });
});

function rollEventPending(id: string, state: SagaState) {
  const options = (hero: SagaState['hero']) => ({
    id,
    kind: 'choice' as const,
    options: [
      { id: 'help', label: 'Help', available: hero.gold >= 10 },
      { id: 'take', label: 'Take', available: true },
      { id: 'walk-on', label: 'Walk on', available: true },
    ],
  });
  return { pending: options(state.hero) };
}

describe('the Wisp', () => {
  it('subdues a unicorn and is spent doing it', () => {
    const unicorn = MONSTER_STATS.findIndex((stats) => stats.special === 'unicorn');
    const hero = fightHero({ wisp: true });
    const started = startFight(hero, unicorn, 3, createRng('uni'));
    expect(started.fight.foe.energy).toBe(0);
    expect(hero.wisp).toBe(false);
    expect(started.happenings.some((h) => h.kind === 'wisp-lost')).toBe(true);
    const alone = fightHero({ wisp: false });
    const startedAlone = startFight(alone, unicorn, 3, createRng('uni'));
    expect(startedAlone.fight.ended).toBe('foe-left');
  });

  it('is lost when a fall is turned into a second wind', () => {
    let lost = false;
    for (let n = 0; n < 40 && !lost; n++) {
      const start = sagaAt(`fall-${n}`, { cx: 300, cy: 300 }, 0.5, 0.5, {
        wisp: true,
        lives: 1,
        energy: 1,
        maxEnergy: 400,
        level: 5,
        quickness: 1,
      });
      const fighting = act(start, { kind: 'seek-fight' }).state;
      const end = strikeUntilDone(fighting);
      lost = end.hero.lives === 0 && !end.hero.wisp;
    }
    expect(lost).toBe(true);
  });
});

describe('the character sheet', () => {
  it('lists the bag with ring details, the Wisp and Shadow as a word and a share', () => {
    const state = sagaAt('sheet', { cx: 1, cy: 0 }, 0.5, 0.5, {
      ring: { kind: 'fading', duration: 3, inUse: false },
      amulets: 2,
      charms: 1,
      crowns: 1,
      gems: 4,
      springWater: 2,
      farglass: true,
      wisp: true,
      venom: 1.5,
      blind: true,
      shadow: 1.5,
    });
    const view = characterView({ ...state, transporter: true });
    expect(view.bag.map((item) => item.id)).toEqual([
      'ring',
      'amulet',
      'charm',
      'crown',
      'gem',
      'spring-water',
      'farglass',
      'transporter',
    ]);
    expect(view.ring).toMatchObject({ kind: 'fading', duration: 3 });
    expect(view.wisp).toBe(true);
    expect(view.shadow.word).toBe('shaded');
    expect(view.shadow.share).toBeCloseTo(0.5);
    expect(view.venom.word).toBe('fever');
    expect(view.blind).toBe(true);
    expect(view.cloak.known).toBe(true);
    expect(view.teleport.reach).toBe(2000);
  });

  it('words Shadow by its size and gives the hermit and Grail odds', () => {
    expect(shadowView(0).word).toBe('clear');
    expect(shadowView(0.5).word).toBe('faint');
    expect(shadowView(5).word).toBe('heavy');
    expect(shadowView(2).hermitTurnsAway).toBeCloseTo(0.5);
    expect(shadowView(0.3).grailTurnsAway).toBeCloseTo(0.6);
    expect(shadowView(0.5).hermitTurnsAway).toBe(0);
  });
});
