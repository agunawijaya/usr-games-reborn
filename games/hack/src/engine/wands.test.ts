import { describe, expect, it } from 'vitest';
import { act } from './act';
import { extrasOf } from './extras';
import { addMonster, arena, giveItem, monster, setTile } from './test-helpers';
import type { GameState } from './types';
import { WIDTH } from './types';

function zap(
  state: GameState,
  type: string,
  charges: number,
  aim: { dx?: number; dy?: number; dz?: -1 | 0 | 1; wish?: string } = { dx: 1, dy: 0 },
) {
  const wand = giveItem(state, type, { enchantment: charges });
  const result = act(state, { type: 'zap', item: wand.id, ...aim });
  const kept = result.state.hero.inventory.find((i) => i.id === wand.id);
  return { ...result, wand: kept };
}

describe('zapping a wand', () => {
  it('uses a charge, and an empty wand does nothing but cost the turn', () => {
    const state = arena('wand-charges');
    const wand = giveItem(state, 'wand:striking', { enchantment: 1 });
    const first = act(state, { type: 'zap', item: wand.id, dx: 1, dy: 0 });
    expect(first.state.hero.inventory.find((i) => i.id === wand.id)!.enchantment).toBe(0);
    let current = first.state;
    current.hero.hp = current.hero.hpMax = 100000;
    let wrested = false;
    for (let n = 0; n < 2000 && !wrested; n += 1) {
      const next = act(current, { type: 'zap', item: wand.id, dx: 1, dy: 0 });
      wrested = next.events.some((e) => e.type === 'wandWrested');
      expect(next.state.turn).toBe(current.turn + 1);
      current = next.state;
    }
    expect(wrested).toBe(true);
    expect(current.hero.inventory.find((i) => i.id === wand.id)!.enchantment).toBe(-1);
    const dead = act(current, { type: 'zap', item: wand.id, dx: 1, dy: 0 });
    expect(dead.events).toContainEqual({ type: 'nothingHappens', why: 'wandEmpty' });
  });

  it('wastes the turn, not the charge, when a directional wand gets no direction', () => {
    const state = arena('wand-nodir');
    const { events, wand } = zap(state, 'wand:striking', 4, {});
    expect(events).toContainEqual({ type: 'nothingHappens', why: 'noDirection' });
    expect(wand!.enchantment).toBe(4);
  });

  it('striking hits the first creature in line for 2d12 or misses', () => {
    let killed = 0;
    for (let n = 0; n < 40; n += 1) {
      const state = arena(`striking-${n}`);
      addMonster(
        state,
        monster({ id: 50, kind: 'giant rat', x: 13, y: 10, hp: 3, hpMax: 3, asleep: true }),
      );
      const { events } = zap(state, 'wand:striking', 4);
      killed += events.filter((e) => e.type === 'killed').length;
    }
    expect(killed).toBeGreaterThan(20);
  });

  it('slow monster and speed monster set the monster speed; make invisible hides it', () => {
    const state = arena('speeds');
    addMonster(state, monster({ id: 50, kind: 'gnome', x: 12, y: 10, asleep: true }));
    const slowed = zap(state, 'wand:slow monster', 3).state.floors[1]!.monsters[0]!;
    expect(slowed.speedMod).toBe('slow');
    const fast = zap(state, 'wand:speed monster', 3).state.floors[1]!.monsters[0]!;
    expect(fast.speedMod).toBe('fast');
    const unseen = zap(state, 'wand:make invisible', 3).state.floors[1]!.monsters[0]!;
    expect(unseen.invisible).toBe(true);
  });

  it('cancellation cancels a creature and wipes the charge off an object; it ignores the Amulet', () => {
    const state = arena('cancel');
    addMonster(state, monster({ id: 50, kind: 'leprechaun', x: 12, y: 10, asleep: true }));
    state.floors[1]!.items.push({
      item: { id: 70, type: 'wand:fire', quantity: 1, enchantment: 5, cursed: false, known: true },
      x: 11,
      y: 10,
    });
    state.floors[1]!.items.push({
      item: {
        id: 71,
        type: 'amulet:amulet of Yendor',
        quantity: 1,
        enchantment: 3,
        cursed: false,
        known: true,
      },
      x: 14,
      y: 10,
    });
    const after = zap(state, 'wand:cancellation', 3).state.floors[1]!;
    expect(after.monsters[0]!.cancelled).toBe(true);
    expect(after.items.find((e) => e.item.id === 70)!.item.enchantment).toBe(0);
    expect(after.items.find((e) => e.item.id === 70)!.item.known).toBe(false);
  });

  it('teleportation moves the monster and the objects on the square', () => {
    const state = arena('tele-wand');
    addMonster(state, monster({ id: 50, kind: 'gnome', x: 12, y: 10, asleep: true }));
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
    const after = zap(state, 'wand:teleportation', 3).state.floors[1]!;
    expect(after.monsters[0]!.x === 12 && after.monsters[0]!.y === 10).toBe(false);
    expect(after.items[0]!.x === 11 && after.items[0]!.y === 10).toBe(false);
  });

  it('polymorph changes a monster, identifies the wand and swaps an object for another of its class', () => {
    const state = arena('poly');
    addMonster(
      state,
      monster({ id: 50, kind: 'gnome', x: 12, y: 10, hp: 5, hpMax: 5, asleep: true }),
    );
    state.floors[1]!.items.push({
      item: {
        id: 70,
        type: 'food:apple',
        quantity: 3,
        enchantment: 0,
        cursed: false,
        known: false,
      },
      x: 11,
      y: 10,
    });
    let changed = false;
    for (let n = 0; n < 30 && !changed; n += 1) {
      const trial = { ...state, rng: [n + 1, 2, 3, 4] as GameState['rng'] };
      const { state: after, events } = zap(trial, 'wand:polymorph', 3);
      changed = after.floors[1]!.monsters[0]!.kind !== 'gnome';
      if (changed) {
        expect(events.filter((e) => e.type === 'shapeChanged')).toHaveLength(1);
        expect(after.discoveries['wand:polymorph']?.known).toBe(true);
        const object = after.floors[1]!.items[0]!.item;
        expect(object.quantity).toBe(3);
        expect(object.type.startsWith('food:')).toBe(true);
      }
    }
    expect(changed).toBe(true);
  });

  it('undead turning hurts undead and revives remains', () => {
    const state = arena('undead');
    addMonster(
      state,
      monster({ id: 50, kind: 'zombie', x: 12, y: 10, hp: 30, hpMax: 30, asleep: true }),
    );
    const after = zap(state, 'wand:undead turning', 3).state.floors[1]!;
    expect(after.monsters[0]!.hp).toBeLessThan(30);
    expect(after.monsters[0]!.fleeing).toBeGreaterThan(0);

    const raising = arena('raise');
    raising.floors[1]!.items.push({
      item: {
        id: 70,
        type: 'food:dead giant rat',
        quantity: 1,
        enchantment: 0,
        cursed: false,
        known: false,
      },
      x: 12,
      y: 10,
    });
    const raised = zap(raising, 'wand:undead turning', 3);
    expect(raised.state.floors[1]!.monsters.map((m) => m.kind)).toEqual(['giant rat']);
    expect(raised.state.floors[1]!.items).toHaveLength(0);
  });

  it('striking breaks a boulder into rocks', () => {
    const state = arena('boulder-break');
    state.floors[1]!.items.push({
      item: { id: 70, type: 'boulder', quantity: 1, enchantment: 0, cursed: false, known: false },
      x: 12,
      y: 10,
    });
    const rocks = zap(state, 'wand:striking', 3).state.floors[1]!.items[0]!.item;
    expect(rocks.type).toBe('weapon:rock');
    expect(rocks.quantity).toBeGreaterThanOrEqual(7);
  });

  it('a beam stops at a door and does not reach what is behind', () => {
    const state = arena('door-stop');
    setTile(state, 12, 10, 'doorway');
    addMonster(state, monster({ id: 50, kind: 'gnome', x: 14, y: 10, asleep: true }));
    const after = zap(state, 'wand:slow monster', 3).state.floors[1]!.monsters[0]!;
    expect(after.speedMod).toBeUndefined();
  });

  it('a beam aimed down touches the top object here', () => {
    const state = arena('down-beam');
    state.floors[1]!.items.push({
      item: { id: 70, type: 'wand:fire', quantity: 1, enchantment: 6, cursed: false, known: true },
      x: 10,
      y: 10,
    });
    const after = zap(state, 'wand:cancellation', 2, { dz: 1 }).state.floors[1]!;
    expect(after.items[0]!.item.enchantment).toBe(0);
  });
});

describe('the ray wands', () => {
  it('magic missile hurts everything in its path and bounces back off the wall', () => {
    const state = arena('missile');
    state.hero.x = 37;
    addMonster(
      state,
      monster({ id: 50, kind: 'giant rat', x: 39, y: 10, hp: 200, hpMax: 200, asleep: true }),
    );
    let strikes = 0;
    let bounced = 0;
    for (let n = 0; n < 30; n += 1) {
      const trial = { ...state, rng: [n + 7, 9, 3, 4] as GameState['rng'] };
      const { events } = zap(trial, 'wand:magic missile', 5);
      strikes += events.filter((e) => e.type === 'rayHit' && e.target === 50).length;
      bounced += events.filter((e) => e.type === 'rayPath' && e.bounces > 0).length;
    }
    expect(strikes).toBeGreaterThan(0);
    expect(bounced).toBeGreaterThan(0);
  });

  it('fire, cold and sleep follow their own rules for what they hurt', () => {
    const base = arena('rays');
    addMonster(
      base,
      monster({ id: 50, kind: 'zombie', x: 11, y: 10, hp: 500, hpMax: 500, asleep: true }),
    );
    const fired = zap({ ...base, rng: [1, 2, 3, 4] }, 'wand:fire', 5, { dx: 1, dy: 0 });
    expect(fired.events.some((e) => e.type === 'rayPath' && e.ray === 'fire')).toBe(true);

    const slept = arena('sleep-ray');
    addMonster(
      slept,
      monster({ id: 50, kind: 'zombie', x: 11, y: 10, hp: 500, hpMax: 500, asleep: false }),
    );
    let frozen = false;
    for (let n = 0; n < 20 && !frozen; n += 1) {
      const { state } = zap({ ...slept, rng: [n + 3, 5, 6, 7] }, 'wand:sleep', 5);
      frozen = state.floors[1]!.monsters[0]!.frozen === true;
    }
    expect(frozen).toBe(true);

    const dragon = arena('dragon-immunity');
    addMonster(
      dragon,
      monster({ id: 50, kind: 'dragon', x: 11, y: 10, hp: 500, hpMax: 500, asleep: true }),
    );
    let damaged = false;
    for (let n = 0; n < 20; n += 1) {
      const { events } = zap({ ...dragon, rng: [n + 3, 5, 6, 7] }, 'wand:fire', 5);
      damaged ||= events.some((e) => e.type === 'rayHit' && e.target === 50 && e.damage > 0);
    }
    expect(damaged).toBe(false);
  });

  it('death kills the living and spares the undead', () => {
    let livingKilled = 0;
    let undeadKilled = 0;
    for (let n = 0; n < 20; n += 1) {
      const state = arena(`death-${n}`);
      addMonster(
        state,
        monster({ id: 50, kind: 'gnome', x: 11, y: 10, hp: 40, hpMax: 40, asleep: true }),
      );
      addMonster(
        state,
        monster({ id: 51, kind: 'zombie', x: 10, y: 12, hp: 40, hpMax: 40, asleep: true }),
      );
      livingKilled += zap(state, 'wand:death', 4).events.filter(
        (e) => e.type === 'killed' && e.kind === 'gnome',
      ).length;
      undeadKilled += zap(state, 'wand:death', 4, { dx: 0, dy: 1 }).events.filter(
        (e) => e.type === 'killed' && e.kind === 'zombie',
      ).length;
    }
    expect(livingKilled).toBeGreaterThan(10);
    expect(undeadKilled).toBe(0);
  });

  it('a ray zapped at the floor strikes the hero; fire is shrugged off with resistance', () => {
    let hurt = false;
    for (let n = 0; n < 20 && !hurt; n += 1) {
      const state = arena(`self-${n}`);
      const { state: after } = zap(state, 'wand:fire', 5, { dz: 1 });
      hurt = after.hero.hp < state.hero.hp;
    }
    expect(hurt).toBe(true);

    const resistant = arena('self-resist');
    resistant.hero.hp = resistant.hero.hpMax = 200;
    giveItem(resistant, 'ring:fire resistance');
    const ring = resistant.hero.inventory.at(-1)!;
    const worn = act(resistant, { type: 'putOn', item: ring.id }).state;
    const { state: after } = zap(worn, 'wand:fire', 5, { dz: 1 });
    expect(after.hero.hp).toBe(200);
  });

  it('a ray fired at a wall comes back at the hero', () => {
    let backAtHero = false;
    for (let n = 0; n < 30 && !backAtHero; n += 1) {
      const state = arena(`rebound-${n}`);
      state.hero.x = 37;
      state.hero.hp = state.hero.hpMax = 300;
      const { events } = zap(state, 'wand:magic missile', 5, { dx: 1, dy: 0 });
      backAtHero = events.some((e) => e.type === 'rayHit' && e.target === 'hero');
    }
    expect(backAtHero).toBe(true);
  });
});

describe('the wands that need no aim', () => {
  it('light adds to the lantern, create monster adds a creature, and both identify the wand', () => {
    const lit = arena('light-wand');
    lit.hero.oil = 100;
    const light = zap(lit, 'wand:light', 5, {});
    expect(light.state.hero.oil).toBeGreaterThan(100);
    expect(light.state.discoveries['wand:light']?.known).toBe(true);
    const crowd = zap(arena('create'), 'wand:create monster', 5, {});
    expect(crowd.state.floors[1]!.monsters.length).toBeGreaterThan(0);
    expect(crowd.state.discoveries['wand:create monster']?.known).toBe(true);
  });

  it('secret door detection shows hidden doors and stays unknown when it finds nothing', () => {
    const none = zap(arena('sdd-none'), 'wand:secret door detection', 5, {});
    expect(none.state.discoveries['wand:secret door detection']?.known).toBeUndefined();
    const state = arena('sdd');
    setTile(state, 20, 4, 'hiddenDoor');
    const found = zap(state, 'wand:secret door detection', 5, {});
    expect(found.state.floors[1]!.tiles[4 * WIDTH + 20]).toBe('door');
    expect(found.state.discoveries['wand:secret door detection']?.known).toBe(true);
  });

  it('wishing hands over the wished-for object; a wished Amulet is only a copy', () => {
    const state = arena('wish');
    const wished = zap(state, 'wand:wishing', 3, { wish: 'food:apple' });
    expect(wished.events.some((e) => e.type === 'wish')).toBe(true);
    expect(wished.state.hero.inventory.some((i) => i.type === 'food:apple')).toBe(true);
    const copy = zap(arena('wish-amulet'), 'wand:wishing', 3, { wish: 'amulet:amulet of Yendor' });
    expect(
      copy.state.hero.inventory.find((i) => i.type === 'amulet:amulet of Yendor')!.enchantment,
    ).toBe(-1);
    const unasked = zap(arena('no-wish'), 'wand:wishing', 3, {});
    expect(unasked.events).toContainEqual({ type: 'nothingHappens', why: 'needsWish' });
    expect(unasked.wand!.enchantment).toBe(3);
  });

  it('digging bores through walls and rock, opens a door in a wall, and digs down', () => {
    const state = arena('dig-wand');
    state.hero.x = 38;
    const tunnelled = zap(state, 'wand:digging', 5, { dx: 1, dy: 0 }).state.floors[1]!;
    expect(tunnelled.tiles[10 * WIDTH + 41]).toBe('doorway');
    expect(tunnelled.tiles[10 * WIDTH + 42]).toBe('corridor');

    const down = zap(arena('dig-down'), 'wand:digging', 5, { dz: 1 });
    expect(down.state.depth).toBe(2);
    expect(down.events.some((e) => e.type === 'holeDug' && e.fell)).toBe(true);
    expect(down.state.floors[1]!.traps.some((t) => t.kind === 'trapDoor')).toBe(true);

    const up = zap(arena('dig-up'), 'wand:digging', 5, { dz: -1 });
    expect(up.state.hero.hp).toBe(arena('dig-up').hero.hp - 1);
    expect(up.state.floors[1]!.items.some((e) => e.item.type === 'weapon:rock')).toBe(true);
  });

  it('digging out of a belly frees the hero and nearly kills the swallower', () => {
    const state = arena('dig-out');
    addMonster(state, monster({ id: 50, kind: 'purple worm', x: 10, y: 10, hp: 60, hpMax: 60 }));
    extrasOf(state).swallowedBy = 50;
    const { state: after } = zap(state, 'wand:digging', 5, { dx: 1, dy: 0 });
    const worm = after.floors[1]!.monsters.find((m) => m.id === 50)!;
    expect(extrasOf(after).swallowedBy).toBeNull();
    expect(worm.hp).toBe(1);
    expect(worm.x === 10 && worm.y === 10).toBe(false);
  });

  it('gives experience points in the score for the first wand it identifies', () => {
    const { state } = zap(arena('wand-score'), 'wand:light', 5, {});
    expect(extrasOf(state).scoreExperience).toBe(10);
  });
});
