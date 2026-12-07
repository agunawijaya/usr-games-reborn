/**
 * The two times of day on the farm. **Sunny Farm** is early morning: a clear sky going pale at
 * the horizon, the sun low on the left, dew-green grass and long shadows stretching right.
 * **Barn Night** is the same yard after dark: a deep blue sky with the moon and stars, the barn's
 * windows glowing warm, lanterns on their hooks, fireflies over the grass. Each is designed on
 * its own; neither is the other inverted. Every colour the farm uses is named here.
 */

export type LookId = 'sunny' | 'night';

export interface Look {
  readonly id: LookId;
  readonly dark: boolean;
  sky: { top: string; middle: string; horizon: string };
  /** The sun by day, the moon by night: where it sits on the sheet and its glow. */
  light: { x: number; y: number; radius: number; core: string; glow: string };
  cloud: { body: string; shade: string; alpha: number };
  hills: readonly [string, string, string];
  fields: { stripe: string; hedge: string };
  grass: { base: string; deep: string; blade: string; light: string };
  dirt: { base: string; deep: string; pebble: string };
  mud: { base: string; deep: string; shine: string };
  barn: {
    wall: string;
    wallDeep: string;
    plankLine: string;
    trim: string;
    trimDeep: string;
    roof: string;
    roofDeep: string;
    shingleLine: string;
    loftInside: string;
    stone: string;
    stoneDeep: string;
  };
  wood: { light: string; mid: string; deep: string; grain: string };
  hay: { light: string; mid: string; deep: string };
  metal: { light: string; mid: string; deep: string };
  /** Warm light from inside the barn and from the lanterns (night only matters). */
  glow: { window: string; lantern: string; firefly: string };
  /** How dark the shadows are, and which way they fall (sheet pixels per pixel of height). */
  shadow: { colour: string; alpha: number; dx: number; dy: number };
  /** Colour laid over the far scene for distance haze. */
  haze: string;
  vignette: string;
}

export const SUNNY: Look = {
  id: 'sunny',
  dark: false,
  sky: { top: '#5fa8e6', middle: '#9fd0f2', horizon: '#f4ead2' },
  light: { x: 250, y: 150, radius: 62, core: '#fffaf0', glow: 'rgba(255, 236, 180, 0.55)' },
  cloud: { body: '#ffffff', shade: '#d6e6f5', alpha: 0.95 },
  hills: ['#9cc479', '#7fb05e', '#5f9644'],
  fields: { stripe: 'rgba(214, 196, 98, 0.55)', hedge: '#4f7f3a' },
  grass: { base: '#7fbf4f', deep: '#5c9a36', blade: '#4d8a2c', light: '#b6df7a' },
  dirt: { base: '#c79b66', deep: '#a77a4a', pebble: '#e3c9a0' },
  mud: { base: '#7a5634', deep: '#5a3b20', shine: 'rgba(255, 246, 225, 0.55)' },
  barn: {
    wall: '#b8322a',
    wallDeep: '#8a2019',
    plankLine: 'rgba(70, 12, 8, 0.45)',
    trim: '#f6efe2',
    trimDeep: '#cfc4b0',
    roof: '#6b5a52',
    roofDeep: '#4a3c36',
    shingleLine: 'rgba(30, 20, 16, 0.4)',
    loftInside: '#3a2414',
    stone: '#b5aa98',
    stoneDeep: '#8a8070',
  },
  wood: { light: '#c79a63', mid: '#9c7144', deep: '#6b4a2a', grain: 'rgba(70, 44, 20, 0.35)' },
  hay: { light: '#f6dc7a', mid: '#e2b84c', deep: '#b98a2a' },
  metal: { light: '#e9e4da', mid: '#9a948a', deep: '#5a554e' },
  glow: { window: '#ffd98a', lantern: '#ffcf6b', firefly: '#f7ff9e' },
  shadow: { colour: '#2c3a1c', alpha: 0.28, dx: 1.25, dy: 0.32 },
  haze: 'rgba(230, 240, 250, 0.35)',
  vignette: 'rgba(60, 80, 40, 0.12)',
};

export const NIGHT: Look = {
  id: 'night',
  dark: true,
  sky: { top: '#0b1430', middle: '#1a2a55', horizon: '#3a3f6a' },
  light: { x: 1500, y: 140, radius: 48, core: '#fbf6e2', glow: 'rgba(200, 214, 255, 0.35)' },
  cloud: { body: '#2b3866', shade: '#1b2548', alpha: 0.8 },
  hills: ['#26365a', '#1d2b4a', '#16223b'],
  fields: { stripe: 'rgba(120, 130, 90, 0.22)', hedge: '#14223a' },
  grass: { base: '#2d4a3a', deep: '#1f3629', blade: '#18291f', light: '#4c6f52' },
  dirt: { base: '#4c4036', deep: '#352b23', pebble: '#6a5c4c' },
  mud: { base: '#2e2318', deep: '#1c140c', shine: 'rgba(220, 225, 255, 0.45)' },
  barn: {
    wall: '#6a2420',
    wallDeep: '#43140f',
    plankLine: 'rgba(15, 4, 2, 0.55)',
    trim: '#c9c2b6',
    trimDeep: '#8e887e',
    roof: '#2f2b33',
    roofDeep: '#1d1a20',
    shingleLine: 'rgba(5, 4, 8, 0.5)',
    loftInside: '#ffc768',
    stone: '#5a5762',
    stoneDeep: '#3c3a44',
  },
  wood: { light: '#7a6048', mid: '#5a4430', deep: '#3a2a1c', grain: 'rgba(15, 8, 4, 0.45)' },
  hay: { light: '#c9a95a', mid: '#a5843c', deep: '#6e5424' },
  metal: { light: '#b8b4ac', mid: '#6a665e', deep: '#3a3732' },
  glow: { window: '#ffc768', lantern: '#ffbf55', firefly: '#e9ff7a' },
  shadow: { colour: '#05070f', alpha: 0.42, dx: -0.6, dy: 0.25 },
  haze: 'rgba(40, 52, 96, 0.4)',
  vignette: 'rgba(4, 6, 16, 0.55)',
};

export function lookFor(dark: boolean): Look {
  return dark ? NIGHT : SUNNY;
}
