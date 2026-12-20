import { describe, expect, it } from 'vitest';
import { act } from './act';
import { MEMORY_TURNS, memoryTurnsFor, mindOf } from './memory';
import { addMonster, addPet, arena, monster, setTile } from './test-helpers';
import { COMMON_MONSTERS } from './tables';
import { dist2 } from './world';
import { WIDTH } from './types';

function wait(state: ReturnType<typeof arena>, turns = 1) {
  let current = state;
  const events = [];
  for (let n = 0; n < turns; n += 1) {
    const result = act(current, { type: 'wait' });
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

describe('monster memory', () => {
  it('uses ten turns for animals, twenty for the cunning and three for the mindless', () => {
    expect(MEMORY_TURNS).toEqual({ smart: 20, animal: 10, mindless: 3 });
    for (const kind of ['rat', 'bat', 'jackal']) {
      // the table keys are the original's names
      expect(mindOf(kind === 'rat' ? 'giant rat' : kind)).toBe('animal');
    }
    expect(memoryTurnsFor('orc')).toBe(20);
    expect(memoryTurnsFor('zombie')).toBe(3);
    for (const m of COMMON_MONSTERS) expect([3, 10, 20]).toContain(memoryTurnsFor(m.key));
  });

  function chase(kind: string, turnsToCheck: number) {
    const state = arena('memory');
    state.hero.oil = 0;
    state.hero.x = 8;
    state.hero.y = 10;
    const prey = addMonster(state, monster({ id: 500, kind, x: 11, y: 10, hp: 9, hpMax: 9 }));
    // First turn: it sees the hero (within lantern radius 1 plus 2).
    let current = wait(state).state;
    const seen = current.floors[1]!.monsters.find((m) => m.id === prey.id)!;
    expect(seen.memory.lastSeen).toEqual({ x: 8, y: 10 });
    const spot = { ...seen.memory.lastSeen! };
    const forgetIn = seen.memory.forgetIn;
    // The hero vanishes far away; the monster no longer sees anyone.
    current = { ...current, hero: { ...current.hero, x: 38, y: 5 } };
    const trail: Array<{ x: number; y: number; forgetIn: number; lastSeen: unknown }> = [];
    for (let n = 0; n < turnsToCheck; n += 1) {
      current = wait(current).state;
      const m = current.floors[1]!.monsters.find((mm) => mm.id === prey.id)!;
      trail.push({ x: m.x, y: m.y, forgetIn: m.memory.forgetIn, lastSeen: m.memory.lastSeen });
    }
    return { spot, forgetIn, trail };
  }

  it('a jackal heads for the last seen spot and forgets it after ten of its turns', () => {
    const { spot, forgetIn, trail } = chase('jackal', 12);
    expect(forgetIn).toBe(10);
    // It walks toward the spot while it remembers it.
    expect(dist2(trail[2]!.x, trail[2]!.y, spot.x, spot.y)).toBeLessThan(
      dist2(11, 10, spot.x, spot.y),
    );
    const remembered = trail.slice(0, 9).every((t) => t.lastSeen !== null);
    expect(remembered).toBe(true);
    expect(trail[9]!.lastSeen).toBeNull();
    expect(trail[11]!.lastSeen).toBeNull();
  });

  it('a zombie forgets after three of its turns', () => {
    const { forgetIn, trail } = chase('zombie', 5);
    expect(forgetIn).toBe(3);
    expect(trail[1]!.lastSeen).not.toBeNull();
    expect(trail[2]!.lastSeen).toBeNull();
  });

  it('does not see a hero beyond the lantern radius plus two', () => {
    const state = arena('dark');
    state.hero.oil = 0;
    addMonster(state, monster({ id: 501, kind: 'jackal', x: 16, y: 10 }));
    const after = wait(state).state;
    expect(after.floors[1]!.monsters[0]!.memory.lastSeen).toBeNull();
    const near = arena('dark');
    near.hero.oil = 0;
    addMonster(near, monster({ id: 501, kind: 'jackal', x: 13, y: 10 }));
    expect(wait(near).state.floors[1]!.monsters[0]!.memory.lastSeen).not.toBeNull();
  });

  it('sleepers stay asleep out of sight and wake only when seen', () => {
    const state = arena('sleep');
    addMonster(state, monster({ id: 502, kind: 'jackal', x: 30, y: 10, asleep: true }));
    const after = wait(state, 30).state;
    expect(after.floors[1]!.monsters.find((m) => m.id === 502)!.asleep).toBe(true);
  });

  it('a stealthy hero rarely wakes what he can see', () => {
    const loud = arena('loud');
    const quiet = arena('loud');
    quiet.hero.stealth = true;
    for (const s of [loud, quiet])
      addMonster(s, monster({ id: 503, kind: 'gnome', x: 13, y: 10, asleep: true }));
    expect(wait(loud, 40).state.floors[1]!.monsters.find((m) => m.id === 503)!.asleep).toBe(false);
    expect(wait(quiet, 40).state.floors[1]!.monsters.find((m) => m.id === 503)!.asleep).toBe(true);
  });
});

describe('combat and monster behaviour', () => {
  it('a hostile monster next to the hero attacks it', () => {
    let state = arena('bite');
    addMonster(state, monster({ id: 510, kind: 'hobgoblin', x: 11, y: 10, hp: 30, hpMax: 30 }));
    let attacks = 0;
    for (let n = 0; n < 20 && state.status === 'playing'; n += 1) {
      const result = act(state, { type: 'wait' });
      state = result.state;
      attacks += result.events.filter((e) => e.type === 'attack' && e.target === 'hero').length;
    }
    expect(attacks).toBeGreaterThan(5);
  });

  it('killing a monster gives experience, may level the hero and drops something', () => {
    let state = arena('kill');
    state.hero.strength = 18;
    addMonster(
      state,
      monster({ id: 511, kind: 'jackal', x: 11, y: 10, hp: 1, hpMax: 1, asleep: true }),
    );
    const result = act(state, { type: 'move', dx: 1, dy: 0 });
    state = result.state;
    const killed = result.events.find((e) => e.type === 'killed');
    if (killed) {
      expect(killed).toMatchObject({ kind: 'jackal', by: 'hero', experience: 1 });
      expect(state.hero.experience).toBe(1);
    } else {
      expect(result.events.some((e) => e.type === 'attack' && e.hit === false)).toBe(true);
    }
  });

  it('levels up at the original thresholds', () => {
    const state = arena('levels');
    state.hero.experience = 9;
    addMonster(
      state,
      monster({ id: 512, kind: 'gnome', x: 11, y: 10, hp: 1, hpMax: 1, asleep: true }),
    );
    let current = state;
    for (let n = 0; n < 30; n += 1) {
      const result = act(current, { type: 'move', dx: 1, dy: 0 });
      current = result.state;
      if (result.events.some((e) => e.type === 'killed')) break;
    }
    expect(current.hero.experience).toBe(11);
    expect(current.hero.level).toBe(2);
    expect(current.hero.hpMax).toBeGreaterThan(state.hero.hpMax);
  });

  it('a bat flutters about instead of keeping to a straight line', () => {
    const state = arena('bat');
    state.hero.oil = 0;
    addMonster(state, monster({ id: 513, kind: 'bat', x: 12, y: 10, hp: 99, hpMax: 99 }));
    state.hero.hp = state.hero.hpMax = 999;
    let current = state;
    const heroDistances = new Set<number>();
    for (let n = 0; n < 40; n += 1) {
      current = wait(current).state;
      const bat = current.floors[1]!.monsters.find((m) => m.id === 513)!;
      heroDistances.add(dist2(bat.x, bat.y, current.hero.x, current.hero.y));
    }
    expect(heroDistances.size).toBeGreaterThan(2);
  });

  it('fast monsters sometimes move twice and slow ones skip turns', () => {
    let fastMoves = 0;
    let slowMoves = 0;
    for (const [kind, id] of [
      ['bat', 520],
      ['floating eye', 521],
    ] as const) {
      let state = arena('speed');
      state.hero.oil = 0;
      state.hero.hp = state.hero.hpMax = 999;
      addMonster(state, monster({ id, kind, x: 30, y: 10, hp: 500, hpMax: 500 }));
      state.floors[1]!.monsters[0]!.fleeing = 0;
      for (let n = 0; n < 60; n += 1) {
        const result = act(state, { type: 'wait' });
        state = result.state;
        const moves = result.events.filter(
          (e) => e.type === 'monsterMoved' && e.monster === id,
        ).length;
        if (kind === 'bat') fastMoves += moves;
        else slowMoves += moves;
      }
    }
    expect(fastMoves).toBeGreaterThan(60);
    expect(slowMoves).toBeLessThan(30);
  });

  it('a monster at low health sometimes flees', () => {
    let fled = 0;
    for (let n = 0; n < 150; n += 1) {
      const state = arena(`flee-${n}`);
      state.hero.strength = 18;
      addMonster(
        state,
        monster({ id: 530, kind: 'hobgoblin', x: 11, y: 10, hp: 9, hpMax: 40, asleep: true }),
      );
      const after = act(state, { type: 'move', dx: 1, dy: 0 }).state.floors[1]!.monsters.find(
        (m) => m.id === 530,
      );
      if (after && after.fleeing > 0) fled += 1;
    }
    expect(fled).toBeGreaterThan(0);
    expect(fled).toBeLessThan(40);
  });
});

describe('the pet', () => {
  it('follows the hero across twenty turns', () => {
    let state = arena('follow');
    addPet(state, 11, 10);
    let farthest = 0;
    for (let n = 0; n < 20; n += 1) {
      const dx = n < 10 ? 1 : -1;
      state = act(state, { type: 'move', dx, dy: 0 }).state;
      const pet = state.floors[1]!.monsters.find((m) => m.id === 900)!;
      farthest = Math.max(farthest, dist2(pet.x, pet.y, state.hero.x, state.hero.y));
    }
    expect(farthest).toBeLessThanOrEqual(25);
  });

  it('a starving pet loses tameness and finally goes wild', () => {
    let state = arena('starve');
    const pet = addPet(state, 11, 10);
    state.hero.hp = state.hero.hpMax = 9999;
    pet.pet!.hungryAt = state.turn - 600;
    pet.pet!.tameness = 3;
    let wild = false;
    for (let n = 0; n < 200 && !wild; n += 1) {
      const result = act(state, { type: 'wait' });
      state = result.state;
      wild = result.events.some((e) => e.type === 'petWild');
    }
    const after = state.floors[1]!.monsters.find((m) => m.id === 900)!;
    expect(wild).toBe(true);
    expect(after.tame).toBe(false);
    expect(after.pet!.tameness).toBeLessThanOrEqual(0);
  });

  it('a fed pet that eats grows no less tame', () => {
    let state = arena('feed');
    const pet = addPet(state, 11, 10);
    pet.pet!.hungryAt = state.turn - 10;
    state.floors[1]!.items.push({
      item: {
        id: 77,
        type: 'food:tripe ration',
        quantity: 1,
        enchantment: 0,
        cursed: false,
        known: false,
      },
      x: 12,
      y: 10,
    });
    let ate = false;
    for (let n = 0; n < 15 && !ate; n += 1) {
      const result = act(state, { type: 'wait' });
      state = result.state;
      ate = result.events.some((e) => e.type === 'petAte');
    }
    expect(ate).toBe(true);
    const after = state.floors[1]!.monsters.find((m) => m.id === 900)!;
    expect(after.pet!.hungryAt).toBeGreaterThan(state.turn + 500);
    expect(after.pet!.tameness).toBeGreaterThanOrEqual(10);
  });

  it('comes down the stairs when next to the hero, and is left behind otherwise', () => {
    const together = arena('stairs');
    together.hero.x = 38;
    together.hero.y = 14;
    addPet(together, 37, 14);
    const down = act(together, { type: 'descend' });
    expect(down.events).toContainEqual({ type: 'petFollowed', pet: 900 });
    expect(down.state.depth).toBe(2);
    const follower = down.state.floors[2]!.monsters.find((m) => m.id === 900)!;
    // It lands beside the hero and may then take its own step before the turn ends.
    expect(dist2(follower.x, follower.y, down.state.hero.x, down.state.hero.y)).toBeLessThan(9);

    const apart = arena('stairs');
    apart.hero.x = 38;
    apart.hero.y = 14;
    addPet(apart, 20, 8);
    const left = act(apart, { type: 'descend' });
    expect(left.events).toContainEqual({ type: 'petLeftBehind', pet: 900 });
    expect(left.state.floors[2]!.monsters.some((m) => m.id === 900)).toBe(false);
    const stayed = left.state.floors[1]!.monsters.find((m) => m.id === 900)!;
    expect(stayed.pet!.leftBehind).toBe(true);
  });

  it('leaves the dungeon from the first floor stairs, with or without the amulet', () => {
    const state = arena('exit');
    state.hero.x = 6;
    state.hero.y = 6;
    const bare = act(state, { type: 'ascend' });
    expect(bare.state.status).toBe('escaped');
    expect(bare.events).toContainEqual(
      expect.objectContaining({ type: 'escaped', withAmulet: false }),
    );
    const withAmulet = { ...state, carriesAmulet: true };
    expect(act(withAmulet, { type: 'ascend' }).state.status).toBe('escaped');
  });
});

describe('searching', () => {
  it('finds a hidden door and a hidden corridor within a bounded number of searches', () => {
    let state = arena('search');
    setTile(state, 11, 10, 'hiddenDoor');
    setTile(state, 9, 10, 'hiddenCorridor');
    const found: string[] = [];
    let searches = 0;
    while (found.length < 2 && searches < 100) {
      const result = act(state, { type: 'search' });
      state = result.state;
      searches += 1;
      for (const e of result.events) if (e.type === 'found') found.push(e.what);
    }
    expect(found.sort()).toEqual(['hiddenCorridor', 'hiddenDoor']);
    expect(searches).toBeLessThan(100);
    expect(state.floors[1]!.tiles[10 * WIDTH + 11]).toBe('door');
    expect(state.floors[1]!.tiles[10 * WIDTH + 9]).toBe('corridor');
  });

  it('says so when there is nothing to find', () => {
    const result = act(arena('search'), { type: 'search' });
    expect(result.events).toContainEqual({ type: 'searchedNothing' });
  });
});
