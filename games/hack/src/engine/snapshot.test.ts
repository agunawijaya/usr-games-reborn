import { describe, expect, it } from 'vitest';
import { floorToAscii } from './generate/ascii';
import { newGame } from './game';
import { options } from './test-helpers';
import type { Role } from './types';

const ROLES: Role[] = ['tourist', 'caver', 'brawler', 'knight', 'hunter', 'mage'];

describe('the first floor of twenty fixed seeds', () => {
  for (let n = 1; n <= 20; n += 1) {
    it(`seed snapshot-${n}`, () => {
      const role = ROLES[n % ROLES.length]!;
      const state = newGame(options(`snapshot-${n}`, { role }));
      const floor = state.floors[1]!;
      const pet = floor.monsters.find((m) => m.tame)!;
      expect({
        hero: {
          role,
          at: [state.hero.x, state.hero.y],
          hp: state.hero.hp,
          strength: state.hero.strength,
          gold: state.hero.gold,
          armourClass: state.hero.armourClass,
          wielded: state.hero.inventory.find((i) => i.id === state.hero.wielded)?.type ?? null,
          bag: state.hero.inventory.map(
            (i) => `${i.quantity} ${i.type} ${i.enchantment >= 0 ? '+' : ''}${i.enchantment}`,
          ),
        },
        pet: {
          at: [pet.x, pet.y],
          hp: pet.hp,
          tameness: pet.pet!.tameness,
          hungryAt: pet.pet!.hungryAt,
        },
        monsters: floor.monsters
          .filter((m) => !m.tame)
          .map((m) => `${m.kind}@${m.x},${m.y}${m.asleep ? ' zzz' : ''}`),
        items: floor.items.map((e) => `${e.item.quantity} ${e.item.type}@${e.x},${e.y}`),
        remembered: floor.remembered.length,
        map: floorToAscii(floor).split('\n'),
      }).toMatchSnapshot();
    });
  }

  it('starts with the pet next to the hero and known objects known', () => {
    const state = newGame(options('first'));
    const pet = state.floors[1]!.monsters.find((m) => m.tame)!;
    expect(Math.max(Math.abs(pet.x - state.hero.x), Math.abs(pet.y - state.hero.y))).toBe(1);
    expect(state.discoveries['weapon:long sword']?.known).toBe(true);
    expect(state.discoveries['potion:healing']).toBeUndefined();
    expect(state.turn).toBe(1);
    expect(pet.pet!.hungryAt).toBe(1001);
    expect(pet.pet!.tameness).toBe(10);
  });

  it('can restrict the random monsters to a list of kinds', () => {
    for (let n = 0; n < 10; n += 1) {
      const state = newGame(options(`kinds-${n}`, { monsterKinds: ['jackal', 'bat'] }));
      for (const m of state.floors[1]!.monsters) {
        if (!m.tame) expect(['jackal', 'bat']).toContain(m.kind);
      }
    }
  });
});
