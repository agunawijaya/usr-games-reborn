import { itemWeight } from './abilities';
import { heroAttacks, wakeUp } from './combat';
import type { Ctx } from './context';
import { currentFloor, emit } from './context';
import { digStep, startDigging } from './digging';
import { addToInventory, findHeld, removeFromHero } from './inventory';
import { refillLantern } from './items';
import { slipAway } from './monsters';
import { isLevitating, isRingWorn } from './properties';
import { releaseHero, swallower } from './specials';
import { isRemains, objectData } from './tables';
import type { Item, Monster } from './types';
import {
  DIRECTIONS,
  boulderAt,
  dist2,
  inBounds,
  monsterAt,
  nearestFreeSquare,
  tileAt,
} from './world';
import { letsRaysThrough } from './rays';
import { extrasOf } from './extras';
import { FLEE_FOREVER } from './combat';

/** `owt + box->owt > 70` (hack.apply.c:155): the most an ice box and its contents may weigh. */
const ICE_BOX_WEIGHT_LIMIT = 70;
/** A flash that blinds for good: the monster was close enough (`mcansee = mblinded = 0`). */
export const PERMANENT_BLINDNESS = 100_000;
const MAX_BLINDING = 127;
const CAMERA_RANGE = 80;

function refuse(ctx: Ctx, why: string): boolean {
  emit(ctx, { type: 'nothingHappens', why });
  return false;
}

export interface ApplyAim {
  dx: number;
  dy: number;
  dz: -1 | 0 | 1;
  iceBox?: { put?: number[]; take?: number[] };
}

/**
 * `doapply` (hack.apply.c:92): use a tool. Returns whether the turn was used. The pick-axe is a
 * job rather than a single act: apply it again while the digging goes on.
 */
export function applyTool(ctx: Ctx, id: number, aim: ApplyAim): boolean {
  const tool = findHeld(ctx, id);
  if (!tool) return refuse(ctx, 'noSuchItem');
  if (objectData(tool.type)?.objectClass !== 'tool') return refuse(ctx, 'wrongKind');
  switch (tool.type) {
    case 'tool:expensive camera':
      return useCamera(ctx, aim);
    case 'tool:ice box':
      return useIceBox(ctx, tool, aim.iceBox);
    case 'tool:pick-axe':
      return usePickAxe(ctx, tool, aim);
    case 'tool:magic whistle':
      return blowWhistle(ctx, ctx.state.hero.role === 'mage' || ctx.state.hero.level > 9);
    case 'tool:whistle':
      return blowWhistle(ctx, false);
    case 'tool:can opener':
      return refuse(
        ctx,
        ctx.state.hero.inventory.some((i) => i.type === 'food:tin')
          ? 'eatToOpenTin'
          : 'noTinToOpen',
      );
    default:
      if (tool.type === 'tool:flask of oil') return refillLantern(ctx, tool.id);
      return refuse(ctx, 'cannotApply');
  }
}

// -- the camera ---------------------------------------------------------------------------------

/** `bchit` (hack.apply.c:213): the first creature along a line, stopping at what blocks a ray. */
function firstMonsterInLine(ctx: Ctx, dx: number, dy: number): Monster | undefined {
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  let x = hero.x;
  let y = hero.y;
  for (let step = 0; step < CAMERA_RANGE; step += 1) {
    x += dx;
    y += dy;
    const found = monsterAt(floor, x, y);
    if (found) return found;
    if (!letsRaysThrough(floor, x, y)) return undefined;
  }
  return undefined;
}

/** `use_camera` (hack.apply.c:128): the flash wakes sleepers and blinds, and scares, whoever sees it. */
function useCamera(ctx: Ctx, aim: ApplyAim): boolean {
  const { hero } = ctx.state;
  let { dx, dy } = aim;
  if (dx === 0 && dy === 0 && aim.dz === 0) return refuse(ctx, 'noDirection');
  if (swallower(ctx) || aim.dz !== 0) {
    emit(ctx, { type: 'flash', target: null });
    return true;
  }
  if (hero.confused > 0) [dx, dy] = ctx.dice.pick(DIRECTIONS);
  const monster = firstMonsterInLine(ctx, dx, dy);
  emit(ctx, { type: 'flash', target: monster?.id ?? null });
  if (!monster) return true;
  if (monster.asleep) {
    monster.asleep = false;
    emit(ctx, { type: 'monsterAffected', monster: monster.id, effect: 'woken' });
    return true;
  }
  if (monster.kind === 'yellow light') return true;
  blindWithFlash(ctx, monster);
  return true;
}

function blindWithFlash(ctx: Ctx, monster: Monster): void {
  const { hero } = ctx.state;
  const distance = dist2(monster.x, monster.y, hero.x, hero.y);
  wakeUp(ctx, monster);
  if (distance < 9 && !monster.shop && ctx.dice.rn2(4) !== 0) {
    monster.fleeing = ctx.dice.rn2(4) !== 0 ? ctx.dice.rnd(100) : FLEE_FOREVER;
  }
  if (distance < 3) {
    monster.blinded = PERMANENT_BLINDNESS;
  } else {
    const already = monster.blinded;
    monster.blinded = Math.min(MAX_BLINDING, already + ctx.dice.rnd(1 + Math.trunc(50 / distance)));
  }
  emit(ctx, { type: 'monsterAffected', monster: monster.id, effect: 'blinded' });
}

// -- the ice box --------------------------------------------------------------------------------

/** What the box weighs with its contents (`owt`). */
function iceBoxWeight(box: Item): number {
  return itemWeight(box);
}

/**
 * `use_ice_box` (hack.apply.c:188): remains put inside stop rotting, because the box remembers
 * how old they were and gives them back that age. The box and what it holds may weigh 70 at most.
 */
function useIceBox(ctx: Ctx, box: Item, request: ApplyAim['iceBox']): boolean {
  const { hero } = ctx.state;
  const contents = (box.contents ??= []);
  let taken = 0;
  let stored = 0;
  for (const wanted of request?.take ?? []) {
    const index = contents.findIndex((i) => i.id === wanted);
    if (index < 0) continue;
    const [item] = contents.splice(index, 1);
    if (item && isRemains(item.type)) item.enchantment = ctx.state.turn - item.enchantment;
    addToInventory(ctx, item!);
    taken += 1;
  }
  for (const wanted of request?.put ?? []) {
    const item = findHeld(ctx, wanted);
    if (!item || item.id === box.id) continue;
    if (hero.worn.includes(item.id) || isRingWorn(hero, item.id)) continue;
    if (hero.wielded === item.id && item.cursed) continue;
    if (itemWeight(item) + iceBoxWeight(box) > ICE_BOX_WEIGHT_LIMIT) continue;
    if (hero.wielded === item.id) hero.wielded = null;
    removeFromHero(ctx, item.id);
    if (isRemains(item.type)) item.enchantment = ctx.state.turn - item.enchantment;
    contents.push(item);
    stored += 1;
  }
  if (box.contents && box.contents.length === 0) delete box.contents;
  emit(ctx, { type: 'iceBox', stored, taken });
  return stored + taken > 0;
}

// -- the pick-axe -------------------------------------------------------------------------------

/** `use_pick_axe` (hack.apply.c:407): take it in hand, then dig in a direction or down. */
function usePickAxe(ctx: Ctx, pick: Item, aim: ApplyAim): boolean {
  const { hero } = ctx.state;
  let usedTime = false;
  if (hero.wielded !== pick.id) {
    const wielded = hero.wielded === null ? undefined : findHeld(ctx, hero.wielded);
    if (wielded?.cursed) return refuse(ctx, 'welded');
    hero.wielded = pick.id;
    emit(ctx, { type: 'wielded', item: { ...pick } });
    usedTime = true;
  }
  const trapped = swallower(ctx);
  if (trapped) {
    heroAttacks(ctx, trapped, (m) => slipAway(ctx, m));
    return true;
  }
  const { dz } = aim;
  let { dx, dy } = aim;
  if (dx === 0 && dy === 0 && dz === 0) {
    const job = extrasOf(ctx.state).dig;
    if (job && job.depth === ctx.state.depth) {
      digStep(ctx);
      return true;
    }
    return usedTime;
  }
  if (dz < 0) {
    emit(ctx, { type: 'nothingHappens', why: 'cannotReachCeiling' });
    return true;
  }
  if (dz > 0) return digDown(ctx);
  if (hero.confused > 0) [dx, dy] = ctx.dice.pick(DIRECTIONS);
  return digSideways(ctx, dx, dy);
}

function digSideways(ctx: Ctx, dx: number, dy: number): boolean {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  const target = { x: hero.x + dx, y: hero.y + dy };
  const monster = monsterAt(floor, target.x, target.y);
  if (monster) {
    heroAttacks(ctx, monster, (m) => slipAway(ctx, m));
    return true;
  }
  if (!inBounds(target.x, target.y)) {
    emit(ctx, { type: 'nothingHappens', why: 'clash' });
    return true;
  }
  const tile = tileAt(floor, target.x, target.y);
  const boulder = boulderAt(floor, target.x, target.y);
  if (tile === 'door' || tile === 'doorway') {
    emit(ctx, { type: 'nothingHappens', why: 'againstDoor' });
    return true;
  }
  const solid =
    tile === 'rock' || tile === 'wall' || tile === 'hiddenDoor' || tile === 'hiddenCorridor';
  if (!solid && !boulder) {
    emit(ctx, { type: 'nothingHappens', why: 'thinAir' });
    return true;
  }
  startDigging(ctx, target, false);
  emit(ctx, { type: 'digging', at: target, down: false, effort: extrasOf(ctx.state).dig!.effort });
  return true;
}

function digDown(ctx: Ctx): boolean {
  const { hero } = ctx.state;
  if (isLevitating(ctx.state)) {
    emit(ctx, { type: 'nothingHappens', why: 'cannotReachFloor' });
    return true;
  }
  startDigging(ctx, hero, true);
  emit(ctx, {
    type: 'digging',
    at: { x: hero.x, y: hero.y },
    down: true,
    effort: extrasOf(ctx.state).dig!.effort,
  });
  return true;
}

// -- whistles -----------------------------------------------------------------------------------

/**
 * `use_whistle` and `use_magic_whistle` (hack.apply.c:290): the plain whistle wakes everything
 * near and calls the pet; the magic one, for a mage or a hero of level ten, brings every pet to
 * the hero's side at once.
 */
function blowWhistle(ctx: Ctx, magic: boolean): boolean {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  emit(ctx, { type: 'whistled', magic });
  for (const monster of floor.monsters) {
    if (magic) {
      if (monster.tame) placeBeside(ctx, monster);
      continue;
    }
    if (dist2(monster.x, monster.y, hero.x, hero.y) < hero.level * 20) {
      monster.asleep = false;
      if (monster.pet) monster.pet.whistledAt = ctx.state.turn;
    }
  }
  return true;
}

function placeBeside(ctx: Ctx, monster: Monster): void {
  releaseHero(ctx, monster);
  const { hero } = ctx.state;
  const spot = nearestFreeSquare(ctx, hero.x, hero.y);
  if (spot) {
    monster.x = spot.x;
    monster.y = spot.y;
  }
}
