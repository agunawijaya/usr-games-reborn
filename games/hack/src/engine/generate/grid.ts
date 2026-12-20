import type { Dice } from '../dice';
import type { FloorItem, Monster, Point, RoomKind, ShopKind, Trap } from '../types';

/** The original's map is 80 × 22; row 21 is never dug, so Deepwick's 21-row floor drops it at the end. */
export const COLNO = 80;
export const ROWNO = 22;

/** `MAXNROFROOMS` in def.mkroom.h: the table holds 15 slots and generation stops at 14 rooms. */
export const MAX_ROOMS = 15;
/** `DOORMAX` in def.mkroom.h. */
export const MAX_DOORS = 100;

/** The original's `typ` values that matter to generation; every wall shape is one `wall`. */
export type Cell =
  | 'rock'
  | 'wall'
  | 'room'
  | 'corridor'
  | 'hiddenCorridor'
  | 'door'
  | 'hiddenDoor'
  | 'stairs'
  | 'pool';

export interface WorkingRoom {
  lx: number;
  ly: number;
  hx: number;
  hy: number;
  /** `doorct` in the original: doors made in this room's walls so far. */
  doorCount: number;
  /** The room's doors in creation order, so `doorList[0]` is the original's `doors[fdoor]`. */
  doorList: Point[];
  /** `rlit`. */
  lit: boolean;
  /** `rtype`: absent for an ordinary room. */
  kind?: RoomKind;
  shopKind?: ShopKind;
}

/** The original's rectangle table of free areas (`rs`, `rscnt`, `rsmax`), kept for the vault. */
export interface Rectangle {
  lx: number;
  ly: number;
  hx: number;
  hy: number;
}
export interface RectangleTable {
  list: Rectangle[];
  /** `rscnt`: areas still worth trying. */
  count: number;
  /** `rsmax`: all areas, the discarded ones kept after `count`. */
  used: number;
}

/**
 * The original keeps all of this in globals (`levl`, `rooms`, `nroom`, `doorindex`, `nxcor`,
 * `smeq`, `dlevel`); one object carries it explicitly so floors can be generated side by side.
 */
export interface Generation {
  dice: Dice;
  depth: number;
  cells: Cell[];
  rooms: WorkingRoom[];
  doors: Point[];
  /** `nxcor`: non-zero while the optional extra corridors are being dug (they may give up). */
  extraCorridors: number;
  /** `smeq`: which rooms are known to be joined; equal values mean "connected". */
  connection: number[];
  /** Objects the generator itself drops (boulders in corridors, the niche scroll). */
  strayItems: FloorItem[];
  /** Niche squares that also get one ordinary object, placed by the caller's `placeItem`. */
  nicheObjectSpots: Point[];
  newId: () => number;
  /** Free-area table; made by the first `makeRooms` and reused by the vault. */
  rectangles: RectangleTable | null;
  /** True while the vault is made: it needs one more square of clear space (`secret`). */
  secret: boolean;
  monsters: Monster[];
  items: FloorItem[];
  traps: Trap[];
  /** A mimic or gold lies in the room being filled (`goldseen`). */
  goldSeen: boolean;
  /** Stair squares, known from the moment they are chosen (`xdnstair`, `xupstair`). */
  stairs: { down: Point; up: Point } | null;
}

export function cellAt(g: Generation, x: number, y: number): Cell {
  return g.cells[y * COLNO + x]!;
}

export function setCell(g: Generation, x: number, y: number, cell: Cell): void {
  g.cells[y * COLNO + x] = cell;
}

export function somex(g: Generation, room: WorkingRoom): number {
  return room.lx + g.dice.rn2(room.hx - room.lx + 1);
}

export function somey(g: Generation, room: WorkingRoom): number {
  return room.ly + g.dice.rn2(room.hy - room.ly + 1);
}
