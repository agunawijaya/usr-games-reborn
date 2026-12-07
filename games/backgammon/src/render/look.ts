/**
 * The two rooms. **Café Table** is a sunny board-game café: a pale terrazzo table in window
 * light, the shadow of the window bars and a potted plant across it, an inlaid board of oak
 * with cherry and holly points, glazed ceramic checkers with soft speckles. **Lamplit Study**
 * is the same board at night on a walnut desk under one brass lamp: a warm pool of light that
 * falls away to dark corners, walnut and wenge with maple points, brass hinges, checkers of
 * polished marble and onyx that catch the lamp. Each is designed on its own; neither is the
 * other inverted. Every colour the scene uses is named here.
 */

export type LookId = 'cafe' | 'study';

export interface CheckerLook {
  /** Glaze or stone: the face from its lit edge to its shaded edge. */
  face: readonly [string, string, string];
  /** The rim seen around the face, and its shadowed underside. */
  rim: string;
  rimDeep: string;
  /** Speckles (ceramic) or veins (stone). */
  fleck: string;
  fleckAlpha: number;
  /** The ownership mark: a ring on the player's checkers, none on the rival's. */
  ring: string | null;
  ringDeep: string | null;
  /** The glint of the light on the glaze or polish. */
  shine: string;
}

export interface DieLook {
  body: string;
  bodyDeep: string;
  edge: string;
  pip: string;
  pipDeep: string;
}

export interface Look {
  readonly id: LookId;
  readonly dark: boolean;

  /** The table under the board. */
  table: {
    base: string;
    baseDeep: string;
    /** Terrazzo chips (café) or the desk's grain lines (study). */
    chips: readonly string[];
    grain: string;
  };
  /** Light over the table: where it is brightest (0–1 of the screen), its colour, its reach. */
  light: { x: number; y: number; colour: string; reach: number };
  /** The dark at the edges of the room. */
  vignette: string;
  /** Shadows cast on the table and the board (window bars and leaves, or the lamp's falloff). */
  shade: string;
  castShadow: { dx: number; dy: number; blur: number; alpha: number };

  board: {
    frame: string;
    frameDeep: string;
    frameLight: string;
    frameGrain: string;
    field: string;
    fieldDeep: string;
    fieldGrain: string;
    pointWarm: string;
    pointWarmDeep: string;
    pointPale: string;
    pointPaleDeep: string;
    inlayLine: string;
    bar: string;
    barDeep: string;
    tray: string;
    trayDeep: string;
    metal: string;
    metalDeep: string;
    metalShine: string;
    numerals: string;
  };
  checkers: { you: CheckerLook; rival: CheckerLook };
  dice: { you: DieLook; rival: DieLook };
  cube: DieLook;

  /** Legal targets, the selection and the home wave. */
  glow: { target: string; targetCore: string; selected: string; hint: string; wave: string };
  /** Text drawn on the board itself, with a halo for legibility. */
  boardInk: string;
  boardHalo: string;
}

export const CAFE: Look = {
  id: 'cafe',
  dark: false,
  table: {
    base: '#ece5d8',
    baseDeep: '#d9cfbd',
    chips: ['#c8784e', '#9bb08c', '#d8a94e', '#8f8a80', '#b9584a', '#f7f2e8', '#6f8fa3'],
    grain: 'rgba(120, 104, 84, 0.10)',
  },
  light: { x: 0.12, y: -0.08, colour: 'rgba(255, 238, 196, 0.55)', reach: 1.25 },
  vignette: 'rgba(118, 92, 62, 0.22)',
  shade: 'rgba(84, 70, 54, 1)',
  castShadow: { dx: 9, dy: 13, blur: 10, alpha: 0.3 },
  board: {
    frame: '#9a6236',
    frameDeep: '#6e4020',
    frameLight: 'rgba(255, 226, 180, 0.55)',
    frameGrain: 'rgba(76, 40, 16, 0.28)',
    field: '#e2c895',
    fieldDeep: '#c9a96f',
    fieldGrain: 'rgba(150, 104, 52, 0.16)',
    pointWarm: '#a9472b',
    pointWarmDeep: '#7c2f1a',
    pointPale: '#f6ecd4',
    pointPaleDeep: '#dfcfa9',
    inlayLine: 'rgba(70, 38, 16, 0.55)',
    bar: '#8c5630',
    barDeep: '#5f3619',
    tray: '#7b4a27',
    trayDeep: '#4d2b13',
    metal: '#d3a64c',
    metalDeep: '#8e6a22',
    metalShine: 'rgba(255, 246, 214, 0.9)',
    numerals: '#f7e7c4',
  },
  checkers: {
    you: {
      face: ['#fbf6ea', '#efe5d1', '#d9cbb0'],
      rim: '#e3d6bb',
      rimDeep: '#a8957a',
      fleck: '#8a6f55',
      fleckAlpha: 0.35,
      ring: '#c25b37',
      ringDeep: '#8e3a1f',
      shine: 'rgba(255, 255, 255, 0.85)',
    },
    rival: {
      face: ['#3e5f8a', '#284670', '#172d4d'],
      rim: '#22406a',
      rimDeep: '#0e1d33',
      fleck: '#c9d8ea',
      fleckAlpha: 0.32,
      ring: null,
      ringDeep: null,
      shine: 'rgba(225, 238, 255, 0.75)',
    },
  },
  dice: {
    you: {
      body: '#fbf7ee',
      bodyDeep: '#d8ccb4',
      edge: '#efe6d2',
      pip: '#2b3a55',
      pipDeep: '#121a2a',
    },
    rival: {
      body: '#2f507c',
      bodyDeep: '#152a48',
      edge: '#3d6290',
      pip: '#f6efe0',
      pipDeep: '#c9bfae',
    },
  },
  cube: {
    body: '#f4ead2',
    bodyDeep: '#cdbb94',
    edge: '#fff8e6',
    pip: '#7c2f1a',
    pipDeep: '#4d1a0c',
  },
  glow: {
    target: 'rgba(255, 196, 64, 0.9)',
    targetCore: '#fff3c4',
    selected: '#ffb42e',
    hint: '#2f9e8f',
    wave: '#ffd36a',
  },
  boardInk: '#3a2414',
  boardHalo: 'rgba(255, 244, 220, 0.9)',
};

export const STUDY: Look = {
  id: 'study',
  dark: true,
  table: {
    base: '#2a1a10',
    baseDeep: '#140b06',
    chips: ['#3a2416', '#331f12', '#3f281a'],
    grain: 'rgba(8, 4, 2, 0.45)',
  },
  light: { x: 0.42, y: 0.42, colour: 'rgba(255, 196, 120, 0.62)', reach: 0.5 },
  vignette: 'rgba(5, 3, 2, 0.88)',
  shade: 'rgba(6, 3, 2, 1)',
  castShadow: { dx: 6, dy: 9, blur: 12, alpha: 0.55 },
  board: {
    frame: '#4a2c19',
    frameDeep: '#26150a',
    frameLight: 'rgba(255, 196, 128, 0.42)',
    frameGrain: 'rgba(12, 6, 2, 0.42)',
    field: '#6b4428',
    fieldDeep: '#4b2d18',
    fieldGrain: 'rgba(22, 11, 4, 0.30)',
    pointWarm: '#22150e',
    pointWarmDeep: '#120a05',
    pointPale: '#d7b583',
    pointPaleDeep: '#a9844f',
    inlayLine: 'rgba(14, 7, 3, 0.7)',
    bar: '#3b2213',
    barDeep: '#1c0f07',
    tray: '#33200f',
    trayDeep: '#160c05',
    metal: '#d9a548',
    metalDeep: '#7d561a',
    metalShine: 'rgba(255, 236, 190, 0.95)',
    numerals: '#e8c48c',
  },
  checkers: {
    you: {
      face: ['#fbf4e8', '#e7dccb', '#bfb19c'],
      rim: '#d9ccb6',
      rimDeep: '#857661',
      fleck: '#8d8478',
      fleckAlpha: 0.45,
      ring: '#d9a548',
      ringDeep: '#7d561a',
      shine: 'rgba(255, 244, 222, 0.95)',
    },
    rival: {
      face: ['#3a3a42', '#1f1f25', '#0c0c10'],
      rim: '#26262d',
      rimDeep: '#050507',
      fleck: '#6d7a86',
      fleckAlpha: 0.35,
      ring: null,
      ringDeep: null,
      shine: 'rgba(255, 220, 170, 0.85)',
    },
  },
  dice: {
    you: {
      body: '#f4ead8',
      bodyDeep: '#b8a68a',
      edge: '#fff4e2',
      pip: '#1a1210',
      pipDeep: '#000000',
    },
    rival: {
      body: '#26252b',
      bodyDeep: '#0b0b0e',
      edge: '#3a3940',
      pip: '#e3b25a',
      pipDeep: '#8d6420',
    },
  },
  cube: {
    body: '#2a1a10',
    bodyDeep: '#140b06',
    edge: '#4a3020',
    pip: '#e3b25a',
    pipDeep: '#8d6420',
  },
  glow: {
    target: 'rgba(255, 186, 84, 0.95)',
    targetCore: '#fff0c8',
    selected: '#ffc35e',
    hint: '#5fd6c4',
    wave: '#ffcf6a',
  },
  boardInk: '#ffe8c2',
  boardHalo: 'rgba(20, 10, 4, 0.88)',
};

export function lookFor(dark: boolean): Look {
  return dark ? STUDY : CAFE;
}
