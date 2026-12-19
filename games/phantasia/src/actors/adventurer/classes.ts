import type { Proportions } from '../rig/skeleton';

export const CLASS_IDS = ['mage', 'fighter', 'elf', 'dwarf', 'halfling', 'wildcard'] as const;
export type ClassId = (typeof CLASS_IDS)[number];

export type Garment = 'tunic' | 'robe' | 'jerkin' | 'vest';
export type Sleeves = 'fitted' | 'bell' | 'rolled';
export type Footwear = 'boots' | 'soft-boots' | 'heavy-boots' | 'bare';
export type Headgear = 'none' | 'helm' | 'hat';
export type Shoulders = 'none' | 'pauldrons' | 'one-pauldron';
export type HoodStyle = 'down' | 'up' | 'none';
export type GearId =
  | 'sword'
  | 'round-shield'
  | 'staff'
  | 'book'
  | 'bow'
  | 'quiver'
  | 'axe'
  | 'backpack'
  | 'sling'
  | 'spear'
  | 'satchel';

export interface CloakDesign {
  /** Hem height above the ground. */
  hem: number;
  /** How far the hem flares out from the body. */
  flare: number;
  /** How much the cloth moves in wind and stride: an elf's light cloak floats. */
  lightness: number;
  hood: HoodStyle;
  /** Squares of mismatched cloth, stitched together. */
  patchwork: boolean;
}

export interface ClassDesign {
  id: ClassId;
  /** Shown in the class picker. */
  name: string;
  proportions: Proportions;
  garment: Garment;
  /** Where the garment's skirt ends, as a height above the ground. */
  skirtHem: number;
  sleeves: Sleeves;
  feet: Footwear;
  headgear: Headgear;
  shoulders: Shoulders;
  beard: boolean;
  /** Pointed ears. */
  pointedEars: boolean;
  cloak: CloakDesign;
  /** What the hero carries; the first item is the one in the main hand during a fight. */
  gear: GearId[];
  /** How the class fights, which picks its strike animation. */
  fightStyle: 'blade' | 'staff' | 'bow' | 'axe' | 'sling' | 'spear';
  /** Build beyond the measurements: a barrel chest, a round belly, from 0 to 1. */
  physique: { chest: number; belly: number };
}

/**
 * The six classes. Each differs in outline, not only in colour: the fighter's shoulders and round
 * shield, the mage's floor-length robe and tall staff, the elf's height and bow, the dwarf's width,
 * helm and beard, the halfling's size and backpack, the wildcard's hat and odd pauldron.
 */
export const CLASS_DESIGNS: Record<ClassId, ClassDesign> = {
  fighter: {
    id: 'fighter',
    name: 'Fighter',
    proportions: {
      height: 1.8,
      legShare: 0.5,
      shoulderWidth: 0.45,
      hipWidth: 0.21,
      headSize: 0.128,
      girth: 1.18,
      armShare: 0.335,
      cloakHem: 0.5,
    },
    garment: 'tunic',
    skirtHem: 0.62,
    sleeves: 'fitted',
    feet: 'boots',
    headgear: 'none',
    shoulders: 'pauldrons',
    beard: false,
    pointedEars: false,
    cloak: { hem: 0.5, flare: 0.13, lightness: 0.8, hood: 'down', patchwork: false },
    gear: ['sword', 'round-shield'],
    fightStyle: 'blade',
    physique: { chest: 0.8, belly: 0 },
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    proportions: {
      height: 1.78,
      legShare: 0.51,
      shoulderWidth: 0.38,
      hipWidth: 0.19,
      headSize: 0.126,
      girth: 1.0,
      armShare: 0.335,
      cloakHem: 0.12,
    },
    garment: 'robe',
    skirtHem: 0.04,
    sleeves: 'bell',
    feet: 'soft-boots',
    headgear: 'none',
    shoulders: 'none',
    beard: false,
    pointedEars: false,
    cloak: { hem: 0.12, flare: 0.16, lightness: 0.9, hood: 'up', patchwork: false },
    gear: ['staff', 'book'],
    fightStyle: 'staff',
    physique: { chest: 0.25, belly: 0.15 },
  },
  elf: {
    id: 'elf',
    name: 'Elf',
    proportions: {
      height: 1.97,
      legShare: 0.54,
      shoulderWidth: 0.38,
      hipWidth: 0.18,
      headSize: 0.12,
      girth: 0.9,
      armShare: 0.345,
      cloakHem: 0.22,
    },
    garment: 'jerkin',
    skirtHem: 0.86,
    sleeves: 'fitted',
    feet: 'soft-boots',
    headgear: 'none',
    shoulders: 'none',
    beard: false,
    pointedEars: true,
    cloak: { hem: 0.22, flare: 0.17, lightness: 1.35, hood: 'down', patchwork: false },
    gear: ['bow', 'quiver'],
    fightStyle: 'bow',
    physique: { chest: 0.15, belly: 0 },
  },
  dwarf: {
    id: 'dwarf',
    name: 'Dwarf',
    proportions: {
      height: 1.36,
      legShare: 0.39,
      shoulderWidth: 0.52,
      hipWidth: 0.26,
      headSize: 0.13,
      girth: 1.55,
      armShare: 0.36,
      cloakHem: 0.34,
    },
    garment: 'tunic',
    skirtHem: 0.36,
    sleeves: 'rolled',
    feet: 'heavy-boots',
    headgear: 'helm',
    shoulders: 'none',
    beard: true,
    pointedEars: false,
    cloak: { hem: 0.34, flare: 0.14, lightness: 0.6, hood: 'none', patchwork: false },
    gear: ['axe'],
    fightStyle: 'axe',
    physique: { chest: 1, belly: 0.7 },
  },
  halfling: {
    id: 'halfling',
    name: 'Halfling',
    proportions: {
      height: 1.12,
      legShare: 0.42,
      shoulderWidth: 0.3,
      hipWidth: 0.19,
      headSize: 0.118,
      girth: 1.15,
      armShare: 0.33,
      cloakHem: 0.4,
    },
    garment: 'vest',
    skirtHem: 0.5,
    sleeves: 'rolled',
    feet: 'bare',
    headgear: 'none',
    shoulders: 'none',
    beard: false,
    pointedEars: false,
    cloak: { hem: 0.4, flare: 0.1, lightness: 0.9, hood: 'down', patchwork: false },
    gear: ['sling', 'backpack'],
    fightStyle: 'sling',
    physique: { chest: 0.3, belly: 1 },
  },
  wildcard: {
    id: 'wildcard',
    name: 'Wildcard',
    proportions: {
      height: 1.74,
      legShare: 0.505,
      shoulderWidth: 0.41,
      hipWidth: 0.2,
      headSize: 0.126,
      girth: 1.06,
      armShare: 0.335,
      cloakHem: 0.36,
    },
    garment: 'jerkin',
    skirtHem: 0.78,
    sleeves: 'rolled',
    feet: 'boots',
    headgear: 'hat',
    shoulders: 'one-pauldron',
    beard: false,
    pointedEars: false,
    cloak: { hem: 0.36, flare: 0.15, lightness: 1, hood: 'none', patchwork: true },
    gear: ['spear', 'satchel'],
    fightStyle: 'spear',
    physique: { chest: 0.4, belly: 0.1 },
  },
};
