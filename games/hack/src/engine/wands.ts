import { damageMonster, heroKilledMonster, wakeUp, FLEE_FOREVER } from './combat';
import type { Ctx } from './context';
import { currentFloor, emit } from './context';
import { damageHero } from './hero';
import { isTypeKnown, learnType } from './identify';
import { addToInventory, dropOnFloor, findHeld } from './inventory';
import { relocateMonster } from './mattack';
import { changeOil, OIL_PER_LIGHT_SCROLL } from './oil';
import { makeItem, randomItemOfClass } from './objects';
import { buzz, letsRaysThrough, typeAt } from './rays';
import { addScoreExperience } from './score';
import {
  revealMimic,
  changeShape,
  releaseHero,
  placeBesideHero,
  heroIsSwallowed,
  swallower,
} from './specials';
import { summonMonster, placeMonster, makeMonster } from './spawn';
import {
  COMMON_MONSTERS,
  monsterData,
  objectData,
  objectsOfClass,
  remainsLetter,
  isRemains,
} from './tables';
import type { FloorItem, Item, Monster, MonsterEffect, ObjectClass, Point } from './types';
import { HEIGHT, WIDTH } from './types';
import { DIRECTIONS, indexOf, inBounds, isFreeSquare, monsterAt } from './world';
import { digHole } from './digging';

const UNDEAD = 'ZVW ';
const BEAM_RANGE_LOW = 6;
const BEAM_RANGE_SPREAD = 8;
const POLYMORPHS_INTO: ReadonlySet<string> = new Set([
  'weapon',
  'armour',
  'potion',
  'scroll',
  'wand',
  'ring',
  'food',
  'gem',
  'amulet',
]);
const STONE = 0;
const WALL_LIKE = new Set(['wall', 'hiddenDoor']);

function refuse(ctx: Ctx, why: string): boolean {
  emit(ctx, { type: 'nothingHappens', why });
  return false;
}

/** `confdir` (hack.c:152): a confused hero's aim goes anywhere. */
function confusedAim(ctx: Ctx): { dx: number; dy: number } {
  const [dx, dy] = ctx.dice.pick(DIRECTIONS);
  return { dx, dy };
}

/**
 * `dozap` (hack.zap.c:156). Returns whether the turn was used. An empty wand does nothing but
 * still costs the turn; a wand at zero charges has a 1 in 121 chance of giving one last zap.
 */
export function zapWand(
  ctx: Ctx,
  id: number,
  aimX: number,
  aimY: number,
  aimZ: -1 | 0 | 1,
  wish: string | undefined,
): boolean {
  const wand = findHeld(ctx, id);
  if (!wand) return refuse(ctx, 'noSuchItem');
  const data = objectData(wand.type);
  if (data?.objectClass !== 'wand') return refuse(ctx, 'wrongKind');
  if (wand.type === 'wand:wishing' && !wish) return refuse(ctx, 'needsWish');

  if (wand.enchantment < 0 || (wand.enchantment === 0 && ctx.dice.rn2(121) !== 0)) {
    emit(ctx, { type: 'nothingHappens', why: 'wandEmpty' });
    return true;
  }
  if (wand.enchantment === 0) emit(ctx, { type: 'wandWrested', item: { ...wand } });

  let { dx, dy } = { dx: Math.sign(aimX), dy: Math.sign(aimY) };
  const needsAim = data.wandAim !== 'nodir';
  if (needsAim) {
    if (dx === 0 && dy === 0 && aimZ === 0) {
      emit(ctx, { type: 'nothingHappens', why: 'noDirection' });
      return true;
    }
    if (ctx.state.hero.confused > 0 && aimZ === 0) ({ dx, dy } = confusedAim(ctx));
  }
  wand.enchantment -= 1;

  if (data.wandAim === 'immediate') {
    const effect = zapImmediate(ctx, wand, dx, dy, aimZ);
    emit(ctx, { type: 'zapped', item: { ...wand, quantity: 1 }, effect, identified: false });
    return true;
  }
  const { effect, unseen } = zapOther(ctx, wand, dx, dy, aimZ, wish);
  let identified = false;
  if (!unseen && !isTypeKnown(ctx.state, wand.type)) {
    learnType(ctx, wand.type);
    addScoreExperience(ctx, 0, 10);
    identified = true;
  }
  emit(ctx, { type: 'zapped', item: { ...wand, quantity: 1 }, effect, identified });
  return true;
}

// -- beams: the "immediate" wands --------------------------------------------------------------

function zapImmediate(ctx: Ctx, wand: Item, dx: number, dy: number, dz: -1 | 0 | 1): string {
  const trapped = swallower(ctx);
  if (trapped) {
    affectMonster(ctx, trapped, wand);
  } else if (dz !== 0) {
    if (dz > 0) {
      const lying = topObjectAt(ctx, ctx.state.hero);
      if (lying) affectObject(ctx, lying, wand);
    }
  } else {
    sendBeam(ctx, dx, dy, ctx.dice.rn1(BEAM_RANGE_SPREAD, BEAM_RANGE_LOW), wand);
  }
  return wand.type.slice('wand:'.length);
}

/** `o_at`: the object in front of the pile is the one most recently put down. */
function topObjectAt(ctx: Ctx, at: Point): FloorItem | undefined {
  const here = currentFloor(ctx).items.filter((e) => e.x === at.x && e.y === at.y);
  return here[here.length - 1];
}

/** `bhit` (hack.zap.c:381): the beam hits every creature and the top object on each square. */
function sendBeam(ctx: Ctx, dx: number, dy: number, rangeStart: number, wand: Item): void {
  const floor = currentFloor(ctx);
  let range = rangeStart;
  let x = ctx.state.hero.x;
  let y = ctx.state.hero.y;
  while (range-- > 0) {
    x += dx;
    y += dy;
    const monster = monsterAt(floor, x, y);
    if (monster) {
      affectMonster(ctx, monster, wand);
      range -= 3;
    }
    const lying = topObjectAt(ctx, { x, y });
    if (lying && affectObject(ctx, lying, wand)) range -= 1;
    if (!letsRaysThrough(floor, x, y)) break;
  }
}

/** `bhitm` (hack.zap.c:75): what a beam does to a creature. */
function affectMonster(ctx: Ctx, monster: Monster, wand: Item): void {
  const { dice } = ctx;
  const data = monsterData(monster.kind);
  wakeUp(ctx, monster);
  const note = (effect: MonsterEffect) =>
    emit(ctx, { type: 'monsterAffected', monster: monster.id, effect });
  switch (wand.type) {
    case 'wand:striking': {
      if (heroIsSwallowed(ctx) || dice.rnd(20) < 10 + data.armourClass) {
        const damage = dice.d(2, 12);
        emit(ctx, { type: 'rayHit', ray: 'magicMissile', target: monster.id, damage });
        damageMonster(ctx, monster, damage);
      } else {
        emit(ctx, { type: 'rayMissed', ray: 'magicMissile', target: monster.id });
      }
      break;
    }
    case 'wand:slow monster':
      monster.speedMod = 'slow';
      note('slowed');
      break;
    case 'wand:speed monster':
      monster.speedMod = 'fast';
      note('sped');
      break;
    case 'wand:undead turning':
      if (UNDEAD.includes(data.symbol)) {
        monster.hp -= dice.rnd(8);
        if (monster.hp < 1) heroKilledMonster(ctx, monster);
        else {
          monster.fleeing = FLEE_FOREVER;
          note('turnedUndead');
        }
      }
      break;
    case 'wand:polymorph': {
      const form = COMMON_MONSTERS[dice.rn2(COMMON_MONSTERS.length)]!;
      if (changeShape(ctx, monster, form.key)) {
        learnType(ctx, wand.type);
        note('polymorphed');
      }
      break;
    }
    case 'wand:cancellation':
      monster.cancelled = true;
      note('cancelled');
      break;
    case 'wand:teleportation': {
      const from = { x: monster.x, y: monster.y };
      relocateMonster(ctx, monster);
      emit(ctx, {
        type: 'monsterTeleported',
        monster: monster.id,
        from,
        to: { x: monster.x, y: monster.y },
      });
      break;
    }
    case 'wand:make invisible':
      monster.invisible = true;
      note('invisible');
      break;
    default:
      break;
  }
}

/** `bhito` (hack.zap.c:121): what a beam does to an object; true when it did something. */
function affectObject(ctx: Ctx, entry: FloorItem, wand: Item): boolean {
  const floor = currentFloor(ctx);
  const at = { x: entry.x, y: entry.y };
  const item = entry.item;
  switch (wand.type) {
    case 'wand:polymorph': {
      const kind = item.type === 'boulder' ? 'gem' : objectData(item.type)?.objectClass;
      if (!kind || !POLYMORPHS_INTO.has(kind)) return false;
      const objectClass = kind as ObjectClass;
      if (objectsOfClass(objectClass).every((o) => o.probability === 0)) return false;
      const replacement = randomItemOfClass(ctx.dice, objectClass);
      replacement.quantity = item.quantity;
      floor.items = floor.items.filter((e) => e !== entry);
      dropOnFloor(ctx, replacement, at);
      emit(ctx, { type: 'objectAffected', at, effect: 'polymorphed' });
      return true;
    }
    case 'wand:striking':
      if (item.type !== 'boulder') return false;
      fractureBoulder(ctx, item);
      emit(ctx, { type: 'objectAffected', at, effect: 'broken' });
      return true;
    case 'wand:cancellation':
      if (item.enchantment !== 0 && item.type !== 'amulet:amulet of Yendor') {
        item.known = false;
        item.enchantment = 0;
        emit(ctx, { type: 'objectAffected', at, effect: 'cancelled' });
      }
      return true;
    case 'wand:teleportation': {
      const spot = randomLandingSquare(ctx);
      if (spot) {
        entry.x = spot.x;
        entry.y = spot.y;
        emit(ctx, { type: 'objectAffected', at, effect: 'teleported' });
      }
      return true;
    }
    case 'wand:make invisible':
      item.invisible = true;
      emit(ctx, { type: 'objectAffected', at, effect: 'invisible' });
      return true;
    case 'wand:undead turning':
      return reviveRemains(ctx, entry);
    default:
      return false;
  }
}

/** `fracture_rock` (hack.zap.c:707): a boulder breaks into a heap of stones. */
export function fractureBoulder(ctx: Ctx, boulder: Item): void {
  boulder.type = 'weapon:rock';
  boulder.quantity = 7 + ctx.dice.rn2(60);
}

function randomLandingSquare(ctx: Ctx): Point | null {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const spot = { x: ctx.dice.rn1(WIDTH - 3, 2), y: ctx.dice.rn2(HEIGHT) };
    if (isFreeSquare(ctx, spot.x, spot.y)) return spot;
  }
  return null;
}

/** `revive` (hack.zap.c:671): remains stir and the creature they came from walks again. */
function reviveRemains(ctx: Ctx, entry: FloorItem): boolean {
  if (!isRemains(entry.item.type)) return false;
  const letter = remainsLetter(entry.item.type);
  const kind = COMMON_MONSTERS.find((m) => m.symbol === letter);
  const floor = currentFloor(ctx);
  floor.items = floor.items.filter((e) => e !== entry);
  if (!kind) return false;
  const monster = placeMonster(ctx, makeMonster(ctx.dice, kind, false), { x: entry.x, y: entry.y });
  if (monster.x === ctx.state.hero.x && monster.y === ctx.state.hero.y)
    placeBesideHero(ctx, monster);
  emit(ctx, { type: 'objectAffected', at: { x: entry.x, y: entry.y }, effect: 'revived' });
  emit(ctx, { type: 'monsterAppeared', monster: monster.id, by: 'summoned' });
  return true;
}

// -- the other wands: light, detection, creation, wishing, digging, rays -----------------------

interface OtherOutcome {
  effect: string;
  /** The zap showed nothing the hero could tell, so the wand stays unidentified. */
  unseen: boolean;
}

function zapOther(
  ctx: Ctx,
  wand: Item,
  dx: number,
  dy: number,
  dz: -1 | 0 | 1,
  wish: string | undefined,
): OtherOutcome {
  const { hero } = ctx.state;
  const effect = wand.type.slice('wand:'.length);
  switch (wand.type) {
    case 'wand:light':
      changeOil(ctx, OIL_PER_LIGHT_SCROLL);
      return { effect, unseen: false };
    case 'wand:secret door detection':
      return { effect, unseen: revealHiddenNearby(ctx) === 0 };
    case 'wand:create monster': {
      let count = 1;
      if (ctx.dice.rn2(23) === 0) count += ctx.dice.rn2(7) + 1;
      for (let n = 0; n < count; n += 1) summonMonster(ctx, null);
      return { effect, unseen: false };
    }
    case 'wand:wishing':
      grantWish(ctx, wish!);
      return { effect, unseen: false };
    case 'wand:digging':
      digWithWand(ctx, dx, dy, dz);
      return { effect, unseen: false };
    default: {
      const ray = ['magic missile', 'fire', 'sleep', 'cold', 'death'].indexOf(effect);
      buzz(ctx, ray, { x: hero.x, y: hero.y }, dx, dy, 'hero');
      return { effect, unseen: false };
    }
  }
}

/**
 * `findit` (hack.search.c:73): hidden doors and corridor squares in the area around the hero,
 * out to the nearest corridor or empty rock in each direction, show themselves; so do mimics.
 */
export function revealHiddenNearby(ctx: Ctx): number {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  if (heroIsSwallowed(ctx)) return 0;
  const CORR = 8;
  let lx = hero.x;
  let hx = hero.x;
  let ly = hero.y;
  let hy = hero.y;
  const open = (code: number) => code !== STONE && code !== CORR;
  while (open(typeAt(floor, lx - 1, hero.y))) lx -= 1;
  while (open(typeAt(floor, hx + 1, hero.y))) hx += 1;
  while (open(typeAt(floor, hero.x, ly - 1))) ly -= 1;
  while (open(typeAt(floor, hero.x, hy + 1))) hy += 1;
  let found = 0;
  for (let y = ly; y <= hy; y += 1) {
    for (let x = lx; x <= hx; x += 1) {
      if (!inBounds(x, y)) continue;
      const cell = indexOf(x, y);
      const tile = floor.tiles[cell];
      if (tile === 'hiddenDoor' || tile === 'hiddenCorridor') {
        floor.tiles[cell] = tile === 'hiddenDoor' ? 'door' : 'corridor';
        if (!floor.remembered.includes(cell)) floor.remembered.push(cell);
        emit(ctx, { type: 'found', what: tile, at: { x, y } });
        found += 1;
      } else {
        const monster = monsterAt(floor, x, y);
        if (monster?.disguise) {
          revealMimic(ctx, monster, 'found');
          found += 1;
        }
      }
    }
  }
  return found;
}

/**
 * A wish (hack.zap.c:236), with the object chosen by the interface. A wished-for Amulet is
 * only a copy, and a wand of wishing taken this way is mostly spent (hack.objnam.c:600).
 */
function grantWish(ctx: Ctx, key: string): void {
  const data = objectData(key);
  const allowed = data && !['strange', 'ball', 'chain', 'rock', 'gold'].includes(data.objectClass);
  const made = allowed ? makeItem(ctx.dice, data) : randomItemOfClass(ctx.dice, 'potion');
  made.cursed = false;
  if (made.type.startsWith('wand:')) {
    if (made.type === 'wand:wishing' && ctx.dice.rn2(10) !== 0) {
      made.enchantment = ctx.dice.rn2(10) !== 0 ? -1 : 0;
    }
  } else {
    made.enchantment = 0;
  }
  if (made.type.startsWith('amulet:')) made.enchantment = -1;
  const held = addToInventory(ctx, made);
  emit(ctx, { type: 'wish', item: { ...held, quantity: made.quantity } });
}

/** `WAN_DIGGING` (hack.zap.c:244): out of a stomach, onto a head, through the floor or the rock. */
function digWithWand(ctx: Ctx, dx: number, dy: number, dz: -1 | 0 | 1): void {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  const trapped = swallower(ctx);
  if (trapped) {
    trapped.hp = 1;
    releaseHero(ctx, trapped);
    placeBesideHero(ctx, trapped);
    return;
  }
  if (dz < 0) {
    damageHero(ctx, 1, 'other');
    dropOnFloor(
      ctx,
      { id: 0, type: 'weapon:rock', quantity: 1, enchantment: 0, cursed: false, known: false },
      hero,
    );
    return;
  }
  if (dz > 0) {
    digHole(ctx);
    return;
  }
  let x = hero.x + dx;
  let y = hero.y + dy;
  let depth = 8 + ctx.dice.rn2(18);
  const hasDownStairs = floor.down !== null;
  while (--depth >= 0) {
    if (!inBounds(x, y)) break;
    const cell = indexOf(x, y);
    const tile = floor.tiles[cell]!;
    if (!hasDownStairs) {
      if (x < 3 || x > WIDTH - 3 || y < 3 || y > HEIGHT - 3) break;
      if (tile === 'wall') {
        floor.tiles[cell] = 'floor';
        emit(ctx, { type: 'wallDug', at: { x, y } });
        break;
      }
    } else if (WALL_LIKE.has(tile)) {
      floor.tiles[cell] = 'doorway';
      depth -= 2;
      emit(ctx, { type: 'wallDug', at: { x, y } });
    } else if (tile === 'hiddenCorridor' || tile === 'rock') {
      floor.tiles[cell] = 'corridor';
      depth -= 1;
      emit(ctx, { type: 'wallDug', at: { x, y } });
    }
    if (!floor.remembered.includes(cell) && floor.tiles[cell] !== 'rock')
      floor.remembered.push(cell);
    x += dx;
    y += dy;
  }
}
