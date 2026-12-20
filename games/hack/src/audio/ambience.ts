/** The floors' beds of sound: steady layers that hum and breathe, and rare one-offs that stop silence feeling dead. */
import type { Biome } from '../engine/types';
import { noiseBed, noiseBurst, tone, vary, wobble, type Graph } from './graph';

export type Cancel = () => void;
/** Calls `play` at random intervals (seconds) until cancelled. */
export type Repeat = (minSeconds: number, maxSeconds: number, play: () => void) => Cancel;

export interface Layer {
  gain: GainNode;
  stop(): void;
}

type Moment = (g: Graph, dest: AudioNode) => void;

const drip: Moment = (g, dest) => {
  const pitch = vary(1700, 0.3);
  tone(g, { frequency: pitch, glideTo: pitch * 0.6, duration: 0.14, gain: 0.05, dest });
  tone(g, { frequency: pitch * 0.5, duration: 0.5, gain: 0.015, at: 0.05, dest });
};

const creak: Moment = (g, dest) => {
  tone(g, {
    frequency: 80,
    glideTo: 120,
    duration: 1.3,
    gain: 0.03,
    wave: 'sawtooth',
    lowpass: 380,
    attack: 0.4,
    dest,
  });
  noiseBurst(g, {
    duration: 1.1,
    gain: 0.015,
    filter: 'bandpass',
    frequency: 500,
    q: 5,
    attack: 0.4,
    dest,
  });
};

const ironTick: Moment = (g, dest) => {
  tone(g, {
    frequency: vary(230),
    duration: 0.3,
    gain: 0.04,
    wave: 'triangle',
    lowpass: 900,
    dest,
  });
  noiseBurst(g, { duration: 0.03, gain: 0.04, filter: 'bandpass', frequency: 1200, dest });
};

const farHiss: Moment = (g, dest) => {
  noiseBurst(g, {
    duration: 3,
    gain: 0.025,
    filter: 'highpass',
    frequency: 3800,
    attack: 1.2,
    dest,
  });
};

const echoingDrip: Moment = (g, dest) => {
  const pitch = vary(1100, 0.25);
  for (const [i, gain] of [0.05, 0.03, 0.018].entries()) {
    tone(g, { frequency: pitch, glideTo: pitch * 0.65, duration: 0.2, gain, at: i * 0.31, dest });
  }
};

/** Far-off knocks and groans of stone; the ear takes them for something moving elsewhere. */
const distantKnock: Moment = (g, dest) => {
  const knocks = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < knocks; i += 1) {
    const at = i * (0.28 + Math.random() * 0.2);
    tone(g, { frequency: 140, glideTo: 70, duration: 0.2, gain: 0.04, at, lowpass: 300, dest });
    noiseBurst(g, { duration: 0.1, gain: 0.025, filter: 'lowpass', frequency: 350, at, dest });
  }
};

const rareMoments: readonly Moment[] = [distantKnock, creak];

interface PlaceRecipe {
  bed: (g: Graph, dest: AudioNode, stops: Array<() => void>) => void;
  moments: ReadonlyArray<{ min: number; max: number; play: Moment }>;
}

function windBed(
  g: Graph,
  dest: AudioNode,
  stops: Array<() => void>,
  frequency: number,
  gain: number,
): void {
  const bed = noiseBed(g, 'bandpass', frequency, 1.4, dest);
  bed.level.gain.value = gain;
  const lfo = wobble(g, bed.filter.frequency, 0.07, frequency * 0.35);
  stops.push(
    () => bed.source.stop(),
    () => lfo.stop(),
  );
}

function droneBed(
  g: Graph,
  dest: AudioNode,
  stops: Array<() => void>,
  pitches: number[],
  gain: number,
): void {
  const level = g.ctx.createGain();
  level.gain.value = gain;
  level.connect(dest);
  for (const pitch of pitches) {
    const osc = g.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = pitch;
    osc.connect(level);
    osc.start();
    const sway = wobble(g, level.gain, 0.05 + Math.random() * 0.05, gain * 0.4);
    stops.push(
      () => osc.stop(),
      () => sway.stop(),
    );
  }
}

const RECIPES: Record<Biome | 'sanctum', PlaceRecipe> = {
  oldCellar: {
    bed: (g, dest, stops) => windBed(g, dest, stops, 160, 0.02),
    moments: [
      { min: 3, max: 9, play: drip },
      { min: 14, max: 32, play: creak },
    ],
  },
  boilerWorks: {
    bed: (g, dest, stops) => droneBed(g, dest, stops, [55, 82.6], 0.02),
    moments: [
      { min: 2.5, max: 4.5, play: ironTick },
      { min: 14, max: 28, play: farHiss },
    ],
  },
  catacomb: {
    bed: (g, dest, stops) => windBed(g, dest, stops, 320, 0.03),
    moments: [{ min: 25, max: 50, play: creak }],
  },
  deepHollows: {
    bed: (g, dest, stops) => {
      droneBed(g, dest, stops, [98, 147.5], 0.016);
      windBed(g, dest, stops, 1800, 0.008);
    },
    moments: [{ min: 3, max: 8, play: echoingDrip }],
  },
  sanctum: {
    bed: (g, dest, stops) => droneBed(g, dest, stops, [55, 55.7, 82.4, 110.4, 880], 0.025),
    moments: [],
  },
};

export function buildPlace(g: Graph, biome: Biome, sanctum: boolean, repeat: Repeat): Layer {
  const recipe = RECIPES[sanctum ? 'sanctum' : biome];
  const gain = g.ctx.createGain();
  gain.gain.value = 0;
  gain.connect(g.ambience);
  const stops: Array<() => void> = [];
  recipe.bed(g, gain, stops);
  const cancels: Cancel[] = recipe.moments.map((m) => repeat(m.min, m.max, () => m.play(g, gain)));
  cancels.push(
    repeat(20, 60, () => {
      const moment = rareMoments[Math.floor(Math.random() * rareMoments.length)];
      moment?.(g, gain);
    }),
  );
  return {
    gain,
    stop() {
      for (const cancel of cancels) cancel();
      for (const stop of stops) stop();
      gain.disconnect();
    },
  };
}
