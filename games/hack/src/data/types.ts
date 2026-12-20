/** Role ids of Deepwick, mapped from the original's six characters. */
export type RoleId = 'tourist' | 'caver' | 'brawler' | 'knight' | 'hunter' | 'mage';

/**
 * The original's object letters, as our class names. `ball`, `chain` and `strange` exist because
 * the source gives the heavy ball, the chain and the placeholder entry letters of their own.
 * `gold` has no table entry in the source (gold is a separate pile type) and is here for the engine.
 */
export type ObjectClass =
  | 'weapon'
  | 'armour'
  | 'potion'
  | 'scroll'
  | 'wand'
  | 'ring'
  | 'food'
  | 'tool'
  | 'gem'
  | 'amulet'
  | 'gold'
  | 'rock'
  | 'ball'
  | 'chain'
  | 'strange';

/** Objects that look different per run until identified. */
export type ShuffledClass = 'potion' | 'scroll' | 'wand' | 'ring';

/** How a wand is aimed: nothing, at one monster, or as a ray. */
export type WandAim = 'nodir' | 'immediate' | 'ray';

export interface MonsterData {
  /** The original name. An identifier only; display names live in names.ts. */
  key: string;
  symbol: string;
  level: number;
  /** The original's `mmove`: movement points per turn (12 is the hero's pace). */
  speed: number;
  /** Lower is better; 10 is unarmoured. */
  armourClass: number;
  /** The attack is `damageDice` d `damageSides`; 0 dice means no damage attack. */
  damageDice: number;
  damageSides: number;
  /** False for the NOWORM alternative that the default build does not use. */
  inDefaultBuild: boolean;
  /** Table the entry lives in: the ordinary monster list or one of the special `pm_` records. */
  table: 'mons' | 'special';
}

export interface ObjectData {
  /** `<class>:<original name>`, unique because class names collide (wand and scroll of light). */
  key: string;
  /** The original name, an identifier only. */
  originalName: string;
  objectClass: ObjectClass;
  /** The original's object letter. */
  symbol: string;
  /**
   * Chance in a hundred, within the class, that a random object of the class is this one. Where the
   * source leaves a class at zero, the loader derives an even-ish split; `probabilityDerived` says so.
   */
  probability: number;
  probabilityDerived: boolean;
  /** Turns spent using or wearing it. */
  delay: number;
  weight: number;
  /** True when the object has an unidentified look (shuffled for potions, scrolls, wands, rings). */
  hasAppearance: boolean;
  /** True when the player knows what it is from the start. */
  knownAtStart: boolean;
  /** Identical objects stack. */
  merges: boolean;
  nutrition?: number;
  /** Armour only: the original's armour class value; the bonus worn is 10 minus this. */
  armourClass?: number;
  /** Armour only: the "can" field, how much it helps against special attacks. */
  magicCancellation?: number;
  /** Damage dice sides against small and large monsters (weapons and the pick-axe). */
  damageSmall?: number;
  damageLarge?: number;
  wandAim?: WandAim;
  /** Rings only: true when a +n bonus matters. */
  ringHasBonus?: boolean;
  /** Gems only: score value when leaving the dungeon. */
  gemValue?: number;
}

/** How many of a kit item the hero starts with. */
export type QuantityRule =
  | { kind: 'fixed'; count: number }
  /** `base + rnd(sides)` */
  | { kind: 'base-plus-roll'; base: number; sides: number }
  /** `base + rnd(sides) * rnd(sides)` */
  | { kind: 'base-plus-roll-product'; base: number; sides: number }
  /** `count`, then one time in `oneIn` shifted by -1, 0 or +1. */
  | { kind: 'fixed-with-wobble'; count: number; oneIn: number };

export interface KitItem {
  /** A specific object, or null for a random object of `objectClass`. */
  objectKey: string | null;
  objectClass: ObjectClass;
  /** A fixed enchantment, or 'random' where the source leaves it undefined. */
  enchantment: number | 'random';
  quantity: QuantityRule;
  /** Whether the hero knows what it is. */
  identified: boolean;
}

export interface BonusKit {
  /** The extra kit is given with probability 1 in `oneIn`. */
  oneIn: number;
  items: KitItem[];
}

export interface RoleKit {
  roleId: RoleId;
  /** The original role it comes from. */
  originalRole: string;
  hitPoints: number;
  strength: number;
  /** Starting gold is `rnd(startingGoldSides)`; 0 means none. */
  startingGoldSides: number;
  /** Intrinsics granted at the start. */
  intrinsics: string[];
  items: KitItem[];
  bonusKit?: BonusKit;
}

/** One in 20 heroes gets a strength shift of `rn2(7) - 2`; carrying capacity may raise strength more. */
export interface GlobalKitRules {
  strengthShiftOneIn: number;
  strengthShiftSides: number;
  strengthShiftOffset: number;
  /** A starting wand of wishing is replaced by this one. */
  wishingReplacement: string;
}
