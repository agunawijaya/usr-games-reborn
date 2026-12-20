import { describe, expect, it } from 'vitest';
import { act } from './act';
import { extrasOf } from './extras';
import { addMonster, arena, monster } from './test-helpers';
import type { Action, GameEvent, GameState, Item, Monster } from './types';

const wait: Action = { type: 'wait' };

function amulet(overrides: Partial<Item> = {}): Item {
  return {
    id: 0,
    type: 'amulet:amulet of Yendor',
    quantity: 1,
    enchantment: 0,
    cursed: false,
    known: true,
    ...overrides,
  };
}

function withWizard(seed: string, overrides: Partial<Monster> = {}, x = 11): GameState {
  const state = arena(seed);
  state.hero.hp = state.hero.hpMax = 100000;
  extrasOf(state).places.amuletMade = true;
  addMonster(
    state,
    monster({ id: 50, kind: 'wizard of Yendor', x, y: 10, hp: 90, hpMax: 90, ...overrides }),
  );
  return state;
}

describe('the Wizard of Yendor', () => {
  it('stirs from sleep only once the real Amulet is carried', () => {
    const calm = withWizard('wiz-calm', { asleep: true }, 30);
    let current = calm;
    for (let n = 0; n < 300; n += 1) current = act(current, wait).state;
    expect(current.floors[1]!.monsters.find((m) => m.id === 50)!.asleep).toBe(true);

    const state = withWizard('wiz-wake', { asleep: true }, 30);
    state.hero.inventory.push({ ...amulet(), id: 900 });
    state.carriesAmulet = true;
    let woken = false;
    let events: GameEvent[] = [];
    current = state;
    for (let n = 0; n < 400 && !woken; n += 1) {
      const result = act(current, wait);
      current = result.state;
      events = events.concat(result.events);
      woken = !current.floors[1]!.monsters.find((m) => m.id === 50)!.asleep;
    }
    expect(woken).toBe(true);
    expect(events).toContainEqual({ type: 'wizardActed', monster: 50, act: 'noticed' });
  });

  it('a copy of the Amulet does not wake him', () => {
    const state = withWizard('wiz-copy', { asleep: true }, 30);
    state.hero.inventory.push({ ...amulet({ enchantment: -1 }), id: 900 });
    let current = state;
    for (let n = 0; n < 300; n += 1) current = act(current, wait).state;
    expect(current.floors[1]!.monsters.find((m) => m.id === 50)!.asleep).toBe(true);
  });

  it('leaves the floor with the Amulet in hand and turns up on the next floor the hero visits', () => {
    const state = withWizard('wiz-vanish', { inventory: [{ ...amulet(), id: 800 }] });
    let current = state;
    let vanished = false;
    for (let n = 0; n < 60 && !vanished; n += 1) {
      const result = act(current, wait);
      current = result.state;
      vanished = result.events.some((e) => e.type === 'monsterVanished' && e.why === 'wizardLeft');
    }
    expect(vanished).toBe(true);
    expect(current.floors[1]!.monsters.find((m) => m.id === 50)).toBeUndefined();
    expect(extrasOf(current).places.fallen.map((m) => m.id)).toEqual([50]);

    current.hero.x = 38;
    current.hero.y = 14;
    const down = act(current, { type: 'descend' }).state;
    expect(down.floors[2]!.monsters.some((m) => m.id === 50 && m.inventory.length === 1)).toBe(
      true,
    );
  });

  it('walks to an Amulet lying on the floor and picks it up when the hero has none', () => {
    const state = withWizard('wiz-fetch');
    state.floors[1]!.items.push({ item: { ...amulet(), id: 801 }, x: 30, y: 12 });
    let events: GameEvent[] = [];
    let current = state;
    for (let n = 0; n < 40; n += 1) {
      const result = act(current, wait);
      current = result.state;
      events = events.concat(result.events);
      if (events.some((e) => e.type === 'wizardActed' && e.act === 'fetchedAmulet')) break;
    }
    expect(events).toContainEqual({ type: 'wizardActed', monster: 50, act: 'fetchedAmulet' });
    expect(current.floors[1]!.items.some((e) => e.item.type === 'amulet:amulet of Yendor')).toBe(
      false,
    );
  });

  it('now and then takes the Amulet from the hero when he hits', () => {
    let stolen = false;
    for (let n = 0; n < 500 && !stolen; n += 1) {
      const state = withWizard(`wiz-steal-${n}`);
      state.hero.inventory.push({ ...amulet(), id: 900 });
      state.carriesAmulet = true;
      const result = act(state, wait);
      if (result.events.some((e) => e.type === 'amuletLost')) {
        stolen = true;
        expect(result.state.carriesAmulet).toBe(false);
        expect(result.state.hero.inventory.some((i) => i.type === 'amulet:amulet of Yendor')).toBe(
          false,
        );
        expect(result.state.floors[1]!.monsters.find((m) => m.id === 50)!.inventory).toHaveLength(
          1,
        );
      }
    }
    expect(stolen).toBe(true);
  });

  it('works magic from a distance in line: curses, summons, wakes the floor, doubles himself, hastens and shoots', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 6; seed += 1) {
      let current = withWizard(`wiz-magic-${seed}`, {}, 14);
      current.hero.hp = current.hero.hpMax = 1000000;
      addMonster(current, monster({ id: 60, kind: 'gnome', x: 30, y: 13, asleep: true }));
      current.hero.inventory.push({ ...amulet(), id: 900 });
      for (let n = 0; n < 900 && current.status === 'playing'; n += 1) {
        const result = act(current, wait);
        current = result.state;
        current.hero.hp = current.hero.hpMax;
        for (const e of result.events) {
          if (e.type === 'wizardActed') seen.add(e.act);
          if (e.type === 'rayPath' && e.by === 50) seen.add('ray');
        }
      }
    }
    for (const act of ['cursed', 'chanted', 'summoned', 'aggravated', 'sped', 'thundered', 'ray']) {
      expect(seen.has(act), act).toBe(true);
    }
  });

  it('a cancelled Wizard only gestures and curses until he shakes it off', () => {
    const state = withWizard('wiz-cancelled', { cancelled: true }, 14);
    let current = state;
    const acts = new Set<string>();
    for (let n = 0; n < 300; n += 1) {
      const result = act(current, wait);
      current = result.state;
      for (const e of result.events) if (e.type === 'wizardActed') acts.add(e.act);
      if (!current.floors[1]!.monsters.find((m) => m.id === 50)!.cancelled) break;
    }
    expect([...acts].every((a) => a === 'cursed')).toBe(true);
  });

  it('may double himself, the double passing for another creature', () => {
    let found: Monster | undefined;
    for (let seed = 0; seed < 40 && !found; seed += 1) {
      let current = withWizard(`wiz-clone-${seed}`, {}, 14);
      for (let n = 0; n < 600 && !found; n += 1) {
        current = act(current, wait).state;
        current.hero.hp = current.hero.hpMax;
        found = current.floors[1]!.monsters.find(
          (m) => m.kind === 'wizard of Yendor' && m.id !== 50,
        );
      }
    }
    expect(found?.appearsAs).toBeDefined();
  });

  it('jumps to a random spot when badly hurt, and beside a hero standing on the stairs', () => {
    let current = withWizard('wiz-hurt', { hp: 3 }, 25);
    let jumped = false;
    for (let n = 0; n < 30 && !jumped; n += 1) {
      const result = act(current, wait);
      current = result.state;
      jumped = result.events.some((e) => e.type === 'monsterTeleported' && e.monster === 50);
    }
    expect(jumped).toBe(true);

    const stairs = withWizard('wiz-stairs', {}, 25);
    stairs.hero.x = 6;
    stairs.hero.y = 6;
    let beside = false;
    current = stairs;
    for (let n = 0; n < 30 && !beside; n += 1) {
      current = act(current, wait).state;
      const wizard = current.floors[1]!.monsters.find((m) => m.id === 50)!;
      beside = Math.abs(wizard.x - 6) <= 1 && Math.abs(wizard.y - 6) <= 1;
    }
    expect(beside).toBe(true);
  });
});
