import { describe, expect, it } from 'vitest';
import { act } from './act';
import { extrasOf } from './extras';
import { hasProperty, isLevitating } from './properties';
import { addMonster, arena, giveItem, monster, setTile } from './test-helpers';
import type { GameState, Item } from './types';
import { WIDTH } from './types';

function wearing(state: GameState, type: string, overrides: Partial<Item> = {}) {
  const ring = giveItem(state, type, overrides);
  const result = act(state, { type: 'putOn', item: ring.id });
  return { ring, ...result };
}

function wait(state: GameState, turns: number): GameState {
  let current = state;
  current.hero.hp = Math.max(current.hero.hp, 1);
  for (let n = 0; n < turns && current.status === 'playing'; n += 1) {
    current = act(current, { type: 'wait' }).state;
  }
  return current;
}

describe('putting rings on and taking them off', () => {
  it('fills the right hand, then the left, then has no finger left', () => {
    const state = arena('ring-hands');
    const first = wearing(state, 'ring:adornment');
    expect(first.events).toContainEqual(
      expect.objectContaining({ type: 'ringPutOn', hand: 'right' }),
    );
    const second = giveItem(first.state, 'ring:stealth');
    const both = act(first.state, { type: 'putOn', item: second.id });
    expect(both.events).toContainEqual(
      expect.objectContaining({ type: 'ringPutOn', hand: 'left' }),
    );
    const third = giveItem(both.state, 'ring:searching');
    const refused = act(both.state, { type: 'putOn', item: third.id });
    expect(refused.events).toEqual([{ type: 'nothingHappens', why: 'noFreeFinger' }]);
    expect(refused.state.turn).toBe(both.state.turn);
  });

  it('honours the hand the hero asks for when both are free', () => {
    const state = arena('ring-left');
    const ring = giveItem(state, 'ring:adornment');
    const { events } = act(state, { type: 'putOn', item: ring.id, hand: 'left' });
    expect(events).toContainEqual(expect.objectContaining({ type: 'ringPutOn', hand: 'left' }));
  });

  it('wears a ring through the wear action too', () => {
    const state = arena('ring-wear');
    const ring = giveItem(state, 'ring:searching');
    const { state: after } = act(state, { type: 'wear', item: ring.id });
    expect(after.hero.rings).toEqual({ left: null, right: ring.id });
  });

  it('removes an ordinary ring and refuses a cursed one', () => {
    const state = arena('ring-remove');
    const { ring, state: worn } = wearing(state, 'ring:searching');
    const off = act(worn, { type: 'remove', item: ring.id });
    expect(off.state.hero.rings).toEqual({ left: null, right: null });
    const stuck = wearing(arena('ring-cursed'), 'ring:hunger', { cursed: true });
    const tried = act(stuck.state, { type: 'remove', item: stuck.ring.id });
    expect(tried.events).toEqual([{ type: 'nothingHappens', why: 'cursed' }]);
    expect(tried.state.hero.rings!.right).toBe(stuck.ring.id);
    expect(act(stuck.state, { type: 'takeOff', item: stuck.ring.id }).events).toEqual([
      { type: 'nothingHappens', why: 'cursed' },
    ]);
  });

  it('will not drop or throw a ring that is on a finger', () => {
    const { ring, state } = wearing(arena('ring-drop'), 'ring:adornment');
    expect(act(state, { type: 'drop', item: ring.id }).events).toEqual([
      { type: 'nothingHappens', why: 'worn' },
    ]);
  });

  it('does not identify the ring (the original never does)', () => {
    const { state } = wearing(arena('ring-unknown'), 'ring:regeneration');
    expect(state.discoveries['ring:regeneration']?.known).toBeUndefined();
  });
});

describe('what each ring does', () => {
  it('regeneration heals every turn and costs food', () => {
    const { state } = wearing(arena('regen'), 'ring:regeneration');
    state.hero.hp = 1;
    state.hero.hpMax = 50;
    const nutritionBefore = state.hero.nutrition;
    const later = wait(state, 10);
    expect(later.hero.hp).toBeGreaterThanOrEqual(9);
    expect(nutritionBefore - later.hero.nutrition).toBeGreaterThan(10);
  });

  it('hunger makes the hero hungrier faster', () => {
    const plain = wait(arena('hunger-plain'), 40);
    const { state } = wearing(arena('hunger-plain'), 'ring:hunger');
    const hungry = wait(state, 40);
    expect(hungry.hero.nutrition).toBeLessThan(plain.hero.nutrition);
  });

  it('a ring on a finger costs a little food every twentieth turn', () => {
    const bare = wait(arena('ring-food'), 60);
    const { state } = wearing(arena('ring-food'), 'ring:adornment');
    expect(wait(state, 60).hero.nutrition).toBeLessThan(bare.hero.nutrition);
  });

  it('searching finds hidden doors next to the hero without being told to', () => {
    const { state } = wearing(arena('searching'), 'ring:searching');
    setTile(state, 11, 10, 'hiddenDoor');
    const later = wait(state, 60);
    expect(later.floors[1]!.tiles[10 * WIDTH + 11]).toBe('door');
  });

  it('teleportation carries the hero off now and then', () => {
    const { state } = wearing(arena('teleport-ring'), 'ring:teleportation');
    let current = state;
    let moved = false;
    for (let n = 0; n < 600 && !moved; n += 1) {
      current = act(current, { type: 'wait' }).state;
      moved = current.hero.x !== 10 || current.hero.y !== 10;
    }
    expect(moved).toBe(true);
  });

  it('teleport control lets the hero choose where the next teleport lands', () => {
    const { state } = wearing(arena('control'), 'ring:teleport control');
    const ring = giveItem(state, 'ring:teleportation');
    let current = act(state, { type: 'chooseTeleport', x: 30, y: 12 }).state;
    current = act(current, { type: 'putOn', item: ring.id }).state;
    for (let n = 0; n < 800 && current.hero.x === 10; n += 1) {
      current = act(current, { type: 'wait' }).state;
    }
    expect([current.hero.x, current.hero.y]).toEqual([30, 12]);
  });

  it('levitation keeps the hero off the stairs and the floor until the ring comes off', () => {
    const state = arena('levitate');
    state.hero.x = 38;
    state.hero.y = 14;
    const { ring, state: floating } = wearing(state, 'ring:levitation');
    expect(isLevitating(floating)).toBe(true);
    expect(act(floating, { type: 'descend' }).events).toEqual([
      { type: 'nothingHappens', why: 'levitating' },
    ]);
    const landed = act(floating, { type: 'remove', item: ring.id });
    expect(landed.events).toContainEqual({ type: 'levitationChanged', floating: false });
    expect(isLevitating(landed.state)).toBe(false);
  });

  it('resistances, stealth, see invisible, aggravate, conflict and warning are properties while worn', () => {
    const cases: Array<[string, Parameters<typeof hasProperty>[1]]> = [
      ['ring:poison resistance', 'poisonResistance'],
      ['ring:fire resistance', 'fireResistance'],
      ['ring:cold resistance', 'coldResistance'],
      ['ring:stealth', 'stealth'],
      ['ring:see invisible', 'seeInvisible'],
      ['ring:aggravate monster', 'aggravate'],
      ['ring:conflict', 'conflict'],
      ['ring:warning', 'warning'],
      ['ring:protection from shape changers', 'shapeProtection'],
    ];
    for (const [type, property] of cases) {
      const state = arena(`prop-${type}`);
      expect(hasProperty(state, property)).toBe(false);
      const { ring, state: worn } = wearing(state, type);
      expect(hasProperty(worn, property)).toBe(true);
      expect(hasProperty(act(worn, { type: 'remove', item: ring.id }).state, property)).toBe(false);
    }
  });

  it('gain strength changes strength while worn and puts it back', () => {
    const state = arena('gain-strength');
    const before = state.hero.strength;
    const { ring, state: worn } = wearing(state, 'ring:gain strength', { enchantment: 3 });
    expect(worn.hero.strength).toBe(before + 3);
    expect(worn.hero.strengthMax).toBe(state.hero.strengthMax + 3);
    expect(act(worn, { type: 'remove', item: ring.id }).state.hero.strength).toBe(before);
  });

  it('protection lowers armour class by its plus; increase damage adds to every blow', () => {
    const state = arena('protection');
    const { state: worn } = wearing(state, 'ring:protection', { enchantment: 2 });
    expect(worn.hero.armourClass).toBe(state.hero.armourClass - 2);

    let plain = 0;
    let boosted = 0;
    for (let n = 0; n < 25; n += 1) {
      for (const bonus of [0, 4]) {
        const fight = arena(`damage-${n}`);
        fight.hero.wielded = null;
        fight.hero.level = 14;
        addMonster(
          fight,
          monster({ id: 50, kind: 'giant rat', x: 11, y: 10, hp: 500, hpMax: 500, asleep: true }),
        );
        const armed =
          bonus === 0
            ? fight
            : wearing(fight, 'ring:increase damage', { enchantment: bonus }).state;
        const { events } = act(armed, { type: 'move', dx: 1, dy: 0 });
        const blow = events.find((e) => e.type === 'attack' && e.hit);
        const damage = blow && blow.type === 'attack' ? blow.damage : 0;
        if (bonus === 0) plain += damage;
        else boosted += damage;
      }
    }
    expect(boosted).toBeGreaterThan(plain + 25);
  });

  it('protection from shape changers turns a chameleon back and keeps it that way', () => {
    const state = arena('shape-guard');
    addMonster(
      state,
      monster({
        id: 50,
        kind: 'troll',
        x: 20,
        y: 10,
        hp: 56,
        hpMax: 56,
        asleep: true,
        shapeChanger: true,
      }),
    );
    const { state: after, events } = wearing(state, 'ring:protection from shape changers');
    const creature = after.floors[1]!.monsters[0]!;
    expect(creature.kind).toBe('chameleon');
    expect(creature.shapeChanger).toBe(false);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'shapeChanged', to: 'chameleon' }),
    );
  });

  it('aggravate monster wakes sleepers in view every turn they might stir', () => {
    const state = arena('aggravate');
    addMonster(state, monster({ id: 50, kind: 'gnome', x: 14, y: 10, asleep: true }));
    const { state: worn } = wearing(state, 'ring:aggravate monster');
    expect(wait(worn, 10).floors[1]!.monsters.find((m) => m.id === 50)!.asleep).toBe(false);
  });

  it('stealth lets a sleeper lie where it would otherwise stir', () => {
    let woke = 0;
    let stayed = 0;
    for (let n = 0; n < 30; n += 1) {
      const quiet = arena(`stealth-${n}`);
      addMonster(quiet, monster({ id: 50, kind: 'gnome', x: 14, y: 10, asleep: true }));
      const { state: stealthy } = wearing(quiet, 'ring:stealth');
      const loud = arena(`stealth-${n}`);
      addMonster(loud, monster({ id: 50, kind: 'gnome', x: 14, y: 10, asleep: true }));
      stayed += wait(stealthy, 6).floors[1]!.monsters[0]!.asleep ? 1 : 0;
      woke += wait(loud, 6).floors[1]!.monsters[0]!.asleep ? 0 : 1;
    }
    expect(stayed).toBeGreaterThan(25);
    expect(woke).toBeGreaterThan(5);
  });

  it('conflict makes neighbours fight one another', () => {
    let fought = 0;
    for (let n = 0; n < 20; n += 1) {
      const state = arena(`conflict-${n}`);
      addMonster(state, monster({ id: 50, kind: 'jackal', x: 13, y: 10, hp: 50, hpMax: 50 }));
      addMonster(state, monster({ id: 51, kind: 'jackal', x: 14, y: 10, hp: 50, hpMax: 50 }));
      const { state: worn } = wearing(state, 'ring:conflict');
      const { events } = act(worn, { type: 'wait' });
      fought += events.filter(
        (e) =>
          e.type === 'attack' && typeof e.attacker === 'number' && typeof e.target === 'number',
      ).length;
    }
    expect(fought).toBeGreaterThan(0);
  });

  it('warning glows when something dangerous creeps nearer in the dark', () => {
    let glowed = false;
    for (let n = 0; n < 10 && !glowed; n += 1) {
      const state = arena(`warning-${n}`);
      state.hero.oil = 0;
      state.hero.x = 8;
      addMonster(state, monster({ id: 50, kind: 'troll', x: 16, y: 10, hp: 50, hpMax: 50 }));
      const { state: worn } = wearing(state, 'ring:warning');
      let current = worn;
      for (let step = 0; step < 6 && !glowed; step += 1) {
        const result = act(current, { type: 'wait' });
        current = result.state;
        glowed = result.events.some((e) => e.type === 'ringGlow');
      }
    }
    expect(glowed).toBe(true);
  });

  it('adornment is only an ornament', () => {
    const state = arena('adornment');
    const { state: worn } = wearing(state, 'ring:adornment', { enchantment: 2 });
    expect(worn.hero.armourClass).toBe(state.hero.armourClass);
    expect(worn.hero.strength).toBe(state.hero.strength);
    expect(extrasOf(worn).intrinsics).toBeUndefined();
  });
});
