/** Signature moments: stings and chimes tied to what the story just did. */
import { noiseBurst, tone, type Graph } from './graph';

export function intoTheLight(g: Graph): void {
  tone(g, { frequency: 70, glideTo: 52, duration: 1.3, gain: 0.12, attack: 0.08 });
  tone(g, {
    frequency: 74,
    glideTo: 55,
    duration: 1.2,
    gain: 0.05,
    wave: 'triangle',
    lowpass: 300,
    attack: 0.1,
  });
  noiseBurst(g, { duration: 0.9, gain: 0.04, filter: 'lowpass', frequency: 300, attack: 0.2 });
}

export function amuletFall(g: Graph): void {
  tone(g, { frequency: 440, glideTo: 55, duration: 4.5, gain: 0.07, attack: 0.1 });
  tone(g, { frequency: 660, glideTo: 82, duration: 4, gain: 0.03, attack: 0.1 });
}

export function revealChime(g: Graph): void {
  for (const [i, pitch] of [1319, 1760, 2349].entries()) {
    tone(g, { frequency: pitch, duration: 0.9, gain: 0.04, at: i * 0.09 });
  }
}

export function jumpScare(g: Graph): void {
  noiseBurst(g, {
    duration: 0.45,
    gain: 0.16,
    filter: 'bandpass',
    frequency: 400,
    glideTo: 3000,
    q: 1.2,
    attack: 0.22,
  });
  tone(g, {
    frequency: 180,
    duration: 0.45,
    gain: 0.07,
    wave: 'sawtooth',
    lowpass: 900,
    attack: 0.25,
  });
  tone(g, {
    frequency: 191,
    duration: 0.45,
    gain: 0.07,
    wave: 'sawtooth',
    lowpass: 900,
    attack: 0.25,
  });
}

export function levelUp(g: Graph): void {
  for (const [i, pitch] of [392, 494, 587, 784].entries()) {
    tone(g, {
      frequency: pitch,
      duration: 0.5,
      gain: 0.05,
      wave: 'triangle',
      at: i * 0.1,
      lowpass: 3000,
    });
  }
}

export function lowOil(g: Graph): void {
  tone(g, { frequency: 392, duration: 0.4, gain: 0.04, wave: 'triangle', lowpass: 1500 });
  tone(g, {
    frequency: 294,
    glideTo: 270,
    duration: 0.7,
    gain: 0.04,
    wave: 'triangle',
    lowpass: 1200,
    at: 0.25,
  });
  noiseBurst(g, { duration: 0.2, gain: 0.02, filter: 'highpass', frequency: 5000, at: 0.5 });
}

export function hungry(g: Graph): void {
  for (const at of [0, 0.5]) {
    tone(g, { frequency: 75, glideTo: 55, duration: 0.5, gain: 0.07, at, attack: 0.15 });
    noiseBurst(g, {
      duration: 0.5,
      gain: 0.03,
      filter: 'lowpass',
      frequency: 220,
      at,
      attack: 0.15,
    });
  }
}
