import { describe, expect, it } from 'vitest';
import { act } from './act';
import { displayName } from './display';
import { isTypeKnown } from './identify';
import { extrasOf } from './extras';
import { addMonster, arena, giveItem, monster } from './test-helpers';
import { WIDTH } from './types';
import { visibleTiles } from './fov';
import { computeArmourClass } from './abilities';
import { newGame } from './game';
import { options } from './test-helpers';

function quaff(type: string, setup?: (state: ReturnType<typeof arena>) => void) {
  const state = arena(`potion-${type}`);
  state.hero.hp = 5;
  state.hero.hpMax = 12;
  setup?.(state);
  const potion = giveItem(state, type);
  return act(state, { type: 'quaff', item: potion.id });
}

describe('potions', () => {
  it('identify exactly when the original makes them known', () => {
    const identifies: Array<[string, boolean]> = [
      ['potion:healing', true],
      ['potion:extra healing', true],
      ['potion:fruit juice', true],
      ['potion:sickness', true],
      ['potion:paralysis', true],
      ['potion:gain strength', true],
      ['potion:gain level', true],
      ['potion:speed', true],
      ['potion:blindness', true],
      ['potion:confusion', true],
      ['potion:levitation', true],
      ['potion:invisibility', true],
      ['potion:restore strength', false],
      ['potion:booze', false],
    ];
    for (const [type, expected] of identifies) {
      const result = quaff(type);
      const event = result.events.find((e) => e.type === 'quaffed');
      expect(event, type).toBeTruthy();
      expect(isTypeKnown(result.state, type), type).toBe(expected);
      if (event?.type === 'quaffed') expect(event.identified, type).toBe(expected);
    }
  });

  it('does not identify monster or object detection when there is nothing to detect', () => {
    expect(isTypeKnown(quaff('potion:monster detection').state, 'potion:monster detection')).toBe(
      false,
    );
    expect(isTypeKnown(quaff('potion:object detection').state, 'potion:object detection')).toBe(
      false,
    );
    const withMonster = quaff('potion:monster detection', (s) =>
      addMonster(s, monster({ id: 600, kind: 'jackal', x: 20, y: 10 })),
    );
    expect(isTypeKnown(withMonster.state, 'potion:monster detection')).toBe(true);
    expect(withMonster.state.hero.sensing).toBeGreaterThan(0);
  });

  it('heals, and raises the maximum only when already full', () => {
    const healed = quaff('potion:healing');
    expect(healed.state.hero.hp).toBeGreaterThan(5);
    const full = arena('full');
    const potion = giveItem(full, 'potion:healing');
    const max = full.hero.hpMax;
    const after = act(full, { type: 'quaff', item: potion.id }).state;
    expect(after.hero.hpMax).toBe(max + 1);
  });

  it('timed potions set their clocks', () => {
    expect(quaff('potion:blindness').state.hero.blinded).toBeGreaterThan(240);
    expect(quaff('potion:confusion').state.hero.confused).toBeGreaterThan(14);
    expect(quaff('potion:speed').state.hero.hasted).toBeGreaterThan(95);
    expect(extrasOf(quaff('potion:levitation').state).levitating).toBeGreaterThan(0);
    expect(extrasOf(quaff('potion:invisibility').state).invisible).toBeGreaterThan(25);
    const level = quaff('potion:gain level').state.hero;
    expect(level.level).toBe(2);
    const sick = quaff('potion:sickness').state.hero;
    expect(sick.strength).toBeLessThan(10);
  });

  it('paralysis lets the world act while the hero is held', () => {
    const state = arena('paralysis');
    addMonster(state, monster({ id: 601, kind: 'jackal', x: 11, y: 10, hp: 4, hpMax: 4 }));
    const potion = giveItem(state, 'potion:paralysis');
    const result = act(state, { type: 'quaff', item: potion.id });
    expect(result.state.turn).toBeGreaterThan(state.turn + 20);
    expect(result.events.filter((e) => e.type === 'attack').length).toBeGreaterThan(10);
  });

  it('shows the look of an unknown potion and the real name once known', () => {
    let state = newGame(options('names', { role: 'mage' }));
    const potion = state.hero.inventory.find((i) => i.type.startsWith('potion:'))!;
    const unknown = displayName(state, potion);
    expect(unknown.known).toBe(false);
    expect(unknown.appearance).toBe(state.appearances[potion.type]);
    state = act(state, { type: 'label', objectType: potion.type, text: 'mine' }).state;
    expect(displayName(state, potion).label).toBe('mine');
    expect(displayName(state, { ...potion, type: 'food:food ration' }).known).toBe(true);
  });
});

describe('scrolls', () => {
  function read(type: string, setup?: (state: ReturnType<typeof arena>) => void) {
    const state = arena(`scroll-${type}`);
    setup?.(state);
    const scroll = giveItem(state, type);
    return { state, result: act(state, { type: 'read', item: scroll.id }) };
  }

  it('magic mapping remembers every dug square and identifies', () => {
    const { result } = read('scroll:magic mapping');
    const floor = result.state.floors[1]!;
    const dug = floor.tiles.filter((t) => t !== 'rock').length;
    expect(floor.remembered.length).toBeGreaterThanOrEqual(dug);
    expect(isTypeKnown(result.state, 'scroll:magic mapping')).toBe(true);
  });

  it('light adds oil, capped, and identifies when sighted', () => {
    const { result } = read('scroll:light', (s) => (s.hero.oil = 500));
    expect(result.state.hero.oil).toBe(699);
    expect(isTypeKnown(result.state, 'scroll:light')).toBe(true);
    const blind = read('scroll:light', (s) => {
      s.hero.oil = 500;
      s.hero.blinded = 50;
      s.discoveries['scroll:light'] = { known: true };
    });
    expect(isTypeKnown(blind.result.state, 'scroll:light')).toBe(true);
  });

  it('teleportation moves the hero to another floor square', () => {
    const { state, result } = read('scroll:teleportation');
    expect(result.state.hero.x !== state.hero.x || result.state.hero.y !== state.hero.y).toBe(true);
    expect(result.state.floors[1]!.tiles[result.state.hero.y * WIDTH + result.state.hero.x]).toBe(
      'floor',
    );
  });

  it('enchant armour improves a worn piece and enchant weapon the wielded one', () => {
    const state = arena('enchant');
    const armourBefore = state.hero.armourClass;
    const scroll = giveItem(state, 'scroll:enchant armor');
    const result = act(state, { type: 'read', item: scroll.id });
    expect(result.state.hero.armourClass).toBe(armourBefore - 1);

    const weapon = arena('enchant');
    const enchant = giveItem(weapon, 'scroll:enchant weapon');
    const done = act(weapon, { type: 'read', item: enchant.id });
    const sword = done.state.hero.inventory.find((i) => i.id === weapon.hero.wielded)!;
    expect(sword.enchantment).toBeGreaterThanOrEqual(1);
  });

  it('destroy armour turns body armour to dust', () => {
    const { state, result } = read('scroll:destroy armor');
    expect(result.state.hero.armourClass).toBeGreaterThan(state.hero.armourClass);
    expect(result.state.hero.inventory.length).toBe(state.hero.inventory.length - 2);
  });

  it('remove curse clears the curse on worn things', () => {
    const state = arena('curse');
    const cursedArmour = state.hero.inventory.find((i) => state.hero.worn.includes(i.id))!;
    cursedArmour.cursed = true;
    const scroll = giveItem(state, 'scroll:remove curse');
    const done = act(state, { type: 'read', item: scroll.id }).state;
    expect(done.hero.inventory.find((i) => i.id === cursedArmour.id)!.cursed).toBe(false);
  });

  it('taming makes an adjacent monster a pet', () => {
    const { result } = read('scroll:taming', (s) =>
      addMonster(s, monster({ id: 610, kind: 'jackal', x: 11, y: 10 })),
    );
    expect(result.state.floors[1]!.monsters.find((m) => m.id === 610)!.tame).toBe(true);
  });

  it('create monster adds a monster next to the hero', () => {
    const { state, result } = read('scroll:create monster');
    expect(result.state.floors[1]!.monsters.length).toBeGreaterThan(
      state.floors[1]!.monsters.length,
    );
  });

  it('fire burns the hero and scorches neighbours', () => {
    const { state, result } = read('scroll:fire', (s) => {
      s.hero.hp = s.hero.hpMax = 30;
      addMonster(
        s,
        monster({ id: 611, kind: 'gnome', x: 11, y: 10, hp: 30, hpMax: 30, asleep: true }),
      );
    });
    expect(result.state.hero.hpMax).toBeLessThan(state.hero.hpMax);
    expect(isTypeKnown(result.state, 'scroll:fire')).toBe(true);
  });

  it('amnesia forgets what is out of view and keeps discoveries', () => {
    const state = arena('amnesia');
    state.floors[1]!.remembered = Array.from({ length: 1500 }, (_, i) => i);
    state.discoveries['potion:healing'] = { known: true };
    const scroll = giveItem(state, 'scroll:amnesia');
    const after = act(state, { type: 'read', item: scroll.id }).state;
    expect(after.floors[1]!.remembered.length).toBeLessThan(visibleTiles(after).size + 5);
    expect(after.discoveries['potion:healing']!.known).toBe(true);
  });

  it('identify names the first unknown thing in the bag', () => {
    let state = newGame(options('identify', { role: 'mage' }));
    const unknownBefore = state.hero.inventory.filter((i) => !isTypeKnown(state, i.type)).length;
    const scroll = giveItem(state, 'scroll:identify');
    state = act(state, { type: 'read', item: scroll.id }).state;
    const unknownAfter = state.hero.inventory.filter((i) => !isTypeKnown(state, i.type)).length;
    expect(unknownAfter).toBeLessThan(unknownBefore);
    expect(isTypeKnown(state, 'scroll:identify')).toBe(true);
  });

  it('genocide and punishment are not available yet and cost nothing', () => {
    for (const type of ['scroll:genocide', 'scroll:punishment']) {
      const { state, result } = read(type);
      expect(result.events).toEqual([{ type: 'nothingHappens', why: 'notInThisFloor' }]);
      expect(result.state.turn).toBe(state.turn);
    }
  });
});

describe('wielding, wearing and throwing', () => {
  it('wield and wear change armour class by the original rule', () => {
    const state = arena('wear');
    expect(state.hero.armourClass).toBe(computeArmourClass(state.hero));
    const plate = giveItem(state, 'armour:plate mail');
    const refused = act(state, { type: 'wear', item: plate.id });
    expect(refused.events).toEqual([{ type: 'nothingHappens', why: 'slotTaken' }]);

    const bare = arena('wear');
    bare.hero.worn = [];
    bare.hero.armourClass = 10;
    const mail = giveItem(bare, 'armour:plate mail');
    const worn = act(bare, { type: 'wear', item: mail.id });
    expect(worn.state.hero.armourClass).toBe(10 - (10 - 3));
    const off = act(worn.state, { type: 'takeOff', item: mail.id });
    expect(off.state.hero.armourClass).toBe(10);
  });

  it('wielding a different weapon and bare hands', () => {
    const state = arena('wield');
    const mace = giveItem(state, 'weapon:mace');
    const wielded = act(state, { type: 'wield', item: mace.id });
    expect(wielded.state.hero.wielded).toBe(mace.id);
    const empty = act(wielded.state, { type: 'wield', item: -1 });
    expect(empty.state.hero.wielded).toBeNull();
    const cursed = arena('wield');
    cursed.hero.inventory.find((i) => i.id === cursed.hero.wielded)!.cursed = true;
    const second = giveItem(cursed, 'weapon:mace');
    expect(act(cursed, { type: 'wield', item: second.id }).events).toEqual([
      { type: 'nothingHappens', why: 'welded' },
    ]);
  });

  it('thrown darts hit a monster in their path and may be lost', () => {
    let hits = 0;
    let lost = 0;
    for (let n = 0; n < 60; n += 1) {
      const state = arena(`throw-${n}`);
      state.hero.level = 5;
      addMonster(
        state,
        monster({ id: 620, kind: 'gnome', x: 14, y: 10, hp: 300, hpMax: 300, asleep: true }),
      );
      const darts = giveItem(state, 'weapon:dart', { quantity: 5 });
      const result = act(state, { type: 'throw', item: darts.id, dx: 1, dy: 0 });
      const strike = result.events.find((e) => e.type === 'attack');
      if (strike && strike.type === 'attack' && strike.hit) {
        hits += 1;
        const onFloor = result.state.floors[1]!.items.some((e) => e.item.type === 'weapon:dart');
        if (!onFloor) lost += 1;
      }
    }
    expect(hits).toBeGreaterThan(20);
    expect(lost).toBeGreaterThan(5);
    expect(lost).toBeLessThan(hits);
  });

  it('a thrown item without a target lands at the end of its range', () => {
    const state = arena('throw');
    const dagger = giveItem(state, 'weapon:dagger');
    const result = act(state, { type: 'throw', item: dagger.id, dx: 1, dy: 0 });
    const landed = result.state.floors[1]!.items.find((e) => e.item.type === 'weapon:dagger')!;
    expect(landed.x).toBe(18);
  });
});

describe('remains', () => {
  it('a slain monster may leave remains that can be eaten, and they rot after 250 turns', () => {
    let remains = 0;
    for (let n = 0; n < 80; n += 1) {
      const state = arena(`remains-${n}`);
      state.hero.strength = 18;
      addMonster(
        state,
        monster({ id: 630, kind: 'gnome', x: 11, y: 10, hp: 1, hpMax: 1, asleep: true }),
      );
      const result = act(state, { type: 'move', dx: 1, dy: 0 });
      if (result.state.floors[1]!.items.some((e) => e.item.type === 'food:dead gnome'))
        remains += 1;
    }
    expect(remains).toBeGreaterThan(10);
    expect(remains).toBeLessThan(70);

    let state = arena('rot');
    state.floors[1]!.items.push({
      item: {
        id: 70,
        type: 'food:dead gnome',
        quantity: 1,
        enchantment: state.turn,
        cursed: false,
        known: false,
      },
      x: 20,
      y: 10,
    });
    state.hero.hp = state.hero.hpMax = 99999;
    state.hero.nutrition = 99999;
    for (let n = 0; n < 251; n += 1) state = act(state, { type: 'wait' }).state;
    expect(state.floors[1]!.items.some((e) => e.item.type === 'food:dead gnome')).toBe(false);
  });
});

describe('picking up, by weight (hack.c:490)', () => {
  function laden(type: string, quantity: number) {
    const state = arena('weight');
    state.hero.inventory = [];
    state.hero.wielded = null;
    state.hero.worn = [];
    state.hero.gold = 0;
    state.hero.strength = 10;
    state.hero.level = 1; // capacity 5 × (10 + 1) = 55
    state.floors[1]!.items.push({
      item: { id: 900, type, quantity, enchantment: 0, cursed: false, known: false },
      x: 10,
      y: 10,
    });
    return state;
  }

  it('leaves a thing too heavy to lift where it lies', () => {
    const { state, events } = act(laden('rock:enormous rock', 1), { type: 'pickUp' });
    expect(events).toContainEqual({ type: 'nothingHappens', why: 'tooHeavy' });
    expect(state.hero.inventory).toHaveLength(0);
    expect(state.floors[1]!.items.some((e) => e.item.id === 900)).toBe(true);
  });

  it('lifts only the part of a stack that fits', () => {
    const before = laden('armour:plate mail', 10); // 8 each: six fit in 55
    const { state } = act(before, { type: 'pickUp' });
    expect(state.hero.inventory.find((i) => i.type === 'armour:plate mail')?.quantity).toBe(6);
    expect(
      state.floors[1]!.items.find((e) => e.item.type === 'armour:plate mail')?.item.quantity,
    ).toBe(4);
    // The state before the action is untouched.
    expect(before.floors[1]!.items.find((e) => e.item.id === 900)?.item.quantity).toBe(10);
  });
});
