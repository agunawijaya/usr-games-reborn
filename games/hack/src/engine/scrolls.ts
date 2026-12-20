import type { Ctx } from './context';
import { currentFloor, emit } from './context';
import { heroKilledMonster } from './combat';
import { extrasOf } from './extras';
import { damageHero } from './hero';
import { isTypeKnown, learnType, useUp } from './identify';
import { removeFromHero } from './inventory';
import { changeOil, OIL_PER_LIGHT_SCROLL } from './oil';
import { addScoreExperience } from './score';
import { tameMonster } from './pet';
import { summonMonster } from './spawn';
import { monsterData, objectData } from './tables';
import { computeArmourClass } from './abilities';
import type { Item } from './types';
import { HEIGHT, WIDTH } from './types';
import { dist2, indexOf, isFreeSquare, roomIndexAt, tileAt } from './world';
import { FLEE_FOREVER } from './combat';
import { visibleTiles } from './fov';

type Outcome = 'known' | 'unknown' | 'strange' | 'notAvailable';

/**
 * `doread` (hack.read.c:74). Returns false when the scroll was not read at all (so no time passes
 * and the scroll is kept): a blind hero who does not know the scroll, or an effect Deepwick
 * does not have yet.
 */
export function readScroll(ctx: Ctx, scroll: Item): boolean {
  const { hero } = ctx.state;
  if (hero.blinded > 0 && !isTypeKnown(ctx.state, scroll.type)) {
    emit(ctx, { type: 'nothingHappens', why: 'blind' });
    return false;
  }
  const confused = hero.confused > 0;
  const outcome = applyScroll(ctx, scroll, confused);
  if (outcome === 'notAvailable') {
    emit(ctx, { type: 'nothingHappens', why: 'notInThisFloor' });
    return false;
  }
  const identified = outcome === 'known' && !confused && learnType(ctx, scroll.type);
  if (identified && scroll.type !== 'scroll:identify') addScoreExperience(ctx, 0, 10);
  emit(ctx, {
    type: 'read',
    item: { ...scroll, quantity: 1 },
    effect: effectName(scroll.type, outcome === 'strange'),
    identified,
  });
  useUp(ctx, scroll);
  return true;
}

function effectName(type: string, strange: boolean): string {
  if (strange) return 'strangeFeeling';
  const [, name = type] = type.split(':');
  return name.replace(/ (\w)/g, (_, letter: string) => letter.toUpperCase());
}

function applyScroll(ctx: Ctx, scroll: Item, confused: boolean): Outcome {
  switch (scroll.type) {
    case 'scroll:enchant armor':
      return enchantArmour(ctx, confused);
    case 'scroll:destroy armor':
      return destroyArmour(ctx, confused);
    case 'scroll:confuse monster':
      if (confused) ctx.state.hero.confused += ctx.dice.rnd(100);
      else extrasOf(ctx.state).hitConfuses = true;
      return 'unknown';
    case 'scroll:scare monster':
      return scareMonsters(ctx, confused);
    case 'scroll:remove curse':
      for (const item of ctx.state.hero.inventory) {
        if (item.id === ctx.state.hero.wielded || ctx.state.hero.worn.includes(item.id))
          item.cursed = confused;
      }
      return 'unknown';
    case 'scroll:create monster': {
      let count = 1;
      if (ctx.dice.rn2(73) === 0) count += ctx.dice.rnd(4);
      if (confused) count += 12;
      for (let n = 0; n < count; n += 1) summonMonster(ctx, confused ? 'acid blob' : null);
      return 'unknown';
    }
    case 'scroll:enchant weapon':
      return changeWeapon(ctx, confused, 1);
    case 'scroll:damage weapon':
      return changeWeapon(ctx, confused, -1);
    case 'scroll:taming':
      return tameNeighbours(ctx, confused ? 5 : 1);
    case 'scroll:light':
      if (!confused) changeOil(ctx, OIL_PER_LIGHT_SCROLL);
      return ctx.state.hero.blinded > 0 ? 'unknown' : 'known';
    case 'scroll:teleportation':
      return teleportHero(ctx);
    case 'scroll:gold detection':
      return detectItems(ctx, (item) => item.type === 'gold piece');
    case 'scroll:food detection':
      return detectItems(
        ctx,
        (item) => objectData(item.type)?.objectClass === (confused ? 'potion' : 'food'),
      );
    case 'scroll:identify':
      if (!confused) identifyItems(ctx, scroll);
      return 'known';
    case 'scroll:magic mapping':
      return mapFloor(ctx, confused);
    case 'scroll:amnesia':
      forgetMap(ctx, confused);
      return 'known';
    case 'scroll:fire':
      return burn(ctx, confused);
    case 'scroll:blank paper':
      return 'unknown';
    case 'scroll:genocide':
    case 'scroll:punishment':
      return 'notAvailable';
    default:
      return 'unknown';
  }
}

/** `some_armor` (hack.do_wear.c:424): body armour first, each other piece may take its place 1 in 4. */
function someArmour(ctx: Ctx): Item | undefined {
  const { hero } = ctx.state;
  const worn = hero.inventory.filter((i) => hero.worn.includes(i.id));
  const slot = (types: string[]) => worn.find((i) => types.includes(i.type));
  const body = worn.find(
    (i) => !['armour:helmet', 'armour:shield', 'armour:pair of gloves'].includes(i.type),
  );
  let pick = body;
  for (const type of ['armour:helmet', 'armour:pair of gloves', 'armour:shield']) {
    const candidate = slot([type]);
    if (candidate && (!pick || ctx.dice.rn2(4) === 0)) pick = candidate;
  }
  return pick;
}

function enchantArmour(ctx: Ctx, confused: boolean): Outcome {
  const armour = someArmour(ctx);
  if (!armour) return 'strange';
  if (confused) return 'unknown';
  if (armour.enchantment > 3 && ctx.dice.rn2(armour.enchantment) !== 0) {
    removeFromHero(ctx, armour.id);
    return 'unknown';
  }
  armour.cursed = false;
  armour.enchantment += 1;
  ctx.state.hero.armourClass = computeArmourClass(ctx.state.hero);
  return 'unknown';
}

function destroyArmour(ctx: Ctx, confused: boolean): Outcome {
  if (confused) return someArmour(ctx) ? 'unknown' : 'strange';
  const { hero } = ctx.state;
  const worn = hero.inventory.filter((i) => hero.worn.includes(i.id));
  const body = worn.find(
    (i) => !['armour:helmet', 'armour:shield', 'armour:pair of gloves'].includes(i.type),
  );
  const victim =
    body ??
    worn.find((i) => i.type === 'armour:helmet') ??
    worn.find((i) => i.type === 'armour:pair of gloves');
  if (!victim) return 'strange';
  removeFromHero(ctx, victim.id);
  return 'unknown';
}

/** `chwepon` (hack.wield.c:132). */
function changeWeapon(ctx: Ctx, confused: boolean, amount: number): Outcome {
  const { hero } = ctx.state;
  const weapon =
    hero.wielded === null ? undefined : hero.inventory.find((i) => i.id === hero.wielded);
  if (!weapon || objectData(weapon.type)?.objectClass !== 'weapon') {
    return confused && weapon ? 'unknown' : 'strange';
  }
  if (confused) return 'unknown';
  if (weapon.type === 'weapon:worm tooth' && amount > 0) {
    weapon.type = 'weapon:crysknife';
    weapon.cursed = false;
    return 'unknown';
  }
  if (weapon.type === 'weapon:crysknife' && amount < 0) {
    weapon.type = 'weapon:worm tooth';
    return 'unknown';
  }
  if (amount > 0 && weapon.enchantment > 5 && ctx.dice.rn2(3) !== 0) {
    removeFromHero(ctx, weapon.id);
    return 'unknown';
  }
  const change = ctx.dice.rn2(6) === 0 ? amount * 2 : amount;
  weapon.enchantment += change;
  if (change > 0) weapon.cursed = false;
  return 'unknown';
}

/** Everything the hero can see turns to run (or, muddled, calms down). */
function scareMonsters(ctx: Ctx, confused: boolean): Outcome {
  const floor = currentFloor(ctx);
  const visible = visibleTiles(ctx.state);
  for (const monster of floor.monsters) {
    if (!visible.has(indexOf(monster.x, monster.y))) continue;
    if (confused) {
      monster.fleeing = 0;
      monster.asleep = false;
    } else {
      monster.fleeing = FLEE_FOREVER;
    }
  }
  return 'unknown';
}

function tameNeighbours(ctx: Ctx, reach: number): Outcome {
  const { hero } = ctx.state;
  for (const monster of currentFloor(ctx).monsters) {
    if (Math.abs(monster.x - hero.x) <= reach && Math.abs(monster.y - hero.y) <= reach) {
      tameMonster(ctx, monster);
    }
  }
  return 'unknown';
}

/** `tele`: a random floor square in some room. Identified if it lands in a different room. */
function teleportHero(ctx: Ctx): Outcome {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  const before = roomIndexAt(floor, hero.x, hero.y);
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const x = ctx.dice.rnd(WIDTH - 1);
    const y = ctx.dice.rn2(HEIGHT);
    if (tileAt(floor, x, y) !== 'floor' || !isFreeSquare(ctx, x, y)) continue;
    hero.x = x;
    hero.y = y;
    break;
  }
  return roomIndexAt(floor, hero.x, hero.y) !== before ? 'known' : 'unknown';
}

/**
 * Gold and food detection. The original draws the objects on a map; here their squares join the
 * remembered map. With nothing to find the scroll only gives a strange feeling.
 */
function detectItems(ctx: Ctx, wanted: (item: Item) => boolean): Outcome {
  const floor = currentFloor(ctx);
  const matches = floor.items.filter((e) => wanted(e.item));
  if (matches.length === 0) return 'strange';
  const seen = new Set(floor.remembered);
  for (const entry of matches) {
    const cell = indexOf(entry.x, entry.y);
    if (!seen.has(cell)) {
      seen.add(cell);
      floor.remembered.push(cell);
    }
  }
  return 'known';
}

/** The scroll of identify: one item, or with a one-in-twenty-five chance everything (hack.read.c:409). */
function identifyItems(ctx: Ctx, scroll: Item): void {
  const { hero } = ctx.state;
  const rolled = ctx.dice.rn2(5) !== 0 ? 1 : ctx.dice.rn2(5);
  let remaining = rolled === 0 ? Infinity : rolled;
  for (const item of hero.inventory) {
    if (remaining <= 0) break;
    if (item.id === scroll.id) continue;
    const typeKnown = isTypeKnown(ctx.state, item.type);
    if (typeKnown && item.known) continue;
    learnType(ctx, item.type);
    item.known = true;
    remaining -= 1;
  }
}

/** Magic mapping marks every dug square; hidden doors and corridors on it become plain ones. */
function mapFloor(ctx: Ctx, confused: boolean): Outcome {
  const floor = currentFloor(ctx);
  const seen = new Set(floor.remembered);
  for (let cell = 0; cell < floor.tiles.length; cell += 1) {
    if (confused && ctx.dice.rn2(7) !== 0) continue;
    const tile = floor.tiles[cell]!;
    if (tile === 'rock') continue;
    if (tile === 'hiddenCorridor') floor.tiles[cell] = 'corridor';
    else if (tile === 'hiddenDoor') floor.tiles[cell] = 'door';
    if (!seen.has(cell)) {
      seen.add(cell);
      floor.remembered.push(cell);
    }
  }
  return 'known';
}

/** `SCR_AMNESIA`: the map is forgotten, except what is in view. The discoveries are kept, as in the original. */
function forgetMap(ctx: Ctx, confused: boolean): void {
  const floor = currentFloor(ctx);
  const visible = visibleTiles(ctx.state);
  floor.remembered = floor.remembered.filter(
    (cell) => visible.has(cell) || (confused && ctx.dice.rn2(7) === 0),
  );
}

/** The scroll of flame burns the hero (and takes some maximum health) and scorches what is adjacent. */
function burn(ctx: Ctx, confused: boolean): Outcome {
  const { hero } = ctx.state;
  let burnt = 0;
  if (confused) {
    damageHero(ctx, 1, 'other');
  } else {
    burnt = ctx.dice.rnd(6);
    hero.hpMax -= burnt;
    damageHero(ctx, burnt, 'other');
  }
  const scorch = Math.trunc((2 * burnt + 1) / 3);
  for (const monster of [...currentFloor(ctx).monsters]) {
    if (dist2(monster.x, monster.y, hero.x, hero.y) >= 3) continue;
    monster.hp -= scorch;
    if ('FY'.includes(monsterData(monster.kind).symbol)) monster.hp -= 3 * scorch;
    if (monster.hp < 1) {
      heroKilledMonster(ctx, monster);
      break;
    }
  }
  return 'known';
}
