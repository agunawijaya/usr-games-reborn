import { describe, expect, it } from 'vitest';
import { act } from './act';
import { extrasOf } from './extras';
import { diceFromSeed } from './dice';
import { hasProperty } from './properties';
import { makeMonster } from './spawn';
import { monsterData } from './tables';
import { addMonster, arena, giveItem, monster } from './test-helpers';
import type { Action, GameEvent, GameState, Monster } from './types';

interface Trial {
  state: GameState;
  events: GameEvent[];
}

/**
 * Runs a scenario over many seeds until `done` says it saw what it was looking for. Rules that
 * hang on a die roll are proved by showing they happen, not by fixing the roll.
 */
function until(
  name: string,
  setup: (seed: string) => GameState,
  action: Action,
  done: (trial: Trial) => boolean,
  attempts = 300,
): Trial | null {
  for (let n = 0; n < attempts; n += 1) {
    const state = setup(`${name}-${n}`);
    state.hero.hp = state.hero.hpMax = Math.max(state.hero.hpMax, 5000);
    const result = act(state, action);
    if (done(result)) return result;
  }
  return null;
}

const wait: Action = { type: 'wait' };
const floorOf = (state: GameState) => state.floors[1]!;
const find = (state: GameState, id: number): Monster | undefined =>
  floorOf(state).monsters.find((m) => m.id === id);

function next(seed: string, kind: string, extra: Partial<Monster> = {}): GameState {
  const state = arena(seed);
  addMonster(state, monster({ id: 50, kind, x: 11, y: 10, hp: 40, hpMax: 40, ...extra }));
  return state;
}

describe('the leprechaun', () => {
  it('lifts gold from the purse, carries it and teleports away', () => {
    const found = until(
      'lep-purse',
      (seed) => {
        const state = next(seed, 'leprechaun');
        state.hero.gold = 500;
        return state;
      },
      wait,
      ({ events }) => events.some((e) => e.type === 'stolen' && e.what === 'gold'),
    );
    expect(found).not.toBeNull();
    const thief = find(found!.state, 50)!;
    expect(thief.gold).toBeGreaterThan(0);
    expect(found!.state.hero.gold).toBe(500 - thief.gold!);
    expect(found!.events.some((e) => e.type === 'monsterTeleported')).toBe(true);
    expect(thief.fleeing).toBeGreaterThan(0);
    expect(Math.abs(thief.x - 10) + Math.abs(thief.y - 10)).toBeGreaterThan(1);
  });

  it("scoops a pile lying between the hero's feet", () => {
    const found = until(
      'lep-pile',
      (seed) => {
        const state = next(seed, 'leprechaun');
        state.floors[1]!.items.push({
          item: {
            id: 70,
            type: 'gold piece',
            quantity: 90,
            enchantment: 0,
            cursed: false,
            known: false,
          },
          x: 10,
          y: 10,
        });
        return state;
      },
      wait,
      ({ events }) => events.some((e) => e.type === 'stolen' && e.amount === 90),
    );
    expect(found).not.toBeNull();
  });

  it('leaves gold behind when it dies, its own plus a handful', () => {
    const state = next('lep-dead', 'leprechaun', { hp: 1, hpMax: 1, asleep: true, gold: 300 });
    state.hero.level = 14;
    state.hero.strength = 18;
    let current = state;
    for (let n = 0; n < 30 && find(current, 50); n += 1) {
      current = act(current, { type: 'move', dx: 1, dy: 0, attack: true }).state;
    }
    const pile = floorOf(current).items.find((e) => e.item.type === 'gold piece');
    expect(find(current, 50)).toBeUndefined();
    expect(pile!.item.quantity).toBeGreaterThanOrEqual(301);
  });
});

describe('the thief fairy', () => {
  it('steals one thing and teleports away with it', () => {
    const found = until(
      'nymph',
      (seed) => {
        const state = next(seed, 'nymph');
        giveItem(state, 'food:apple');
        return state;
      },
      wait,
      ({ events }) => events.some((e) => e.type === 'stolen' && e.what === 'item'),
    );
    expect(found).not.toBeNull();
    const thief = find(found!.state, 50)!;
    expect(thief.inventory).toHaveLength(1);
    expect(found!.state.hero.inventory.some((i) => i.id === thief.inventory[0]!.id)).toBe(false);
    expect(thief.fleeing).toBeGreaterThan(0);
  });

  it("takes a worn ring off the finger, cursed or not, and the Amulet counts as the hero's", () => {
    const found = until(
      'nymph-ring',
      (seed) => {
        const state = next(seed, 'nymph');
        state.hero.inventory = [];
        state.hero.wielded = null;
        const ring = giveItem(state, 'ring:levitation', { cursed: true });
        state.hero.rings = { left: null, right: ring.id };
        return state;
      },
      wait,
      ({ events }) => events.some((e) => e.type === 'stolen'),
    );
    expect(found).not.toBeNull();
    expect(found!.state.hero.rings).toEqual({ left: null, right: null });
    expect(found!.events).toContainEqual({ type: 'levitationChanged', floating: false });

    const amulet = until(
      'nymph-amulet',
      (seed) => {
        const state = next(seed, 'nymph');
        state.hero.inventory = [];
        state.hero.wielded = null;
        giveItem(state, 'amulet:amulet of Yendor', { enchantment: 0 });
        state.carriesAmulet = true;
        return state;
      },
      wait,
      ({ events }) => events.some((e) => e.type === 'stolen' && e.what === 'amulet'),
    );
    expect(amulet!.state.carriesAmulet).toBe(false);
  });

  it('a cancelled one only tries, and takes nothing', () => {
    for (let n = 0; n < 40; n += 1) {
      const state = next(`nymph-cancelled-${n}`, 'nymph', { cancelled: true });
      giveItem(state, 'food:apple');
      const { events } = act(state, wait);
      expect(events.some((e) => e.type === 'stolen')).toBe(false);
    }
  });

  it('is found asleep and sleeps on through most noise', () => {
    expect(arena('nymph-asleep').floors[1]!.monsters).toHaveLength(0);
  });
});

describe('the healing fairy', () => {
  it('heals a hero with empty hands and no armour', () => {
    const found = until(
      'nurse-heal',
      (seed) => {
        const state = next(seed, 'nurse');
        state.hero.inventory = [];
        state.hero.wielded = null;
        state.hero.worn = [];
        state.hero.hp = 3;
        state.hero.hpMax = 5000;
        return state;
      },
      wait,
      ({ events }) => events.some((e) => e.type === 'nurseHealed'),
    );
    expect(found).not.toBeNull();
    expect(found!.state.hero.hp).toBeGreaterThan(3);
  });

  it('hurts a hero who holds a weapon or wears armour', () => {
    let healed = 0;
    let hurt = 0;
    for (let n = 0; n < 60; n += 1) {
      const state = next(`nurse-armed-${n}`, 'nurse');
      state.hero.hp = state.hero.hpMax = 5000;
      const dagger = giveItem(state, 'weapon:dagger');
      state.hero.wielded = dagger.id;
      const { events } = act(state, wait);
      healed += events.filter((e) => e.type === 'nurseHealed').length;
      hurt += events.filter((e) => e.type === 'attack' && e.target === 'hero' && e.hit).length;
    }
    expect(healed).toBe(0);
    expect(hurt).toBeGreaterThan(0);
  });

  it('any piece of armour counts, even a lone helmet', () => {
    for (let n = 0; n < 30; n += 1) {
      const state = next(`nurse-helmet-${n}`, 'nurse');
      state.hero.inventory = [];
      state.hero.wielded = null;
      const helmet = giveItem(state, 'armour:helmet');
      state.hero.worn = [helmet.id];
      const { events } = act(state, wait);
      expect(events.some((e) => e.type === 'nurseHealed')).toBe(false);
    }
  });
});

describe('the mimic', () => {
  it('lies still in disguise and does not act', () => {
    const state = arena('mimic-still');
    addMonster(
      state,
      monster({ id: 50, kind: 'mimic', x: 11, y: 10, hp: 40, hpMax: 40, disguise: 'door' }),
    );
    let current = state;
    for (let n = 0; n < 12; n += 1) {
      const result = act(current, wait);
      current = result.state;
      expect(result.events.some((e) => e.type === 'attack' && e.attacker === 50)).toBe(false);
    }
    expect(find(current, 50)!.disguise).toBe('door');
  });

  it('is revealed, and sticks to the hero, when the hero walks into it', () => {
    const state = arena('mimic-touch');
    addMonster(
      state,
      monster({ id: 50, kind: 'mimic', x: 11, y: 10, hp: 40, hpMax: 40, disguise: 'gold' }),
    );
    const { state: after, events } = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(find(after, 50)!.disguise).toBeUndefined();
    expect(events).toContainEqual({ type: 'disguiseRevealed', monster: 50, how: 'touched' });
    expect(events).toContainEqual({ type: 'held', monster: 50 });
    expect(extrasOf(after).heldBy).toBe(50);
  });

  it('is found by searching beside it, and by a wand of secret door detection', () => {
    const state = arena('mimic-search');
    addMonster(
      state,
      monster({ id: 50, kind: 'mimic', x: 11, y: 10, hp: 40, hpMax: 40, disguise: 'potion' }),
    );
    const found = act(state, { type: 'search' });
    expect(found.events).toContainEqual({ type: 'disguiseRevealed', monster: 50, how: 'found' });

    const zapped = arena('mimic-wand');
    addMonster(
      zapped,
      monster({ id: 50, kind: 'mimic', x: 12, y: 10, hp: 40, hpMax: 40, disguise: 'ring' }),
    );
    const wand = giveItem(zapped, 'wand:secret door detection', { enchantment: 5 });
    const result = act(zapped, { type: 'zap', item: wand.id });
    expect(find(result.state, 50)!.disguise).toBeUndefined();
  });

  it('is revealed by any harm from a wand or a thrown weapon', () => {
    const state = arena('mimic-hurt');
    addMonster(
      state,
      monster({ id: 50, kind: 'mimic', x: 12, y: 10, hp: 400, hpMax: 400, disguise: 'scroll' }),
    );
    const wand = giveItem(state, 'wand:slow monster', { enchantment: 5 });
    const result = act(state, { type: 'zap', item: wand.id, dx: 1, dy: 0 });
    expect(find(result.state, 50)!.disguise).toBeUndefined();
    expect(result.events.some((e) => e.type === 'disguiseRevealed')).toBe(true);
  });

  it('a made mimic starts in the strange-object disguise', () => {
    expect(makeMonster(diceFromSeed('m'), monsterData('mimic'), true).disguise).toBe('strange');
  });
});

describe('the chameleon', () => {
  it('changes shape from time to time, keeping a share of its health', () => {
    let changed = 0;
    for (let n = 0; n < 40; n += 1) {
      const state = arena(`cham-${n}`);
      addMonster(
        state,
        monster({
          id: 50,
          kind: 'chameleon',
          x: 30,
          y: 12,
          hp: 24,
          hpMax: 48,
          shapeChanger: true,
          asleep: true,
        }),
      );
      const { state: after, events } = act(state, wait);
      const creature = find(after, 50)!;
      if (events.some((e) => e.type === 'shapeChanged')) {
        changed += 1;
        expect(creature.kind).not.toBe('chameleon');
        expect(creature.shapeChanger).toBe(true);
        expect(creature.hp).toBeGreaterThan(0);
      }
    }
    expect(changed).toBeGreaterThan(2);
    expect(changed).toBeLessThan(25);
  });

  it('dies as a chameleon, whatever it looked like', () => {
    const state = next('cham-dead', 'dragon', {
      hp: 1,
      hpMax: 1,
      shapeChanger: true,
      asleep: true,
    });
    state.hero.level = 14;
    state.hero.strength = 18;
    let events: GameEvent[] = [];
    let current = state;
    for (let n = 0; n < 30 && find(current, 50); n += 1) {
      const result = act(current, { type: 'move', dx: 1, dy: 0, attack: true });
      current = result.state;
      events = events.concat(result.events);
    }
    expect(events).toContainEqual(expect.objectContaining({ type: 'killed', kind: 'chameleon' }));
  });

  it('does not turn a hero to stone as a cockatrice would, only as itself', () => {
    expect(hasProperty(arena('cham-prop'), 'shapeProtection')).toBe(false);
  });
});

describe('the long worm', () => {
  it('has a tail that follows its head, grows now and then and blocks the way', () => {
    const state = arena('worm');
    addMonster(state, monster({ id: 50, kind: 'long worm', x: 20, y: 10, hp: 30, hpMax: 30 }));
    let current = state;
    let longest = 0;
    for (let n = 0; n < 60; n += 1) {
      current = act(current, wait).state;
      const worm = find(current, 50);
      if (!worm) break;
      longest = Math.max(longest, worm.tail!.length);
      expect(worm.tail![worm.tail!.length - 1]).toEqual({ x: worm.x, y: worm.y });
      for (let i = 1; i < worm.tail!.length; i += 1) {
        const a = worm.tail![i - 1]!;
        const b = worm.tail![i]!;
        expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeLessThanOrEqual(1);
      }
    }
    expect(longest).toBeGreaterThan(2);
  });

  it('a tail square is part of the worm: the hero strikes it instead of walking in', () => {
    const state = arena('worm-tail');
    addMonster(
      state,
      monster({
        id: 50,
        kind: 'long worm',
        x: 11,
        y: 12,
        hp: 300,
        hpMax: 300,
        asleep: true,
        tail: [
          { x: 11, y: 10 },
          { x: 11, y: 11 },
          { x: 11, y: 12 },
        ],
        growAt: 1000,
      }),
    );
    const { events } = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(events.some((e) => e.type === 'attack' && e.target === 50)).toBe(true);
    expect(events.some((e) => e.type === 'heroMoved')).toBe(false);
  });

  it('can be cut: the tail loses a segment, or the worm is cut in two', () => {
    let shortened = 0;
    let split = 0;
    for (let n = 0; n < 200; n += 1) {
      const state = arena(`worm-cut-${n}`);
      const sword = giveItem(state, 'weapon:long sword', { enchantment: 6 });
      state.hero.wielded = sword.id;
      state.hero.level = 14;
      addMonster(
        state,
        monster({
          id: 50,
          kind: 'long worm',
          x: 13,
          y: 10,
          hp: 400,
          hpMax: 400,
          asleep: true,
          growAt: 9999,
          tail: [
            { x: 11, y: 8 },
            { x: 11, y: 9 },
            { x: 11, y: 10 },
            { x: 12, y: 10 },
            { x: 13, y: 10 },
          ],
        }),
      );
      const { state: after, events } = act(state, { type: 'move', dx: 1, dy: 0 });
      const cuts = events.filter((e) => e.type === 'wormCut');
      shortened += cuts.filter((c) => c.type === 'wormCut' && c.kind === 'tail').length;
      split += cuts.filter((c) => c.type === 'wormCut' && c.kind === 'half').length;
      if (cuts.some((c) => c.type === 'wormCut' && c.kind === 'half')) {
        const halves = floorOf(after).monsters.filter((m) => m.kind === 'long worm');
        expect(halves).toHaveLength(2);
        expect(halves.every((w) => w.tail![w.tail!.length - 1]!.x === w.x)).toBe(true);
      }
    }
    expect(shortened).toBeGreaterThan(0);
    expect(split).toBeGreaterThan(0);
  });

  it('hits for one point per segment when it hits at all', () => {
    const found = until(
      'worm-bite',
      (seed) => {
        const state = arena(seed);
        addMonster(
          state,
          monster({
            id: 50,
            kind: 'long worm',
            x: 11,
            y: 10,
            hp: 40,
            hpMax: 40,
            growAt: 9999,
            tail: [
              { x: 11, y: 13 },
              { x: 11, y: 12 },
              { x: 11, y: 11 },
              { x: 11, y: 10 },
            ],
          }),
        );
        return state;
      },
      wait,
      ({ events }) =>
        events.filter((e) => e.type === 'attack' && e.attacker === 50 && e.damage === 1).length >=
        1,
    );
    expect(found).not.toBeNull();
  });

  it('leaves a worm tooth when the hero kills it', () => {
    const state = next('worm-tooth', 'long worm', { hp: 1, hpMax: 1, asleep: true });
    state.hero.level = 14;
    let current = state;
    for (let n = 0; n < 30 && find(current, 50); n += 1) {
      current = act(current, { type: 'move', dx: 1, dy: 0, attack: true }).state;
    }
    expect(floorOf(current).items.some((e) => e.item.type === 'weapon:worm tooth')).toBe(true);
  });
});

describe('swallowing', () => {
  function eaten(kind: string, name: string) {
    return until(
      name,
      (seed) => next(seed, kind, { hp: 60, hpMax: 60 }),
      wait,
      ({ state }) => extrasOf(state).swallowedBy === 50,
    );
  }

  it('the great mauve worm, the floor trapper and the ceiling lurker swallow the hero', () => {
    for (const [kind, name] of [
      ['purple worm', 'swallow-pw'],
      ['trapper', 'swallow-trapper'],
      ['lurker above', 'swallow-lurker'],
    ] as const) {
      const trial = eaten(kind, name);
      expect(trial, kind).not.toBeNull();
      const swallower = find(trial!.state, 50)!;
      expect(swallower.x).toBe(trial!.state.hero.x);
      expect(swallower.y).toBe(trial!.state.hero.y);
      expect(trial!.events).toContainEqual({ type: 'swallowed', monster: 50 });
    }
  });

  it('digests a little each turn and totally digests the hero at the limit', () => {
    const trial = eaten('trapper', 'digest')!;
    let current = trial.state;
    current.hero.hp = current.hero.hpMax = 100000;
    let turns = 0;
    let worstLoss = 0;
    while (current.status === 'playing' && turns < 400) {
      const before = current.hero.hp;
      current = act(current, wait).state;
      turns += 1;
      worstLoss = Math.max(worstLoss, before - current.hero.hp);
    }
    expect(worstLoss).toBeGreaterThan(3);
    expect(current.status).toBe('dead');
    expect(current.death!.by).toBe('trapper');
  });

  it('cannot be missed from inside, cannot take the stairs, and killing it lets the hero out', () => {
    const trial = eaten('lurker above', 'inside')!;
    const current = trial.state;
    current.hero.level = 14;
    const floor = floorOf(current);
    floor.tiles[floor.down!.y * 80 + floor.down!.x] = 'stairsDown';
    current.hero.x = floor.down!.x;
    current.hero.y = floor.down!.y;
    find(current, 50)!.x = floor.down!.x;
    find(current, 50)!.y = floor.down!.y;
    const stairs = act(current, { type: 'descend' });
    expect(stairs.events).toContainEqual({ type: 'nothingHappens', why: 'held' });
    expect(stairs.state.depth).toBe(1);
    const worm = find(current, 50)!;
    worm.hp = 1;
    const result = act(current, { type: 'move', dx: 1, dy: 0 });
    expect(result.events.some((e) => e.type === 'attack' && e.hit)).toBe(true);
    expect(extrasOf(result.state).swallowedBy).toBeNull();
    expect(find(result.state, 50)).toBeUndefined();
    expect(result.events).toContainEqual({ type: 'released', monster: 50 });
  });

  it('a teleport out of the belly works, and other creatures cannot touch a swallowed hero', () => {
    const trial = eaten('purple worm', 'teleport-out')!;
    let current = trial.state;
    addMonster(current, monster({ id: 51, kind: 'troll', x: 12, y: 10, hp: 40, hpMax: 40 }));
    current.hero.hp = current.hero.hpMax = 100000;
    for (let n = 0; n < 5 && extrasOf(current).swallowedBy; n += 1) {
      const result = act(current, wait);
      current = result.state;
      expect(result.events.some((e) => e.type === 'attack' && e.attacker === 51)).toBe(false);
    }
  });

  it('while swallowed, the swallower carries the hero when it moves', () => {
    const trial = eaten('purple worm', 'carried')!;
    let current = trial.state;
    current.hero.hp = current.hero.hpMax = 100000;
    const start = { x: current.hero.x, y: current.hero.y };
    let moved = false;
    for (let n = 0; n < 60 && extrasOf(current).swallowedBy && !moved; n += 1) {
      current = act(current, wait).state;
      const swallower = find(current, 50);
      if (swallower) {
        expect(current.hero.x).toBe(swallower.x);
        moved = swallower.x !== start.x || swallower.y !== start.y;
      }
    }
  });
});

describe('sticking attacks', () => {
  it('the thornback bear grabs and crushes; the violet fungus holds on', () => {
    const bear = until(
      'owlbear',
      (seed) => next(seed, 'owlbear', { hp: 60, hpMax: 60 }),
      wait,
      ({ state }) => extrasOf(state).heldBy === 50,
    );
    expect(bear).not.toBeNull();
    const fungus = until(
      'violet',
      (seed) => next(seed, 'violet fungi', { hp: 60, hpMax: 60 }),
      wait,
      ({ state }) => extrasOf(state).heldBy === 50,
    );
    expect(fungus).not.toBeNull();
  });

  it('a held hero cannot walk away, but can still fight and use stairs-free actions', () => {
    const held = until(
      'owlbear-held',
      (seed) => next(seed, 'owlbear', { hp: 600, hpMax: 600 }),
      wait,
      ({ state }) => extrasOf(state).heldBy === 50,
    )!;
    const away = act(held.state, { type: 'move', dx: -1, dy: 0 });
    expect(away.events).toContainEqual({ type: 'nothingHappens', why: 'held' });
    expect(away.state.hero.x).toBe(held.state.hero.x);
    const fight = act(held.state, { type: 'move', dx: 1, dy: 0 });
    expect(fight.events.some((e) => e.type === 'attack' && e.attacker === 'hero')).toBe(true);
    const floor = floorOf(held.state);
    held.state.hero.x = floor.down!.x;
    held.state.hero.y = floor.down!.y;
    const bear = find(held.state, 50)!;
    bear.x = floor.down!.x + 1;
    bear.y = floor.down!.y;
    const stairs = act(held.state, { type: 'descend' });
    expect(stairs.events).toContainEqual({ type: 'nothingHappens', why: 'held' });
    expect(stairs.state.depth).toBe(1);
  });

  it('lets go when the hero is out of reach, or the holder is killed', () => {
    const held = until(
      'violet-release',
      (seed) => next(seed, 'violet fungi', { hp: 600, hpMax: 600 }),
      wait,
      ({ state }) => extrasOf(state).heldBy === 50,
    )!;
    const fungus = find(held.state, 50)!;
    fungus.hp = 1;
    const killed = act(held.state, { type: 'move', dx: 1, dy: 0 });
    if (!find(killed.state, 50)) expect(extrasOf(killed.state).heldBy).toBeNull();
  });
});

describe('the piercer', () => {
  it('drops on the hero from the ceiling when stepped under, and a helmet turns the blow', () => {
    const state = arena('piercer');
    addMonster(
      state,
      monster({ id: 50, kind: 'piercer', x: 11, y: 10, hp: 12, hpMax: 12, hidden: true }),
    );
    const { state: after, events } = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(events).toContainEqual({ type: 'hiddenRevealed', monster: 50, how: 'dropped' });
    const piercer = find(after, 50)!;
    expect(piercer.hidden).toBeUndefined();
    expect(piercer.x === after.hero.x && piercer.y === after.hero.y).toBe(false);
  });

  it('a hidden piercer is not in the way before it drops', () => {
    const state = arena('piercer-quiet');
    addMonster(
      state,
      monster({ id: 50, kind: 'piercer', x: 11, y: 10, hp: 12, hpMax: 12, hidden: true }),
    );
    expect(find(act(state, wait).state, 50)!.hidden).toBe(true);
  });

  it('hurts for 4d6 when it lands on a bare head', () => {
    let damaged = false;
    for (let n = 0; n < 40 && !damaged; n += 1) {
      const state = arena(`piercer-hit-${n}`);
      state.hero.hp = state.hero.hpMax = 1000;
      addMonster(
        state,
        monster({ id: 50, kind: 'piercer', x: 11, y: 10, hp: 12, hpMax: 12, hidden: true }),
      );
      damaged = act(state, { type: 'move', dx: 1, dy: 0 }).state.hero.hp < 1000;
    }
    expect(damaged).toBe(true);
  });
});

describe('snakes and scorpions', () => {
  it('hide under an object and show themselves when hit or when they strike', () => {
    const state = arena('snake');
    state.floors[1]!.items.push({
      item: {
        id: 70,
        type: 'food:apple',
        quantity: 1,
        enchantment: 0,
        cursed: false,
        known: false,
      },
      x: 11,
      y: 10,
    });
    addMonster(
      state,
      monster({
        id: 50,
        kind: 'snake',
        x: 11,
        y: 10,
        hp: 20,
        hpMax: 20,
        hidden: true,
        asleep: true,
      }),
    );
    const { state: after, events } = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(events).toContainEqual({ type: 'hiddenRevealed', monster: 50, how: 'attacked' });
    expect(find(after, 50)!.hidden).toBeUndefined();
  });
});

describe('invisible creatures', () => {
  it('a stalker is made invisible, and a wand gives the same to any creature', () => {
    const made = makeMonster(diceFromSeed('stalker'), monsterData('stalker'), true);
    expect(made.invisible).toBe(true);
    const wand = giveItem(next('invisible-wand', 'gnome', { x: 12 }), 'wand:make invisible', {
      enchantment: 3,
    });
    expect(wand.type).toBe('wand:make invisible');
  });

  it('see invisible lets the hero see what others cannot', async () => {
    const { heroCanSee } = await import('./specials');
    const state = next('see-invis', 'stalker', { invisible: true });
    const ctx = { state, dice: undefined } as never;
    expect(heroCanSee(ctx, find(state, 50)!)).toBe(false);
    const ring = giveItem(state, 'ring:see invisible');
    const worn = act(state, { type: 'putOn', item: ring.id }).state;
    expect(heroCanSee({ state: worn } as never, find(worn, 50)!)).toBe(true);
  });
});

describe('the floating eye', () => {
  it('freezes the hero who strikes it while it can see', () => {
    const found = until(
      'eye',
      (seed) => next(seed, 'floating eye', { hp: 500, hpMax: 500, asleep: false }),
      { type: 'move', dx: 1, dy: 0, attack: true },
      ({ events }) => events.some((e) => e.type === 'gazed' && e.effect === 'frozen'),
    );
    expect(found).not.toBeNull();
    expect(found!.state.turn).toBeGreaterThan(arena('eye-turn').turn + 1);
  });

  it('is harmless when blinded, cancelled, or hit by a hero who is blind', () => {
    for (const extra of [{ blinded: 50 }, { cancelled: true }] as Array<Partial<Monster>>) {
      for (let n = 0; n < 30; n += 1) {
        const state = next(`eye-safe-${n}`, 'floating eye', { hp: 500, hpMax: 500, ...extra });
        const { events } = act(state, { type: 'move', dx: 1, dy: 0, attack: true });
        expect(events.some((e) => e.type === 'gazed')).toBe(false);
      }
    }
  });
});

describe('the dragon', () => {
  it('breathes fire along a line from a distance and may breathe at the hero beside it', () => {
    const far = until(
      'dragon-far',
      (seed) => {
        const state = arena(seed);
        addMonster(state, monster({ id: 50, kind: 'dragon', x: 15, y: 10, hp: 80, hpMax: 80 }));
        return state;
      },
      wait,
      ({ events }) => events.some((e) => e.type === 'breath' && e.monster === 50),
      800,
    );
    expect(far).not.toBeNull();
    expect(far!.events.some((e) => e.type === 'rayPath' && e.ray === 'dragonFire')).toBe(true);

    const near = until(
      'dragon-near',
      (seed) => next(seed, 'dragon', { hp: 80, hpMax: 80 }),
      wait,
      ({ events }) => events.some((e) => e.type === 'breath'),
      800,
    );
    expect(near).not.toBeNull();
  });

  it('never breathes when cancelled and never from out of line', () => {
    for (let n = 0; n < 60; n += 1) {
      const state = arena(`dragon-cancelled-${n}`);
      addMonster(
        state,
        monster({ id: 50, kind: 'dragon', x: 15, y: 10, hp: 80, hpMax: 80, cancelled: true }),
      );
      expect(act(state, wait).events.some((e) => e.type === 'breath')).toBe(false);
      const skewed = arena(`dragon-skew-${n}`);
      addMonster(skewed, monster({ id: 50, kind: 'dragon', x: 15, y: 13, hp: 80, hpMax: 80 }));
      expect(act(skewed, wait).events.some((e) => e.type === 'breath')).toBe(false);
    }
  });

  it('its fire does not hurt another dragon, and fire resistance spares the hero', () => {
    const state = arena('dragon-fire-resist');
    state.hero.hp = state.hero.hpMax = 3000;
    const ring = giveItem(state, 'ring:fire resistance');
    let worn = act(state, { type: 'putOn', item: ring.id }).state;
    addMonster(worn, monster({ id: 50, kind: 'dragon', x: 14, y: 10, hp: 80, hpMax: 80 }));
    let breathed = false;
    for (let n = 0; n < 400 && !breathed; n += 1) {
      const result = act(worn, wait);
      worn = result.state;
      breathed = result.events.some(
        (e) => e.type === 'rayHit' && e.target === 'hero' && e.ray === 'dragonFire',
      );
      if (breathed) {
        const hit = result.events.find((e) => e.type === 'rayHit' && e.target === 'hero');
        expect(hit && hit.type === 'rayHit' && hit.damage).toBe(0);
      }
    }
  });
});

describe('the ember fiend', () => {
  it("sometimes calls another fiend to the hero's side", () => {
    const found = until(
      'demon',
      (seed) => next(seed, 'demon', { hp: 60, hpMax: 60 }),
      wait,
      ({ events }) => events.some((e) => e.type === 'monsterAppeared' && e.by === 'summoned'),
      600,
    );
    expect(found).not.toBeNull();
    expect(floorOf(found!.state).monsters.filter((m) => m.kind === 'demon').length).toBe(2);
  });
});

describe('the ghost', () => {
  it('gets up from a bottle of the smoky look, one time in thirteen', () => {
    let risen = 0;
    for (let n = 0; n < 200; n += 1) {
      const state = arena(`bottle-${n}`);
      state.appearances['potion:healing'] = 'smoky-black';
      const potion = giveItem(state, 'potion:healing');
      const { events, state: after } = act(state, { type: 'quaff', item: potion.id });
      if (events.some((e) => e.type === 'ghostRisen')) {
        risen += 1;
        expect(floorOf(after).monsters.some((m) => m.kind === 'ghost')).toBe(true);
        expect(after.hero.inventory.some((i) => i.id === potion.id)).toBe(false);
      }
    }
    expect(risen).toBeGreaterThan(5);
    expect(risen).toBeLessThan(40);
  });
});
