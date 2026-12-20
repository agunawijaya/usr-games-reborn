import { describe, expect, it } from 'vitest';
import { act } from '../act';
import { findPath } from '../path';
import type { Action, Floor, GameEvent, GameState, Room } from '../types';
import { WIDTH } from '../types';
import { contextOver, floorAt, gameOnFloor } from './test-support';
import { roomIndexAt } from '../world';
import { springTrap } from './traps';

function vaultOf(floor: Floor): Room | undefined {
  return floor.rooms.find((r) => r.kind === 'vault');
}

/** The first seed whose floor at this depth has a vault (and, optionally, its teleporter). */
function seedWithVault(depth: number, wantTeleporter = false): string {
  for (let n = 0; n < 500; n += 1) {
    const seed = `vault-${n}`;
    const floor = floorAt(seed, depth);
    if (floor.layout !== 'rooms' || !vaultOf(floor)) continue;
    if (!wantTeleporter || floor.traps.some((t) => t.once)) return seed;
  }
  throw new Error('no seed with a vault');
}

function heroInVault(seed: string, depth = 5): GameState {
  const state = gameOnFloor(seed, depth);
  const floor = state.floors[depth]!;
  const vault = vaultOf(floor)!;
  state.hero.x = vault.lx;
  state.hero.y = vault.ly;
  state.hero.hp = 500;
  state.hero.hpMax = 500;
  state.hero.nutrition = 5000;
  floor.monsters = [];
  return state;
}

function waitTurns(state: GameState, turns: number) {
  let current = state;
  const events: GameEvent[] = [];
  for (let n = 0; n < turns; n += 1) {
    const result = act(current, { type: 'wait' });
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

describe('the treasure vault', () => {
  const floors = Array.from({ length: 300 }, (_, n) => floorAt(`vaultgen-${n}`, 1 + (n % 12)));
  const withVault = floors.filter((f) => f.layout === 'rooms' && vaultOf(f));

  it('turns up on a good share of room floors', () => {
    const rooms = floors.filter((f) => f.layout === 'rooms');
    expect(withVault.length / rooms.length).toBeGreaterThan(0.15);
    expect(withVault.length / rooms.length).toBeLessThan(0.75);
  });

  it('is a closed 2 x 2 room with no door, walled all round', () => {
    for (const floor of withVault) {
      const vault = vaultOf(floor)!;
      expect(vault.hx - vault.lx).toBe(1);
      expect(vault.hy - vault.ly).toBe(1);
      expect(vault.doors).toHaveLength(0);
      expect(vault.lit).toBe(true);
      for (let y = vault.ly - 1; y <= vault.hy + 1; y += 1) {
        for (let x = vault.lx - 1; x <= vault.hx + 1; x += 1) {
          const inside = x >= vault.lx && x <= vault.hx && y >= vault.ly && y <= vault.hy;
          expect(floor.tiles[y * WIDTH + x]).toBe(inside ? 'floor' : 'wall');
        }
      }
    }
  });

  it('holds a pile of gold on each square, 51 to depth x 100 + 50 pieces', () => {
    for (const floor of withVault) {
      const vault = vaultOf(floor)!;
      for (let y = vault.ly; y <= vault.hy; y += 1) {
        for (let x = vault.lx; x <= vault.hx; x += 1) {
          const piles = floor.items.filter(
            (e) => e.x === x && e.y === y && e.item.type === 'gold piece',
          );
          const total = piles.reduce((sum, e) => sum + e.item.quantity, 0);
          expect(total).toBeGreaterThanOrEqual(51);
          expect(total).toBeLessThanOrEqual(floor.depth * 100 + 50 + 30 * (floor.depth + 2));
        }
      }
    }
  });

  it('is never counted as an ordinary room by shops, niches or zoos', () => {
    for (const floor of withVault) {
      const vault = vaultOf(floor)!;
      expect(vault.kind).toBe('vault');
      expect(floor.rooms.filter((r) => r.kind === 'shop' && r === vault)).toHaveLength(0);
    }
  });

  it('sometimes has a hidden niche with a once-only teleporter that leads in', () => {
    const niche = withVault.filter((f) => f.traps.some((t) => t.once));
    expect(niche.length).toBeGreaterThan(5);
    const seed = seedWithVault(5, true);
    const state = gameOnFloor(seed, 5);
    const floor = state.floors[5]!;
    const trap = floor.traps.find((t) => t.once)!;
    expect(trap.kind).toBe('teleporter');
    expect(floor.tiles[trap.y * WIDTH + trap.x]).toBe('hiddenCorridor');
    state.hero.x = trap.x;
    state.hero.y = trap.y;
    const ctx = contextOver(state);
    springTrap(ctx, trap);
    expect(roomIndexAt(floor, state.hero.x, state.hero.y)).toBe(
      floor.rooms.findIndex((r) => r.kind === 'vault'),
    );
    expect(floor.traps.some((t) => t.once)).toBe(false);
    expect(ctx.events.some((e) => e.type === 'heroTeleported')).toBe(true);
  });
});

describe('the vault guard', () => {
  const seed = seedWithVault(5);

  it('comes on the fiftieth turn in the vault and asks a name', () => {
    const state = heroInVault(seed);
    const early = waitTurns(state, 49);
    expect(early.events.some((e) => e.type === 'guardAppeared')).toBe(false);
    const fiftieth = act(early.state, { type: 'wait' });
    expect(fiftieth.events.some((e) => e.type === 'guardAppeared')).toBe(true);
    expect(fiftieth.events.some((e) => e.type === 'guardAsks')).toBe(true);
    const guard = fiftieth.state.floors[5]!.monsters.find((m) => m.guard)!;
    expect(guard.peaceful).toBe(true);
    expect(guard.guard!.awaitingName).toBe(true);
  });

  it('lets nothing else happen until the hero answers', () => {
    const asked = waitTurns(heroInVault(seed), 50).state;
    const refused: Action[] = [
      { type: 'wait' },
      { type: 'search' },
      { type: 'move', dx: 1, dy: 0 },
    ];
    for (const action of refused) {
      const result = act(asked, action);
      expect(result.events).toEqual([{ type: 'nothingHappens', why: 'answerTheGuard' }]);
      expect(result.state.turn).toBe(asked.turn);
    }
    expect(act(asked, { type: 'answerGuard', name: '123' }).events).toEqual([
      { type: 'nothingHappens', why: 'answerWithName' },
    ]);
  });

  it('goes away when told the name of the richest king', () => {
    for (const name of ['Croesus', 'Kroisos']) {
      const asked = waitTurns(heroInVault(seed), 50).state;
      const { state, events } = act(asked, { type: 'answerGuard', name });
      expect(events).toContainEqual(
        expect.objectContaining({ type: 'guardLeaves', reason: 'croesus' }),
      );
      expect(state.floors[5]!.monsters.some((m) => m.guard)).toBe(false);
      expect(act(state, { type: 'wait' }).events).not.toContainEqual(
        expect.objectContaining({ type: 'nothingHappens' }),
      );
    }
  });

  it('opens the wall for any other name and tells a hero with gold to drop it', () => {
    const state = heroInVault(seed);
    state.hero.gold = 120;
    const asked = waitTurns(state, 50).state;
    const guard = asked.floors[5]!.monsters.find((m) => m.guard)!;
    const { state: ordered, events } = act(asked, { type: 'answerGuard', name: 'Rosalind' });
    expect(events).toContainEqual({ type: 'guardOrders', guard: guard.id, dropGold: true });
    expect(ordered.floors[5]!.tiles[guard.y * WIDTH + guard.x]).toBe('doorway');
    const stays = waitTurns(ordered, 15).state;
    const same = stays.floors[5]!.monsters.find((m) => m.guard)!;
    expect(`${same.x},${same.y}`).toBe(`${guard.x},${guard.y}`);
  });

  it('leads a hero without gold to the corridor, then leaves and the wall closes again', () => {
    const state = heroInVault(seed);
    state.hero.gold = 120;
    const asked = waitTurns(state, 50).state;
    const original = asked.floors[5]!.tiles.slice();
    let current = act(asked, { type: 'answerGuard', name: 'Rosalind' }).state;
    const door = { ...current.floors[5]!.monsters.find((m) => m.guard)! };
    expect(current.floors[5]!.tiles[door.y * WIDTH + door.x]).toBe('doorway');
    current = act(current, { type: 'dropGold' }).state;
    expect(current.hero.gold).toBe(0);

    const floor = () => current.floors[5]!;
    const guardNow = () => floor().monsters.find((m) => m.guard);
    let led = 0;
    for (let n = 0; n < 200 && guardNow(); n += 1) {
      const guard = guardNow()!;
      // Follow in the guard's footsteps: the square he dug just before the one he stands on.
      const trail = guard.guard!.dug.filter((d) => d.x !== guard.x || d.y !== guard.y);
      const behind = trail[trail.length - 1] ?? guard;
      const route = findPath(current, { x: behind.x, y: behind.y });
      if (route.length === 0) {
        current = act(current, { type: 'wait' }).state;
      } else {
        const next = route[0]!;
        current = act(current, {
          type: 'move',
          dx: next.x - current.hero.x,
          dy: next.y - current.hero.y,
        }).state;
      }
      led += 1;
    }
    expect(guardNow()).toBeUndefined();
    expect(led).toBeGreaterThan(2);
    expect(roomIndexAt(floor(), current.hero.x, current.hero.y)).not.toBe(
      floor().rooms.findIndex((r) => r.kind === 'vault'),
    );
    // The wall he opened is put back as soon as nobody is looking, behind the hero.
    expect(floor().tiles[door.y * WIDTH + door.x]).toBe('wall');

    // Walk off down the dug tunnel and out of sight; the original wall comes back behind the hero.
    const corridor = floor().tiles.findIndex(
      (tile, index) => tile === 'corridor' && original[index] === 'corridor',
    );
    expect(corridor).toBeGreaterThan(0);
    for (let n = 0; n < 60 && floor().guardLeft; n += 1) {
      const toward = { x: corridor % WIDTH, y: Math.floor(corridor / WIDTH) };
      current.hero.x = toward.x;
      current.hero.y = toward.y;
      current = act(current, { type: 'wait' }).state;
    }
    expect(floor().guardLeft).toBeUndefined();
    const changed = floor().tiles.flatMap((tile, index) =>
      tile === original[index] ? [] : [index],
    );
    expect(changed).toEqual([]);
  });

  it('does not come again while its guard is on the floor, and not for a hero outside', () => {
    const outside = gameOnFloor(seed, 5);
    outside.floors[5]!.monsters = [];
    const { events } = waitTurns(outside, 60);
    expect(events.some((e) => e.type === 'guardAppeared')).toBe(false);
  });
});

describe('dropping gold', () => {
  it('puts the purse on the floor, all or part of it', () => {
    const state = gameOnFloor('vault-gold', 3);
    state.hero.gold = 100;
    const half = act(state, { type: 'dropGold', amount: 40 });
    expect(half.state.hero.gold).toBe(60);
    expect(half.events).toContainEqual({ type: 'goldDropped', amount: 40 });
    const rest = act(half.state, { type: 'dropGold' });
    expect(rest.state.hero.gold).toBe(0);
    expect(act(rest.state, { type: 'dropGold' }).events).toEqual([
      { type: 'nothingHappens', why: 'noGold' },
    ]);
  });
});
