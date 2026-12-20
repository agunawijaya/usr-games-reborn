/**
 * Shops: what the hero owes, pays and sells, and how the keeper behaves (hack.shk.c, CWI
 * Amsterdam, BSD-licensed, see LICENSES/). Room stocking is in `mkroom.ts`. The keeper's books
 * live on his monster (`monster.shop`); picked-up items carry `unpaid` and a bill line.
 */
import { armourBonus } from '../abilities';
import { removeMonster } from '../combat';
import type { Ctx } from '../context';
import { currentFloor, emit } from '../context';
import { extrasOf } from '../extras';
import { visibleTiles } from '../fov';
import { removeFromHero } from '../inventory';
import { hitHero } from '../mattack';
import { rememberHero } from '../memory';
import { goodsOfShop } from './mkroom';
import { objectData } from '../tables';
import { monsterData } from '../tables';
import type { BillLine, Floor, GameState, Item, Monster, Point } from '../types';
import {
  DIRECTIONS,
  boulderAt,
  diagonalDoorBlocked,
  dist2,
  indexOf,
  inBounds,
  monsterAt,
  passable,
  roomIndexAt,
  tileAt,
} from '../world';

/** `BILLSZ` (def.eshk.h:48): a keeper can write down this many lines. */
const BILL_LIMIT = 200;
/** The extra a keeper adds to a bill when he is angry. */
const ANGRY_SURCHARGE = 3;

// ---- prices -------------------------------------------------------------------------------

/** A number from 1 to `sides` fixed by the run's seed and the item's id: the original's `rnd` on a price, made steady. */
function stableRoll(state: GameState, id: number, sides: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < state.seed.length; i += 1)
    h = Math.imul(h ^ state.seed.charCodeAt(i), 16777619);
  h = Math.imul(h ^ Math.imul(id + 1, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return 1 + ((h >>> 0) % sides);
}

/** `realhunger` (hack.shk.c:923): hunger counter plus the food carried, at least one. */
function realHunger(state: GameState): number {
  let total = state.hero.nutrition;
  for (const held of state.hero.inventory) {
    if (!held.unpaid && objectData(held.type)?.objectClass === 'food') {
      total += objectData(held.type)?.nutrition ?? 0;
    }
  }
  return total <= 0 ? 1 : total;
}

const BELOW_BOOMERANG: ReadonlySet<string> = new Set([
  'weapon:arrow',
  'weapon:sling bullet',
  'weapon:crossbow bolt',
  'weapon:dart',
  'weapon:rock',
]);

/**
 * `getprice` (hack.shk.c:862): the gold one piece of this costs, by class. The original rolls a
 * new random number on every call, so the same object is cheap one moment and dear the next;
 * here the roll is fixed per item, so a price tag stays the same.
 */
export function unitPrice(state: GameState, item: Item): number {
  const roll = (sides: number) => stableRoll(state, item.id, sides);
  const data = objectData(item.type);
  switch (data?.objectClass) {
    case 'amulet':
      return 10 * roll(500);
    case 'tool':
      return 10 * roll(item.type === 'tool:expensive camera' ? 150 : 30);
    case 'ring':
    case 'wand':
      return 10 * roll(100);
    case 'scroll':
    case 'potion':
      return 10 * roll(50);
    case 'food':
      return 10 * roll(5 + Math.floor(2000 / realHunger(state)));
    case 'gem':
      return 10 * roll(20);
    case 'armour': {
      let bonus = armourBonus(item);
      if (bonus <= -10) bonus = -9;
      return 100 + bonus * bonus * roll(10 + bonus);
    }
    case 'weapon':
      if (BELOW_BOOMERANG.has(item.type)) return 5 * roll(10);
      if (item.type === 'weapon:long sword' || item.type === 'weapon:two handed sword') {
        return 10 * roll(150);
      }
      return 10 * roll(75);
    case 'chain':
    case 'ball':
      return 10;
    default:
      return 10000;
  }
}

// ---- who and where --------------------------------------------------------------------------

function keeperOfRoom(floor: Floor, roomIndex: number): Monster | undefined {
  return floor.monsters.find(
    (m) => m.shop?.roomIndex === roomIndex && m.shop.depth === floor.depth,
  );
}

/** The keeper of the shop the hero stands in, if there is one and he is alive. */
export function currentKeeper(ctx: Ctx): Monster | undefined {
  const room = extrasOf(ctx.state).places.shopRoom;
  return room < 0 ? undefined : keeperOfRoom(currentFloor(ctx), room);
}

function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

/** Whether the hero stands where nothing counts as the shop's: the keeper's post or the door. */
function atPostOrDoor(keeper: Monster, at: Point): boolean {
  const shop = keeper.shop!;
  return samePoint(at, shop.post) || samePoint(at, shop.door);
}

function billTotal(shop: NonNullable<Monster['shop']>): number {
  return shop.bill.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

function allItemsOnFloor(floor: Floor, ctx: Ctx): Item[] {
  return [
    ...ctx.state.hero.inventory,
    ...floor.items.map((e) => e.item),
    ...floor.monsters.flatMap((m) => m.inventory),
  ];
}

/** `setpaid` (hack.shk.c:232): nothing is unpaid any more, either because it was paid for or written off. */
function clearBill(ctx: Ctx, keeper: Monster): void {
  for (const item of allItemsOnFloor(currentFloor(ctx), ctx)) delete item.unpaid;
  keeper.shop!.bill = [];
}

// ---- picking up and dropping ------------------------------------------------------------------

/** `addtobill` (hack.shk.c:675): a shop's goods become the hero's debt the moment they are lifted. */
export function billPickedUp(ctx: Ctx, item: Item): void {
  const keeper = currentKeeper(ctx);
  if (!keeper || atPostOrDoor(keeper, ctx.state.hero) || item.unpaid) return;
  const shop = keeper.shop!;
  if (shop.bill.length >= BILL_LIMIT) return;
  if (item.id === 0) item.id = ctx.state.nextId++;
  const price = unitPrice(ctx.state, item);
  shop.bill.push({ itemId: item.id, quantity: item.quantity, price, usedUp: false });
  item.unpaid = true;
  emit(ctx, { type: 'billed', item: { ...item }, price, keeper: keeper.id });
}

/** An unpaid item leaves the hero's hands for good: he still owes for it (`obfree` with no merge). */
export function billItemUsedUp(ctx: Ctx, item: Item): void {
  if (!item.unpaid) return;
  const keeper = currentKeeper(ctx);
  const line = keeper?.shop?.bill.find((l) => l.itemId === item.id);
  if (line) line.usedUp = true;
}

/**
 * `subfrombill` (hack.shk.c:733), called before the hero's item hits the floor of a shop. Putting
 * back something unpaid cancels the debt; putting down something of his own offers it for sale.
 */
export function billDropped(ctx: Ctx, item: Item): void {
  const keeper = currentKeeper(ctx);
  if (!keeper || atPostOrDoor(keeper, ctx.state.hero)) return;
  const shop = keeper.shop!;
  const line = shop.bill.findIndex((l) => l.itemId === item.id);
  if (line >= 0) {
    shop.bill.splice(line, 1);
    delete item.unpaid;
    emit(ctx, { type: 'billCleared', item: { ...item } });
    return;
  }
  if (item.unpaid) {
    delete item.unpaid;
    return;
  }
  sellToKeeper(ctx, keeper, item);
}

function sellToKeeper(ctx: Ctx, keeper: Monster, item: Item): void {
  const shop = keeper.shop!;
  if (
    keeper.asleep ||
    keeper.frozen ||
    roomIndexAt(currentFloor(ctx), keeper.x, keeper.y) !== shop.roomIndex
  ) {
    return;
  }
  const goods = goodsOfShop(shop.kind);
  const itemClass = objectData(item.type)?.objectClass;
  const uninterested =
    shop.bill.length >= BILL_LIMIT ||
    (goods !== null && goods !== itemClass) ||
    itemClass === 'chain' ||
    itemClass === 'ball' ||
    itemClass === undefined;
  if (uninterested) {
    emit(ctx, { type: 'shopNotInterested', item: { ...item }, keeper: keeper.id });
    return;
  }
  let offer = unitPrice(ctx.state, item) * item.quantity;
  if (!keeper.peaceful) {
    offer = Math.floor(offer / 3);
    keeper.peaceful = true;
  } else {
    offer = Math.floor(offer / 2);
  }
  if (shop.robbed > 0) {
    shop.robbed = Math.max(0, shop.robbed - offer);
    emit(ctx, { type: 'shopRestocked', item: { ...item }, amount: offer });
    return;
  }
  offer = Math.min(offer, shop.cash);
  shop.cash -= offer;
  ctx.state.hero.gold += offer;
  emit(ctx, { type: 'sold', item: { ...item }, price: offer, keeper: keeper.id });
}

// ---- paying -----------------------------------------------------------------------------------

function findItemById(ctx: Ctx, id: number): Item | undefined {
  return allItemsOnFloor(currentFloor(ctx), ctx).find((i) => i.id === id);
}

function payKeeper(ctx: Ctx, keeper: Monster, amount: number): void {
  const shop = keeper.shop!;
  ctx.state.hero.gold -= amount;
  shop.cash += amount;
  if (shop.robbed > 0) shop.robbed = Math.max(0, shop.robbed - amount);
}

/** `dopay` (hack.shk.c:458): settle with the keeper beside the hero. Returns whether time passed. */
export function payKeeperAction(ctx: Ctx): boolean {
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  const current = currentKeeper(ctx);
  const keeper =
    floor.monsters.find((m) => m.shop && dist2(m.x, m.y, hero.x, hero.y) < 3) ??
    (current && roomIndexAt(floor, current.x, current.y) === current.shop!.roomIndex
      ? current
      : undefined);
  if (!keeper) {
    emit(ctx, { type: 'nothingHappens', why: 'nobodyToPay' });
    return false;
  }
  const shop = keeper.shop!;
  if (keeper !== current && keeper.peaceful) return repayFollowingKeeper(ctx, keeper);
  if (shop.bill.length === 0) return settleWithoutBill(ctx, keeper);
  return payBill(ctx, keeper);
}

/** The first half of `dopay`: a keeper who followed the hero out is owed what was stolen. */
function repayFollowingKeeper(ctx: Ctx, keeper: Monster): boolean {
  const { hero } = ctx.state;
  const shop = keeper.shop!;
  const owed = shop.robbed;
  if (owed === 0 || hero.gold === 0) {
    emit(ctx, { type: 'owesNothing', keeper: keeper.id });
    return true;
  }
  const had = hero.gold;
  payKeeper(ctx, keeper, Math.min(owed, hero.gold));
  if (had < owed / 2) {
    emit(ctx, { type: 'repaidRobbery', amount: had, partial: true });
    return true;
  }
  shop.robbed = 0;
  shop.following = false;
  emit(ctx, { type: 'repaidRobbery', amount: Math.min(owed, had), partial: false });
  if (shop.depth !== ctx.state.depth) removeMonster(ctx, keeper);
  return true;
}

function settleWithoutBill(ctx: Ctx, keeper: Monster): boolean {
  const { hero } = ctx.state;
  const shop = keeper.shop!;
  emit(ctx, { type: 'owesNothing', keeper: keeper.id });
  if (hero.gold === 0) return true;
  if (shop.robbed > 0) {
    const amount = Math.min(hero.gold, shop.robbed);
    payKeeper(ctx, keeper, amount);
    shop.robbed = 0;
    emit(ctx, { type: 'repaidRobbery', amount, partial: hero.gold < shop.robbed });
    return true;
  }
  if (!keeper.peaceful) {
    const gift = Math.min(hero.gold, 1000);
    payKeeper(ctx, keeper, gift);
    const calmed = ctx.dice.rn2(3) !== 0;
    if (calmed) keeper.peaceful = true;
    emit(ctx, { type: 'appeased', keeper: keeper.id, calmed });
  }
  return true;
}

/** Used-up lines first, then the rest; each needs the full price or payment stops there. */
function payBill(ctx: Ctx, keeper: Monster): boolean {
  const shop = keeper.shop!;
  for (const pass of [true, false]) {
    for (const line of [...shop.bill]) {
      if (line.usedUp !== pass) continue;
      if (!payLine(ctx, keeper, line)) return true;
      shop.bill.splice(shop.bill.indexOf(line), 1);
    }
  }
  keeper.peaceful = true;
  emit(ctx, { type: 'billPaid', keeper: keeper.id });
  return true;
}

function payLine(ctx: Ctx, keeper: Monster, line: BillLine): boolean {
  const item = findItemById(ctx, line.itemId);
  let price = line.price * line.quantity;
  if (!keeper.peaceful) price += Math.floor(price / ANGRY_SURCHARGE);
  const shown: Item = item ? { ...item } : usedUpItem(line);
  if (ctx.state.hero.gold < price) {
    emit(ctx, { type: 'cannotAfford', item: shown, price });
    return false;
  }
  payKeeper(ctx, keeper, price);
  if (item) delete item.unpaid;
  emit(ctx, { type: 'bought', item: shown, price, keeper: keeper.id });
  return true;
}

function usedUpItem(line: BillLine): Item {
  return {
    id: line.itemId,
    type: 'strange:strange object',
    quantity: line.quantity,
    enchantment: 0,
    cursed: false,
    known: false,
  };
}

// ---- entering and leaving -----------------------------------------------------------------------

function heroCarries(ctx: Ctx, type: string): boolean {
  return ctx.state.hero.inventory.some((i) => i.type === type);
}

/**
 * `inshop` (hack.shk.c:270), run after every action: leaving a shop with a bill is theft, room
 * announcements fire once, and entering a shop meets its keeper.
 */
export function updateRoomPresence(ctx: Ctx): void {
  const places = extrasOf(ctx.state).places;
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  const roomIndex = roomIndexAt(floor, hero.x, hero.y);

  if (places.shopRoom >= 0 && places.shopRoom !== roomIndex) leaveShop(ctx, places.shopRoom);
  if (roomIndex < 0) return;
  const room = floor.rooms[roomIndex]!;

  if (room.kind === 'zoo' || room.kind === 'swamp' || room.kind === 'morgue') {
    announceRoom(ctx, floor, roomIndex, room.kind);
  } else if (room.kind === 'shop') {
    enterShop(ctx, floor, roomIndex);
  }
}

function announceRoom(
  ctx: Ctx,
  floor: Floor,
  roomIndex: number,
  kind: 'zoo' | 'swamp' | 'morgue',
): void {
  delete floor.rooms[roomIndex]!.kind;
  if (floor.feeling === kind) delete floor.feeling;
  emit(ctx, { type: 'enteredRoom', kind });
  for (const monster of floor.monsters) {
    if (kind !== 'zoo' || ctx.dice.rn2(3) === 0) monster.asleep = false;
  }
}

function enterShop(ctx: Ctx, floor: Floor, roomIndex: number): void {
  const places = extrasOf(ctx.state).places;
  const keeper = keeperOfRoom(floor, roomIndex);
  if (!keeper) {
    delete floor.rooms[roomIndex]!.kind;
    places.shopRoom = -1;
    return;
  }
  if (places.shopRoom === roomIndex) return;
  const shop = keeper.shop!;
  if (shop.visits === 0) {
    shop.following = false;
    keeper.peaceful = true;
  }
  if (!shop.following) {
    emit(ctx, {
      type: 'shopEntered',
      kind: shop.kind,
      nameIndex: shop.nameIndex,
      again: shop.visits > 0,
      keeper: keeper.id,
    });
    shop.visits += 1;
    const box = heroCarries(ctx, 'tool:ice box');
    const pick = heroCarries(ctx, 'tool:pick-axe');
    if (box || pick) {
      emit(ctx, {
        type: 'shopRefusesTools',
        items: box && pick ? 'both' : box ? 'iceBox' : 'pickAxe',
      });
    }
  }
  places.shopRoom = roomIndex;
}

function leaveShop(ctx: Ctx, roomIndex: number): void {
  const places = extrasOf(ctx.state).places;
  places.shopRoom = -1;
  const floor = currentFloor(ctx);
  const keeper = keeperOfRoom(floor, roomIndex);
  if (!keeper) return;
  const shop = keeper.shop!;
  emit(ctx, { type: 'shopLeft', keeper: keeper.id });
  if (shop.bill.length === 0) return;
  const escaped = roomIndexAt(floor, keeper.x, keeper.y) === roomIndex;
  const amount = billTotal(shop);
  shop.robbed += amount;
  clearBill(ctx, keeper);
  emit(ctx, { type: 'theft', keeper: keeper.id, amount, escaped });
  const general = shop.kind === 'general';
  if (general === (ctx.dice.rn2(3) === 0)) {
    shop.following = true;
    emit(ctx, { type: 'shopkeeperFollows', keeper: keeper.id });
  }
}

/** The hero takes a staircase or falls: leaving the floor is leaving the shop (`goto_level`). */
export function settleShopOnFloorChange(ctx: Ctx): void {
  const places = extrasOf(ctx.state).places;
  if (places.shopRoom >= 0) leaveShop(ctx, places.shopRoom);
}

/** `shkdead` (hack.shk.c:206): with its keeper gone the shop is an ordinary room and nobody is owed. */
export function shopkeeperDied(ctx: Ctx, keeper: Monster): void {
  const floor = currentFloor(ctx);
  if (keeper.shop!.depth !== floor.depth) return;
  const room = floor.rooms[keeper.shop!.roomIndex];
  if (room?.kind === 'shop') delete room.kind;
  keeper.shop!.bill = [];
  for (const item of allItemsOnFloor(floor, ctx)) delete item.unpaid;
  const places = extrasOf(ctx.state).places;
  if (places.shopRoom === keeper.shop!.roomIndex) places.shopRoom = -1;
}

/**
 * `shopdig` (hack.shk.c:1125), for the digging rules: a hero who digs through a shop's floor has
 * the pack grabbed by a keeper standing close, everything that is not worn or wielded.
 */
export function shopkeeperGrabsPack(ctx: Ctx): void {
  const keeper = currentKeeper(ctx);
  const { hero } = ctx.state;
  if (!keeper || dist2(keeper.x, keeper.y, hero.x, hero.y) >= 3) return;
  emit(ctx, { type: 'shopkeeperGrabsPack', keeper: keeper.id });
  for (const item of [...hero.inventory]) {
    if (hero.worn.includes(item.id) || hero.wielded === item.id) continue;
    const line = keeper.shop!.bill.findIndex((l) => l.itemId === item.id);
    if (line >= 0) keeper.shop!.bill.splice(line, 1);
    delete item.unpaid;
    removeFromHero(ctx, item.id);
    keeper.inventory.push(item);
  }
}

// ---- the keeper's own turn ---------------------------------------------------------------------

function isOnLineWith(hero: Point, x: number, y: number): boolean {
  return x === hero.x || y === hero.y || Math.abs(x - hero.x) === Math.abs(y - hero.y);
}

/** Squares a keeper may step to: open ground, nobody there, no boulder, the hero's square only to strike. */
function keeperSteps(ctx: Ctx, keeper: Monster): Point[] {
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  const steps: Point[] = [];
  for (const [dx, dy] of DIRECTIONS) {
    const x = keeper.x + dx;
    const y = keeper.y + dy;
    if (!inBounds(x, y) || !passable(floor, x, y) || boulderAt(floor, x, y)) continue;
    if (diagonalDoorBlocked(floor, keeper.x, keeper.y, x, y)) continue;
    if (monsterAt(floor, x, y)) continue;
    if (hero.x === x && hero.y === y && keeper.peaceful) continue;
    steps.push({ x, y });
  }
  return steps;
}

/** `shk_move` (hack.shk.c:958). Returns -1 to let the ordinary mover act, else 0 stayed, 1 moved. */
export function shopkeeperMove(ctx: Ctx, keeper: Monster): -1 | 0 | 1 {
  const shop = keeper.shop!;
  const floor = currentFloor(ctx);
  const { hero, turn } = ctx.state;
  const places = extrasOf(ctx.state).places;
  const data = monsterData(keeper.kind);
  const distance = dist2(keeper.x, keeper.y, hero.x, hero.y);

  if (distance < 3) {
    if (!keeper.peaceful) {
      hitHero(ctx, keeper, data, ctx.dice.d(data.damageDice, data.damageSides) + 1);
      return 0;
    }
    if (shop.following) {
      if (shop.robbed === 0) {
        shop.following = false;
        return 0;
      }
      if (turn > places.lastFollowReminder + 4) {
        emit(ctx, { type: 'billReminder', keeper: keeper.id });
        places.lastFollowReminder = turn;
      }
      if (distance < 2) return 0;
    }
  }

  const shopRoom = roomIndexAt(floor, keeper.x, keeper.y);
  let approach = true;
  let goal: Point = shop.post;
  const atPost = samePoint(goal, keeper);
  let avoid = false;
  let onDoor = false;
  let badInventory = false;

  if (shop.following) {
    goal = { x: hero.x, y: hero.y };
    if (shopRoom < 0 || shopRoom !== roomIndexAt(floor, hero.x, hero.y)) {
      // The original's monsters always know where the hero is; this keeper knows he is owed.
      rememberHero(keeper, hero);
      if (distance > 4) return -1;
    }
  } else if (!keeper.peaceful) {
    if (visibleTiles(ctx.state).has(indexOf(keeper.x, keeper.y))) goal = { x: hero.x, y: hero.y };
  } else if (extrasOf(ctx.state).invisible === 0) {
    onDoor = samePoint(hero, shop.door);
    if (onDoor) {
      if (shop.bill.length > 0) emit(ctx, { type: 'billReminder', keeper: keeper.id });
      badInventory = heroCarries(ctx, 'tool:pick-axe') || heroCarries(ctx, 'tool:ice box');
      if (atPost && badInventory) return 0;
      avoid = !badInventory;
    } else {
      avoid = places.shopRoom >= 0 && dist2(goal.x, goal.y, hero.x, hero.y) > 8;
    }
    const owes = shop.robbed > 0 || shop.bill.length > 0;
    if ((!owes || avoid) && dist2(keeper.x, keeper.y, goal.x, goal.y) < 3) {
      if (!badInventory && !isOnLineWith(hero, keeper.x, keeper.y)) return 0;
      if (atPost) {
        approach = false;
        goal = { x: 0, y: 0 };
      }
    }
  }
  if (samePoint(goal, keeper)) return 0;
  if (keeper.confused > 0) {
    avoid = false;
    approach = false;
  }

  const steps = keeperSteps(ctx, keeper);
  if (avoid && onDoor && steps.every((s) => isOnLineWith(hero, s.x, s.y))) avoid = false;
  const gdist = (s: Point) => dist2(s.x, s.y, goal.x, goal.y);
  let best: Point = { x: keeper.x, y: keeper.y };
  let ties = 0;
  for (const step of steps) {
    const roomOk =
      tileAt(floor, step.x, step.y) === 'floor' || shopRoom !== shop.roomIndex || shop.following;
    if (!roomOk) continue;
    if (avoid && isOnLineWith(hero, step.x, step.y)) continue;
    ties += 1;
    if ((!approach && ctx.dice.rn2(ties) === 0) || (approach && gdist(step) < gdist(best))) {
      best = step;
    }
  }
  if (samePoint(best, keeper)) return 0;
  if (samePoint(best, hero)) {
    hitHero(ctx, keeper, data, ctx.dice.d(data.damageDice, data.damageSides) + 1);
    return 0;
  }
  const from = { x: keeper.x, y: keeper.y };
  keeper.x = best.x;
  keeper.y = best.y;
  emit(ctx, { type: 'monsterMoved', monster: keeper.id, from, to: best });
  return 1;
}
