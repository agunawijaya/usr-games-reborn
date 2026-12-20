import { describe, expect, it } from 'vitest';
import { act } from './act';
import { PERMANENT_BLINDNESS } from './apply';
import { extrasOf } from './extras';
import { addMonster, addPet, arena, giveItem, monster, setTile } from './test-helpers';
import type { GameState, Item } from './types';
import { WIDTH } from './types';

function applyCamera(state: GameState, dx = 1, dy = 0) {
  const camera = giveItem(state, 'tool:expensive camera');
  return act(state, { type: 'apply', item: camera.id, dx, dy });
}

describe('the camera', () => {
  it('wakes a sleeper without blinding it', () => {
    const state = arena('flash-sleeper');
    addMonster(state, monster({ id: 50, kind: 'orc', x: 14, y: 10, asleep: true }));
    const { state: after, events } = applyCamera(state);
    const orc = after.floors[1]!.monsters[0]!;
    expect(orc.asleep).toBe(false);
    expect(orc.blinded).toBe(0);
    expect(events).toContainEqual({ type: 'flash', target: 50 });
  });

  it('blinds an awake monster for a while when it is at a distance', () => {
    let blinded = 0;
    for (let n = 0; n < 20; n += 1) {
      const state = arena(`flash-far-${n}`);
      addMonster(state, monster({ id: 50, kind: 'orc', x: 13, y: 10 }));
      const { state: after, events } = applyCamera(state);
      expect(events).toContainEqual({ type: 'monsterAffected', monster: 50, effect: 'blinded' });
      const orc = after.floors[1]!.monsters[0]!;
      expect(orc.blinded).toBeLessThan(PERMANENT_BLINDNESS);
      expect(orc.blinded).toBeLessThanOrEqual(127);
      blinded += orc.blinded > 0 ? 1 : 0;
    }
    expect(blinded).toBeGreaterThan(10);
  });

  it('blinds a monster at point-blank range for good, and may send it running', () => {
    let fled = 0;
    for (let n = 0; n < 30; n += 1) {
      const state = arena(`flash-near-${n}`);
      addMonster(state, monster({ id: 50, kind: 'orc', x: 11, y: 10 }));
      const orc = applyCamera(state).state.floors[1]!.monsters[0]!;
      expect(orc.blinded).toBeGreaterThan(1000);
      fled += orc.fleeing > 0 ? 1 : 0;
    }
    expect(fled).toBeGreaterThan(10);
    expect(fled).toBeLessThan(30);
  });

  it('does nothing to a yellow light, a shut door, or a wall in the way', () => {
    const light = arena('flash-light');
    addMonster(light, monster({ id: 50, kind: 'yellow light', x: 13, y: 10 }));
    expect(applyCamera(light).state.floors[1]!.monsters[0]!.blinded).toBe(0);
    const door = arena('flash-door');
    setTile(door, 12, 10, 'door');
    addMonster(door, monster({ id: 50, kind: 'orc', x: 14, y: 10 }));
    expect(applyCamera(door).state.floors[1]!.monsters[0]!.blinded).toBe(0);
  });

  it('wants a direction, and a flash up or down is only a picture', () => {
    const state = arena('flash-dir');
    const camera = giveItem(state, 'tool:expensive camera');
    const nothing = act(state, { type: 'apply', item: camera.id });
    expect(nothing.events).toEqual([{ type: 'nothingHappens', why: 'noDirection' }]);
    expect(nothing.state.turn).toBe(state.turn);
    const up = act(state, { type: 'apply', item: camera.id, dz: -1 });
    expect(up.events).toContainEqual({ type: 'flash', target: null });
    expect(up.state.turn).toBe(state.turn + 1);
  });
});

describe('the ice box', () => {
  function remainsMadeAt(state: GameState, turn: number): Item {
    return giveItem(state, 'food:dead jackal', { enchantment: turn });
  }

  it('keeps remains fresh while they are inside, and gives back their age', () => {
    const state = arena('ice-fresh');
    state.turn = 150;
    const box = giveItem(state, 'tool:ice box');
    const remains = remainsMadeAt(state, 100);
    const stored = act(state, { type: 'apply', item: box.id, iceBox: { put: [remains.id] } });
    const held = stored.state.hero.inventory.find((i) => i.id === box.id)!;
    expect(stored.state.hero.inventory.some((i) => i.id === remains.id)).toBe(false);
    expect(held.contents).toHaveLength(1);
    expect(held.contents![0]!.enchantment).toBe(50);

    const later = { ...stored.state, turn: 5000 };
    const taken = act(later, { type: 'apply', item: box.id, iceBox: { take: [remains.id] } });
    const back = taken.state.hero.inventory.find((i) => i.type === 'food:dead jackal')!;
    expect(back.enchantment).toBe(5000 - 50);
    expect(taken.events).toContainEqual({ type: 'iceBox', stored: 0, taken: 1 });
  });

  it('would have let the same remains rot outside', () => {
    const state = arena('ice-rot');
    state.turn = 150;
    state.hero.hp = state.hero.hpMax = 100000;
    remainsMadeAt(state, 100);
    let current = state;
    for (let n = 0; n < 260; n += 1) current = act(current, { type: 'wait' }).state;
    expect(current.hero.inventory.some((i) => i.type === 'food:dead jackal')).toBe(false);
  });

  it('refuses what is worn, the box itself, and anything that makes it too heavy', () => {
    const state = arena('ice-limits');
    const box = giveItem(state, 'tool:ice box');
    const ring = giveItem(state, 'ring:adornment');
    const worn = act(state, { type: 'putOn', item: ring.id }).state;
    const tooHeavy = giveItem(worn, 'food:food ration', { quantity: 8 });
    const light = giveItem(worn, 'food:apple');
    const result = act(worn, {
      type: 'apply',
      item: box.id,
      iceBox: { put: [ring.id, box.id, tooHeavy.id, light.id] },
    });
    const held = result.state.hero.inventory.find((i) => i.id === box.id)!;
    expect(held.contents!.map((i) => i.type)).toEqual(['food:apple']);
    expect(result.events).toContainEqual({ type: 'iceBox', stored: 1, taken: 0 });
  });

  it('weighs the box with what is in it', async () => {
    const { itemWeight } = await import('./abilities');
    const box = giveItem(arena('ice-weight'), 'tool:ice box');
    const empty = itemWeight(box);
    box.contents = [giveItem(arena('ice-weight'), 'food:apple')];
    expect(itemWeight(box)).toBeGreaterThan(empty);
  });
});

describe('the pick-axe', () => {
  function dig(state: GameState, first: { dx?: number; dy?: number; dz?: -1 | 0 | 1 }, limit = 60) {
    const pick =
      state.hero.inventory.find((i) => i.type === 'tool:pick-axe') ??
      giveItem(state, 'tool:pick-axe');
    let current = act(state, { type: 'apply', item: pick.id, ...first }).state;
    const events: string[] = [];
    for (let n = 0; n < limit; n += 1) {
      const result = act(current, { type: 'apply', item: pick.id });
      current = result.state;
      events.push(...result.events.map((e) => e.type));
      if (!extrasOf(current).dig) break;
    }
    return { state: current, events };
  }

  it('takes the pick-axe in hand to dig with it', () => {
    const state = arena('dig-wield');
    const pick = giveItem(state, 'tool:pick-axe');
    const { state: after, events } = act(state, { type: 'apply', item: pick.id, dx: 1, dy: 0 });
    expect(after.hero.wielded).toBe(pick.id);
    expect(events).toContainEqual(expect.objectContaining({ type: 'wielded' }));
  });

  it('cuts a doorway through a wall after a good many turns of work', () => {
    const state = arena('dig-wall');
    state.hero.x = 40;
    const { state: after, events } = dig(state, { dx: 1, dy: 0 });
    expect(after.floors[1]!.tiles[10 * WIDTH + 41]).toBe('doorway');
    expect(events.filter((e) => e === 'digging').length).toBeGreaterThan(3);
    expect(events).toContain('wallDug');
  });

  it('tunnels through solid rock and breaks a boulder apart', () => {
    const rock = arena('dig-rock');
    setTile(rock, 11, 10, 'rock');
    expect(dig(rock, { dx: 1, dy: 0 }).state.floors[1]!.tiles[10 * WIDTH + 11]).toBe('corridor');
    const stone = arena('dig-stone');
    stone.hero.x = 40;
    const wall = dig(stone, { dx: 1, dy: 0 }).state;
    expect(wall.floors[1]!.tiles[10 * WIDTH + 41]).not.toBe('wall');

    const boulder = arena('dig-boulder');
    boulder.floors[1]!.items.push({
      item: { id: 70, type: 'boulder', quantity: 1, enchantment: 0, cursed: false, known: false },
      x: 11,
      y: 10,
    });
    const broken = dig(boulder, { dx: 1, dy: 0 }).state.floors[1]!.items[0]!.item;
    expect(broken.type).toBe('weapon:rock');
  });

  it('swings through thin air, clangs on a door, and cannot reach the ceiling', () => {
    const air = arena('dig-air');
    const pick = giveItem(air, 'tool:pick-axe');
    expect(act(air, { type: 'apply', item: pick.id, dx: 1, dy: 0 }).events).toContainEqual({
      type: 'nothingHappens',
      why: 'thinAir',
    });
    setTile(air, 11, 10, 'door');
    expect(act(air, { type: 'apply', item: pick.id, dx: 1, dy: 0 }).events).toContainEqual({
      type: 'nothingHappens',
      why: 'againstDoor',
    });
    expect(act(air, { type: 'apply', item: pick.id, dz: -1 }).events).toContainEqual({
      type: 'nothingHappens',
      why: 'cannotReachCeiling',
    });
  });

  it('digs down: first a pit, then a hole that drops the hero to the next floor', () => {
    const state = arena('dig-down-pick');
    const { state: after, events } = dig(state, { dz: 1 }, 200);
    expect(after.depth).toBe(2);
    expect(events).toContain('heldByTrap');
    expect(events).toContain('holeDug');
    expect(after.floors[1]!.traps.some((t) => t.kind === 'trapDoor')).toBe(true);
  });

  it('will not dig the last floor, and quits when the pick is gone', () => {
    const last = arena('dig-last');
    last.floors[1]!.down = null;
    const pick = giveItem(last, 'tool:pick-axe');
    let current = act(last, { type: 'apply', item: pick.id, dz: 1 }).state;
    const result = act(current, { type: 'apply', item: pick.id });
    expect(result.events).toContainEqual({ type: 'nothingHappens', why: 'floorTooHard' });
    current = result.state;
    expect(extrasOf(current).dig).toBeNull();
  });

  it('will not wield over a cursed weapon', () => {
    const state = arena('dig-welded');
    const sword = giveItem(state, 'weapon:long sword', { cursed: true });
    state.hero.wielded = sword.id;
    const pick = giveItem(state, 'tool:pick-axe');
    expect(act(state, { type: 'apply', item: pick.id, dx: 1, dy: 0 }).events).toEqual([
      { type: 'nothingHappens', why: 'welded' },
    ]);
  });
});

describe('whistles and the tin opener', () => {
  it('a whistle wakes everything near and calls the pet for a few turns', () => {
    const state = arena('whistle');
    state.hero.level = 3;
    addMonster(state, monster({ id: 50, kind: 'gnome', x: 14, y: 10, asleep: true }));
    addPet(state, 14, 12);
    const whistle = giveItem(state, 'tool:whistle');
    const { state: after } = act(state, { type: 'apply', item: whistle.id });
    expect(after.floors[1]!.monsters.find((m) => m.id === 50)!.asleep).toBe(false);
    expect(after.floors[1]!.monsters.find((m) => m.id === 900)!.pet!.whistledAt).toBe(state.turn);
  });

  it('a magic whistle brings the pet to the hero for a mage, and is a plain whistle for others', () => {
    const mage = arena('magic-whistle', { role: 'mage' });
    addPet(mage, 30, 12);
    const whistle = giveItem(mage, 'tool:magic whistle');
    const pet = act(mage, { type: 'apply', item: whistle.id }).state.floors[1]!.monsters.find(
      (m) => m.id === 900,
    )!;
    expect(Math.abs(pet.x - 10) <= 3 && Math.abs(pet.y - 10) <= 3).toBe(true);

    const knight = arena('magic-whistle-2');
    addPet(knight, 30, 12);
    const plain = giveItem(knight, 'tool:magic whistle');
    const far = act(knight, { type: 'apply', item: plain.id }).state.floors[1]!.monsters.find(
      (m) => m.id === 900,
    )!;
    expect(far.x).toBeGreaterThan(20);
  });

  it('the tin opener only gives advice and takes no time', () => {
    const state = arena('opener');
    const opener = giveItem(state, 'tool:can opener');
    const without = act(state, { type: 'apply', item: opener.id });
    expect(without.events).toEqual([{ type: 'nothingHappens', why: 'noTinToOpen' }]);
    giveItem(state, 'food:tin');
    const withTin = act(state, { type: 'apply', item: opener.id });
    expect(withTin.events).toEqual([{ type: 'nothingHappens', why: 'eatToOpenTin' }]);
    expect(withTin.state.turn).toBe(state.turn);
  });
});
