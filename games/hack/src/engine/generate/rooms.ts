import {
  cellAt,
  COLNO,
  MAX_ROOMS,
  ROWNO,
  setCell,
  type Generation,
  type Rectangle,
  type RectangleTable,
} from './grid';

/** Minimum clear space around a room (`XLIM`, `YLIM` in hack.mklev.c). */
const XLIM = 4;
const YLIM = 3;
/** Length of the rectangle table (`MAXRS`). */
const MAX_RECTANGLES = 50;

function emptyRectangle(): Rectangle {
  return { lx: 0, ly: 0, hx: 0, hy: 0 };
}

/**
 * Mirrors makerooms() in hack.mklev.c. The ordinary call repeatedly picks a free rectangle, tries
 * a random room inside it, and splits the rectangle around the room it placed. The `secret` call
 * (hack.mklev.c:183) reuses the same table, every area back in play, to squeeze in the 2 x 2
 * vault with one more square of clear space on every side; it returns whether it found a place.
 */
export function makeRooms(g: Generation): boolean {
  const { dice } = g;
  const secret = g.secret;
  const xlim = XLIM + (secret ? 1 : 0);
  const ylim = YLIM + (secret ? 1 : 0);
  if (!g.rectangles || g.rooms.length === 0) {
    g.rectangles = {
      list: Array.from({ length: MAX_RECTANGLES + 1 }, emptyRectangle),
      count: 1,
      used: 1,
    };
    g.rectangles.list[0] = { lx: 0, ly: 0, hx: COLNO - 1, hy: ROWNO - 1 };
  }
  const table = g.rectangles;
  table.count = table.used;

  let failures = 0;
  while (table.count > 0 && g.rooms.length < MAX_ROOMS - 1) {
    const placed = g.rooms.length;
    if (
      !secret &&
      placed > MAX_ROOMS / 3 &&
      dice.rn2((MAX_ROOMS - placed) * (MAX_ROOMS - placed)) === 0
    )
      return false;

    const pickedIndex = dice.rn2(table.count);
    const area = { ...table.list[pickedIndex]! };

    let width = 1;
    let height = 1;
    if (!secret) {
      width = 2 + dice.rn2(area.hx - area.lx - 8 > 20 ? 12 : 8);
      height = 2 + dice.rn2(4);
      if (width * height > 50) height = Math.floor(50 / width);
    }

    const tooSmall =
      area.hx - area.lx < width + Math.floor(width / 2) + 2 * xlim ||
      area.hy - area.ly < height + Math.floor(height / 3) + 2 * ylim;
    if (tooSmall) {
      if (secret || dice.rn2(MAX_ROOMS + 1 - placed - failures) === 0) {
        discardRectangle(table, pickedIndex);
        failures = 0;
      } else {
        failures += 1;
      }
      continue;
    }

    const lowX = area.lx + xlim + dice.rn2(area.hx - area.lx - width - 2 * xlim + 1);
    const lowY = area.ly + ylim + dice.rn2(area.hy - area.ly - height - 2 * ylim + 1);
    if (makeRoom(g, lowX, width, lowY, height)) {
      if (secret) return true;
      splitAround(table, lowX - 1, lowY - 1, lowX + width + 1, lowY + height + 1, xlim, ylim);
      failures = 0;
    } else {
      failures += 1;
      if (failures > 101) break;
    }
  }
  return false;
}

/** The "throw this area out" branch of makerooms(): swap it to the discarded part of the table. */
function discardRectangle(table: RectangleTable, index: number): void {
  const { list } = table;
  table.count -= 1;
  list[table.used] = { ...list[index]! };
  list[index] = { ...list[table.count]! };
  list[table.count] = { ...list[table.used]! };
}

/** Mirrors addrs(): removes every rectangle the new room touches and re-adds the leftover strips. */
function splitAround(
  table: RectangleTable,
  lowX: number,
  lowY: number,
  highX: number,
  highY: number,
  xlim: number,
  ylim: number,
): void {
  const { list } = table;
  for (let index = table.used - 1; index >= 0; index -= 1) {
    const { lx, ly, hx, hy } = list[index]!;
    if (lx > highX || ly > highY || hx < lowX || hy < lowY) continue;

    const discarded = index >= table.count;
    if (discarded) {
      table.used -= 1;
      list[index] = { ...list[table.used]! };
    } else {
      table.used -= 1;
      table.count -= 1;
      list[index] = { ...list[table.count]! };
      if (table.count !== table.used) list[table.count] = { ...list[table.used]! };
    }
    if (lowY - ly > 2 * ylim + 4) addStrip(table, { lx, ly, hx, hy: lowY - 2 }, discarded);
    if (lowX - lx > 2 * xlim + 4) addStrip(table, { lx, ly, hx: lowX - 2, hy }, discarded);
    if (hy - highY > 2 * ylim + 4) addStrip(table, { lx, ly: highY + 2, hx, hy }, discarded);
    if (hx - highX > 2 * xlim + 4) addStrip(table, { lx: highX + 2, ly, hx, hy }, discarded);
  }
}

/** Mirrors addrsx(): adds a strip unless an existing rectangle already contains it. */
function addStrip(table: RectangleTable, strip: Rectangle, discarded: boolean): void {
  const { list } = table;
  for (let index = 0; index < table.used; index += 1) {
    const other = list[index]!;
    if (
      strip.lx >= other.lx &&
      strip.hx <= other.hx &&
      strip.ly >= other.ly &&
      strip.hy <= other.hy
    )
      return;
  }
  if (table.used >= MAX_RECTANGLES) return;

  const slot = table.used;
  table.used += 1;
  if (discarded) {
    list[slot] = strip;
  } else {
    list[slot] = { ...list[table.count]! };
    list[table.count] = strip;
    table.count += 1;
  }
}

/**
 * Mirrors maker(): checks the clear space around the proposed room, shrinks it (or gives up) when
 * something is in the way, then writes its walls and floor. Returns false when no room was made.
 */
function makeRoom(
  g: Generation,
  wantedLowX: number,
  width: number,
  wantedLowY: number,
  height: number,
): boolean {
  if (g.rooms.length >= MAX_ROOMS) return false;

  const xlim = XLIM + (g.secret ? 1 : 0);
  const ylim = YLIM + (g.secret ? 1 : 0);
  let lowX = Math.max(wantedLowX, XLIM);
  let lowY = Math.max(wantedLowY, YLIM);
  let highX = Math.min(wantedLowX + width, COLNO - XLIM - 1);
  let highY = Math.min(wantedLowY + height, ROWNO - YLIM - 1);

  for (;;) {
    if (highX <= lowX || highY <= lowY) return false;
    const blocker = findBlocker(g, lowX, lowY, highX, highY, xlim, ylim);
    if (!blocker) break;
    if (g.dice.rn2(3) === 0) return false;
    if (blocker.x < lowX) lowX = blocker.x + xlim + 1;
    else highX = blocker.x - xlim - 1;
    if (blocker.y < lowY) lowY = blocker.y + ylim + 1;
    else highY = blocker.y - ylim - 1;
  }

  for (let x = lowX - 1; x <= highX + 1; x += 1) {
    setCell(g, x, lowY - 1, 'wall');
    setCell(g, x, highY + 1, 'wall');
  }
  for (let y = lowY; y <= highY; y += 1) {
    setCell(g, lowX - 1, y, 'wall');
    setCell(g, highX + 1, y, 'wall');
  }
  for (let x = lowX; x <= highX; x += 1) {
    for (let y = lowY; y <= highY; y += 1) setCell(g, x, y, 'room');
  }

  // On shallow floors a room is almost always lit; the vault always is (hack.mklev.c:501).
  const lit = (g.dice.rnd(g.depth) < 10 && g.dice.rn2(77) !== 0) || (width === 1 && height === 1);
  g.connection[g.rooms.length] = g.rooms.length;
  g.rooms.push({ lx: lowX, ly: lowY, hx: highX, hy: highY, doorCount: 0, doorList: [], lit });
  return true;
}

/** The first occupied square in the clear-space margin, scanned column by column as the original does. */
function findBlocker(
  g: Generation,
  lowX: number,
  lowY: number,
  highX: number,
  highY: number,
  xlim: number,
  ylim: number,
) {
  for (let x = lowX - xlim; x <= highX + xlim; x += 1) {
    for (let y = lowY - ylim; y <= highY + ylim; y += 1) {
      if (cellAt(g, x, y) !== 'rock') return { x, y };
    }
  }
  return null;
}
