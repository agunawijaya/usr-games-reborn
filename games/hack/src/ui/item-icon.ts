import {
  POTION_APPEARANCES,
  RING_APPEARANCES,
  SCROLL_APPEARANCES,
  WAND_APPEARANCES,
} from '../data/appearances';
import { OBJECTS } from '../data/objects.generated';
import type { Item } from '../engine/types';
import {
  armourIcon,
  bladeIcon,
  bottleIcon,
  cameraIcon,
  chestIcon,
  coinsIcon,
  oilIcon,
  pickIcon,
  rationIcon,
  remainsIcon,
  ringIcon,
  scrollIcon,
  stoneIcon,
  wandIcon,
} from './icons';

/**
 * The bag's picture of an item, drawn from the same look the 3D model uses: an unknown potion
 * shows its liquid's colour and nothing more.
 */
const BY_KEY = new Map(OBJECTS.map((o) => [o.key, o]));
const POTIONS = new Map(POTION_APPEARANCES.map((a) => [a.key, a]));
const SCROLLS = new Map(SCROLL_APPEARANCES.map((a) => [a.key, a]));
const WANDS = new Map(WAND_APPEARANCES.map((a) => [a.key, a]));
const RINGS = new Map(RING_APPEARANCES.map((a) => [a.key, a]));
const SEALS = ['#8e1f1f', '#2a4e7a', '#2e6a3a', '#6a3a7a', '#9a6a1a'];

export function itemIcon(item: Item, appearance: string | undefined, glow = false): string {
  if (item.type === 'tool:flask of oil') return oilIcon();
  if (item.type === 'gold piece') return coinsIcon();
  if (item.type === 'tool:pick-axe') return pickIcon();
  if (item.type === 'tool:ice box') return chestIcon();
  if (item.type === 'tool:expensive camera') return cameraIcon();
  const data = BY_KEY.get(item.type);
  const name = data?.originalName ?? '';
  switch (data?.objectClass) {
    case 'potion':
      return bottleIcon(POTIONS.get(appearance ?? '')?.liquid ?? '#9aa0a6', glow);
    case 'scroll': {
      const label = SCROLLS.get(appearance ?? '')?.label ?? 'blank';
      let h = 0;
      for (const c of label) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      return scrollIcon(SEALS[h % SEALS.length]!);
    }
    case 'wand':
      return wandIcon(WANDS.get(appearance ?? '')?.tint ?? '#d8d0b8');
    case 'ring':
      return ringIcon(RINGS.get(appearance ?? '')?.tint ?? '#c8a040');
    case 'food':
      return name.startsWith('dead ') ? remainsIcon() : rationIcon();
    case 'weapon':
      return bladeIcon();
    case 'armour':
      return armourIcon(/mail|plate|helmet|shield/.test(name));
    case 'gem':
      return stoneIcon('#8ac8e8');
    default:
      return stoneIcon('#8a847a');
  }
}
