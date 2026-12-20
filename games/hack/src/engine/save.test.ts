import { describe, expect, it } from 'vitest';
import { OBJECTS } from '../data/objects.generated';
import { MONSTERS } from '../data/monsters.generated';
import { act } from './act';
import { extrasOf } from './extras';
import { newGame } from './game';
import { stateHash } from './hash';
import { loadGame, saveGame, SAVE_VERSION, SaveError, type SaveGame } from './save';
import { options } from './test-helpers';
import type { Action, GameState, Monster } from './types';

/** A Classic run partway through: every kind of object, every kind of creature and the pet. */
function midRun(): GameState {
  let state = newGame(options('save-roundtrip', { mode: 'classic', role: 'mage' }));
  state.hero.hp = state.hero.hpMax = 100000;
  const floor = state.floors[1]!;
  let id = 5000;
  for (const [index, object] of OBJECTS.entries()) {
    const item = {
      id: id++,
      type: object.key,
      quantity: index % 7 === 0 ? 3 : 1,
      enchantment: (index % 5) - 2,
      cursed: index % 4 === 0,
      known: index % 3 === 0,
    };
    if (index % 2 === 0) state.hero.inventory.push(item);
    else floor.items.push({ item, x: 8 + (index % 20), y: 6 + (index % 8) });
  }
  const used = new Set<string>();
  for (const [index, kind] of MONSTERS.entries()) {
    const spot = { x: 12 + (index % 30), y: 5 + Math.floor(index / 30) * 3 };
    const key = `${spot.x},${spot.y}`;
    if (used.has(key)) continue;
    used.add(key);
    const entry: Monster = {
      id: id++,
      kind: kind.key,
      x: spot.x,
      y: spot.y,
      hp: 20,
      hpMax: 20,
      asleep: true,
      peaceful: false,
      tame: false,
      fleeing: 0,
      confused: 0,
      blinded: 0,
      movement: 0,
      memory: { lastSeen: null, forgetIn: 0 },
      inventory: [],
      ...(kind.symbol === 'w' ? { tail: [{ x: spot.x, y: spot.y }], growAt: 0 } : {}),
      ...(kind.symbol === 'M' ? { disguise: 'strange' as const } : {}),
    };
    floor.monsters.push(entry);
  }
  floor.engravings = [{ x: 9, y: 9, text: 'LUMEN', kind: 'dust', finishedAt: 0 }];
  const ring = state.hero.inventory.find((i) => i.type.startsWith('ring:'));
  if (ring) state.hero.rings = { left: ring.id, right: null };
  extrasOf(state).intrinsics = ['teleportation'];
  const script: Action[] = [
    { type: 'search' },
    { type: 'wait' },
    { type: 'move', dx: 1, dy: 0 },
    { type: 'move', dx: 0, dy: 1 },
    { type: 'wait' },
  ];
  for (let n = 0; n < 40; n += 1) {
    state = act(state, script[n % script.length]!).state;
    state.hero.hp = state.hero.hpMax = 100000;
  }
  return state;
}

describe('saving and loading', () => {
  it('makes plain, versioned JSON', () => {
    const state = newGame(options('save-plain'));
    const save = saveGame(state);
    expect(save.saveVersion).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBe(1);
    expect(JSON.parse(JSON.stringify(save))).toEqual(save);
  });

  it('round-trips a mid-run Classic state with every kind of object, creature and the pet', () => {
    const state = midRun();
    expect(state.mode).toBe('classic');
    expect(state.floors[1]!.monsters.some((m) => m.tame)).toBe(true);
    const text = JSON.stringify(saveGame(state));
    const loaded = loadGame(text);
    expect(stateHash(loaded)).toBe(stateHash(state));
    expect(loaded).toEqual(JSON.parse(JSON.stringify(state)));
  });

  it('a loaded game plays on exactly as the original would', () => {
    const state = midRun();
    let original = state;
    let loaded = loadGame(JSON.stringify(saveGame(state)));
    const moves: Action[] = [
      { type: 'move', dx: 1, dy: 0 },
      { type: 'search' },
      { type: 'move', dx: 0, dy: -1 },
      { type: 'wait' },
      { type: 'move', dx: -1, dy: 0 },
    ];
    for (let n = 0; n < 30; n += 1) {
      const action = moves[n % moves.length]!;
      const a = act(original, action);
      const b = act(loaded, action);
      expect(b.events).toEqual(JSON.parse(JSON.stringify(a.events)));
      original = a.state;
      original.hero.hp = original.hero.hpMax = 100000;
      loaded = b.state;
      loaded.hero.hp = loaded.hero.hpMax = 100000;
      expect(stateHash(loaded)).toBe(stateHash(original));
    }
  });

  it('accepts the object form as well as the text', () => {
    const state = newGame(options('save-object'));
    expect(stateHash(loadGame(saveGame(state)))).toBe(stateHash(state));
  });

  it('brings an old save forward through the migration table, one step at a time', () => {
    const state = newGame(options('save-old'));
    const old = { saveVersion: 0, game: state } as SaveGame;
    const steps: number[] = [];
    const loaded = loadGame(old, {
      0: (save) => {
        steps.push(0);
        return { ...save, saveVersion: 1 };
      },
    });
    expect(steps).toEqual([0]);
    expect(stateHash(loaded)).toBe(stateHash(state));
  });

  it('refuses a save with no way forward, a newer save, and nonsense', () => {
    const state = newGame(options('save-bad'));
    expect(() => loadGame({ saveVersion: 0, game: state })).toThrow(SaveError);
    expect(() => loadGame({ saveVersion: SAVE_VERSION + 1, game: state })).toThrow(/newer/);
    expect(() => loadGame('not json')).toThrow(SaveError);
    expect(() => loadGame('{"saveVersion":1}')).toThrow(SaveError);
    expect(() => loadGame({ saveVersion: 1, game: { ...state, floors: {} } })).toThrow(SaveError);
  });

  it('does not change the state it saves', () => {
    const state = newGame(options('save-pure'));
    const before = JSON.stringify(state);
    saveGame(state);
    expect(JSON.stringify(state)).toBe(before);
  });
});
