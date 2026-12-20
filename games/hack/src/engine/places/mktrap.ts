/**
 * Placing traps and trap-mimics while a floor is generated: `mktrap` in hack.mklev.c:773. The
 * original's ninth trap type is a mimic, which here is a monster in disguise, not a trap record.
 */
import type { Dice } from '../dice';
import { cellAt, somex, somey, type Generation, type WorkingRoom } from '../generate/grid';
import type { Disguise, Monster, Point, TrapKind } from '../types';

/** The original's trap numbers 0 to 7 in order (`def.trap.h`); 8 is the mimic. */
export const TRAP_KINDS: readonly TrapKind[] = [
  'bearTrap',
  'arrowTrap',
  'dartTrap',
  'trapDoor',
  'teleporter',
  'pit',
  'sleepingGas',
  'piercer',
];
const TRAP_NUMBER_OF_MIMIC = 8;
const TRAP_COUNT = 9;
const PLACEMENT_TRIES = 200;

/** `fakeappearance` string "=/)%?![<>" in mktrap (hack.mklev.c:831). */
const FLOOR_GOODS: readonly Disguise[] = [
  'ring',
  'wand',
  'weapon',
  'food',
  'scroll',
  'potion',
  'armour',
  'stairsUp',
  'stairsDown',
];

export interface MimicFactory {
  makeMonsterOfKind?: (dice: Dice, kind: string, asleep: boolean) => Monster;
}

/** Where a trap or mimic goes: inside the room, or anywhere in a maze. */
export type TrapSite = { room: WorkingRoom } | { maze: () => Point };

function randomSpot(g: Generation, site: TrapSite): Point {
  if ('maze' in site) return site.maze();
  return { x: somex(g, site.room), y: somey(g, site.room) };
}

function monsterAt(g: Generation, x: number, y: number): boolean {
  return g.monsters.some((m) => m.x === x && m.y === y);
}

function trapAt(g: Generation, x: number, y: number): boolean {
  return g.traps.some((t) => t.x === x && t.y === y);
}

/**
 * `mktrap(0, mazeflag, croom)`: a random kind. Piercers wait for floor 4 and mimics for floor 9,
 * and only one mimic-trap per room fills gold (`goldSeen`). Maze traps below the piercer are
 * often already visible.
 */
export function makeRandomTrap(g: Generation, factory: MimicFactory, site: TrapSite): void {
  const { dice } = g;
  const mazeFlag = 'maze' in site;
  const noPiercer = g.depth < 4 ? 1 : 0;
  const noMimic = g.depth < 9 || g.goldSeen ? 1 : 0;
  const kind = dice.rn2(TRAP_COUNT - noPiercer - noMimic);
  if (kind === TRAP_NUMBER_OF_MIMIC) {
    makeMimic(g, factory, site, mazeFlag);
    return;
  }

  let spot: Point;
  let tries = 0;
  do {
    if (++tries > PLACEMENT_TRIES) return;
    spot = randomSpot(g, site);
  } while (trapAt(g, spot.x, spot.y) || cellAt(g, spot.x, spot.y) === 'stairs');

  const trapKind = TRAP_KINDS[kind]!;
  const seen = mazeFlag && dice.rn2(10) === 0 && kind < 7;
  g.traps.push({ kind: trapKind, x: spot.x, y: spot.y, seen });
}

function makeMimic(g: Generation, factory: MimicFactory, site: TrapSite, mazeFlag: boolean): void {
  const { dice } = g;
  const fakeDoor = dice.rn2(3) === 0 && !mazeFlag;
  const fakeGold = !fakeDoor && dice.rn2(2) === 0;
  if (fakeGold) g.goldSeen = true;

  let spot: Point;
  let tries = 0;
  do {
    if (++tries > PLACEMENT_TRIES) return;
    spot = fakeDoor ? spotInWall(g, site as { room: WorkingRoom }) : randomSpot(g, site);
  } while (monsterAt(g, spot.x, spot.y) || cellAt(g, spot.x, spot.y) === 'stairs');

  const mimic = factory.makeMonsterOfKind?.(dice, 'mimic', false);
  if (!mimic) return;
  const disguise: Disguise = fakeGold
    ? 'gold'
    : fakeDoor
      ? 'door'
      : mazeFlag && dice.rn2(2) === 0
        ? 'amulet'
        : FLOOR_GOODS[dice.rn2(FLOOR_GOODS.length)]!;
  g.monsters.push({ ...mimic, id: g.newId(), x: spot.x, y: spot.y, disguise });
}

/** A square of the room's wall, as the fake door sits there (it may be a real door's square). */
function spotInWall(g: Generation, site: { room: WorkingRoom }): Point {
  const { dice } = g;
  const { room } = site;
  if (dice.rn2(2) === 0) {
    const x = dice.rn2(2) === 0 ? room.hx + 1 : room.lx - 1;
    return { x, y: somey(g, room) };
  }
  const y = dice.rn2(2) === 0 ? room.hy + 1 : room.ly - 1;
  return { x: somex(g, room), y };
}
