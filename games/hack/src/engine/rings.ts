import { computeArmourClass } from './abilities';
import type { Ctx } from './context';
import { emit } from './context';
import { killHero } from './hero';
import { findHeld } from './inventory';
import { isLevitating, isRingWorn, ringSlots, type RingHand } from './properties';
import { hasProperty } from './properties';
import { monsterData, objectData } from './tables';
import type { Item } from './types';
import { currentFloor } from './context';

const STRENGTH_CAP = 118;
/** Floors this deep and below are the hot ones: taking off fire resistance there is fatal. */
const FIERY_DEPTH = 30;

function refuse(ctx: Ctx, why: string): boolean {
  emit(ctx, { type: 'nothingHappens', why });
  return false;
}

/** `dowearring` (hack.do_wear.c:215). Returns whether the turn was used. */
export function putOnRing(ctx: Ctx, id: number, wantedHand: RingHand = 'right'): boolean {
  const { hero } = ctx.state;
  const slots = { ...ringSlots(hero) };
  if (slots.left !== null && slots.right !== null) return refuse(ctx, 'noFreeFinger');
  const ring = findHeld(ctx, id);
  if (!ring) return refuse(ctx, 'noSuchItem');
  if (objectData(ring.type)?.objectClass !== 'ring') return refuse(ctx, 'notRing');
  if (isRingWorn(hero, ring.id)) return refuse(ctx, 'alreadyWorn');
  if (hero.wielded === ring.id && ring.cursed) return refuse(ctx, 'welded');

  const hand: RingHand = slots.left !== null ? 'right' : slots.right !== null ? 'left' : wantedHand;
  const wasFloating = isLevitating(ctx.state);
  slots[hand] = ring.id;
  hero.rings = slots;
  if (hero.wielded === ring.id) hero.wielded = null;
  applyRingOn(ctx, ring, wasFloating);
  hero.armourClass = computeArmourClass(hero);
  emit(ctx, { type: 'ringPutOn', item: { ...ring }, hand });
  return true;
}

function applyRingOn(ctx: Ctx, ring: Item, wasFloating: boolean): void {
  const { hero } = ctx.state;
  switch (ring.type) {
    case 'ring:levitation':
      if (!wasFloating) emit(ctx, { type: 'levitationChanged', floating: true });
      break;
    case 'ring:protection from shape changers':
      restoreShapeChangers(ctx);
      break;
    case 'ring:gain strength':
      hero.strength = Math.min(STRENGTH_CAP, hero.strength + ring.enchantment);
      hero.strengthMax = Math.min(STRENGTH_CAP, hero.strengthMax + ring.enchantment);
      break;
    default:
      break;
  }
}

/** `rescham` (hack.mon.c:960): every chameleon on the floor turns back and stays that way. */
export function restoreShapeChangers(ctx: Ctx): void {
  for (const monster of currentFloor(ctx).monsters) {
    if (!monster.shapeChanger) continue;
    monster.shapeChanger = false;
    if (monster.kind !== 'chameleon') {
      emit(ctx, {
        type: 'shapeChanged',
        monster: monster.id,
        from: monster.kind,
        to: 'chameleon',
      });
      const before = monsterData(monster.kind).level * 8 || 4;
      const after = monsterData('chameleon').level * 8;
      monster.hp = 2 + Math.trunc((monster.hp * after) / before);
      monster.hpMax = 2 + Math.trunc((monster.hpMax * after) / before);
      monster.kind = 'chameleon';
    }
  }
}

/** `doremring` and `dorr` (hack.do_wear.c:102): a cursed ring will not come off. */
export function removeRing(ctx: Ctx, id: number): boolean {
  const { hero } = ctx.state;
  const ring = findHeld(ctx, id);
  if (!ring || !isRingWorn(hero, ring.id)) return refuse(ctx, 'notWorn');
  if (ring.cursed) return refuse(ctx, 'cursed');
  ringOff(ctx, ring);
  emit(ctx, { type: 'ringRemoved', item: { ...ring } });
  return true;
}

/**
 * `ringoff` (hack.do_wear.c:327): the ring leaves its hand and its side effects are undone. A
 * thief taking a worn ring calls this too, cursed or not.
 */
export function ringOff(ctx: Ctx, ring: Item): void {
  const { hero } = ctx.state;
  const slots = { ...ringSlots(hero) };
  if (slots.left === ring.id) slots.left = null;
  if (slots.right === ring.id) slots.right = null;
  hero.rings = slots;
  switch (ring.type) {
    case 'ring:fire resistance':
      if (!hasProperty(ctx.state, 'fireResistance') && ctx.state.depth >= FIERY_DEPTH) {
        killHero(ctx, 'other');
      }
      break;
    case 'ring:levitation':
      if (!isLevitating(ctx.state)) emit(ctx, { type: 'levitationChanged', floating: false });
      break;
    case 'ring:gain strength':
      hero.strength = Math.min(STRENGTH_CAP, hero.strength - ring.enchantment);
      hero.strengthMax = Math.min(STRENGTH_CAP, hero.strengthMax - ring.enchantment);
      break;
    default:
      break;
  }
  hero.armourClass = computeArmourClass(hero);
}
