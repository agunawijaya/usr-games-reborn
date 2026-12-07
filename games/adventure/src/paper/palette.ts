/**
 * Every paper colour in the book, once for the sunlit desk (light) and once for the night read by
 * lamplight (dark). The two columns are designed separately: the dark one is dusk paper, not the
 * light one inverted, and cave paper stays mid-tone in light so it reads under a modest lamp.
 */
export type Appearance = 'light' | 'dark';

export interface Swatch {
  light: number;
  dark: number;
}

const swatch = (light: number, dark: number): Swatch => ({ light, dark });

export const PAPER = {
  // The sheets the rooms fold out of.
  surfaceSheet: swatch(0xf2e8d5, 0x46506e),
  caveSheet: swatch(0x5d6472, 0x1d2027),
  /** The leaf that turns over going down: lighter than the night sheet so the turn reads in the dark. */
  leaf: swatch(0xf2e8d5, 0x7a84ab),

  // Above ground.
  brick: swatch(0xb4533d, 0x7a4a58),
  brickShade: swatch(0x93412f, 0x5e3a4a),
  roof: swatch(0x5f4638, 0x2f2c44),
  door: swatch(0x7b5435, 0x4a3846),
  windowPane: swatch(0xf3e3b4, 0xffc96e),
  frame: swatch(0xefe6d2, 0x8d8aa6),
  chimneySmoke: swatch(0xf7f3ea, 0x8f98b8),
  road: swatch(0xdcc6a0, 0x66708f),
  roadEdge: swatch(0xc3aa7f, 0x535c7a),
  stream: swatch(0x76abc0, 0x3a5d8c),
  streamLight: swatch(0xb5d7e0, 0x6d8fbf),
  grass: swatch(0xc9d3a3, 0x4b5b77),
  grassDeep: swatch(0xb2c08b, 0x3f4e69),
  leafA: swatch(0x8fae7e, 0x3d5a70),
  leafB: swatch(0x6c9366, 0x304b62),
  leafC: swatch(0xaac28f, 0x4e6b80),
  trunk: swatch(0x86664a, 0x3b3a52),
  sky: swatch(0xb4d3e2, 0x2b3863),
  skyLow: swatch(0xf4e1c4, 0x4a4a78),
  cloud: swatch(0xfdfaf2, 0x56608c),
  cloudShade: swatch(0xdfe7ea, 0x47507a),
  moon: swatch(0xfbf6ea, 0xf3e6bd),
  star: swatch(0xfbf6ea, 0xf7eecb),
  stoneOut: swatch(0xbab3a2, 0x5f6680),
  stoneOutDeep: swatch(0x9f9784, 0x4c5270),
  pebble: swatch(0xd8cfbb, 0x737a96),
  steel: swatch(0x7c858d, 0x5b6276),
  steelLight: swatch(0xb8c0c6, 0x8f97ad),
  brass: swatch(0xc49a45, 0xb38a43),

  // Below ground.
  /** The arch nearest the reader, nearly a silhouette, so the room is seen through it. */
  archFrame: swatch(0x3f4248, 0x121317),
  archNear: swatch(0x5a5d66, 0x1b1d23),
  archMid: swatch(0x686c76, 0x24272f),
  archFar: swatch(0x787c86, 0x2d313a),
  archBack: swatch(0x858893, 0x343943),
  umber: swatch(0x7c6551, 0x3c3129),
  umberDeep: swatch(0x645140, 0x2e2620),
  caveRock: swatch(0x8b8173, 0x48423c),
  caveRockDeep: swatch(0x6f665a, 0x37322d),
  dripstone: swatch(0xa59c8d, 0x5a554e),
  caveFloor: swatch(0x666d79, 0x2a2d33),

  // The dwarf.
  hood: swatch(0x9a3f30, 0x8a382c),
  hoodLining: swatch(0x6e2b21, 0x5e241c),
  beard: swatch(0xece5d7, 0xd9d0bf),
  beardShade: swatch(0xcfc5b2, 0xb8ae9a),
  skin: swatch(0xe2b48e, 0xd2a47f),
  tunic: swatch(0x56704b, 0x4b6342),
  belt: swatch(0x3e2c21, 0x34251c),
  boot: swatch(0x3b2b22, 0x30231c),
  ink: swatch(0x2a211d, 0x1d1714),

  // The axe.
  haft: swatch(0xa06f45, 0x93653f),
  blade: swatch(0xa9b2ba, 0x9aa3ac),
  bladeEdge: swatch(0xe9eef1, 0xdfe6ea),

  // The snake.
  snakeA: swatch(0x5e9049, 0x527f3f),
  snakeB: swatch(0x497a39, 0x3f6b31),
  snakeBelly: swatch(0xcbc56c, 0xb5b05e),
  snakeEye: swatch(0xf0d24a, 0xf0d24a),
  tongue: swatch(0xc23a2b, 0xb3342a),

  // Bits of paper torn off by the axe.
  confetti: swatch(0x9aa3b1, 0x4a505c),
} as const satisfies Record<string, Swatch>;

export type PaperColour = keyof typeof PAPER;

/** Where the camera is: the colour of the air and the fog depend on it. */
export type PageKind = 'surface' | 'cave';

/** The colour behind the book and the fog that softens distant paper. */
export const AIR: Record<PageKind, Record<Appearance, { background: number; fog: number }>> = {
  surface: {
    light: { background: 0xeadfc8, fog: 0xeadfc8 },
    dark: { background: 0x232a45, fog: 0x2a3150 },
  },
  cave: {
    light: { background: 0x3d3b3a, fog: 0x45413d },
    dark: { background: 0x0c0d10, fog: 0x0c0d10 },
  },
};
