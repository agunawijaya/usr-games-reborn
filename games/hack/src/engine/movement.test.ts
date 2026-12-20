import { describe, expect, it } from 'vitest';
import { act } from './act';
import { findPath } from './path';
import { visibleTiles, fieldOfView } from './fov';
import { addMonster, arena, monster, setTile } from './test-helpers';
import { WIDTH } from './types';
import { canDescend } from './stairs';
import { passable } from './world';

describe('movement', () => {
  it('moves one square in any of the eight directions and takes a turn', () => {
    const state = arena();
    for (const [dx, dy] of [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ] as const) {
      const before = arena();
      const result = act(before, { type: 'move', dx, dy });
      expect(result.state.hero.x).toBe(10 + dx);
      expect(result.state.hero.y).toBe(10 + dy);
      expect(result.state.turn).toBe(before.turn + 1);
    }
    expect(state.hero.x).toBe(10);
  });

  it('never mutates the state it is given', () => {
    const state = arena();
    const snapshot = JSON.stringify(state);
    act(state, { type: 'move', dx: 1, dy: 0 });
    act(state, { type: 'search' });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('bumps into walls and rock without using time', () => {
    const state = arena();
    state.hero.x = 5;
    state.hero.y = 5;
    const result = act(state, { type: 'move', dx: -1, dy: 0 });
    expect(result.events).toEqual([{ type: 'bumped', at: { x: 4, y: 5 }, what: 'wall' }]);
    expect(result.state.turn).toBe(state.turn);
    expect(result.state.hero.x).toBe(5);

    setTile(state, 6, 5, 'rock');
    const rock = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(rock.events[0]).toMatchObject({ type: 'bumped', what: 'rock' });
  });

  it('does not allow diagonal steps into or out of a doorway', () => {
    const state = arena();
    setTile(state, 11, 10, 'door');
    setTile(state, 12, 11, 'doorway');
    // From (10,9) diagonally into the door at (11,10).
    state.hero.x = 10;
    state.hero.y = 9;
    const into = act(state, { type: 'move', dx: 1, dy: 1 });
    expect(into.events).toEqual([{ type: 'bumped', at: { x: 11, y: 10 }, what: 'diagonalDoor' }]);
    expect(into.state.turn).toBe(state.turn);

    // Standing in the door, a diagonal step out is refused too; a straight one works.
    const inDoor = { ...state, hero: { ...state.hero, x: 11, y: 10 } };
    const out = act(inDoor, { type: 'move', dx: 1, dy: 1 });
    expect(out.events[0]).toMatchObject({ type: 'bumped', what: 'diagonalDoor' });
    const straight = act(inDoor, { type: 'move', dx: 1, dy: 0 });
    expect(straight.state.hero.x).toBe(12);

    // An empty doorway follows the same rule.
    const atDoorway = { ...state, hero: { ...state.hero, x: 11, y: 10 } };
    const diag = act(atDoorway, { type: 'move', dx: 1, dy: 1 });
    expect(diag.events[0]).toMatchObject({ type: 'bumped', what: 'diagonalDoor' });
  });

  it('opens a closed door when walked into, spending the turn but not moving', () => {
    const state = arena();
    setTile(state, 11, 10, 'door');
    state.floors[1]!.closedDoors.push(10 * WIDTH + 11);
    const opened = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(opened.events).toContainEqual({ type: 'doorOpened', at: { x: 11, y: 10 } });
    expect(opened.state.hero.x).toBe(10);
    expect(opened.state.turn).toBe(state.turn + 1);
    expect(opened.state.floors[1]!.closedDoors).toEqual([]);
    const through = act(opened.state, { type: 'move', dx: 1, dy: 0 });
    expect(through.state.hero.x).toBe(11);
  });

  it('pushes a boulder when open ground lies behind it, and bumps when not', () => {
    const state = arena();
    state.floors[1]!.items.push({ item: giveBoulder(), x: 11, y: 10 });
    const pushed = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(pushed.state.hero.x).toBe(11);
    expect(pushed.state.floors[1]!.items[0]).toMatchObject({ x: 12, y: 10 });

    const blocked = arena();
    blocked.floors[1]!.items.push({ item: giveBoulder(), x: 40, y: 10 });
    blocked.hero.x = 39;
    const stuck = act(blocked, { type: 'move', dx: 1, dy: 0 });
    expect(stuck.events[0]).toMatchObject({ type: 'bumped' });
    expect(stuck.state.hero.x).toBe(39);
  });

  it('takes gold on the way and reports other objects', () => {
    const state = arena();
    const floor = state.floors[1]!;
    floor.items.push({
      item: {
        id: 50,
        type: 'gold piece',
        quantity: 25,
        enchantment: 0,
        cursed: false,
        known: false,
      },
      x: 11,
      y: 10,
    });
    floor.items.push({
      item: {
        id: 51,
        type: 'food:apple',
        quantity: 1,
        enchantment: 0,
        cursed: false,
        known: false,
      },
      x: 12,
      y: 10,
    });
    const first = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(first.events).toContainEqual({ type: 'gold', amount: 25 });
    expect(first.state.hero.gold).toBe(state.hero.gold + 25);
    const second = act(first.state, { type: 'move', dx: 1, dy: 0 });
    expect(second.events.find((e) => e.type === 'itemsHere')).toBeTruthy();
    const picked = act(second.state, { type: 'pickUp' });
    expect(picked.events.find((e) => e.type === 'pickedUp')).toBeTruthy();
    expect(picked.state.hero.inventory.some((i) => i.type === 'food:apple')).toBe(true);
  });

  it('swaps places with the pet instead of attacking it', () => {
    const state = arena();
    addMonster(
      state,
      monster({
        id: 700,
        kind: 'large dog',
        x: 11,
        y: 10,
        tame: true,
        peaceful: true,
        hp: 12,
        hpMax: 12,
      }),
    );
    const result = act(state, { type: 'move', dx: 1, dy: 0 });
    expect(result.state.hero.x).toBe(11);
    expect(result.events.some((e) => e.type === 'attack')).toBe(false);
  });

  it('knows when the hero stands on the stairs down', () => {
    const state = arena();
    expect(canDescend(state)).toBe(false);
    state.hero.x = 38;
    state.hero.y = 14;
    expect(canDescend(state)).toBe(true);
  });
});

describe('seeing and walking', () => {
  it('sees farther with more oil and always sees the squares around the hero', () => {
    const lit = arena();
    const dim = arena();
    dim.hero.oil = 0;
    const far = visibleTiles(lit);
    const near = visibleTiles(dim);
    expect(far.size).toBeGreaterThan(near.size);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 1],
      [0, -1],
    ]) {
      expect(near.has((10 + dy!) * WIDTH + 10 + dx!)).toBe(true);
    }
  });

  it('is blocked by walls and closed doors', () => {
    const state = arena();
    const floor = state.floors[1]!;
    setTile(state, 12, 10, 'wall');
    const seen = fieldOfView(floor, { x: 10, y: 10 }, 5);
    expect(seen.has(10 * WIDTH + 12)).toBe(true);
    expect(seen.has(10 * WIDTH + 14)).toBe(false);
  });

  it('remembers what it has seen', () => {
    const state = arena();
    const result = act(state, { type: 'wait' });
    expect(result.state.floors[1]!.remembered.length).toBeGreaterThan(20);
  });

  it('finds the shortest path over remembered ground and obeys the door rule', () => {
    const state = arena();
    state.floors[1]!.remembered = Array.from(
      { length: state.floors[1]!.tiles.length },
      (_, i) => i,
    );
    const path = findPath(state, { x: 14, y: 10 });
    expect(path).toHaveLength(4);
    expect(path[path.length - 1]).toEqual({ x: 14, y: 10 });
    expect(findPath(state, { x: 10, y: 10 })).toEqual([]);
    expect(findPath(state, { x: 2, y: 2 })).toEqual([]);

    // A door in the way forces a straight crossing.
    setTile(state, 12, 10, 'door');
    for (let y = 5; y <= 15; y += 1) if (y !== 10) setTile(state, 12, y, 'wall');
    const throughDoor = findPath(state, { x: 14, y: 10 });
    const doorStepIndex = throughDoor.findIndex((p) => p.x === 12 && p.y === 10);
    expect(doorStepIndex).toBeGreaterThanOrEqual(0);
    expect(throughDoor[doorStepIndex - 1]!.y).toBe(10);
    expect(throughDoor[doorStepIndex + 1]!.y).toBe(10);
    expect(passable(state.floors[1]!, 12, 10)).toBe(true);
  });
});

function giveBoulder() {
  return { id: 60, type: 'boulder', quantity: 1, enchantment: 0, cursed: false, known: false };
}
