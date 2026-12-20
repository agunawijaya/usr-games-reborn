/**
 * Who the player is: one of six roles, each with a look the player chooses. The palettes are
 * curated so every combination still reads in the lantern's warm light and in cold daylight.
 */
export type RoleId = 'tourist' | 'caver' | 'brawler' | 'knight' | 'hunter' | 'mage';
export type BodyType = 'slim' | 'sturdy';
export type HairStyle = 'short' | 'bob' | 'ponytail' | 'curly' | 'braids';

export interface HeroLook {
  role: RoleId;
  body: BodyType;
  skin: number;
  hair: HairStyle;
  hairColour: number;
  coat: number;
  eyes: number;
}

export const ROLES: readonly { id: RoleId; name: string; original: string }[] = [
  { id: 'tourist', name: 'Tourist', original: 'Tourist' },
  { id: 'caver', name: 'Caver', original: 'Speleologist' },
  { id: 'brawler', name: 'Brawler', original: 'Fighter' },
  { id: 'knight', name: 'Knight', original: 'Knight' },
  { id: 'hunter', name: 'Hunter', original: 'Cave-man / Cave-woman' },
  { id: 'mage', name: 'Mage', original: 'Wizard' },
];

export const SKIN_TONES = [0xf2d2b6, 0xe6b28c, 0xc98e66, 0xa5704c, 0x7b4f34, 0x553624] as const;
export const HAIR_COLOURS = [0x1c1512, 0x3a2416, 0x6e3519, 0xb98a4a, 0x8c8c86, 0x24324a] as const;
export const COAT_COLOURS = [
  0x4b5d3a, // moss
  0x8a4a2a, // rust
  0x30405f, // ink blue
  0xa57a30, // ochre
  0x5c3653, // plum
  0x2e605e, // teal
  0x8c2f2b, // brick red
  0xc8bb98, // canvas
] as const;
export const EYE_COLOURS = [0x4a2e1a, 0x2e4a5a, 0x3f5a2e, 0x6a4a22] as const;

/** Each role's default look, chosen so the line-up reads as six different people at a glance. */
export const DEFAULT_LOOKS: Record<RoleId, HeroLook> = {
  tourist: {
    role: 'tourist',
    body: 'slim',
    skin: SKIN_TONES[1],
    hair: 'bob',
    hairColour: HAIR_COLOURS[3],
    coat: 0x2e7f86,
    eyes: EYE_COLOURS[1],
  },
  caver: {
    role: 'caver',
    body: 'slim',
    skin: SKIN_TONES[2],
    hair: 'short',
    hairColour: HAIR_COLOURS[0],
    coat: COAT_COLOURS[0],
    eyes: EYE_COLOURS[0],
  },
  brawler: {
    role: 'brawler',
    body: 'sturdy',
    skin: SKIN_TONES[4],
    hair: 'curly',
    hairColour: HAIR_COLOURS[0],
    coat: COAT_COLOURS[6],
    eyes: EYE_COLOURS[0],
  },
  knight: {
    role: 'knight',
    body: 'sturdy',
    skin: SKIN_TONES[0],
    hair: 'braids',
    hairColour: HAIR_COLOURS[2],
    coat: COAT_COLOURS[2],
    eyes: EYE_COLOURS[2],
  },
  hunter: {
    role: 'hunter',
    body: 'slim',
    skin: SKIN_TONES[3],
    hair: 'short',
    hairColour: HAIR_COLOURS[1],
    coat: COAT_COLOURS[1],
    eyes: EYE_COLOURS[3],
  },
  mage: {
    role: 'mage',
    body: 'slim',
    skin: SKIN_TONES[5],
    hair: 'short',
    hairColour: HAIR_COLOURS[4],
    coat: COAT_COLOURS[4],
    eyes: EYE_COLOURS[0],
  },
};

/** A short stable id for a look, kept on tombstones so the Journal can redraw the hero. */
export function lookIdOf(look: HeroLook): string {
  return [
    look.role,
    look.body,
    look.skin.toString(36),
    look.hair,
    look.hairColour.toString(36),
    look.coat.toString(36),
    look.eyes.toString(36),
  ].join('.');
}

/** The look a tombstone kept, or null for an id from before looks were kept. */
export function lookFromId(id: string): HeroLook | null {
  const [role, body, skin, hair, hairColour, coat, eyes] = id.split('.');
  if (!role || !ROLES.some((r) => r.id === role) || eyes === undefined) return null;
  const n = (v: string | undefined) => parseInt(v ?? '0', 36);
  return {
    role: role as RoleId,
    body: body === 'sturdy' ? 'sturdy' : 'slim',
    skin: n(skin),
    hair: (hair ?? 'short') as HairStyle,
    hairColour: n(hairColour),
    coat: n(coat),
    eyes: n(eyes),
  };
}
