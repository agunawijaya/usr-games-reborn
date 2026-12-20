import type { Ctx } from './context';
import { currentFloor, emit, freezeHero } from './context';
import { findHeld } from './inventory';
import { isLevitating } from './properties';
import { extrasOf } from './extras';
import { objectData } from './tables';
import type { Engraving, EngravingKind, Floor, Item } from './types';

/**
 * Deepwick's own ward word. Monsters respect it where the original respects its word
 * (hack.mon.c:289 and 628): they will not strike the hero standing on it and will not step onto it.
 */
export const WARD_WORD = 'LUMEN';

/** Longest line the original lets a hero write (`BUFSZ - 20`, hack.engrave.c:362). */
const MAX_TEXT = 236;
const BLADES: ReadonlySet<string> = new Set([
  'weapon:dagger',
  'weapon:two handed sword',
  'weapon:crysknife',
  'weapon:long sword',
  'weapon:axe',
]);
const TOO_DULL = -3;

export function engravingAt(floor: Floor, x: number, y: number): Engraving | undefined {
  return floor.engravings?.find((e) => e.x === x && e.y === y);
}

/** `sengr_at` (hack.engrave.c:116): finished writing that contains the word. */
export function hasWordAt(floor: Floor, turn: number, word: string, x: number, y: number): boolean {
  const engraving = engravingAt(floor, x, y);
  return Boolean(engraving && engraving.finishedAt <= turn && engraving.text.includes(word));
}

export function wardedAt(floor: Floor, turn: number, x: number, y: number): boolean {
  return hasWordAt(floor, turn, WARD_WORD, x, y);
}

function removeEngraving(floor: Floor, engraving: Engraving): void {
  floor.engravings = (floor.engravings ?? []).filter((e) => e !== engraving);
}

/**
 * `wipe_engr_at` (hack.engrave.c:127): feet, fists and fighting smudge dust. Cut or burned
 * writing only suffers once in a while, and any writing suffers on a levitating hero's floor.
 */
export function wipeEngravingAt(ctx: Ctx, x: number, y: number, strength: number): void {
  const floor = currentFloor(ctx);
  const engraving = engravingAt(floor, x, y);
  if (!engraving) return;
  let count = strength;
  if (engraving.kind !== 'dust' || isLevitating(ctx.state)) {
    count = ctx.dice.rn2(1 + Math.trunc(50 / (count + 1))) !== 0 ? 0 : 1;
  }
  const letters = [...engraving.text];
  let changed = false;
  if (letters.length > 0) {
    while (count-- > 0) {
      const at = ctx.dice.rn2(letters.length);
      if (letters[at] === ' ') continue;
      letters[at] = letters[at] !== '?' ? '?' : ' ';
      changed = true;
    }
  }
  const text = letters.join('').replace(/ +$/, '').replace(/^ +/, '');
  if (!text) {
    removeEngraving(floor, engraving);
    return;
  }
  engraving.text = text;
  if (changed) emit(ctx, { type: 'engravingSmudged', at: { x, y } });
}

/** `u_wipe_engr` (hack.engrave.c:121): the hero's own square, unless swallowed or floating. */
export function wipeHeroEngraving(ctx: Ctx, strength: number): void {
  if (extrasOf(ctx.state).swallowedBy || isLevitating(ctx.state)) return;
  wipeEngravingAt(ctx, ctx.state.hero.x, ctx.state.hero.y, strength);
}

/** `read_engr_at` (hack.engrave.c:172): stepping onto writing shows it to the hero. */
export function reportEngravingHere(ctx: Ctx): void {
  const { hero } = ctx.state;
  const engraving = engravingAt(currentFloor(ctx), hero.x, hero.y);
  if (engraving && engraving.text) {
    emit(ctx, {
      type: 'engravingRead',
      at: { x: hero.x, y: hero.y },
      text: engraving.text,
      kind: engraving.kind,
    });
  }
}

function isBlade(item: Item): boolean {
  return BLADES.has(item.type);
}

/** What the chosen tool writes with: a burning wand burns, a sharp blade cuts, all else is dust. */
function engravingKind(tool: Item | null): EngravingKind {
  if (!tool) return 'dust';
  if (tool.type === 'wand:fire' && tool.enchantment > 0) return 'burned';
  return isBlade(tool) ? 'engraved' : 'dust';
}

/**
 * `doengrave` (hack.engrave.c:230). `itemId` is the finger (null), a weapon or a wand. As in the
 * original, anything but a burning wand is first taken in hand, which empties the hands when
 * writing with a finger. Returns whether the turn was used.
 */
export function engrave(ctx: Ctx, itemId: number | null, text: string): boolean {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  const refuse = (why: string): boolean => {
    emit(ctx, { type: 'nothingHappens', why });
    return false;
  };
  if (extrasOf(ctx.state).swallowedBy) return refuse('swallowed');

  let tool: Item | null = null;
  if (itemId !== null) {
    const held = findHeld(ctx, itemId);
    if (!held) return refuse('noSuchItem');
    const toolClass = objectData(held.type)?.objectClass;
    if (toolClass !== 'weapon' && toolClass !== 'wand') return refuse('cannotWriteWith');
    tool = held;
  }

  const burning = tool?.type === 'wand:fire' && tool.enchantment > 0;
  if (burning) {
    tool!.enchantment -= 1;
  } else if ((tool?.id ?? null) !== hero.wielded) {
    const wielded = hero.wielded === null ? undefined : findHeld(ctx, hero.wielded);
    if (wielded?.cursed) tool = wielded;
    else {
      hero.wielded = tool?.id ?? null;
      emit(ctx, { type: 'wielded', item: tool ? { ...tool } : null });
    }
  }

  let kind = engravingKind(tool);
  const old = engravingAt(floor, hero.x, hero.y);
  if (kind === 'engraved' && tool && tool.enchantment <= TOO_DULL) {
    kind = 'dust';
    if (old && old.kind !== 'dust') return true;
  }
  if (isLevitating(ctx.state) && kind !== 'burned') return true;
  let existing = old;
  if (existing && existing.kind === 'dust') {
    removeEngraving(floor, existing);
    existing = undefined;
  }
  if (kind === 'dust' && existing) return true;

  const leadingSpaces = text.length - text.trimStart().length;
  let written = text.slice(0, MAX_TEXT);
  let length = written.trimStart().length;
  if (length === 0) {
    if (burning) tool!.enchantment += 1;
    return false;
  }
  let finishesIn = 0;
  if (kind === 'engraved') {
    const sharpLimit = (tool!.enchantment + 3) * 2 + 1;
    if (sharpLimit < length) {
      length = sharpLimit;
      written = written.slice(0, leadingSpaces + length);
      tool!.enchantment = TOO_DULL;
    } else {
      tool!.enchantment -= Math.trunc(length / 2);
    }
    finishesIn = length;
  } else if (length > 15) {
    finishesIn = Math.trunc(length / 10);
  }
  freezeHero(ctx, finishesIn);

  if (existing) removeEngraving(floor, existing);
  const engraving: Engraving = {
    x: hero.x,
    y: hero.y,
    text: existing ? existing.text + written : written,
    kind,
    finishedAt: ctx.state.turn + finishesIn,
  };
  floor.engravings = [...(floor.engravings ?? []), engraving];
  emit(ctx, { type: 'engraved', kind, at: { x: hero.x, y: hero.y }, length });
  return true;
}
