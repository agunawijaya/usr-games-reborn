import { extrasOf } from '../engine/extras';
import { hasProperty, isRingWorn } from '../engine/properties';
import { objectData } from '../engine/tables';
import type { GameState, Item } from '../engine/types';
import type { BagAction } from '../ui/bag';

/**
 * What the interface may offer, worked out from the engine's state without touching the DOM:
 * which commands an item has, which of them ask "which way?", and the moments the engine is
 * waiting on the player (a shop bill, the vault guard's question, a chosen teleport).
 */

/** Items that carry a direction, and whether up and down are allowed as well. */
export interface AimNeed {
  vertical: boolean;
}

const FLASK = 'tool:flask of oil';
const ICE_BOX = 'tool:ice box';
const AIMED_TOOLS = new Set(['tool:pick-axe', 'tool:expensive camera']);

function classOf(item: Item): string | undefined {
  return objectData(item.type)?.objectClass;
}

/** The commands an item's page offers, in the order they are shown. */
export function itemActions(state: GameState, item: Item, known: boolean): BagAction[] {
  const cls = classOf(item);
  const hero = state.hero;
  const list: BagAction[] = [];
  if (cls === 'potion') list.push({ key: 'q', label: 'Drink', command: 'quaff' });
  if (cls === 'scroll') list.push({ key: 'r', label: 'Read', command: 'read' });
  if (cls === 'food') list.push({ key: 'e', label: 'Eat', command: 'eat' });
  if (cls === 'wand') list.push({ key: 'z', label: 'Zap', command: 'zap' });
  if (cls === 'ring')
    list.push(
      isRingWorn(hero, item.id)
        ? { key: 'R', label: 'Remove', command: 'remove' }
        : { key: 'P', label: 'Put on', command: 'putOn' },
    );
  if (cls === 'weapon' || item.type === 'tool:pick-axe')
    list.push({
      key: 'w',
      label: hero.wielded === item.id ? 'Put away' : 'Wield',
      command: 'wield',
    });
  if (cls === 'armour')
    list.push(
      hero.worn.includes(item.id)
        ? { key: 'T', label: 'Take off', command: 'takeOff' }
        : { key: 'W', label: 'Wear', command: 'wear' },
    );
  if (item.type === FLASK) list.push({ key: 'f', label: 'Fill the lantern', command: 'refill' });
  else if (item.type === ICE_BOX) {
    list.push({ key: 'a', label: 'Put food in', command: 'iceIn' });
    list.push({ key: 'A', label: 'Take food out', command: 'iceOut' });
  } else if (cls === 'tool') list.push({ key: 'a', label: 'Apply', command: 'apply' });
  if (cls === 'weapon' || cls === 'wand')
    list.push({ key: 'E', label: 'Engrave', command: 'engrave' });
  list.push({ key: 't', label: 'Throw', command: 'throw' });
  if (!known && objectData(item.type)?.hasAppearance)
    list.push({ key: '#', label: 'Label', command: 'label' });
  list.push({ key: 'd', label: 'Drop', command: 'drop' });
  return list;
}

/** Whether using the item this way needs a direction, and which ones. Null when it does not. */
export function aimNeed(item: Item, command: string): AimNeed | null {
  if (command === 'throw') return { vertical: false };
  if (command === 'zap')
    return objectData(item.type)?.wandAim === 'nodir' ? null : { vertical: true };
  if (command === 'apply' && AIMED_TOOLS.has(item.type)) return { vertical: true };
  return null;
}

/** The ids an ice box command moves: food the hero carries in, or what the box holds out. */
export function iceBoxMoves(
  state: GameState,
  box: Item,
  command: 'iceIn' | 'iceOut',
): { put: number[] } | { take: number[] } {
  if (command === 'iceOut') return { take: (box.contents ?? []).map((item) => item.id) };
  return {
    put: state.hero.inventory
      .filter((item) => item.id !== box.id && classOf(item) === 'food')
      .map((item) => item.id),
  };
}

/** The direction a click lands in, from the hero to a tile along a line; null off the eight lines. */
export function directionToward(
  from: { x: number; y: number },
  to: { x: number; y: number },
): [number, number] | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return null;
  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return null;
  return [Math.sign(dx), Math.sign(dy)];
}

/** True when a shopkeeper beside or around the hero is owed something: a bill or a theft. */
export function owesKeeper(state: GameState): boolean {
  const floor = state.floors[state.depth];
  if (!floor) return false;
  const room = extrasOf(state).places.shopRoom;
  const { hero } = state;
  return floor.monsters.some((m) => {
    if (!m.shop || (m.shop.bill.length === 0 && m.shop.robbed <= 0)) return false;
    const close = Math.max(Math.abs(m.x - hero.x), Math.abs(m.y - hero.y)) <= 1;
    return close || (room >= 0 && m.shop.roomIndex === room);
  });
}

/** The vault guard has asked a name and nothing else may happen until it is answered. */
export function guardWaiting(state: GameState): boolean {
  return extrasOf(state).places.guardQuestionOpen;
}

/** A name the guard will take: the engine wants a first letter. */
export function isGuardName(text: string): boolean {
  return /^\p{L}/u.test(text.trim());
}

/** Reading a known scroll of teleportation with teleport control lets the hero pick the landing. */
export function choosesLanding(state: GameState, item: Item, known: boolean): boolean {
  return known && item.type === 'scroll:teleportation' && hasProperty(state, 'teleportControl');
}
