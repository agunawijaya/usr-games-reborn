import type { Voice } from '@usr-games/kit';
import { midiToHz } from './notes';

/** Building blocks shared by the scores and the cues; every one is soft-edged on purpose. */

export function pluck(frequency: number, delay: number, gain: number): Voice[] {
  return [
    {
      wave: 'triangle',
      frequency,
      delay,
      attack: 0.004,
      decay: 0.9,
      sustain: 0,
      release: 0.3,
      duration: 2,
      gain,
      lowpass: 3200,
    },
    {
      wave: 'sine',
      frequency: frequency * 2,
      delay,
      attack: 0.003,
      decay: 0.4,
      sustain: 0,
      release: 0.2,
      duration: 0.9,
      gain: gain * 0.35,
    },
  ];
}

/** A struck bell: a fundamental and an inharmonic partial, both left to ring out. */
export function bell(frequency: number, delay: number, gain: number, duration: number): Voice[] {
  return [
    {
      wave: 'sine',
      frequency,
      delay,
      attack: 0.006,
      decay: duration * 0.85,
      sustain: 0,
      release: 0.4,
      duration,
      gain,
    },
    {
      wave: 'sine',
      frequency: frequency * 2.76,
      delay,
      attack: 0.004,
      decay: duration * 0.4,
      sustain: 0,
      release: 0.2,
      duration: duration * 0.5,
      gain: gain * 0.25,
    },
  ];
}

/** A sine note with a little filtered noise for the breath of a flute or whistle. */
export function breathy(
  frequency: number,
  delay: number,
  duration: number,
  gain: number,
  breath = 0.18,
): Voice[] {
  return [
    {
      wave: 'sine',
      frequency,
      delay,
      attack: 0.25,
      decay: 0.2,
      sustain: 0.8,
      release: 0.45,
      duration,
      gain,
    },
    {
      wave: 'noise',
      delay,
      attack: 0.2,
      decay: 0.2,
      sustain: 0.7,
      release: 0.4,
      duration,
      gain: gain * breath,
      lowpass: 2600,
    },
  ];
}

export function chirp(frequency: number, delay: number, gain: number): Voice {
  return {
    wave: 'sine',
    frequency,
    glideTo: frequency * 1.35,
    delay,
    attack: 0.008,
    sustain: 0.5,
    release: 0.04,
    duration: 0.11,
    gain,
  };
}

/** A swell of filtered noise: wind, surf. Slow in, slow out. */
export function noiseSwell(
  delay: number,
  rise: number,
  duration: number,
  lowpass: number,
  gain: number,
): Voice {
  return {
    wave: 'noise',
    delay,
    attack: rise,
    decay: 0.1,
    sustain: 1,
    release: Math.min(rise * 1.2, duration * 0.5),
    duration,
    gain,
    lowpass,
  };
}

export function click(delay: number, gain: number, lowpass = 4200): Voice {
  return {
    wave: 'noise',
    delay,
    attack: 0.001,
    decay: 0.008,
    sustain: 0.1,
    release: 0.006,
    duration: 0.02,
    gain,
    lowpass,
  };
}

/** Two slightly detuned saws through a low-pass: warm and brass-like, never buzzy. */
export function brass(midi: number, delay: number, duration: number, gain: number): Voice[] {
  const frequency = midiToHz(midi);
  return [-7, 7].map((detune) => ({
    wave: 'sawtooth',
    frequency,
    detune,
    delay,
    attack: 0.09,
    decay: 0.15,
    sustain: 0.8,
    release: 0.25,
    duration,
    gain,
    lowpass: 1500,
  }));
}

/** A drone layer: a very slow attack so crossfades between rings never click in. */
export function droneVoice(
  wave: 'sine' | 'triangle' | 'sawtooth',
  frequency: number,
  gain: number,
  lowpass?: number,
): Voice {
  return {
    wave,
    frequency,
    attack: 2.5,
    decay: 0.1,
    sustain: 1,
    release: 1,
    duration: 8,
    gain,
    ...(lowpass ? { lowpass } : {}),
  };
}
