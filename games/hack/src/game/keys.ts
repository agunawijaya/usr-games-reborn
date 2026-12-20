import type { Action } from '../engine/types';

/**
 * The keyboard, as the original laid it out: h j k l y u b n and the arrow keys to move, and the
 * command letters wherever they still make sense. Letters that act on an item open the bag on
 * the first item they could apply to.
 */
export type BagFocus =
  'open' | 'potion' | 'scroll' | 'food' | 'oil' | 'wand' | 'ring' | 'worn-ring' | 'tool';

/** `engrave` writes with a finger; engraving with a weapon or wand starts from the bag. */
export type KeyCommand = { action: Action } | { bag: BagFocus } | { engrave: true };

export const KEYMAP: Readonly<Record<string, KeyCommand>> = {
  ',': { action: { type: 'pickUp' } },
  g: { action: { type: 'pickUp' } },
  s: { action: { type: 'search' } },
  '>': { action: { type: 'descend' } },
  '<': { action: { type: 'ascend' } },
  '.': { action: { type: 'wait' } },
  i: { bag: 'open' },
  q: { bag: 'potion' },
  r: { bag: 'scroll' },
  e: { bag: 'food' },
  f: { bag: 'oil' },
  z: { bag: 'wand' },
  P: { bag: 'ring' },
  R: { bag: 'worn-ring' },
  a: { bag: 'tool' },
  t: { bag: 'open' },
  E: { engrave: true },
  p: { action: { type: 'pay' } },
};

/**
 * The HUD's action buttons carry one of these names in `data-command`; each does what its key does.
 * `bag` is the one command that toggles instead.
 */
export const HUD_COMMANDS: Readonly<Record<string, KeyCommand>> = {
  pickUp: KEYMAP[',']!,
  descend: KEYMAP['>']!,
  ascend: KEYMAP['<']!,
  search: KEYMAP.s!,
  wait: KEYMAP['.']!,
  pay: KEYMAP.p!,
  bag: KEYMAP.i!,
};

const LETTERS: Readonly<Record<string, readonly [number, number]>> = {
  h: [-1, 0],
  j: [0, 1],
  k: [0, -1],
  l: [1, 0],
  y: [-1, -1],
  u: [1, -1],
  b: [-1, 1],
  n: [1, 1],
};

const CODES: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
  ArrowRight: [1, 0],
  Numpad4: [-1, 0],
  Numpad2: [0, 1],
  Numpad8: [0, -1],
  Numpad6: [1, 0],
  Numpad7: [-1, -1],
  Numpad9: [1, -1],
  Numpad1: [-1, 1],
  Numpad3: [1, 1],
};

/** The step a key asks for, if it is a movement key. */
export function directionOf(event: KeyboardEvent): readonly [number, number] | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  return CODES[event.code] ?? LETTERS[event.key.toLowerCase()] ?? null;
}
