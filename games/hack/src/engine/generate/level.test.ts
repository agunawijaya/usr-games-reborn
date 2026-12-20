import { describe, expect, it } from 'vitest';
import { diceFromSeed } from '../dice';
import { HEIGHT, WIDTH, type Floor, type Item, type Monster, type Tile } from '../types';
import { floorToAscii } from './ascii';
import { makeFloor, roomIsLit } from './level';

function sampleMonster(): Monster {
  return {
    id: 0,
    kind: 'jackal',
    x: 0,
    y: 0,
    hp: 3,
    hpMax: 3,
    asleep: true,
    peaceful: false,
    tame: false,
    fleeing: 0,
    confused: 0,
    blinded: 0,
    movement: 0,
    memory: { lastSeen: null, forgetIn: 0 },
    inventory: [],
  };
}

function sampleItem(): Item {
  return { id: 0, type: 'food ration', quantity: 1, enchantment: 0, cursed: false, known: false };
}

function generate(
  seed: number,
  depth: number,
  overrides: { hasDown?: boolean; withCallbacks?: boolean } = {},
): Floor {
  const nextId = { value: 1 };
  const withCallbacks = overrides.withCallbacks ?? true;
  return makeFloor(diceFromSeed(`hack-${seed}`), {
    depth,
    biome: 'oldCellar',
    hasUpStairs: true,
    hasDownStairs: overrides.hasDown ?? true,
    nextId,
    placeMonster: withCallbacks ? () => sampleMonster() : undefined,
    placeItem: withCallbacks ? () => sampleItem() : undefined,
  });
}

const SEEDS = Array.from({ length: 200 }, (_, index) => index + 1);
const WALKABLE: Tile[] = [
  'floor',
  'corridor',
  'door',
  'doorway',
  'hiddenDoor',
  'hiddenCorridor',
  'stairsDown',
  'stairsUp',
];

function tileAt(floor: Floor, x: number, y: number): Tile {
  return floor.tiles[y * WIDTH + x]!;
}

function reachableFrom(floor: Floor, start: { x: number; y: number }): Set<number> {
  const seen = new Set<number>([start.y * WIDTH + start.x]);
  const queue = [start];
  while (queue.length > 0) {
    const { x, y } = queue.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= HEIGHT) continue;
      const index = ny * WIDTH + nx;
      if (seen.has(index) || !WALKABLE.includes(tileAt(floor, nx, ny))) continue;
      seen.add(index);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

describe('floor snapshots', () => {
  it.each(Array.from({ length: 20 }, (_, index) => index + 1))(
    'seed %i draws the same floor every time',
    (seed) => {
      const depth = 1 + ((seed * 5) % 12);
      const floor = generate(seed, depth);
      const again = generate(seed, depth);
      expect(floorToAscii(again)).toBe(floorToAscii(floor));
      const summary = `depth ${depth}, ${floor.rooms.length} rooms, ${floor.monsters.length} monsters, ${floor.items.length} items`;
      expect(`${summary}\n${floorToAscii(floor)}`).toMatchSnapshot();
    },
  );
});

describe('floor properties over 200 seeds', () => {
  const floors = SEEDS.map((seed) => generate(seed, 1 + (seed % 12), { hasDown: seed % 7 !== 0 }));

  it('asks for the stairs it was told to make', () => {
    floors.forEach((floor, index) => {
      expect(floor.up).not.toBeNull();
      expect(tileAt(floor, floor.up!.x, floor.up!.y)).toBe('stairsUp');
      const wantsDown = SEEDS[index]! % 7 !== 0;
      expect(floor.down !== null).toBe(wantsDown);
      expect(floor.tiles.includes('stairsDown')).toBe(wantsDown);
    });
  });

  it('keeps room counts and sizes within the original limits', () => {
    for (const floor of floors) {
      expect(floor.rooms.length).toBeGreaterThanOrEqual(1);
      expect(floor.rooms.length).toBeLessThanOrEqual(14);
      for (const room of floor.rooms) {
        expect(room.hx - room.lx).toBeGreaterThanOrEqual(1);
        expect(room.hy - room.ly).toBeGreaterThanOrEqual(1);
        expect(room.hx - room.lx + 1).toBeLessThanOrEqual(14);
        expect(room.lx).toBeGreaterThanOrEqual(4);
        expect(room.hx).toBeLessThanOrEqual(WIDTH - 5);
      }
    }
  });

  it('never overlaps two rooms, walls included', () => {
    for (const floor of floors) {
      floor.rooms.forEach((a, i) => {
        floor.rooms.slice(i + 1).forEach((b) => {
          const apart =
            a.hx + 1 < b.lx - 1 ||
            b.hx + 1 < a.lx - 1 ||
            a.hy + 1 < b.ly - 1 ||
            b.hy + 1 < a.ly - 1;
          expect(apart).toBe(true);
        });
      });
    }
  });

  it('wraps every room in wall, broken only by doors', () => {
    const wallOrDoor: Tile[] = ['wall', 'door', 'doorway', 'hiddenDoor'];
    for (const floor of floors) {
      for (const room of floor.rooms) {
        for (let x = room.lx - 1; x <= room.hx + 1; x += 1) {
          for (let y = room.ly - 1; y <= room.hy + 1; y += 1) {
            const onRim = x < room.lx || x > room.hx || y < room.ly || y > room.hy;
            const tile = tileAt(floor, x, y);
            if (onRim) expect(wallOrDoor).toContain(tile);
            else expect(['floor', 'stairsUp', 'stairsDown']).toContain(tile);
            const corner = (x < room.lx || x > room.hx) && (y < room.ly || y > room.hy);
            if (corner) expect(tile).toBe('wall');
          }
        }
      }
    }
  });

  it('lets every room but the sealed vault be reached from the up stairs once hidden squares count', () => {
    for (const floor of floors) {
      const seen = reachableFrom(floor, floor.up!);
      for (const room of floor.rooms.filter((r) => r.kind !== 'vault')) {
        expect(seen.has(room.ly * WIDTH + room.lx)).toBe(true);
      }
      if (floor.down) expect(seen.has(floor.down.y * WIDTH + floor.down.x)).toBe(true);
    }
  });

  it('puts doors only on room walls, never at corners, and rarely side by side', () => {
    let adjacentPairs = 0;
    let doorTotal = 0;
    for (const floor of floors) {
      const doorTiles: Tile[] = ['door', 'hiddenDoor'];
      for (let y = 0; y < HEIGHT; y += 1) {
        for (let x = 0; x < WIDTH; x += 1) {
          if (!doorTiles.includes(tileAt(floor, x, y))) continue;
          doorTotal += 1;
          const onWall = floor.rooms.some(
            (r) =>
              x >= r.lx - 1 &&
              x <= r.hx + 1 &&
              y >= r.ly - 1 &&
              y <= r.hy + 1 &&
              (x < r.lx || x > r.hx || y < r.ly || y > r.hy),
          );
          expect(onWall).toBe(true);
          if (
            doorTiles.includes(tileAt(floor, x + 1, y)) ||
            doorTiles.includes(tileAt(floor, x, y + 1))
          )
            adjacentPairs += 1;
        }
      }
      expect(doorTotal).toBeGreaterThan(0);
    }
    // okdoor() forbids neighbours; only a fully packed wall (finddpos's fallback) can break it.
    expect(adjacentPairs / doorTotal).toBeLessThan(0.03);
  });

  it('keeps the closed doors on door tiles and hides about one door in eight', () => {
    let doors = 0;
    let hidden = 0;
    for (const floor of floors) {
      for (const index of floor.closedDoors) expect(floor.tiles[index]).toBe('door');
      doors += floor.tiles.filter((tile) => tile === 'door').length;
      hidden += floor.tiles.filter((tile) => tile === 'hiddenDoor').length;
    }
    expect(hidden / (doors + hidden)).toBeGreaterThan(0.05);
    expect(hidden / (doors + hidden)).toBeLessThan(0.25);
  });

  it('numbers monsters and items uniquely and keeps them on room floor or corridor', () => {
    for (const floor of floors) {
      const ids = [
        ...floor.monsters.map((m) => m.id),
        ...floor.items.map((entry) => entry.item.id),
      ];
      expect(new Set(ids).size).toBe(ids.length);
      for (const monster of floor.monsters)
        expect(WALKABLE).toContain(tileAt(floor, monster.x, monster.y));
      for (const entry of floor.items) expect(WALKABLE).toContain(tileAt(floor, entry.x, entry.y));
    }
  });

  it('piles gold by the original rule: 1 + rnd(depth + 2) * rnd(30) per drop', () => {
    for (const floor of floors) {
      for (const entry of floor.items.filter((e) => e.item.type === 'gold piece')) {
        expect(entry.item.quantity).toBeGreaterThanOrEqual(2);
      }
    }
    const gold = floors.flatMap((floor) => floor.items.filter((e) => e.item.type === 'gold piece'));
    expect(gold.length).toBeGreaterThan(50);
  });

  it('places nothing from the callbacks when none are given', () => {
    const bare = generate(5, 3, { withCallbacks: false });
    expect(bare.monsters).toEqual([]);
    expect(
      bare.items.every((e) =>
        ['gold piece', 'boulder', 'scroll of teleportation'].includes(e.item.type),
      ),
    ).toBe(true);
  });
});

describe('roomIsLit', () => {
  it('lights nearly every room on shallow floors and fewer deep down', () => {
    const dice = diceFromSeed('lit');
    const share = (depth: number) =>
      Array.from({ length: 2000 }, () => roomIsLit(dice, depth)).filter(Boolean).length / 2000;
    expect(share(1)).toBeGreaterThan(0.95);
    expect(share(40)).toBeLessThan(0.4);
  });
});
