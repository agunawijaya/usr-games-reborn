import type { ClassId } from './classes';

export type FaceShape = 'oval' | 'round' | 'square' | 'heart';
export type HairStyle = 'short' | 'long' | 'tied' | 'curly' | 'braids' | 'shaved';
/** A rival's small personal sign, so two rivals of one class never read as twins. */
export type PersonalMark = 'none' | 'feather' | 'banner' | 'scar' | 'sash';

/**
 * How one adventurer looks. Colours are stored as numbers so a look saves as plain JSON. The
 * cloak, skin, face and hair are the player's to choose; the garment colours come with the class.
 */
export interface AdventurerLook {
  classId: ClassId;
  cloak: number;
  lining: number;
  trim: number;
  skin: number;
  hair: number;
  hairStyle: HairStyle;
  face: FaceShape;
  garment: number;
  leather: number;
  metal: number;
  mark: PersonalMark;
  seed: string;
}

/** The curated cloak palette: each colour comes with a lining and a hem trim made for it. */
export const CLOAK_COLOURS: { name: string; cloak: number; lining: number; trim: number }[] = [
  { name: 'Kingfisher', cloak: 0x1f6f6d, lining: 0x7a5a2e, trim: 0xd8b968 },
  { name: 'Rowan', cloak: 0x9c2f28, lining: 0x3b2a3e, trim: 0xd9ad62 },
  { name: 'Saffron', cloak: 0xc48a2c, lining: 0x5c2f2a, trim: 0x6e3b22 },
  { name: 'Moss', cloak: 0x587434, lining: 0x7a6440, trim: 0xd2bd8a },
  { name: 'Woad', cloak: 0x334e8a, lining: 0x6e5630, trim: 0xd8c592 },
  { name: 'Heather', cloak: 0x744c80, lining: 0x8a6a3a, trim: 0xcfae62 },
  { name: 'Slate', cloak: 0x52626e, lining: 0x7a2a24, trim: 0xc3c7cb },
  { name: 'Bracken', cloak: 0x86562c, lining: 0x2c5446, trim: 0xd9b874 },
];

export const SKIN_TONES: { name: string; value: number }[] = [
  { name: 'Birch', value: 0xeccdb6 },
  { name: 'Sand', value: 0xdcb394 },
  { name: 'Honey', value: 0xc2916c },
  { name: 'Chestnut', value: 0x9c6c4e },
  { name: 'Walnut', value: 0x75503a },
  { name: 'Umber', value: 0x54382a },
];

export const HAIR_COLOURS: { name: string; value: number }[] = [
  { name: 'Raven', value: 0x1d1714 },
  { name: 'Bark', value: 0x4a2f1f },
  { name: 'Copper', value: 0x9a4a22 },
  { name: 'Straw', value: 0xc9a25a },
  { name: 'Ash', value: 0x8c8682 },
  { name: 'Frost', value: 0xe6e1d6 },
];

export const FACE_SHAPES: FaceShape[] = ['oval', 'round', 'square', 'heart'];
export const HAIR_STYLES: HairStyle[] = ['short', 'long', 'tied', 'curly', 'braids', 'shaved'];

/** Garment colours per class: what the class wears under the cloak. */
const CLASS_CLOTHES: Record<ClassId, { garment: number; leather: number; metal: number }> = {
  fighter: { garment: 0x6f6a5c, leather: 0x6b4428, metal: 0xb7bcc2 },
  mage: { garment: 0x3d3f6e, leather: 0x5a3a26, metal: 0xc9a85c },
  elf: { garment: 0x52683f, leather: 0x7a5a36, metal: 0xd6d2c4 },
  dwarf: { garment: 0x7a3a2a, leather: 0x56351f, metal: 0xa6a093 },
  halfling: { garment: 0xb58b4c, leather: 0x6e4a2c, metal: 0xa98b5c },
  wildcard: { garment: 0x8a7a4a, leather: 0x8a6440, metal: 0xa4a7a8 },
};

/** A ready look for a class; the customiser and the rivals start from these. */
export function defaultLook(
  classId: ClassId,
  overrides: Partial<AdventurerLook> = {},
): AdventurerLook {
  const cloak = CLOAK_COLOURS[0]!;
  return {
    classId,
    cloak: cloak.cloak,
    lining: cloak.lining,
    trim: cloak.trim,
    skin: SKIN_TONES[1]!.value,
    hair: HAIR_COLOURS[1]!.value,
    hairStyle: 'short',
    face: 'oval',
    ...CLASS_CLOTHES[classId],
    mark: 'none',
    seed: classId,
    ...overrides,
  };
}

/** Picks a named cloak colour with its lining and trim. */
export function cloakColours(name: string): Pick<AdventurerLook, 'cloak' | 'lining' | 'trim'> {
  const found = CLOAK_COLOURS.find((entry) => entry.name === name) ?? CLOAK_COLOURS[0]!;
  return { cloak: found.cloak, lining: found.lining, trim: found.trim };
}

const MARKS: PersonalMark[] = ['none', 'feather', 'banner', 'scar', 'sash'];

/**
 * A look as the engine stores it (plain strings, for the save) made ready for the figure: any
 * value the figure does not know falls back to a plain one rather than breaking the sculpt.
 */
export function lookFromData(data: {
  hairStyle: string;
  face: string;
  mark: string;
} & Omit<AdventurerLook, 'hairStyle' | 'face' | 'mark'>): AdventurerLook {
  return {
    ...data,
    hairStyle: HAIR_STYLES.includes(data.hairStyle as HairStyle) ? (data.hairStyle as HairStyle) : 'short',
    face: FACE_SHAPES.includes(data.face as FaceShape) ? (data.face as FaceShape) : 'oval',
    mark: MARKS.includes(data.mark as PersonalMark) ? (data.mark as PersonalMark) : 'none',
  };
}
