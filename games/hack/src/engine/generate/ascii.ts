import {
  WIDTH,
  HEIGHT,
  type Floor,
  type RoomKind,
  type ShopKind,
  type Tile,
  type TrapKind,
} from '../types';

const SIMPLE_GLYPHS: Partial<Record<Tile, string>> = {
  rock: ' ',
  floor: '.',
  corridor: '#',
  door: '+',
  doorway: "'",
  hiddenDoor: 'S',
  hiddenCorridor: 's',
  stairsDown: '>',
  stairsUp: '<',
  pool: '}',
};

const SHOP_GLYPHS: Record<ShopKind, string> = {
  rings: '=',
  wands: '/',
  weapons: ')',
  food: '%',
  books: '?',
  potions: '!',
  armour: '[',
  general: '*',
};

const ROOM_GLYPHS: Partial<Record<RoomKind, string>> = {
  vault: '$',
  zoo: 'Z',
  beehive: 'H',
  morgue: 'M',
};

/** A hidden trap's letter in the secrets view; a trap the hero knows is always `^`. */
const TRAP_GLYPHS: Record<TrapKind, string> = {
  bearTrap: 'b',
  arrowTrap: 'a',
  dartTrap: 'd',
  trapDoor: 't',
  teleporter: 'e',
  pit: 'p',
  sleepingGas: 'g',
  piercer: 'i',
};

export interface AsciiOptions {
  /** Show what a player would not know yet: hidden traps, and what each special room is. */
  secrets?: boolean;
}

/** A text picture of a floor's terrain for snapshots and debugging; walls show as `-` or `|`. */
export function floorToAscii(floor: Floor, options: AsciiOptions = {}): string {
  const rows: string[] = [];
  for (let y = 0; y < HEIGHT; y += 1) {
    let row = '';
    for (let x = 0; x < WIDTH; x += 1) {
      const tile = floor.tiles[y * WIDTH + x]!;
      row += tile === 'wall' ? wallGlyph(floor, x, y) : SIMPLE_GLYPHS[tile]!;
    }
    rows.push(row);
  }
  if (options.secrets) overlaySecrets(floor, rows);
  for (const trap of floor.traps) {
    if (trap.seen) setGlyph(rows, trap.x, trap.y, '^');
  }
  return rows.map((row) => row.trimEnd()).join('\n');
}

function setGlyph(rows: string[], x: number, y: number, glyph: string): void {
  rows[y] = rows[y]!.slice(0, x) + glyph + rows[y]!.slice(x + 1);
}

function overlaySecrets(floor: Floor, rows: string[]): void {
  for (const room of floor.rooms) {
    const glyph = room.kind === 'shop' ? SHOP_GLYPHS[room.shopKind!] : ROOM_GLYPHS[room.kind!];
    if (!glyph) continue;
    for (let y = room.ly; y <= room.hy; y += 1) {
      for (let x = room.lx; x <= room.hx; x += 1) {
        if (floor.tiles[y * WIDTH + x] === 'floor') setGlyph(rows, x, y, glyph);
      }
    }
  }
  for (const trap of floor.traps) setGlyph(rows, trap.x, trap.y, TRAP_GLYPHS[trap.kind]);
  for (const monster of floor.monsters) {
    if (monster.shop) setGlyph(rows, monster.x, monster.y, '@');
    else if (monster.disguise) setGlyph(rows, monster.x, monster.y, 'm');
  }
}

function isWallLike(floor: Floor, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return false;
  const tile = floor.tiles[y * WIDTH + x];
  return tile === 'wall' || tile === 'door' || tile === 'doorway' || tile === 'hiddenDoor';
}

function wallGlyph(floor: Floor, x: number, y: number): string {
  return isWallLike(floor, x - 1, y) || isWallLike(floor, x + 1, y) ? '-' : '|';
}
