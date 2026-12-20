import type { Point } from '../types';
import {
  cellAt,
  COLNO,
  MAX_DOORS,
  ROWNO,
  setCell,
  type Cell,
  type Generation,
  type WorkingRoom,
} from './grid';

/** Mirrors okdoor(): a door needs plain wall, no door right beside it, and a free door slot. */
export function isDoorSpotOk(g: Generation, x: number, y: number): boolean {
  const neighbours: Cell[] = [
    cellAt(g, x - 1, y),
    cellAt(g, x + 1, y),
    cellAt(g, x, y - 1),
    cellAt(g, x, y + 1),
  ];
  if (neighbours.some((cell) => cell === 'door' || cell === 'hiddenDoor')) return false;
  return cellAt(g, x, y) === 'wall' && g.doors.length < MAX_DOORS;
}

/** Mirrors finddpos(): a random spot on the wall segment, else the first fitting one, else any existing door. */
function findDoorPosition(g: Generation, xl: number, yl: number, xh: number, yh: number): Point {
  const { dice } = g;
  const randomX = xl === xh ? xl : xl + dice.rn2(xh - xl + 1);
  const randomY = yl === yh ? yl : yl + dice.rn2(yh - yl + 1);
  if (isDoorSpotOk(g, randomX, randomY)) return { x: randomX, y: randomY };

  for (let x = xl; x <= xh; x += 1) {
    for (let y = yl; y <= yh; y += 1) {
      if (isDoorSpotOk(g, x, y)) return { x, y };
    }
  }
  for (let x = xl; x <= xh; x += 1) {
    for (let y = yl; y <= yh; y += 1) {
      const cell = cellAt(g, x, y);
      if (cell === 'door' || cell === 'hiddenDoor') return { x, y };
    }
  }
  return { x: xl, y: yh };
}

/**
 * Mirrors dodoor(): an extra corridor's door is skipped when the spot is not fine; otherwise
 * one door in eight is hidden.
 */
function makeDoor(g: Generation, x: number, y: number, room: WorkingRoom): void {
  if (g.doors.length >= MAX_DOORS) return;
  if (!isDoorSpotOk(g, x, y) && g.extraCorridors > 0) return;
  placeDoor(g, x, y, room, g.dice.rn2(8) !== 0 ? 'door' : 'hiddenDoor');
}

/** Mirrors dosdoor(): a hidden door only replaces wall, anything else becomes a plain door. */
export function placeDoor(
  g: Generation,
  x: number,
  y: number,
  room: WorkingRoom,
  kind: 'door' | 'hiddenDoor',
): void {
  const type = cellAt(g, x, y) === 'wall' ? kind : 'door';
  setCell(g, x, y, type);
  room.doorCount += 1;
  room.doorList.push({ x, y });
  g.doors.push({ x, y });
}

/**
 * Mirrors makecorridors(): chain every room to the next, then skip-one links, then any rooms
 * still apart, then a handful of optional extra corridors that may stop short.
 */
export function makeCorridors(g: Generation): void {
  const roomCount = g.rooms.length;
  g.extraCorridors = 0;
  for (let a = 0; a < roomCount - 1; a += 1) join(g, a, a + 1);
  for (let a = 0; a < roomCount - 2; a += 1) {
    if (g.connection[a] !== g.connection[a + 2]) join(g, a, a + 2);
  }
  for (let a = 0; a < roomCount; a += 1) {
    for (let b = 0; b < roomCount; b += 1) {
      if (g.connection[a] !== g.connection[b]) join(g, a, b);
    }
  }
  if (roomCount > 2) {
    for (
      g.extraCorridors = g.dice.rn2(roomCount) + 4;
      g.extraCorridors > 0;
      g.extraCorridors -= 1
    ) {
      const a = g.dice.rn2(roomCount);
      let b = g.dice.rn2(roomCount - 2);
      if (b >= a) b += 2;
      join(g, a, b);
    }
  }
}

function isDiggable(g: Generation, x: number, y: number): boolean {
  const cell = cellAt(g, x, y);
  return cell === 'rock' || cell === 'corridor' || cell === 'hiddenCorridor';
}

/** Mirrors join(): doors on facing walls of two rooms, joined by a corridor that steers toward the target. */
function join(g: Generation, fromIndex: number, toIndex: number): void {
  const from = g.rooms[fromIndex]!;
  const to = g.rooms[toIndex]!;
  if (g.doors.length >= MAX_DOORS) return;

  let dx: number;
  let dy: number;
  let start: Point;
  let end: Point;
  if (to.lx > from.hx) {
    dx = 1;
    dy = 0;
    start = findDoorPosition(g, from.hx + 1, from.ly, from.hx + 1, from.hy);
    end = findDoorPosition(g, to.lx - 1, to.ly, to.lx - 1, to.hy);
  } else if (to.hy < from.ly) {
    dx = 0;
    dy = -1;
    start = findDoorPosition(g, from.lx, from.ly - 1, from.hx, from.ly - 1);
    end = findDoorPosition(g, to.lx, to.hy + 1, to.hx, to.hy + 1);
  } else if (to.hx < from.lx) {
    dx = -1;
    dy = 0;
    start = findDoorPosition(g, from.lx - 1, from.ly, from.lx - 1, from.hy);
    end = findDoorPosition(g, to.hx + 1, to.ly, to.hx + 1, to.hy);
  } else {
    dx = 0;
    dy = 1;
    start = findDoorPosition(g, from.lx, from.hy + 1, from.hx, from.hy + 1);
    end = findDoorPosition(g, to.lx, to.ly - 1, to.hx, to.ly - 1);
  }

  let x = start.x;
  let y = start.y;
  const targetX = end.x - dx;
  const targetY = end.y - dy;
  if (g.extraCorridors > 0 && cellAt(g, x + dx, y + dy) !== 'rock') return;
  makeDoor(g, x, y, from);

  let steps = 0;
  while (x !== targetX || y !== targetY) {
    x += dx;
    y += dy;
    steps += 1;
    if (steps > 501 || (g.extraCorridors > 0 && g.dice.rn2(35) === 0)) return;
    if (x === COLNO - 1 || x === 0 || y === 0 || y === ROWNO - 1) return;

    const here = cellAt(g, x, y);
    if (here === 'rock') {
      digCorridorSquare(g, x, y);
    } else if (here !== 'corridor' && here !== 'hiddenCorridor') {
      return;
    }

    const distanceX = Math.abs(x - targetX);
    const distanceY = Math.abs(y - targetY);
    if (dy !== 0 && distanceX > distanceY) {
      const stepX = x > targetX ? -1 : 1;
      if (isDiggable(g, x + stepX, y)) {
        dx = stepX;
        dy = 0;
        continue;
      }
    } else if (dx !== 0 && distanceY > distanceX) {
      const stepY = y > targetY ? -1 : 1;
      if (isDiggable(g, x, y + stepY)) {
        dy = stepY;
        dx = 0;
        continue;
      }
    }
    if (isDiggable(g, x + dx, y + dy)) continue;

    if (dx !== 0) {
      dx = 0;
      dy = targetY < y ? -1 : 1;
      if (!isDiggable(g, x + dx, y + dy)) dy = -dy;
    } else {
      dy = 0;
      dx = targetX < x ? -1 : 1;
      if (!isDiggable(g, x + dx, y + dy)) dx = -dx;
    }
  }

  makeDoor(g, end.x, end.y, to);
  if (g.connection[fromIndex]! < g.connection[toIndex]!)
    g.connection[toIndex] = g.connection[fromIndex]!;
  else g.connection[fromIndex] = g.connection[toIndex]!;
}

/** One corridor square: a hundredth of them are hidden, and extra corridors sometimes hold a boulder. */
function digCorridorSquare(g: Generation, x: number, y: number): void {
  if (g.dice.rn2(100) === 0) {
    setCell(g, x, y, 'hiddenCorridor');
    return;
  }
  setCell(g, x, y, 'corridor');
  if (g.extraCorridors > 0 && g.dice.rn2(50) === 0) {
    g.strayItems.push({
      item: {
        id: g.newId(),
        type: 'boulder',
        quantity: 1,
        enchantment: 0,
        cursed: false,
        known: false,
      },
      x,
      y,
    });
  }
}

/** Mirrors make_niches(): up to half the room count of one-square closets behind a room wall. */
export function makeNiches(g: Generation): void {
  let remaining = g.dice.rnd(Math.floor(g.rooms.length / 2) + 1);
  while (remaining > 0) {
    makeNiche(g);
    remaining -= 1;
  }
}

/**
 * Mirrors makevtele(): a niche sealed behind a hidden door with a once-only teleporter in it,
 * whose way out leads into the vault (hack.mklev.c:713).
 */
export function makeVaultTeleporterNiche(g: Generation): void {
  makeNiche(g, true);
}

/**
 * Mirrors makeniche(): a closet above or below a room, reached by a hidden door, a plain door,
 * or (one in seven) not at all, in which case it holds a scroll. With `withTrap` it is always
 * hidden and holds the vault teleporter. The original also engraves a riddle in the room square
 * outside the niche; that belongs to the engraving rules, not here.
 */
function makeNiche(g: Generation, withTrap = false): void {
  const { dice } = g;
  if (g.doors.length >= MAX_DOORS) return;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const room = g.rooms[dice.rn2(g.rooms.length - 1)]!;
    if (room.kind) continue;
    if (room.doorCount === 1 && dice.rn2(5) !== 0) continue;

    const below = dice.rn2(2) === 1;
    const step = below ? 1 : -1;
    const wallY = below ? room.hy + 1 : room.ly - 1;
    const door = findDoorPosition(g, room.lx, wallY, room.hx, wallY);
    const nicheY = door.y + step;
    if (cellAt(g, door.x, nicheY) !== 'rock') continue;

    if (withTrap || dice.rn2(4) === 0) {
      setCell(g, door.x, nicheY, 'hiddenCorridor');
      if (withTrap) {
        g.traps.push({ kind: 'teleporter', x: door.x, y: nicheY, seen: false, once: true });
      }
      placeDoor(g, door.x, door.y, room, 'hiddenDoor');
    } else {
      setCell(g, door.x, nicheY, 'corridor');
      if (dice.rn2(7) !== 0) {
        placeDoor(g, door.x, door.y, room, dice.rn2(5) !== 0 ? 'hiddenDoor' : 'door');
      } else {
        dropNicheScroll(g, door.x, nicheY);
      }
    }
    return;
  }
}

/** The sealed niche's reward: a scroll of teleportation and, one time in three, one more object. */
function dropNicheScroll(g: Generation, x: number, y: number): void {
  g.strayItems.push({
    item: {
      id: g.newId(),
      type: 'scroll of teleportation',
      quantity: 1,
      enchantment: 0,
      cursed: false,
      known: false,
    },
    x,
    y,
  });
  if (g.dice.rn2(3) === 0) g.nicheObjectSpots.push({ x, y });
}
