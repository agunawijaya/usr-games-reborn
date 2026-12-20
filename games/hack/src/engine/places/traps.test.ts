import { describe, expect, it } from 'vitest';
import { act } from '../act';
import { extrasOf } from '../extras';
import { findPath } from '../path';
import { arena, giveItem, monster } from '../test-helpers';
import type { GameEvent, GameState, TrapKind } from '../types';
import { WIDTH } from '../types';
import { addTrap, contextOver, floorAt } from './test-support';
import { monsterEntersTrap, trapAt } from './traps';
import { TRAP_KINDS } from './mktrap';

/** The hero at (10,10) with a trap of one kind on the square to the east. */
function trapEast(kind: TrapKind, seen = false, seed = 'trap'): GameState {
  const state = arena(seed);
  state.hero.hp = 200;
  state.hero.hpMax = 200;
  state.hero.worn = [];
  addTrap(state, { kind, x: 11, y: 10, seen });
  return state;
}

const stepEast = { type: 'move', dx: 1, dy: 0 } as const;

describe('the original has eight trap kinds and Deepwick keeps all of them', () => {
  it('lists bear, arrow, dart, trap door, teleporter, pit, sleeping gas and piercer', () => {
    expect([...TRAP_KINDS].sort()).toEqual([
      'arrowTrap',
      'bearTrap',
      'dartTrap',
      'piercer',
      'pit',
      'sleepingGas',
      'teleporter',
      'trapDoor',
    ]);
  });
});

describe('placing traps on floors', () => {
  const floors = Array.from({ length: 150 }, (_, n) => floorAt(`placed-${n}`, 1 + (n % 12)));

  it('hides every trap of a room floor and keeps them off stairs and each other', () => {
    for (const floor of floors.filter((f) => f.layout === 'rooms')) {
      const squares = new Set<number>();
      for (const trap of floor.traps) {
        if (!trap.once) expect(trap.seen).toBe(false);
        const cell = trap.y * WIDTH + trap.x;
        expect(squares.has(cell)).toBe(false);
        squares.add(cell);
        expect(['stairsUp', 'stairsDown']).not.toContain(floor.tiles[cell]);
      }
    }
  });

  it('keeps piercers for floor 4 and deeper', () => {
    for (const floor of floors.filter((f) => f.depth < 4)) {
      expect(floor.traps.some((t) => t.kind === 'piercer')).toBe(false);
    }
    expect(floors.some((f) => f.traps.some((t) => t.kind === 'piercer'))).toBe(true);
  });

  it('makes every kind somewhere, and mimics only from floor 9', () => {
    const kinds = new Set(floors.flatMap((f) => f.traps.map((t) => t.kind)));
    for (const kind of TRAP_KINDS) expect(kinds.has(kind), kind).toBe(true);
    // Shops stock mimics at any depth; a mimic anywhere else needs floor 9.
    for (const floor of floors.filter((f) => f.depth < 9)) {
      for (const mimic of floor.monsters.filter((m) => m.kind === 'mimic')) {
        const room = floor.rooms.find(
          (r) => r.lx <= mimic.x && mimic.x <= r.hx && r.ly <= mimic.y && mimic.y <= r.hy,
        );
        expect(room?.kind).toBe('shop');
      }
    }
  });

  it('shows some maze traps from the start, as the original does', () => {
    const mazes = Array.from({ length: 40 }, (_, n) => floorAt(`mazey-${n}`, 30, 'classic')).filter(
      (f) => f.layout === 'maze' || f.layout === 'sanctum',
    );
    const seen = mazes.flatMap((f) => f.traps).filter((t) => t.seen);
    expect(seen.length).toBeGreaterThan(0);
    for (const trap of seen) expect(trap.kind).not.toBe('piercer');
  });
});

describe('what a trap does to the hero', () => {
  it('shows an arrow trap, and hits or leaves an arrow behind', () => {
    const hit = trapEast('arrowTrap');
    hit.hero.armourClass = 20;
    const struck = act(hit, stepEast);
    expect(struck.events).toContainEqual({
      type: 'trapSprung',
      trap: 'arrowTrap',
      at: { x: 11, y: 10 },
    });
    expect(struck.events).toContainEqual({
      type: 'trapRevealed',
      trap: 'arrowTrap',
      at: { x: 11, y: 10 },
      by: 'sprung',
    });
    expect(struck.events).toContainEqual({
      type: 'trapEffect',
      trap: 'arrowTrap',
      effect: 'arrowHit',
    });
    expect(struck.state.hero.hp).toBeLessThan(200);
    expect(trapAt(struck.state.floors[1]!, 11, 10)!.seen).toBe(true);

    const miss = trapEast('arrowTrap');
    miss.hero.armourClass = -20;
    const dodged = act(miss, stepEast);
    expect(dodged.events).toContainEqual({
      type: 'trapEffect',
      trap: 'arrowTrap',
      effect: 'arrowMissed',
    });
    expect(dodged.state.floors[1]!.items.some((e) => e.item.type === 'weapon:arrow')).toBe(true);
    expect(dodged.state.hero.hp).toBe(200);
  });

  it('hits for a dart, which can poison, or leaves a dart behind', () => {
    let poisoned = 0;
    for (let n = 0; n < 120; n += 1) {
      const state = trapEast('dartTrap', false, `dart-${n}`);
      state.hero.armourClass = 20;
      const { events } = act(state, stepEast);
      expect(events).toContainEqual({ type: 'trapEffect', trap: 'dartTrap', effect: 'dartHit' });
      if (events.some((e) => e.type === 'trapEffect' && e.effect === 'poisoned')) poisoned += 1;
    }
    expect(poisoned).toBeGreaterThan(3);
    expect(poisoned).toBeLessThan(40);

    const miss = trapEast('dartTrap');
    miss.hero.armourClass = -20;
    expect(
      act(miss, stepEast).state.floors[1]!.items.some((e) => e.item.type === 'weapon:dart'),
    ).toBe(true);
  });

  it('puts the hero to sleep for up to 25 turns in sleeping gas', () => {
    const state = trapEast('sleepingGas');
    const start = state.turn;
    const { state: after, events } = act(state, stepEast);
    expect(events).toContainEqual({
      type: 'trapEffect',
      trap: 'sleepingGas',
      effect: 'fellAsleep',
    });
    expect(after.turn - start).toBeGreaterThanOrEqual(2);
    expect(after.turn - start).toBeLessThanOrEqual(26);
  });

  it('holds the hero in a bear trap for four to seven tries, faster when straining diagonally', () => {
    const state = trapEast('bearTrap');
    const caught = act(state, stepEast);
    const held = caught.events.find((e) => e.type === 'heldByTrap');
    expect(held).toMatchObject({ trap: 'bearTrap' });
    const turns = (held as Extract<GameEvent, { type: 'heldByTrap' }>).turnsLeft;
    expect(turns).toBeGreaterThanOrEqual(4);
    expect(turns).toBeLessThanOrEqual(7);

    let current = caught.state;
    let tries = 0;
    for (; tries < 100; tries += 1) {
      const next = act(current, { type: 'move', dx: 1, dy: 1 });
      current = next.state;
      if (next.events.some((e) => e.type === 'freedFromTrap')) break;
    }
    expect(tries + 1).toBe(turns);
    expect(current.hero.x).toBe(11);
    expect(act(current, { type: 'move', dx: 1, dy: 0 }).state.hero.x).toBe(12);
  });

  it('drops the hero into a pit for two to seven tries and hurts', () => {
    const state = trapEast('pit');
    const { state: after, events } = act(state, stepEast);
    expect(events).toContainEqual({ type: 'trapEffect', trap: 'pit', effect: 'pitFall' });
    expect(after.hero.hp).toBeLessThan(200);
    const held = events.find((e) => e.type === 'heldByTrap') as Extract<
      GameEvent,
      { type: 'heldByTrap' }
    >;
    expect(held.turnsLeft).toBeGreaterThanOrEqual(2);
    expect(held.turnsLeft).toBeLessThanOrEqual(7);
    expect(act(after, { type: 'move', dx: 0, dy: 1 }).state.hero.y).toBe(10);
  });

  it('floats over a pit and a bear trap while levitating', () => {
    for (const kind of ['pit', 'bearTrap'] as const) {
      const state = trapEast(kind);
      extrasOf(state).levitating = 50;
      const { state: after, events } = act(state, stepEast);
      expect(events.some((e) => e.type === 'heldByTrap')).toBe(false);
      expect(after.hero.hp).toBe(200);
    }
  });

  it('opens a trap door under the hero and drops to a deeper floor', () => {
    const state = trapEast('trapDoor');
    const { state: after, events } = act(state, stepEast);
    expect(events.some((e) => e.type === 'fellThroughTrapDoor')).toBe(true);
    expect(after.depth).toBeGreaterThanOrEqual(2);
    expect(after.depth).toBeLessThanOrEqual(11);
    const floor = after.floors[after.depth]!;
    expect(floor.tiles[after.hero.y * WIDTH + after.hero.x]).toBe('floor');
  });

  it('lets a pet next to the hero fall along with him', () => {
    const state = trapEast('trapDoor');
    state.floors[1]!.monsters.push(
      monster({
        id: 900,
        kind: 'large dog',
        x: 11,
        y: 11,
        peaceful: true,
        tame: true,
        pet: { name: 'Rex', species: 'dog', tameness: 10, hungryAt: 9999, leftBehind: false },
      }),
    );
    const { events } = act(state, stepEast);
    expect(events).toContainEqual({ type: 'petFollowed', pet: 900 });
  });

  it('never drops below the floor before the Amulet floor, so a trap door there is a rock fall', () => {
    const state = trapEast('trapDoor');
    state.floorCount = 12;
    state.floors[1]!.depth = 11;
    const { events, state: after } = act(state, stepEast);
    expect(events).toContainEqual({ type: 'trapEffect', trap: 'trapDoor', effect: 'rockFell' });
    expect(after.depth).toBe(1);
    expect(after.floors[1]!.items.some((e) => e.item.type === 'weapon:rock')).toBe(true);
  });

  it('blocks a falling rock with a helmet', () => {
    const state = trapEast('trapDoor');
    state.floors[1]!.down = null;
    const helmet = giveItem(state, 'armour:helmet');
    state.hero.worn.push(helmet.id);
    const { events, state: after } = act(state, stepEast);
    expect(events).toContainEqual({
      type: 'trapEffect',
      trap: 'trapDoor',
      effect: 'rockBlockedByHelmet',
    });
    expect(after.hero.hp).toBe(198);
  });

  it('teleports the hero to another square of the floor', () => {
    const state = trapEast('teleporter');
    const { state: after, events } = act(state, stepEast);
    expect(events.some((e) => e.type === 'heroTeleported')).toBe(true);
    expect(`${after.hero.x},${after.hero.y}`).not.toBe('11,10');
    expect(trapAt(after.floors[1]!, 11, 10)).toBeDefined();
  });

  it('opens a hidden piercer into a monster, harmless under a helmet', () => {
    const bare = trapEast('piercer');
    bare.hero.armourClass = 20;
    const struck = act(bare, stepEast);
    expect(struck.events).toContainEqual({
      type: 'trapEffect',
      trap: 'piercer',
      effect: 'piercerHit',
    });
    expect(struck.state.floors[1]!.traps).toHaveLength(0);
    expect(struck.state.floors[1]!.monsters.some((m) => m.kind === 'piercer')).toBe(true);
    expect(struck.state.hero.hp).toBeLessThan(200);

    const covered = trapEast('piercer');
    const helmet = giveItem(covered, 'armour:helmet');
    covered.hero.worn.push(helmet.id);
    const glanced = act(covered, stepEast);
    expect(glanced.events).toContainEqual({
      type: 'trapEffect',
      trap: 'piercer',
      effect: 'piercerGlanced',
    });
    expect(glanced.state.hero.hp).toBe(200);
  });
});

describe('knowing a trap', () => {
  it('escapes a known trap about one time in five, but never a pit', () => {
    let escaped = 0;
    for (let n = 0; n < 300; n += 1) {
      const state = trapEast('sleepingGas', true, `escape-${n}`);
      if (act(state, stepEast).events.some((e) => e.type === 'trapEscaped')) escaped += 1;
    }
    expect(escaped).toBeGreaterThan(30);
    expect(escaped).toBeLessThan(100);
    for (let n = 0; n < 60; n += 1) {
      const events = act(trapEast('pit', true, `pit-${n}`), stepEast).events;
      expect(events.some((e) => e.type === 'trapEscaped')).toBe(false);
    }
  });

  it('never escapes a trap it has not seen', () => {
    for (let n = 0; n < 80; n += 1) {
      const events = act(trapEast('sleepingGas', false, `blind-${n}`), stepEast).events;
      expect(events.some((e) => e.type === 'trapEscaped')).toBe(false);
    }
  });

  it('finds an adjacent hidden trap by searching, one search in eight', () => {
    let state = trapEast('arrowTrap');
    let searches = 0;
    let found: GameEvent | undefined;
    while (!found && searches < 200) {
      const result = act(state, { type: 'search' });
      state = result.state;
      found = result.events.find((e) => e.type === 'trapRevealed');
      searches += 1;
    }
    expect(found).toEqual({
      type: 'trapRevealed',
      trap: 'arrowTrap',
      at: { x: 11, y: 10 },
      by: 'search',
    });
    expect(trapAt(state.floors[1]!, 11, 10)!.seen).toBe(true);

    let count = 0;
    for (let n = 0; n < 400; n += 1) {
      const sample = trapEast('arrowTrap', false, `search-${n}`);
      if (act(sample, { type: 'search' }).events.some((e) => e.type === 'trapRevealed')) count += 1;
    }
    expect(count / 400).toBeGreaterThan(0.07);
    expect(count / 400).toBeLessThan(0.2);
  });

  it('turns a searched piercer into a monster at once', () => {
    let state = trapEast('piercer');
    for (let n = 0; n < 200 && state.floors[1]!.traps.length > 0; n += 1) {
      state = act(state, { type: 'search' }).state;
    }
    expect(state.floors[1]!.traps).toHaveLength(0);
    expect(state.floors[1]!.monsters.some((m) => m.kind === 'piercer' && m.x === 11)).toBe(true);
  });

  it('is walked round by auto-walk unless the trap is the goal', () => {
    const state = arena('walk');
    for (const x of [11])
      for (const y of [9, 10, 11]) addTrap(state, { kind: 'pit', x, y, seen: true });
    const floor = state.floors[1]!;
    for (let y = 4; y <= 16; y += 1)
      for (let x = 4; x <= 41; x += 1) floor.remembered.push(y * WIDTH + x);
    const around = findPath(state, { x: 13, y: 10 });
    expect(around.length).toBeGreaterThan(0);
    expect(around.some((p) => p.x === 11 && p.y >= 9 && p.y <= 11)).toBe(false);
    expect(findPath(state, { x: 11, y: 10 })).toEqual([{ x: 11, y: 10 }]);
    expect(findPath(state, { x: 13, y: 10 }, { avoidTraps: false })).toHaveLength(3);
  });

  it('fills a pit with a pushed boulder, and a teleporter swallows one', () => {
    for (const kind of ['pit', 'teleporter'] as const) {
      const state = arena(`boulder-${kind}`);
      state.floors[1]!.items.push({
        item: { id: 50, type: 'boulder', quantity: 1, enchantment: 0, cursed: false, known: false },
        x: 11,
        y: 10,
      });
      addTrap(state, { kind, x: 12, y: 10, seen: true });
      const { state: after, events } = act(state, stepEast);
      expect(events.some((e) => e.type === 'boulderVanished')).toBe(true);
      expect(after.floors[1]!.items.some((e) => e.item.type === 'boulder')).toBe(false);
      expect(after.hero.x).toBe(11);
      expect(after.floors[1]!.traps.length).toBe(kind === 'pit' ? 0 : 1);
    }
  });
});

describe('what a trap does to monsters', () => {
  function onTrap(kind: TrapKind, monsterKind: string, seed = 'm') {
    const state = arena(seed);
    addTrap(state, { kind, x: 20, y: 10 });
    const subject = monster({ id: 60, kind: monsterKind, x: 20, y: 10, hp: 30, hpMax: 30 });
    state.floors[1]!.monsters.push(subject);
    const ctx = contextOver(state);
    return { state, ctx, subject };
  }

  it('holds a large monster in a bear trap and a ground-walker in a pit, not a flyer', () => {
    const bear = onTrap('bearTrap', 'giant beetle');
    expect(monsterEntersTrap(bear.ctx, bear.subject)).toBe(1);
    expect(bear.subject.trapped).toBe(true);
    const small = onTrap('bearTrap', 'jackal');
    expect(monsterEntersTrap(small.ctx, small.subject)).toBe(0);
    const pit = onTrap('pit', 'jackal');
    expect(monsterEntersTrap(pit.ctx, pit.subject)).toBe(1);
    const bat = onTrap('pit', 'bat');
    expect(monsterEntersTrap(bat.ctx, bat.subject)).toBe(0);
  });

  it('puts a monster to sleep in gas, hurts it with arrows and darts, and teleports it', () => {
    const gas = onTrap('sleepingGas', 'jackal');
    monsterEntersTrap(gas.ctx, gas.subject);
    expect(gas.subject.asleep).toBe(true);
    const arrow = onTrap('arrowTrap', 'jackal');
    monsterEntersTrap(arrow.ctx, arrow.subject);
    expect(arrow.subject.hp).toBe(27);
    const dart = onTrap('dartTrap', 'jackal');
    monsterEntersTrap(dart.ctx, dart.subject);
    expect(dart.subject.hp).toBe(28);
    const portal = onTrap('teleporter', 'jackal');
    monsterEntersTrap(portal.ctx, portal.subject);
    expect(`${portal.subject.x},${portal.subject.y}`).not.toBe('20,10');
    expect(portal.ctx.events.some((e) => e.type === 'monsterTeleported')).toBe(true);
  });

  it('kills a weak monster with a dart', () => {
    const dart = onTrap('dartTrap', 'jackal');
    dart.subject.hp = 2;
    expect(monsterEntersTrap(dart.ctx, dart.subject)).toBe(2);
    expect(dart.state.floors[1]!.monsters).toHaveLength(0);
  });

  it('drops a monster through a trap door to turn up on the hero next floor', () => {
    const door = onTrap('trapDoor', 'jackal');
    expect(monsterEntersTrap(door.ctx, door.subject)).toBe(2);
    expect(door.state.floors[1]!.monsters).toHaveLength(0);
    expect(extrasOf(door.state).places.fallen).toHaveLength(1);
    const { state: after } = act(door.state, { type: 'descend' });
    expect(after.depth).toBe(1);
  });

  it('remembers a trap kind and mostly avoids it afterwards', () => {
    const first = onTrap('sleepingGas', 'jackal');
    monsterEntersTrap(first.ctx, first.subject);
    expect(first.subject.trapsSeen).not.toBe(0);
    first.subject.asleep = false;
    let avoided = 0;
    for (let n = 0; n < 200; n += 1) {
      first.subject.asleep = false;
      monsterEntersTrap(first.ctx, first.subject);
      if (!first.subject.asleep) avoided += 1;
    }
    expect(avoided / 200).toBeGreaterThan(0.6);
  });

  it('lets a trapped monster break free one turn in forty', () => {
    const bear = onTrap('bearTrap', 'giant beetle');
    monsterEntersTrap(bear.ctx, bear.subject);
    let freed = 0;
    for (let n = 0; n < 4000; n += 1) {
      bear.subject.trapped = true;
      if (monsterEntersTrap(bear.ctx, bear.subject) === 0) freed += 1;
    }
    expect(freed / 4000).toBeGreaterThan(0.015);
    expect(freed / 4000).toBeLessThan(0.04);
  });
});
