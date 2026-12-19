import { between, playChirps, playNoise, playTone, type VoiceKit } from './synth.ts';

export type CueName =
  | 'fold'
  | 'page-turn'
  | 'bag'
  | 'lamp-low'
  | 'dwarf-steps'
  | 'treasure-glint'
  | 'bird-song'
  | 'magic-riffle'
  | 'axe'
  | 'puff'
  | 'rumble';

export const CUE_NAMES: readonly CueName[] = [
  'fold',
  'page-turn',
  'bag',
  'lamp-low',
  'dwarf-steps',
  'treasure-glint',
  'bird-song',
  'magic-riffle',
  'axe',
  'puff',
  'rumble',
];

type Voice = (kit: VoiceKit, now: number) => void;

/** Stiff card creaking upward as a room rises: a long papery sweep with a few creases snapping. */
const fold: Voice = (kit, now) => {
  playNoise(kit, {
    at: now,
    filter: 'bandpass',
    freq: 350,
    freqEnd: 1700,
    q: 1.2,
    peak: 0.22,
    attack: 0.12,
    release: 0.55,
  });
  for (let i = 0; i < 4; i += 1) {
    playNoise(kit, {
      at: now + 0.1 + i * between(kit.random, 0.1, 0.16),
      filter: 'highpass',
      freq: between(kit.random, 2400, 4200),
      peak: 0.12,
      release: 0.025,
    });
  }
  playTone(kit, { at: now + 0.55, freq: 150, freqEnd: 70, peak: 0.12, release: 0.18 });
};

/** A page swinging over: a soft whoosh that dips as the sheet lands. */
const pageTurn: Voice = (kit, now) => {
  playNoise(kit, {
    at: now,
    filter: 'bandpass',
    freq: 2600,
    freqEnd: 800,
    q: 0.9,
    peak: 0.2,
    attack: 0.08,
    release: 0.28,
  });
  playNoise(kit, {
    at: now + 0.3,
    filter: 'lowpass',
    freq: 900,
    peak: 0.1,
    release: 0.07,
  });
};

/** Something slid into a paper bag: short rustly bursts, uneven in strength and spacing. */
const bag: Voice = (kit, now) => {
  const rustles = 5 + Math.floor(kit.random() * 3);
  let time = now;
  for (let i = 0; i < rustles; i += 1) {
    playNoise(kit, {
      at: time,
      filter: 'bandpass',
      freq: between(kit.random, 1800, 4200),
      q: 1.5,
      peak: between(kit.random, 0.07, 0.17),
      release: between(kit.random, 0.03, 0.08),
    });
    time += between(kit.random, 0.03, 0.08);
  }
};

/** A single stutter of the failing lamp; the continuous version is SoundBook.lampLow. */
const lampLow: Voice = (kit, now) => {
  let time = now;
  for (let i = 0; i < 5; i += 1) {
    const length = between(kit.random, 0.04, 0.12);
    playTone(kit, { at: time, freq: 110, type: 'sawtooth', peak: 0.08, release: length });
    time += length + between(kit.random, 0.03, 0.14);
  }
};

/** Quick small footsteps, alternating heel and toe, hurrying slightly. */
const dwarfSteps: Voice = (kit, now) => {
  let time = now;
  let gap = 0.13;
  for (let i = 0; i < 7; i += 1) {
    const heel = i % 2 === 0;
    playNoise(kit, {
      at: time,
      filter: 'lowpass',
      freq: heel ? 1600 : 2200,
      peak: between(kit.random, 0.12, 0.2),
      release: 0.03,
    });
    playTone(kit, {
      at: time,
      freq: heel ? 210 : 260,
      freqEnd: 110,
      peak: 0.08,
      release: 0.05,
    });
    time += gap;
    gap = Math.max(0.085, gap * 0.95);
  }
};

/** A bright, slightly bell-like glint: three high partials, the last one ringing longest. */
const treasureGlint: Voice = (kit, now) => {
  const partials = [1760, 2349, 3136];
  partials.forEach((freq, index) => {
    playTone(kit, {
      at: now + index * 0.07,
      freq,
      peak: 0.11,
      attack: 0.004,
      release: 0.35 + index * 0.25,
    });
    playTone(kit, {
      at: now + index * 0.07,
      freq: freq * 2.76,
      peak: 0.03,
      release: 0.18,
    });
  });
};

const birdSong: Voice = (kit, now) => {
  playChirps(kit, now, 0.07);
};

/** Cards riffled fast, then a rising run of sparkle on top. */
const magicRiffle: Voice = (kit, now) => {
  let time = now;
  let gap = 0.05;
  for (let i = 0; i < 14; i += 1) {
    playNoise(kit, {
      at: time,
      filter: 'highpass',
      freq: 3000,
      peak: 0.1,
      release: 0.015,
    });
    time += gap;
    gap = Math.max(0.018, gap * 0.88);
  }
  const scale = [523, 659, 784, 988, 1175, 1568, 1976, 2637];
  scale.forEach((freq, index) => {
    playTone(kit, {
      at: now + 0.15 + index * 0.055,
      freq,
      type: 'triangle',
      peak: 0.07,
      release: 0.3,
    });
  });
};

/** A swing through air, then the bite into wood. */
const axe: Voice = (kit, now) => {
  playNoise(kit, {
    at: now,
    filter: 'bandpass',
    freq: 500,
    freqEnd: 3000,
    q: 1.1,
    peak: 0.2,
    attack: 0.1,
    release: 0.12,
  });
  playTone(kit, { at: now + 0.22, freq: 160, freqEnd: 45, peak: 0.3, release: 0.2 });
  playNoise(kit, { at: now + 0.22, filter: 'lowpass', freq: 1800, peak: 0.2, release: 0.05 });
};

/** The cave settling before it closes: a deep, slow tremble with grit falling through it. */
const rumble: Voice = (kit, now) => {
  playNoise(kit, {
    at: now,
    filter: 'lowpass',
    freq: 160,
    freqEnd: 70,
    q: 0.7,
    peak: 0.34,
    attack: 0.12,
    release: 0.55,
  });
  playTone(kit, { at: now, freq: 48, freqEnd: 34, type: 'triangle', peak: 0.22, release: 0.6 });
  for (let i = 0; i < 4; i += 1) {
    playNoise(kit, {
      at: now + 0.1 + i * between(kit.random, 0.08, 0.14),
      filter: 'bandpass',
      freq: between(kit.random, 700, 1800),
      peak: 0.06,
      release: 0.05,
    });
  }
};

/** A soft breath of smoke or dust: a muffled burst with a low rounded thump. */
const puff: Voice = (kit, now) => {
  playNoise(kit, {
    at: now,
    filter: 'lowpass',
    freq: 1400,
    freqEnd: 400,
    peak: 0.2,
    attack: 0.03,
    release: 0.45,
  });
  playTone(kit, { at: now, freq: 90, freqEnd: 50, peak: 0.14, release: 0.25 });
};

export const CUE_VOICES: Record<CueName, Voice> = {
  fold,
  'page-turn': pageTurn,
  bag,
  'lamp-low': lampLow,
  'dwarf-steps': dwarfSteps,
  'treasure-glint': treasureGlint,
  'bird-song': birdSong,
  'magic-riffle': magicRiffle,
  axe,
  puff,
  rumble,
};
