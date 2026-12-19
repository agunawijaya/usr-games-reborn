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
  /** The deep channel down the middle of the stream, darker than its shallows. */
  waterDeep: swatch(0x4f8ea8, 0x2b4c7e),
  /** Sun or moon caught on a ripple: almost white by day, cold silver at night. */
  glint: swatch(0xf7fcff, 0xdbe6ff),
  /** The wet earth of the gully the stream has cut. */
  bankMud: swatch(0x8c7558, 0x3d3f57),
  /** Trodden earth: the path to the door. */
  earth: swatch(0xcfae80, 0x6e6a86),
  earthDeep: swatch(0xb38f63, 0x5a5772),
  // Inside the well house.
  plaster: swatch(0xdcc8a4, 0xb89a78),
  plasterShade: swatch(0xc3ad88, 0x9a7d60),
  flagstone: swatch(0xbdb29c, 0x8a7262),
  flagstoneDeep: swatch(0xa49882, 0x725e52),
  shelf: swatch(0x8a6040, 0x6a4630),
  glass: swatch(0x7fb096, 0x6f9c86),
  cloth: swatch(0xe3cfa4, 0xcdb48a),
  string: swatch(0xa1573c, 0x8f4b34),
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

  // Below ground. Night cave paper is charcoal, not black: the dark comes from the light, so the
  // lamp's pool falls off into deep colour instead of into nothing.
  /** The arch nearest the reader, nearly a silhouette, so the room is seen through it. */
  archFrame: swatch(0x3f4248, 0x35313b),
  archNear: swatch(0x5a5d66, 0x3f3943),
  archMid: swatch(0x686c76, 0x48414b),
  archFar: swatch(0x787c86, 0x504851),
  archBack: swatch(0x858893, 0x574e56),
  /**
   * The Hall of the Mountain King: warm grey granite, palest at the back where the haze lifts it,
   * so the hall reads as stone in lamplight rather than as dusk.
   */
  kingFrame: swatch(0x6f665c, 0x4f443b),
  kingNear: swatch(0x857a6d, 0x5e5247),
  kingMid: swatch(0x978c7e, 0x6b5e52),
  kingFar: swatch(0xa89d8f, 0x76685b),
  kingBack: swatch(0xb6ab9c, 0x807162),
  umber: swatch(0x7c6551, 0x5e4a3c),
  umberDeep: swatch(0x645140, 0x4c3c32),
  caveRock: swatch(0x8b8173, 0x6c6056),
  caveRockDeep: swatch(0x6f665a, 0x574c45),
  dripstone: swatch(0xa59c8d, 0x7c7064),
  caveFloor: swatch(0x6e6a6c, 0x3d3941),
  // Region papers: each region of the cave tints its rock its own way.
  /** The bird chamber's "frozen rivers of orange stone". */
  orangeStone: swatch(0xc07a46, 0x8a5536),
  orangeStoneDeep: swatch(0x9c5c32, 0x6e4129),
  /** The mazes: one grey-violet stone, the same in every passage on purpose. */
  mazeStone: swatch(0x77707e, 0x433d4a),
  mazeStoneDeep: swatch(0x655e6c, 0x38323f),
  /** Low wet passages: warm umber and clay. */
  clay: swatch(0x8a6a50, 0x4e3c30),
  clayDeep: swatch(0x6e5340, 0x3f3027),
  /** Mist country: cooler, paler slate. */
  coolSlate: swatch(0x7d8592, 0x434957),
  coolSlateDeep: swatch(0x6a717e, 0x383e4b),
  /** The cut-card core of cave board, seen on every edge. */
  caveCore: swatch(0xb7ad9c, 0x6d6156),
  /** The bottomless dark at the foot of a fissure or chasm. */
  abyss: swatch(0x2b2a2e, 0x0f0e12),
  /** Tissue paper for mist: pale and see-through. */
  mist: swatch(0xf2efe8, 0xd9dbe6),
  // The troll's bridge.
  plank: swatch(0x8e6c48, 0x6e5238),
  plankDark: swatch(0x6f5235, 0x523c2a),
  rope: swatch(0xcbb68c, 0xa8936c),
  signBoard: swatch(0xd9c49c, 0xb39d76),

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

  // The pirate.
  pirateCoat: swatch(0x6b2f3c, 0x5e2a36),
  pirateCoatShade: swatch(0x51222d, 0x461f29),
  pirateHat: swatch(0x2f2a2e, 0x2a2529),
  stripeLight: swatch(0xf0e6d2, 0xd9cdb6),
  stripeRed: swatch(0xb5412f, 0xa33a2b),
  sash: swatch(0xd5a23c, 0xc59336),
  pirateBeard: swatch(0x2c2522, 0x251f1c),
  trouser: swatch(0x4a5163, 0x404657),
  tooth: swatch(0xf7f1df, 0xeae2cc),

  // The bird.
  birdBody: swatch(0xf0bf3e, 0xe5b23a),
  birdWing: swatch(0xb8662c, 0xa65b28),
  birdBreast: swatch(0xf7dc84, 0xeccf78),
  beak: swatch(0xe58c35, 0xd98232),

  // The dragon and its rug.
  dragonA: swatch(0x4d8a52, 0x447b49),
  dragonB: swatch(0x3a6b40, 0x335e38),
  dragonBelly: swatch(0xd9c97c, 0xc8b86f),
  wing: swatch(0x77a865, 0x6a9659),
  horn: swatch(0xece2c6, 0xd8ccae),
  dragonEye: swatch(0xf2c94a, 0xf2c94a),
  rugRed: swatch(0x9e3a2f, 0x8d342b),
  rugBlue: swatch(0x2e4d7c, 0x2a4570),
  rugGold: swatch(0xd6a64c, 0xc79945),
  rugCream: swatch(0xeee0c0, 0xd8caa8),

  // The troll.
  trollSkin: swatch(0x8c9a6a, 0x7a885c),
  trollShade: swatch(0x6f7d52, 0x606c48),
  trollHair: swatch(0x55613a, 0x4a5533),
  trollCloth: swatch(0x7c6248, 0x6c563f),
  trollPatch: swatch(0x9c8a5c, 0x8a7a52),
  nail: swatch(0xe2d6b6, 0xcfc3a3),

  // The bear.
  fur: swatch(0x6f5038, 0x634731),
  furLight: swatch(0x9a7552, 0x8a6849),
  furDeep: swatch(0x4f3726, 0x463021),
  muzzle: swatch(0xcaa983, 0xb89a77),

  // Treasure: foils, gems and finery.
  gold: swatch(0xdcaa42, 0xd29f3e),
  goldShade: swatch(0xb07f2a, 0xa57627),
  silver: swatch(0xc9ced4, 0xbcc2c9),
  silverShade: swatch(0x979ea8, 0x8b929c),
  platinum: swatch(0xe6e7e4, 0xdadbd8),
  platinumShade: swatch(0xb9bbb8, 0xadafac),
  /**
   * The pyramid's polished faces. Painted noticeably blue, because under the warm lamp a neutral
   * grey reads as cream; with the lamp's warmth on it, this reads as cool, neutral metal.
   */
  platinumLit: swatch(0x8fa2c2, 0x8496ba),
  platinumDeep: swatch(0x4a5878, 0x43506e),
  platinumSheen: swatch(0xc8d6f2, 0xbccbe8),
  diamond: swatch(0xe4f4fb, 0xd6ecf6),
  emerald: swatch(0x2f9e5e, 0x2a9055),
  emeraldLight: swatch(0x7fd6a0, 0x72c792),
  ruby: swatch(0xc2303f, 0xb02c39),
  sapphire: swatch(0x2f57b8, 0x2b4fa8),
  pearl: swatch(0xf4efe4, 0xe8e2d6),
  porcelain: swatch(0xf5f2ea, 0xe9e5dc),
  cobalt: swatch(0x2c4d9a, 0x284690),
  velvet: swatch(0x5b2b55, 0x51274c),
  velvetShade: swatch(0x3f1c3b, 0x381934),
  straw: swatch(0xc9a565, 0xb8965b),
  spice: swatch(0xb9542a, 0xa94b26),
  saffron: swatch(0xe09a2c, 0xd28f29),
  sack: swatch(0xcdb587, 0xbaa37a),

  // The food on the well-house table, and the things of the debris room.
  bread: swatch(0xc98a43, 0xb47a3c),
  breadScore: swatch(0xf0cf8e, 0xdcb879),
  apple: swatch(0xc23b2a, 0xae3527),
  appleShine: swatch(0xe9735c, 0xd66852),
  pear: swatch(0xc4b84c, 0xae9f44),
  fruitLeaf: swatch(0x5f8c3e, 0x527a36),
  bowl: swatch(0x8c5a32, 0x74492a),
  bowlRim: swatch(0xb27a45, 0x96653a),
  oil: swatch(0xc99a2e, 0xb88a2a),
  wicker: swatch(0xc49a5c, 0xa98450),
  wickerDeep: swatch(0x8e6a3a, 0x74572f),
  rod: swatch(0x2a2a30, 0x34343c),
  rust: swatch(0xa5532c, 0x94492a),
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
    // Not black: a deep bruise of umber and indigo, so the lamp's pool falls off into colour.
    dark: { background: 0x15131a, fog: 0x1d1b23 },
  },
};
