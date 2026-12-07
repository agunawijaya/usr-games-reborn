/**
 * The two shows the studio can be dressed for. The Daytime Show (light) is a bright pastel set
 * under clean white spots; the Late Night Show (dark) is the same set after hours, deep blue, with
 * neon trim and haze in the beams. Each is designed on its own: the night is never the day
 * inverted. The host keeps the same face in both and changes jacket for the late slot.
 */

export interface StudioLook {
  readonly name: 'daytime' | 'late-night';
  readonly dark: boolean;
  readonly wall: { readonly top: string; readonly bottom: string; readonly glow: string };
  readonly burst: { readonly a: string; readonly b: string; readonly line: string };
  readonly arch: {
    readonly body: string;
    readonly light: string;
    readonly shade: string;
    readonly inner: string;
    readonly neon: string | null;
    readonly neonInner: string | null;
  };
  readonly bulb: { readonly on: string; readonly glow: string; readonly off: string };
  readonly tower: {
    readonly body: string;
    readonly slat: string;
    readonly slatGlow: string;
    readonly edge: string;
  };
  readonly truss: {
    readonly metal: string;
    readonly shade: string;
    readonly lamp: string;
    readonly lampFace: string;
  };
  readonly floor: {
    readonly top: string;
    readonly bottom: string;
    readonly disc: string;
    readonly discRing: string;
    readonly discLight: string;
    readonly skirting: string;
    readonly reflection: number;
  };
  readonly beam: {
    readonly colour: string;
    readonly alpha: number;
    readonly pool: number;
    readonly haze: number;
  };
  readonly desk: {
    readonly body: string;
    readonly bodyShade: string;
    readonly top: string;
    readonly topEdge: string;
    readonly strip: string;
    readonly screen: string;
    readonly screenEdge: string;
    readonly screenInk: string;
    readonly screenDim: string;
  };
  readonly board: {
    readonly face: string;
    readonly faceDeep: string;
    readonly ink: string;
    readonly inkSoft: string;
    readonly accent: string;
    readonly bezel: string;
    readonly bezelLight: string;
    readonly bezelShade: string;
    readonly edge: string;
    readonly tile: string;
    readonly tileInk: string;
    readonly tileSeam: string;
    readonly post: string;
    readonly postShade: string;
  };
  readonly host: {
    readonly suit: string;
    readonly suitShade: string;
    readonly suitLight: string;
    readonly lapel: string;
    readonly shirt: string;
    readonly shirtShade: string;
    readonly tie: string;
    readonly tieShade: string;
    readonly pocket: string;
    readonly casing: string;
    readonly casingShade: string;
    readonly casingLight: string;
    readonly screen: string;
    readonly phosphor: string;
    readonly phosphorGlow: string;
    readonly glove: string;
    readonly gloveShade: string;
    readonly outline: string;
    readonly rim: string | null;
  };
  readonly lectern: {
    readonly body: string;
    readonly shade: string;
    readonly top: string;
    readonly trim: string;
    readonly emblem: string;
  };
  readonly audience: {
    readonly back: string;
    readonly mid: string;
    readonly front: string;
    readonly rim: string | null;
  };
  readonly players: readonly string[];
  readonly logo: { readonly ink: string; readonly shadow: string; readonly glow: string | null };
}

export const DAYTIME: StudioLook = {
  name: 'daytime',
  dark: false,
  wall: { top: '#fde9dc', bottom: '#f8d2c3', glow: '#fff6ec' },
  burst: { a: '#fff1e6', b: '#fbdfd1', line: '#f6cdbb' },
  arch: {
    body: '#ff8a72',
    light: '#ffb8a6',
    shade: '#dc6450',
    inner: '#ffd9cc',
    neon: null,
    neonInner: null,
  },
  bulb: { on: '#fffbea', glow: 'rgba(255, 208, 102, 0.55)', off: '#f3c7a8' },
  tower: {
    body: '#c7ecdc',
    slat: '#eafaf3',
    slatGlow: 'rgba(130, 220, 190, 0.35)',
    edge: '#9fd8c2',
  },
  truss: { metal: '#d4d7e2', shade: '#9ca2b8', lamp: '#4a4f66', lampFace: '#fff8e2' },
  floor: {
    top: '#efe3f4',
    bottom: '#dccbe9',
    disc: '#cfbbf0',
    discRing: '#ad90e2',
    discLight: '#f3ecff',
    skirting: '#7ee3c2',
    reflection: 0.16,
  },
  beam: { colour: '255, 251, 235', alpha: 0.2, pool: 0.32, haze: 0 },
  desk: {
    body: '#2c3672',
    bodyShade: '#1d2453',
    top: '#fbf7ff',
    topEdge: '#d8cdea',
    strip: '#74f0c8',
    screen: '#13193e',
    screenEdge: '#4a5596',
    screenInk: '#fdfbff',
    screenDim: '#aab3e6',
  },
  board: {
    face: '#fffaf1',
    faceDeep: '#f6ecdc',
    ink: '#1c2252',
    inkSoft: '#4b4f78',
    accent: '#c2412b',
    bezel: '#ff8a72',
    bezelLight: '#ffc0b0',
    bezelShade: '#cf5a45',
    edge: '#b84f3c',
    tile: '#1f2759',
    tileInk: '#fff6dc',
    tileSeam: '#0e1436',
    post: '#d9dce8',
    postShade: '#a3a9bf',
  },
  host: {
    suit: '#3fae96',
    suitShade: '#2b8a76',
    suitLight: '#69c9b2',
    lapel: '#2f9580',
    shirt: '#ffffff',
    shirtShade: '#dfe3ee',
    tie: '#ff6a55',
    tieShade: '#d64a37',
    pocket: '#fff4d6',
    casing: '#f3ebd8',
    casingShade: '#d3c6a8',
    casingLight: '#fffaee',
    screen: '#0f2a22',
    phosphor: '#9dffc8',
    phosphorGlow: 'rgba(120, 255, 180, 0.65)',
    glove: '#ffffff',
    gloveShade: '#d9dcea',
    outline: '#2a2440',
    rim: null,
  },
  lectern: {
    body: '#2c3672',
    shade: '#1d2453',
    top: '#fbf7ff',
    trim: '#ffd36b',
    emblem: '#fff3d6',
  },
  audience: { back: '#cdbddd', mid: '#b4a0ca', front: '#9681b0', rim: null },
  players: ['#ff6a55', '#3a9df0', '#f2b134', '#3fbf8f'],
  logo: { ink: '#fffaf0', shadow: '#c2412b', glow: null },
};

export const LATE_NIGHT: StudioLook = {
  name: 'late-night',
  dark: true,
  wall: { top: '#070b2b', bottom: '#151a52', glow: '#2a2a7a' },
  burst: { a: '#0d1240', b: '#0a0e35', line: 'rgba(120, 110, 255, 0.22)' },
  arch: {
    body: '#171c50',
    light: '#262d72',
    shade: '#0c1035',
    inner: '#101544',
    neon: '#ff4fb4',
    neonInner: '#3fe6ff',
  },
  bulb: { on: '#fff0fb', glow: 'rgba(255, 90, 190, 0.6)', off: '#3a2a5e' },
  tower: {
    body: '#10154a',
    slat: '#57e9ff',
    slatGlow: 'rgba(60, 220, 255, 0.45)',
    edge: '#2a3290',
  },
  truss: { metal: '#3a4070', shade: '#1e2248', lamp: '#151831', lampFace: '#e9f4ff' },
  floor: {
    top: '#0b0f30',
    bottom: '#04061a',
    disc: '#141a52',
    discRing: '#3fe6ff',
    discLight: '#2c3590',
    skirting: '#ff4fb4',
    reflection: 0.3,
  },
  beam: { colour: '170, 200, 255', alpha: 0.16, pool: 0.24, haze: 0.13 },
  desk: {
    body: '#141a4a',
    bodyShade: '#0a0e30',
    top: '#232a68',
    topEdge: '#3fe6ff',
    strip: '#3fe6ff',
    screen: '#050822',
    screenEdge: '#ff4fb4',
    screenInk: '#f4f6ff',
    screenDim: '#8f9ad8',
  },
  board: {
    face: '#0e1443',
    faceDeep: '#090d33',
    ink: '#f6f3ff',
    inkSoft: '#b8bdf0',
    accent: '#5ff0ff',
    bezel: '#1b2160',
    bezelLight: '#2f3790',
    bezelShade: '#0b0f38',
    edge: '#ff4fb4',
    tile: '#050822',
    tileInk: '#ffe9f8',
    tileSeam: '#000214',
    post: '#2a3070',
    postShade: '#141842',
  },
  host: {
    suit: '#2d2f78',
    suitShade: '#1c1d55',
    suitLight: '#4446a4',
    lapel: '#5052b8',
    shirt: '#eceaf8',
    shirtShade: '#b9b6d6',
    tie: '#ff4fb4',
    tieShade: '#c02c86',
    pocket: '#3fe6ff',
    casing: '#efe6d2',
    casingShade: '#b6a98e',
    casingLight: '#fff8ea',
    screen: '#071a1c',
    phosphor: '#7ff7ff',
    phosphorGlow: 'rgba(80, 230, 255, 0.75)',
    glove: '#f6f4ff',
    gloveShade: '#bab6dc',
    outline: '#0a0a24',
    rim: 'rgba(255, 90, 190, 0.55)',
  },
  lectern: {
    body: '#141a4a',
    shade: '#0a0e30',
    top: '#232a68',
    trim: '#ff4fb4',
    emblem: '#3fe6ff',
  },
  audience: { back: '#141844', mid: '#0b0e30', front: '#04051a', rim: 'rgba(80, 220, 255, 0.55)' },
  players: ['#ff5fb8', '#45dfff', '#ffd25a', '#7dff9e'],
  logo: { ink: '#fff4fc', shadow: '#ff4fb4', glow: 'rgba(255, 79, 180, 0.8)' },
};

export function lookFor(dark: boolean): StudioLook {
  return dark ? LATE_NIGHT : DAYTIME;
}
