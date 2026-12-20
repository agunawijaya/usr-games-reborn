import { describe, expect, it } from 'vitest';
import { extrasOf } from '../extras';
import { floorToAscii } from '../generate/ascii';
import { randomMonsterKind } from '../spawn';
import { diceFromSeed } from '../dice';
import { biomeForDepth, trapDoorLimit } from '../stairs';
import { monsterData } from '../tables';
import type { Floor, Mode } from '../types';
import { HEIGHT, WIDTH } from '../types';
import { biomeForFloor, floorVariant } from './style';
import { contextFor, floorAt, gameOnFloor } from './test-support';
import { SANCTUM_CENTRE } from './maze';

interface Pick {
  mode: Mode;
  depth: number;
  seed: string;
  /** The Amulet's floor was made earlier in this run, so a deep floor is a plain maze. */
  amuletMade?: boolean;
}

/** Twenty fixed floors: all four biomes, shops, vaults, zoos, swamps, mazes and the sanctum. */
const PICKS: Pick[] = [
  { mode: 'expedition', depth: 1, seed: 'snap-4' },
  { mode: 'expedition', depth: 1, seed: 'snap-9' },
  { mode: 'expedition', depth: 1, seed: 'snap-16' },
  { mode: 'expedition', depth: 4, seed: 'snap-21' },
  { mode: 'expedition', depth: 4, seed: 'snap-23' },
  { mode: 'expedition', depth: 4, seed: 'snap-33' },
  { mode: 'expedition', depth: 7, seed: 'snap-10' },
  { mode: 'expedition', depth: 7, seed: 'snap-33' },
  { mode: 'expedition', depth: 7, seed: 'snap-1' },
  { mode: 'expedition', depth: 10, seed: 'snap-0' },
  { mode: 'expedition', depth: 10, seed: 'snap-1' },
  { mode: 'expedition', depth: 10, seed: 'snap-5' },
  { mode: 'expedition', depth: 12, seed: 'snap-0' },
  { mode: 'expedition', depth: 12, seed: 'snap-5' },
  { mode: 'expedition', depth: 12, seed: 'snap-9' },
  { mode: 'classic', depth: 20, seed: 'snap-0' },
  { mode: 'classic', depth: 20, seed: 'snap-14' },
  { mode: 'classic', depth: 30, seed: 'snap-2' },
  { mode: 'classic', depth: 33, seed: 'snap-4', amuletMade: true },
  { mode: 'classic', depth: 40, seed: 'snap-1', amuletMade: true },
];

function describeFloor(floor: Floor): string {
  const rooms = floor.rooms
    .filter((r) => r.kind)
    .map((r) => (r.shopKind ? `shop:${r.shopKind}` : r.kind));
  return [
    `depth ${floor.depth} ${floor.biome} variant ${floor.variant} ${floor.layout}`,
    `rooms ${floor.rooms.length} [${rooms.join(', ')}] feeling ${floor.feeling ?? 'none'}`,
    `traps ${floor.traps.length} (seen ${floor.traps.filter((t) => t.seen).length}) monsters ${floor.monsters.length} items ${floor.items.length}`,
    `up ${JSON.stringify(floor.up)} down ${JSON.stringify(floor.down)}`,
  ].join('\n');
}

describe('twenty fixed floors', () => {
  const floors = PICKS.map((pick) => floorAt(pick.seed, pick.depth, pick.mode, pick.amuletMade));

  PICKS.forEach((pick, index) => {
    it(`${pick.mode} floor ${pick.depth} from ${pick.seed}`, () => {
      const floor = floors[index]!;
      expect(
        `${describeFloor(floor)}\n${floorToAscii(floor, { secrets: true })}`,
      ).toMatchSnapshot();
      const again = floorAt(pick.seed, pick.depth, pick.mode, pick.amuletMade);
      expect(floorToAscii(again, { secrets: true })).toBe(floorToAscii(floor, { secrets: true }));
    });
  });

  it('covers every biome, shops, vaults, zoos, swamps, traps, mazes and the sanctum', () => {
    expect(new Set(floors.map((f) => f.biome))).toEqual(
      new Set(['oldCellar', 'boilerWorks', 'catacomb', 'deepHollows']),
    );
    const kinds = new Set(floors.flatMap((f) => f.rooms.map((r) => r.kind)));
    for (const kind of ['shop', 'vault', 'zoo', 'swamp'] as const)
      expect(kinds.has(kind), kind).toBe(true);
    expect(floors.filter((f) => f.layout === 'maze').length).toBeGreaterThanOrEqual(2);
    expect(floors.filter((f) => f.layout === 'sanctum').length).toBeGreaterThanOrEqual(3);
    expect(floors.filter((f) => f.traps.length > 0).length).toBeGreaterThanOrEqual(15);
    expect(floors.some((f) => f.monsters.some((m) => m.disguise))).toBe(true);
    expect(new Set(floors.map((f) => f.variant)).size).toBeGreaterThanOrEqual(6);
  });
});

describe('biomes', () => {
  it('Expedition runs three floors in each biome, in order', () => {
    const expected = [
      ...Array(3).fill('oldCellar'),
      ...Array(3).fill('boilerWorks'),
      ...Array(3).fill('catacomb'),
      ...Array(3).fill('deepHollows'),
    ];
    for (let depth = 1; depth <= 12; depth += 1) {
      expect(biomeForDepth(depth)).toBe(expected[depth - 1]);
      expect(biomeForFloor(depth, 12)).toBe(expected[depth - 1]);
      expect(floorAt('biome', depth).biome).toBe(expected[depth - 1]);
    }
  });

  it('Classic spreads the four biomes over forty floors, ten each, in order', () => {
    const order = ['oldCellar', 'boilerWorks', 'catacomb', 'deepHollows'];
    for (let depth = 1; depth <= 40; depth += 1) {
      expect(biomeForFloor(depth, 40)).toBe(order[Math.floor((depth - 1) / 10)]);
    }
    expect(floorAt('biome', 1, 'classic').biome).toBe('oldCellar');
    expect(floorAt('biome', 21, 'classic').biome).toBe('catacomb');
    expect(floorAt('biome', 40, 'classic', true).biome).toBe('deepHollows');
  });
});

describe('the look variant', () => {
  it('is an integer from 0 to 9 on every floor, rising with depth', () => {
    for (const [floorCount, mode] of [
      [12, 'expedition'],
      [40, 'classic'],
    ] as const) {
      let previous = -1;
      for (let depth = 1; depth <= floorCount; depth += 1) {
        const variant = floorVariant(depth, floorCount);
        expect(Number.isInteger(variant)).toBe(true);
        expect(variant).toBeGreaterThanOrEqual(0);
        expect(variant).toBeLessThanOrEqual(9);
        expect(variant).toBeGreaterThanOrEqual(previous);
        previous = variant;
        if (depth % 4 === 1) expect(floorAt('variant', depth, mode, true).variant).toBe(variant);
      }
      expect(floorVariant(floorCount, floorCount)).toBe(9);
      expect(floorVariant(1, floorCount)).toBe(0);
    }
  });

  it('tells floor 33 from floor 3 in Classic, and every Expedition floor from its neighbours', () => {
    expect(floorVariant(33, 40)).not.toBe(floorVariant(3, 40));
    for (let depth = 2; depth <= 12; depth += 1) {
      expect(floorVariant(depth, 12)).toBeGreaterThanOrEqual(floorVariant(depth - 1, 12));
    }
    expect(
      new Set(Array.from({ length: 12 }, (_, d) => floorVariant(d + 1, 12))).size,
    ).toBeGreaterThanOrEqual(9);
  });
});

function tilesOf(floor: Floor, tile: string): number {
  return floor.tiles.filter((t) => t === tile).length;
}

function reach(floor: Floor, from: { x: number; y: number }): Set<number> {
  const seen = new Set<number>([from.y * WIDTH + from.x]);
  const queue = [from];
  while (queue.length > 0) {
    const { x, y } = queue.pop()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const cell = ny * WIDTH + nx;
      if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= HEIGHT || seen.has(cell)) continue;
      const tile = floor.tiles[cell];
      if (tile === 'rock' || tile === 'wall' || tile === 'pool') continue;
      seen.add(cell);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

describe('where mazes begin', () => {
  it('never makes a maze above floor 26 in Classic and always from floor 28', () => {
    for (let n = 0; n < 40; n += 1) {
      for (const depth of [5, 15, 25])
        expect(floorAt(`maze-${n}`, depth, 'classic').layout).toBe('rooms');
      expect(floorAt(`maze-${n}`, 28, 'classic').layout).not.toBe('rooms');
    }
  });

  it('makes floor 26 a maze one time in three and 27 two times in three, as rn1(3, 26) does', () => {
    const share = (depth: number) =>
      Array.from({ length: 150 }, (_, n) => floorAt(`share-${n}`, depth, 'classic', true)).filter(
        (f) => f.layout === 'maze',
      ).length / 150;
    expect(share(26)).toBeGreaterThan(0.2);
    expect(share(26)).toBeLessThan(0.47);
    expect(share(27)).toBeGreaterThan(0.53);
    expect(share(27)).toBeLessThan(0.8);
  });

  it('scales to Expedition: mazes from floor 9 to 11, the sanctum on 12', () => {
    for (let n = 0; n < 40; n += 1) {
      for (const depth of [1, 5, 8]) expect(floorAt(`xm-${n}`, depth).layout).toBe('rooms');
      expect(floorAt(`xm-${n}`, 11).layout).toBe('maze');
      expect(floorAt(`xm-${n}`, 12).layout).toBe('sanctum');
    }
  });
});

describe('a maze floor', () => {
  const floors = Array.from({ length: 20 }, (_, n) => floorAt(`mz-${n}`, 31, 'classic', true));

  it('is one connected tangle of corridors with no rooms and no doors', () => {
    for (const floor of floors) {
      expect(floor.layout).toBe('maze');
      expect(floor.rooms).toHaveLength(0);
      expect(tilesOf(floor, 'door') + tilesOf(floor, 'hiddenDoor')).toBe(0);
      const open = floor.tiles.filter(
        (t) => t === 'floor' || t === 'stairsUp' || t === 'stairsDown',
      ).length;
      const reached = reach(floor, floor.up!);
      expect(reached.size).toBe(open);
      expect(open).toBeGreaterThan(300);
    }
  });

  it('puts every cell centre on an odd square and the walls on the even ones', () => {
    for (const floor of floors) {
      for (const point of [floor.up!, floor.down!]) {
        expect(point.x % 2).toBe(1);
        expect(point.y % 2).toBe(1);
      }
      for (let y = 2; y < HEIGHT; y += 1) {
        for (let x = 2; x < WIDTH - 1; x += 1) {
          if (x % 2 === 0 && y % 2 === 0) expect(floor.tiles[y * WIDTH + x]).toBe('wall');
        }
      }
    }
  });

  it('holds a wand of wishing under a boulder, a minotaur, gems, rocks, gold and traps', () => {
    for (const floor of floors) {
      const wand = floor.items.find((e) => e.item.type === 'wand:wishing')!;
      expect(wand).toBeDefined();
      expect(
        floor.items.some((e) => e.item.type === 'boulder' && e.x === wand.x && e.y === wand.y),
      ).toBe(true);
      expect(floor.monsters.filter((m) => m.kind === 'minotaur').length).toBe(1);
      expect(floor.items.filter((e) => e.item.type === 'gold piece').length).toBeGreaterThanOrEqual(
        5,
      );
      expect(floor.items.filter((e) => e.item.type === 'boulder').length).toBeGreaterThanOrEqual(3);
      // Seven to twelve are tried; each mimic-trap becomes a monster instead of a record.
      const mimics = floor.monsters.filter((m) => m.disguise).length;
      expect(floor.traps.length + mimics).toBeGreaterThanOrEqual(7);
      expect(floor.traps.length + mimics).toBeLessThanOrEqual(12);
      expect(floor.items.some((e) => e.item.type === 'amulet:amulet of Yendor')).toBe(false);
    }
  });

  it('keeps its stairs down so Classic can be walked, except on the last floor', () => {
    expect(floors.every((f) => f.down !== null)).toBe(true);
    expect(floorAt('mz-last', 40, 'classic', true).down).toBeNull();
    expect(floorAt('mz-last', 40, 'classic', true).up).not.toBeNull();
  });

  it('turns on every kind of hidden thing except doors: traps and mimics', () => {
    expect(floors.some((f) => f.monsters.some((m) => m.disguise))).toBe(true);
  });
});

describe('the Wizard sanctum and the Amulet', () => {
  const classicSanctum = floorAt('wiz', 30, 'classic');
  const sanctum12 = floorAt('wiz', 12, 'expedition');
  const { x: zx, y: zy } = SANCTUM_CENTRE;

  it('is made once: Classic on the first floor reached from 30, the last floor in a short run', () => {
    expect(classicSanctum.layout).toBe('sanctum');
    expect(floorAt('wiz', 35, 'classic').layout).toBe('sanctum');
    expect(floorAt('wiz', 35, 'classic', true).layout).toBe('maze');
    expect(sanctum12.layout).toBe('sanctum');
    expect(sanctum12.down).toBeNull();
    expect(classicSanctum.down).not.toBeNull();
  });

  it('marks the Amulet made so the next deep floor is only a maze', () => {
    const ctx = contextFor('amulet-once', 'classic');
    ctx.state.depth = 29;
    // generateFloor sets the flag as a side effect
    const state = gameOnFloor('amulet-once', 30, 'classic');
    expect(state.floors[30]!.layout).toBe('sanctum');
    expect(extrasOf(state).places.amuletMade).toBe(true);
  });

  for (const [name, floor] of [
    ['Classic', classicSanctum],
    ['Expedition', sanctum12],
  ] as const) {
    it(`${name}: the Amulet lies in a walled chamber with a sleeping hell hound and the Wizard`, () => {
      const amulets = floor.items.filter((e) => e.item.type === 'amulet:amulet of Yendor');
      expect(amulets).toHaveLength(1);
      expect(amulets[0]).toMatchObject({ x: zx, y: zy });
      const hound = floor.monsters.find((m) => m.kind === 'hell hound')!;
      const wizard = floor.monsters.find((m) => m.kind === 'wizard of Yendor')!;
      expect([hound.x, hound.y]).toEqual([zx, zy]);
      expect([wizard.x, wizard.y]).toEqual([zx + 1, zy]);
      expect(hound.asleep).toBe(true);
      expect(wizard.asleep).toBe(true);
      expect(floor.tiles[zy * WIDTH + zx]).toBe('floor');
      expect(floor.tiles[zy * WIDTH + zx + 1]).toBe('floor');
      for (const [x, y] of [
        [zx - 1, zy],
        [zx, zy - 1],
        [zx, zy + 1],
        [zx + 1, zy - 1],
        [zx + 1, zy + 1],
      ]) {
        expect(floor.tiles[y! * WIDTH + x!]).toBe('wall');
      }
      expect(floor.tiles[(zy - 2) * WIDTH + zx]).toBe('pool');
      expect(floor.tiles[(zy + 2) * WIDTH + zx + 1]).toBe('pool');
    });
  }

  it('Classic keeps the moat and wall shut; the shorter modes lay a causeway', () => {
    expect(classicSanctum.tiles[zy * WIDTH + zx + 2]).toBe('wall');
    expect(classicSanctum.tiles[zy * WIDTH + zx + 3]).toBe('pool');
    expect(sanctum12.tiles[zy * WIDTH + zx + 2]).toBe('door');
    expect(sanctum12.tiles[zy * WIDTH + zx + 3]).toBe('floor');
    const walkable = reach(sanctum12, sanctum12.up!);
    expect(walkable.has(zy * WIDTH + zx)).toBe(true);
    const shut = reach(classicSanctum, classicSanctum.up!);
    expect(shut.has(zy * WIDTH + zx)).toBe(false);
  });

  it('is full of the original maze traps and gold too', () => {
    expect(sanctum12.traps.length).toBeGreaterThanOrEqual(6);
    expect(
      sanctum12.items.filter((e) => e.item.type === 'gold piece').length,
    ).toBeGreaterThanOrEqual(5);
  });
});

describe('Classic is forty floors', () => {
  it('generates every floor from 1 to 40 with stairs on all but the last', () => {
    let amuletMade = false;
    for (let depth = 1; depth <= 40; depth += 1) {
      const floor = floorAt('forty', depth, 'classic', amuletMade);
      if (floor.layout === 'sanctum') amuletMade = true;
      expect(floor.depth).toBe(depth);
      expect(floor.up).not.toBeNull();
      expect(floor.down === null).toBe(depth === 40);
      expect(floor.variant).toBeGreaterThanOrEqual(0);
    }
  });

  it('keeps trap doors from dropping into the Amulet floor', () => {
    const classic = contextFor('limit', 'classic').state;
    expect(trapDoorLimit(classic)).toBe(29);
    expect(trapDoorLimit(contextFor('limit').state)).toBe(11);
  });
});

describe('monster difficulty by depth reaches the bottom of the dungeon', () => {
  it('picks only real monsters at every depth to 40 and gets harder with depth', () => {
    const dice = diceFromSeed('difficulty');
    const mean = (depth: number) => {
      let total = 0;
      for (let n = 0; n < 600; n += 1) {
        const data = randomMonsterKind(dice, depth, null);
        expect(monsterData(data.key)).toBeDefined();
        total += data.level;
      }
      return total / 600;
    };
    for (let depth = 1; depth <= 40; depth += 1) mean(depth);
    expect(mean(35)).toBeGreaterThan(mean(5) + 2);
    expect(mean(20)).toBeGreaterThan(mean(5));
  });
});
