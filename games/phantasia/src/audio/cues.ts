import type { Patch, Voice } from '@usr-games/kit';
import { midiToHz } from './notes';
import type { CueName } from './types';
import { bell, brass, click, noiseSwell } from './voices';

/** Short, warm one-shots. Nothing here has a hard attack above a low-passed tick. */

function tone(
  wave: 'sine' | 'triangle',
  frequency: number,
  delay: number,
  duration: number,
  gain: number,
  glideTo?: number,
): Voice {
  return {
    wave,
    frequency,
    delay,
    duration,
    gain,
    attack: 0.012,
    decay: duration * 0.5,
    sustain: 0.2,
    release: Math.min(0.2, duration * 0.4),
    ...(glideTo ? { glideTo } : {}),
  };
}

function arpeggio(midis: readonly number[], step: number, gain: number, lastHold: number): Voice[] {
  return midis.map((midi, index) =>
    tone(
      'triangle',
      midiToHz(midi),
      index * step,
      index === midis.length - 1 ? lastHold : 0.35,
      gain,
    ),
  );
}

const CUES: Record<Exclude<CueName, 'coronation'>, Patch> = {
  'creature-stirs': {
    name: 'creature-stirs',
    gain: 0.6,
    voices: [
      {
        wave: 'sine',
        frequency: 70,
        glideTo: 105,
        attack: 0.7,
        decay: 0.3,
        sustain: 0.8,
        release: 0.5,
        duration: 1.8,
        gain: 0.5,
        lowpass: 400,
      },
      noiseSwell(0.1, 0.8, 1.6, 300, 0.12),
    ],
  },
  hit: {
    name: 'hit',
    gain: 0.6,
    voices: [tone('sine', 190, 0, 0.2, 0.55, 90), click(0, 0.35, 2600)],
  },
  hurt: {
    name: 'hurt',
    gain: 0.6,
    voices: [tone('sine', 120, 0, 0.32, 0.6, 52), click(0, 0.25, 700)],
  },
  slip: {
    name: 'slip',
    gain: 0.5,
    voices: [noiseSwell(0, 0.12, 0.4, 3600, 0.3), tone('sine', 500, 0, 0.3, 0.06, 1100)],
  },
  'wits-open': {
    name: 'wits-open',
    gain: 0.5,
    voices: [tone('sine', 523.3, 0, 0.3, 0.3, 659.3), ...bell(1046.5, 0.12, 0.08, 0.9)],
  },
  'wits-solved': {
    name: 'wits-solved',
    gain: 0.55,
    voices: [...arpeggio([72, 76, 79, 84], 0.09, 0.28, 0.6), ...bell(2093, 0.27, 0.07, 1.4)],
  },
  'wits-missed': {
    name: 'wits-missed',
    gain: 0.5,
    voices: [tone('triangle', 330, 0, 0.45, 0.3, 262)],
  },
  gold: {
    name: 'gold',
    gain: 0.5,
    voices: [
      ...bell(1760, 0, 0.14, 0.5),
      ...bell(2349, 0.06, 0.12, 0.6),
      ...bell(2637, 0.13, 0.08, 0.7),
    ],
  },
  'level-up': {
    name: 'level-up',
    gain: 0.55,
    voices: arpeggio([60, 64, 67, 72, 76], 0.1, 0.28, 0.9),
  },
  treasure: {
    name: 'treasure',
    gain: 0.55,
    voices: [784, 988, 1175, 1568].flatMap((frequency, index) =>
      bell(frequency, index * 0.1, 0.16, 1.6),
    ),
  },
  // The Circle's welcome: seven soft bells, one for each light, rising on a pentatonic line.
  circle: {
    name: 'circle',
    gain: 0.5,
    voices: [62, 64, 67, 69, 72, 74, 79].flatMap((midi, index) =>
      bell(midiToHz(midi), index * 0.42, 0.11, 2.4),
    ),
  },
  'map-open': {
    name: 'map-open',
    gain: 0.45,
    voices: [
      {
        wave: 'noise',
        attack: 0.03,
        sustain: 0.5,
        release: 0.08,
        duration: 0.25,
        gain: 0.25,
        lowpass: 5500,
      },
      {
        wave: 'noise',
        delay: 0.12,
        attack: 0.02,
        sustain: 0.4,
        release: 0.06,
        duration: 0.18,
        gain: 0.18,
        lowpass: 7000,
      },
    ],
  },
  travel: {
    name: 'travel',
    gain: 0.55,
    voices: [
      noiseSwell(0, 1.1, 2.6, 1400, 0.2),
      {
        wave: 'sine',
        frequency: 220,
        glideTo: 440,
        attack: 0.8,
        sustain: 0.8,
        release: 0.6,
        duration: 2.6,
        gain: 0.14,
      },
    ],
  },
  trade: {
    name: 'trade',
    gain: 0.5,
    voices: [click(0, 0.12), ...bell(1320, 0.02, 0.14, 0.5), ...bell(990, 0.14, 0.14, 0.6)],
  },
  choice: {
    name: 'choice',
    gain: 0.45,
    voices: [tone('triangle', 440, 0, 0.14, 0.28), tone('triangle', 587.3, 0.08, 0.2, 0.28)],
  },
  fall: {
    name: 'fall',
    gain: 0.5,
    voices: [392, 330, 262, 196].map((frequency, index) => ({
      ...tone('sine', frequency, index * 0.4, 1, 0.3),
      attack: 0.05,
      release: 0.6,
    })),
  },
  'ui-tap': {
    name: 'ui-tap',
    gain: 0.4,
    voices: [tone('triangle', 820, 0, 0.06, 0.3)],
  },
};

function coronationFanfare(): Patch {
  const phrase = [
    [60, 0, 0.55],
    [64, 0.5, 0.55],
    [67, 1, 0.55],
    [72, 1.5, 0.75],
  ] as const;
  const chord = [48, 60, 67, 72, 76] as const;
  return {
    name: 'coronation',
    gain: 0.6,
    voices: [
      ...phrase.flatMap(([midi, delay, length]) => brass(midi, delay, length, 0.12)),
      ...chord.flatMap((midi) => brass(midi, 2.2, 1.8, 0.1)),
      ...bell(2093, 2.25, 0.1, 1.75),
    ],
  };
}

export function cuePatch(name: CueName): Patch {
  return name === 'coronation' ? coronationFanfare() : CUES[name];
}

export const CUE_NAMES: readonly CueName[] = [...(Object.keys(CUES) as CueName[]), 'coronation'];
