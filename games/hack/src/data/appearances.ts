/**
 * Our own unidentified looks for potions, scrolls, wands and rings, and the per-run shuffle that
 * hands them out. None of the original's colours, stones, metals or scroll labels are used.
 */
import { OBJECTS } from './objects.generated';
import type { ShuffledClass } from './types';

export type BottleShape = 'round' | 'tall' | 'flask';

export interface PotionAppearance {
  key: string;
  /** What the player reads before identifying it. */
  label: string;
  /** Liquid colour for the renderer. */
  liquid: string;
  shape: BottleShape;
}

export interface ScrollAppearance {
  key: string;
  /** Two pronounceable nonsense words written on the scroll. */
  label: string;
}

export interface MaterialAppearance {
  key: string;
  label: string;
  /** Surface colour for the renderer. */
  tint: string;
}

const SHAPES: readonly BottleShape[] = ['round', 'tall', 'flask'];

const POTION_LOOKS: ReadonlyArray<readonly [string, string]> = [
  ['grey cloudy', '#9aa0a6'],
  ['fizzing amber', '#d99a2b'],
  ['murky violet', '#6b4a8a'],
  ['bright lime', '#a6d83a'],
  ['deep teal', '#1f7a7a'],
  ['rosy pink', '#e58aa8'],
  ['golden thick', '#d4b02a'],
  ['milky white', '#ece8dc'],
  ['sea green', '#3f9a78'],
  ['smoky black', '#2b2b33'],
  ['coral red', '#d9564a'],
  ['pale sky', '#9cc9e8'],
  ['bubbling orange', '#e8812a'],
  ['inky blue', '#27408b'],
  ['mossy brown', '#7a6a3a'],
  ['silver swirling', '#c4c9d1'],
  ['plum purple', '#7a3a6a'],
  ['sunny yellow', '#f0d23c'],
  ['clear shimmering', '#d8f0f0'],
  ['dusty rose', '#c98a8a'],
  ['forest dark', '#2f5a35'],
  ['copper glowing', '#c0703a'],
  ['ice white-blue', '#cfe4f5'],
  ['ember speckled', '#b5452a'],
];

export const POTION_APPEARANCES: readonly PotionAppearance[] = POTION_LOOKS.map(
  ([look, liquid], index) => ({
    key: look.replace(/[^a-z]+/g, '-'),
    label: `${look} bottle`,
    liquid,
    shape: SHAPES[index % SHAPES.length]!,
  }),
);

const SCROLL_LABELS: readonly string[] = [
  'VORN KEL',
  'OSK ULLA',
  'MIRO PENT',
  'TASH BORO',
  'QUEL DRIN',
  'ZAMBI LU',
  'HOLP NERA',
  'GRIV ANTO',
  'BELA SUN',
  'FENT ORKI',
  'YARN ODDLE',
  'PELO VISH',
  'KRAND ULI',
  'DUSK MOREL',
  'WIBBO TAN',
  'SERN AVO',
  'LUMPA KEE',
  'TORVEN IZ',
  'NIMBO RAL',
  'CASP ELU',
  'OOMA DREL',
  'FIZZ ARAN',
  'RUNDO PEK',
  'ALVE TOSH',
  'MOKI BREN',
  'ZUPEL ANK',
  'HARV ELIO',
  'TEBBI NOL',
];

export const SCROLL_APPEARANCES: readonly ScrollAppearance[] = SCROLL_LABELS.map((label) => ({
  key: label.toLowerCase().replace(/\s+/g, '-'),
  label,
}));

function materials(
  noun: string,
  looks: ReadonlyArray<readonly [string, string]>,
): MaterialAppearance[] {
  return looks.map(([material, tint]) => ({
    key: material.replace(/[^a-z]+/g, '-'),
    label: `${material} ${noun}`,
    tint,
  }));
}

export const WAND_APPEARANCES: readonly MaterialAppearance[] = materials('wand', [
  ['bone', '#e6dcc4'],
  ['glass', '#bfe3e0'],
  ['walnut', '#6b4a2e'],
  ['birch', '#d8cfae'],
  ['cedar', '#a85d3a'],
  ['bronze', '#b0793a'],
  ['pewter', '#8d949b'],
  ['nickel', '#b8bcc0'],
  ['cobalt', '#2f5aa8'],
  ['amber', '#d9922e'],
  ['coral', '#e07a6a'],
  ['slate', '#59636e'],
  ['willow', '#9aa86a'],
  ['ash', '#a7a095'],
  ['cherry', '#8a3a2e'],
  ['horn', '#c9b48a'],
  ['clay', '#b5704a'],
  ['quartz', '#e8dce0'],
  ['lead', '#6e737a'],
  ['jet', '#26262b'],
  ['twisted copper', '#c0703a'],
  ['spiral silver', '#c4c9d1'],
  ['knotted pine', '#8a7a3a'],
  ['carved ivory', '#f0e6cc'],
]);

export const RING_APPEARANCES: readonly MaterialAppearance[] = materials('ring', [
  ['glass', '#bfe3e0'],
  ['copper', '#c0703a'],
  ['bone', '#e6dcc4'],
  ['horn', '#c9b48a'],
  ['brass', '#c9a23a'],
  ['pewter', '#8d949b'],
  ['tin', '#b8bcc0'],
  ['amber', '#d9922e'],
  ['ivory', '#f0e6cc'],
  ['coral', '#e07a6a'],
  ['oak', '#7a5a34'],
  ['braided wire', '#b8a05a'],
  ['silver band', '#c4c9d1'],
  ['iron', '#5a5f66'],
  ['carved stone', '#8a8478'],
  ['jet', '#26262b'],
  ['turquoise', '#3fa7a0'],
  ['rose quartz', '#e8b8c0'],
  ['bronze', '#b0793a'],
  ['nickel', '#a8acb2'],
  ['twisted gold', '#d4b02a'],
  ['etched steel', '#a1a8b0'],
  ['river pebble', '#7d8a8f'],
  ['woven reed', '#a89a5a'],
]);

type AppearanceKey = string;

const APPEARANCE_KEYS: Readonly<Record<ShuffledClass, readonly AppearanceKey[]>> = {
  potion: POTION_APPEARANCES.map((a) => a.key),
  scroll: SCROLL_APPEARANCES.map((a) => a.key),
  wand: WAND_APPEARANCES.map((a) => a.key),
  ring: RING_APPEARANCES.map((a) => a.key),
};

export const SHUFFLED_CLASSES: readonly ShuffledClass[] = ['potion', 'scroll', 'wand', 'ring'];

export function appearanceKeysFor(objectClass: ShuffledClass): readonly AppearanceKey[] {
  return APPEARANCE_KEYS[objectClass];
}

/**
 * Hands every potion, scroll, wand and ring type its look for one run.
 *
 * The original (hack.o_init.c, init_objects) walks each class's list of looks from the last
 * position down to the second, and swaps the look at that position with one at a random earlier
 * position (or itself). That is a Fisher-Yates shuffle of the looks, and the types then take
 * the looks in table order, with leftover looks spare. We do the same on our larger pool of looks:
 * shuffle the whole pool for the class, give the first look to the first type, and so on. Every
 * type gets a different look, and a fixed `rn2` stream gives the same assignment every time.
 */
export function shuffleAppearances(rn2: (n: number) => number): Record<string, AppearanceKey> {
  const assignment: Record<string, AppearanceKey> = {};
  for (const objectClass of SHUFFLED_CLASSES) {
    const looks = [...APPEARANCE_KEYS[objectClass]];
    for (let last = looks.length - 1; last > 0; last -= 1) {
      const swapWith = rn2(last + 1);
      [looks[last], looks[swapWith]] = [looks[swapWith]!, looks[last]!];
    }
    const types = OBJECTS.filter((object) => object.objectClass === objectClass);
    types.forEach((type, index) => {
      assignment[type.key] = looks[index]!;
    });
  }
  return assignment;
}
