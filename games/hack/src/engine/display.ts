import {
  POTION_APPEARANCES,
  RING_APPEARANCES,
  SCROLL_APPEARANCES,
  WAND_APPEARANCES,
} from '../data/appearances';
import { OBJECT_NAMES, singular } from '../data/names';
import { OIL_FLASK_KEY, OIL_FLASK_NAME } from './extras';
import { isTypeKnown } from './identify';
import { objectData } from './tables';
import type { GameState, Item } from './types';

function lookLabel(type: string, key: string): string | undefined {
  const [kind] = type.split(':');
  const table =
    kind === 'potion'
      ? POTION_APPEARANCES
      : kind === 'scroll'
        ? SCROLL_APPEARANCES
        : kind === 'wand'
          ? WAND_APPEARANCES
          : kind === 'ring'
            ? RING_APPEARANCES
            : [];
  return table.find((look) => look.key === key)?.label;
}

/**
 * What the hero calls an item. Known types give their real name from `data/names.ts`; unknown
 * potions, scrolls, wands and rings give the text of their look (`name`) and its key
 * (`appearance`), plus any label the player wrote (`label`).
 */
export function displayName(
  state: GameState,
  item: Item,
): { name: string; known: boolean; label?: string; appearance?: string } {
  if (item.type === OIL_FLASK_KEY) return { name: OIL_FLASK_NAME, known: true };
  if (!objectData(item.type))
    return { name: OBJECT_NAMES[item.type]?.name ?? item.type, known: true };
  if (isTypeKnown(state, item.type)) return { name: singular(item.type), known: true };
  const appearance = state.appearances[item.type];
  const label = state.discoveries[item.type]?.label;
  return {
    name: (appearance && lookLabel(item.type, appearance)) ?? singular(item.type),
    known: false,
    ...(label ? { label } : {}),
    ...(appearance ? { appearance } : {}),
  };
}
