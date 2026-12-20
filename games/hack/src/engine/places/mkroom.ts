/**
 * The special rooms picked at the end of floor generation (hack.mkshop.c, hack.mklev.c:199):
 * shops, zoos, beehives, morgues and swamps. Each one claims a finished room, fills it and marks
 * it so the rest of the engine knows what it is.
 */
import type { Dice } from '../dice';
import { cellAt, setCell, type Generation, type WorkingRoom } from '../generate/grid';
import { addGold } from '../generate/gold';
import { remainsKeyFor } from '../tables';
import type { Disguise, Item, Monster, ObjectClass, Point, ShopKind } from '../types';

/** What the level generator lends the rooms: ways to make monsters and objects. */
export interface RoomFactories {
  makeMonsterOfKind?: (dice: Dice, kind: string, asleep: boolean) => Monster;
  /** A random monster for this depth, asleep (`makemon(0, x, y)`). */
  placeMonster?: (dice: Dice, depth: number, at: Point) => Monster | null;
  placeItem?: (dice: Dice, depth: number, at: Point) => Item | null;
  makeItemOfClass?: (dice: Dice, objectClass: ObjectClass) => Item | null;
  /** The turn the floor is made on, which remains remember to rot (`age`). */
  turn: number;
}

/** `shtypes` in hack.shk.c:187 and `shprobs` in hack.mkshop.c:76, in the original's order, with `shprobs` as the odds in a hundred. */
const SHOP_TABLE: ReadonlyArray<{ kind: ShopKind; chance: number; goods: ObjectClass | null }> = [
  { kind: 'rings', chance: 3, goods: 'ring' },
  { kind: 'wands', chance: 3, goods: 'wand' },
  { kind: 'weapons', chance: 5, goods: 'weapon' },
  { kind: 'food', chance: 5, goods: 'food' },
  { kind: 'books', chance: 10, goods: 'scroll' },
  { kind: 'potions', chance: 10, goods: 'potion' },
  { kind: 'armour', chance: 14, goods: 'armour' },
  { kind: 'general', chance: 50, goods: null },
];

/** What a shop of this kind sells; null means anything (the general store). */
export function goodsOfShop(kind: ShopKind): ObjectClass | null {
  return SHOP_TABLE.find((entry) => entry.kind === kind)!.goods;
}

function hasStairs(g: Generation, room: WorkingRoom, which: 'up' | 'down'): boolean {
  const at = g.stairs?.[which];
  return !!at && room.lx <= at.x && at.x <= room.hx && room.ly <= at.y && at.y <= room.hy;
}

function monsterAt(g: Generation, x: number, y: number): boolean {
  return g.monsters.some((m) => m.x === x && m.y === y);
}

/** `isbig` (hack.mkshop.c:348): the original measures area by the room's spans, not its squares. */
function isBig(room: WorkingRoom): boolean {
  return (room.hx - room.lx) * (room.hy - room.ly) > 20;
}

/** The square just inside a room's door (where a shopkeeper stands); null if the door is odd. */
export function squareInsideDoor(room: WorkingRoom, door: Point): Point | null {
  if (door.x === room.lx - 1) return { x: door.x + 1, y: door.y };
  if (door.x === room.hx + 1) return { x: door.x - 1, y: door.y };
  if (door.y === room.ly - 1) return { x: door.x, y: door.y + 1 };
  if (door.y === room.hy + 1) return { x: door.x, y: door.y - 1 };
  return null;
}

function nextToDoorOf(room: WorkingRoom, door: Point, x: number, y: number): boolean {
  return (
    (x === room.lx && door.x === x - 1) ||
    (x === room.hx && door.x === x + 1) ||
    (y === room.ly && door.y === y - 1) ||
    (y === room.hy && door.y === y + 1)
  );
}

/** `mkshop` (hack.mkshop.c:79). Returns the new shop room, or null when no room qualifies. */
export function makeShop(g: Generation, factories: RoomFactories): WorkingRoom | null {
  const { dice } = g;
  const room = g.rooms.find(
    (r) =>
      !r.kind && r.lit && !hasStairs(g, r, 'down') && !hasStairs(g, r, 'up') && r.doorCount === 1,
  );
  if (!room) return null;

  let roll = dice.rn2(100);
  let entry = SHOP_TABLE[0]!;
  for (const candidate of SHOP_TABLE) {
    entry = candidate;
    roll -= candidate.chance;
    if (roll < 0) break;
  }
  if (isBig(room) && entry.kind === 'wands') entry = SHOP_TABLE[SHOP_TABLE.length - 1]!;

  const door = room.doorList[0]!;
  const post = squareInsideDoor(room, door);
  if (!post) return null;
  const keeper = factories.makeMonsterOfKind?.(dice, 'shopkeeper', false);
  if (!keeper) return null;

  room.kind = 'shop';
  room.shopKind = entry.kind;
  g.monsters.push({
    ...keeper,
    id: g.newId(),
    x: post.x,
    y: post.y,
    peaceful: true,
    // `mtrapseen = ~0`: a keeper knows every trap and never steps on one (hack.mkshop.c:180).
    trapsSeen: 0xff,
    shop: {
      depth: g.depth,
      roomIndex: g.rooms.indexOf(room),
      kind: entry.kind,
      nameIndex: g.depth,
      post,
      door,
      bill: [],
      cash: 1000 + 30 * dice.rnd(100),
      robbed: 0,
      following: false,
      visits: 0,
    },
  });
  stockShop(g, room, entry, door, factories);
  return room;
}

function stockShop(
  g: Generation,
  room: WorkingRoom,
  entry: (typeof SHOP_TABLE)[number],
  door: Point,
  factories: RoomFactories,
): void {
  const { dice } = g;
  for (let x = room.lx; x <= room.hx; x += 1) {
    for (let y = room.ly; y <= room.hy; y += 1) {
      if (nextToDoorOf(room, door, x, y)) continue;
      if (dice.rn2(100) < g.depth && !monsterAt(g, x, y)) {
        const mimic = factories.makeMonsterOfKind?.(dice, 'mimic', false);
        if (mimic) {
          const disguise: Disguise =
            entry.goods && dice.rn2(10) < g.depth ? disguiseOfClass(entry.goods) : 'strange';
          g.monsters.push({ ...mimic, id: g.newId(), x, y, disguise });
          continue;
        }
      }
      const at = { x, y };
      const item = entry.goods
        ? factories.makeItemOfClass?.(dice, entry.goods)
        : factories.placeItem?.(dice, g.depth, at);
      if (item) g.items.push({ item: { ...item, id: g.newId() }, x, y });
    }
  }
}

function disguiseOfClass(goods: ObjectClass): Disguise {
  return goods as Disguise;
}

/** `morguemon` (hack.mkshop.c:278): the dead of a morgue, worse the deeper the floor. */
function morgueMonster(dice: Dice, depth: number): string {
  const roll = dice.rn2(100);
  const hitDice = dice.rn2(depth);
  if (hitDice > 10 && roll < 10) return 'demon';
  if (hitDice > 8 && roll > 85) return 'vampire';
  return roll < 40 ? 'ghost' : roll < 60 ? 'wraith' : 'zombie';
}

/** `mkzoo` (hack.mkshop.c:212): fills one room with sleepers; `type` picks what lives there. */
export function makeZoo(
  g: Generation,
  type: 'zoo' | 'beehive' | 'morgue',
  factories: RoomFactories,
): WorkingRoom | null {
  const { dice } = g;
  const count = g.rooms.length;
  let index = dice.rn2(count);
  let chosen: WorkingRoom | null = null;
  for (let tried = count; tried > 0; tried -= 1, index = (index + 1) % count) {
    const room = g.rooms[index]!;
    if (room.kind) continue;
    if (type === 'morgue' && room.lit) continue;
    if (hasStairs(g, room, 'up') || (hasStairs(g, room, 'down') && dice.rn2(3) !== 0)) continue;
    if (room.doorCount === 1 || dice.rn2(5) === 0) {
      chosen = room;
      break;
    }
  }
  if (!chosen) return null;
  chosen.kind = type;
  fillZoo(g, chosen, type, factories);
  return chosen;
}

function fillZoo(
  g: Generation,
  room: WorkingRoom,
  type: 'zoo' | 'beehive' | 'morgue',
  factories: RoomFactories,
): void {
  const { dice } = g;
  const door = room.doorList[0] ?? { x: -10, y: -10 };
  let goldLimit = 500 * g.depth;
  let corpses = 0;
  for (let x = room.lx; x <= room.hx; x += 1) {
    for (let y = room.ly; y <= room.hy; y += 1) {
      if (nextToDoorOf(room, door, x, y)) continue;
      const sleeper = sleeperFor(g, type, { x, y }, factories);
      if (sleeper && !monsterAt(g, x, y)) g.monsters.push(sleeper);
      if (type === 'zoo') {
        let share = (x - door.x) ** 2 + (y - door.y) ** 2;
        share *= share;
        if (share >= goldLimit) share = 5 * g.depth;
        goldLimit -= share;
        addGold(g, 10 + dice.rn2(share), { x, y });
      } else if (type === 'morgue') {
        if (corpses === 0 && dice.rn2(3) !== 0) {
          corpses += 1;
          const corpse = remainsKeyFor('@');
          if (corpse) g.items.push(corpseItem(g, corpse, { x, y }, factories.turn));
        }
      } else if (dice.rn2(3) === 0) {
        g.items.push({
          item: royalJelly(g.newId()),
          x,
          y,
        });
      }
    }
  }
}

function sleeperFor(
  g: Generation,
  type: 'zoo' | 'beehive' | 'morgue',
  at: Point,
  factories: RoomFactories,
): Monster | null {
  const { dice } = g;
  let monster: Monster | null;
  if (type === 'zoo') {
    monster = factories.placeMonster?.(dice, g.depth, at) ?? null;
  } else {
    const kind = type === 'morgue' ? morgueMonster(dice, g.depth) : 'killer bee';
    monster = factories.makeMonsterOfKind?.(dice, kind, true) ?? null;
  }
  return monster ? { ...monster, id: g.newId(), x: at.x, y: at.y, asleep: true } : null;
}

function corpseItem(g: Generation, type: string, at: Point, turn: number) {
  const item: Item = {
    id: g.newId(),
    type,
    quantity: 1,
    enchantment: turn,
    cursed: false,
    known: false,
  };
  return { item, x: at.x, y: at.y };
}

function royalJelly(id: number): Item {
  return {
    id,
    type: 'food:lump of royal jelly',
    quantity: 1,
    enchantment: 0,
    cursed: false,
    known: false,
  };
}

/**
 * `mkswamp` (hack.mkshop.c:290): five tries to flood alternate squares of quiet rooms; eels live
 * in the water. The loop does not stop at the first success, so a floor may hold two swamps.
 */
export function makeSwamps(g: Generation, factories: RoomFactories): void {
  const { dice } = g;
  let eels = 0;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const room = g.rooms[dice.rn2(g.rooms.length)]!;
    if (room.kind || hasStairs(g, room, 'up') || hasStairs(g, room, 'down')) continue;
    room.kind = 'swamp';
    for (let x = room.lx; x <= room.hx; x += 1) {
      for (let y = room.ly; y <= room.hy; y += 1) {
        const free =
          (x + y) % 2 === 1 &&
          !g.items.some((e) => e.x === x && e.y === y) &&
          !g.traps.some((t) => t.x === x && t.y === y) &&
          !monsterAt(g, x, y) &&
          !nextToDoor(g, x, y);
        if (!free) continue;
        setCell(g, x, y, 'pool');
        if (eels === 0 || dice.rn2(4) === 0) {
          const eel = factories.makeMonsterOfKind?.(dice, 'giant eel', true);
          if (eel) g.monsters.push({ ...eel, id: g.newId(), x, y });
          eels += 1;
        }
      }
    }
  }
}

function nextToDoor(g: Generation, x: number, y: number): boolean {
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      const cell = cellAt(g, x + dx, y + dy);
      if (cell === 'door' || cell === 'hiddenDoor') return true;
    }
  }
  return false;
}
