/**
 * Night and Day for the Old cellar, each designed on its own (rule 10). Night is the lantern and
 * whatever still glows: deep blacks, warm amber, damp green-grey. Day lets cold light fall
 * through the grates in dusty shafts; the room is paler and greyer, but the corners stay dark and
 * the lantern still matters.
 */
export interface Look {
  name: 'night' | 'day';
  background: number;
  fog: { colour: number; density: number };
  /** Sky and ground colours of the faint fill light, and its strength. */
  ambient: { sky: number; ground: number; intensity: number };
  lantern: { colour: number; intensity: number; reach: number };
  bulb: number;
  /** Daylight through a grate: colour, strength, and how visible the shaft of dust is. */
  shaft: { colour: number; intensity: number; beam: number };
  memory: { tint: number; strength: number };
  exposure: number;
  grade: {
    /** Multiplies shadows, mids and highlights (lift, gamma, gain), as colours. */
    lift: [number, number, number];
    gain: [number, number, number];
    saturation: number;
    vignette: number;
    grain: number;
  };
  bloom: { strength: number; radius: number; threshold: number };
}

export const NIGHT: Look = {
  name: 'night',
  background: 0x030304,
  fog: { colour: 0x050506, density: 0.11 },
  ambient: { sky: 0x1c2638, ground: 0x050404, intensity: 0.18 },
  lantern: { colour: 0xffa04a, intensity: 16, reach: 8 },
  bulb: 1.6,
  shaft: { colour: 0x6f88c0, intensity: 0, beam: 0 },
  memory: { tint: 0x6a84a6, strength: 0.75 },
  exposure: 1.15,
  grade: {
    lift: [0.006, 0.008, 0.01],
    gain: [1.04, 1.0, 0.94],
    saturation: 0.94,
    vignette: 0.55,
    grain: 0.05,
  },
  bloom: { strength: 0.55, radius: 0.55, threshold: 0.82 },
};

export const DAY: Look = {
  name: 'day',
  background: 0x1a2028,
  fog: { colour: 0x2a3644, density: 0.07 },
  ambient: { sky: 0x9cb4d4, ground: 0x24282c, intensity: 0.46 },
  lantern: { colour: 0xffb060, intensity: 9, reach: 6.5 },
  bulb: 0.5,
  shaft: { colour: 0xe2ecff, intensity: 34, beam: 0.42 },
  memory: { tint: 0xa8bcd4, strength: 0.5 },
  exposure: 1.05,
  grade: {
    lift: [0.016, 0.022, 0.032],
    gain: [0.93, 0.99, 1.08],
    saturation: 0.82,
    vignette: 0.38,
    grain: 0.035,
  },
  bloom: { strength: 0.42, radius: 0.55, threshold: 0.82 },
};
