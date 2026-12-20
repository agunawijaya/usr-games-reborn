/** The short, hand-built sounds of the dungeon: steps, doors, items, fights and shops. */
import { noiseBurst, tone, vary, type Graph } from './graph';

export type Surface = 'brick' | 'concrete' | 'grate' | 'stone' | 'puddle' | 'cave';

export function footstep(g: Graph, surface: string, level = 1): void {
  switch (surface) {
    case 'grate':
      tone(g, {
        frequency: vary(640),
        duration: 0.22,
        gain: 0.05 * level,
        wave: 'triangle',
        lowpass: 2400,
      });
      tone(g, {
        frequency: vary(1010),
        duration: 0.16,
        gain: 0.03 * level,
        wave: 'sine',
        at: 0.004,
      });
      noiseBurst(g, { duration: 0.05, gain: 0.06 * level, filter: 'highpass', frequency: 2500 });
      break;
    case 'puddle':
      noiseBurst(g, {
        duration: 0.2,
        gain: 0.09 * level,
        filter: 'bandpass',
        frequency: 900,
        glideTo: 2600,
        q: 1.2,
        attack: 0.02,
      });
      tone(g, { frequency: vary(500), glideTo: 900, duration: 0.09, gain: 0.04 * level, at: 0.03 });
      break;
    case 'cave':
      thud(g, vary(85), 0.1 * level, 450);
      tone(g, { frequency: vary(190), duration: 0.35, gain: 0.015 * level });
      break;
    case 'concrete':
      thud(g, vary(110), 0.1 * level, 900);
      noiseBurst(g, { duration: 0.03, gain: 0.03 * level, filter: 'bandpass', frequency: 1800 });
      break;
    case 'brick':
      thud(g, vary(100), 0.11 * level, 700);
      break;
    default:
      thud(g, vary(75), 0.12 * level, 500);
  }
}

function thud(g: Graph, frequency: number, gain: number, softness: number): void {
  tone(g, { frequency, glideTo: frequency * 0.55, duration: 0.14, gain, wave: 'sine' });
  noiseBurst(g, { duration: 0.07, gain: gain * 0.6, filter: 'lowpass', frequency: softness });
}

export function doorCreak(g: Graph): void {
  tone(g, {
    frequency: 150,
    glideTo: 310,
    duration: 0.7,
    gain: 0.04,
    wave: 'sawtooth',
    lowpass: 700,
    attack: 0.1,
  });
  tone(g, {
    frequency: 233,
    glideTo: 180,
    duration: 0.5,
    gain: 0.025,
    wave: 'sawtooth',
    lowpass: 600,
    at: 0.15,
    attack: 0.08,
  });
  noiseBurst(g, {
    duration: 0.6,
    gain: 0.025,
    filter: 'bandpass',
    frequency: 900,
    glideTo: 500,
    q: 4,
    attack: 0.1,
  });
}

export function pickup(g: Graph): void {
  noiseBurst(g, { duration: 0.09, gain: 0.05, filter: 'bandpass', frequency: 2200, q: 1.5 });
  tone(g, {
    frequency: vary(330),
    duration: 0.1,
    gain: 0.04,
    wave: 'triangle',
    at: 0.03,
    lowpass: 1500,
  });
}

export function coins(g: Graph, count = 3): void {
  for (let i = 0; i < count; i += 1) {
    const at = i * 0.07 + Math.random() * 0.02;
    const pitch = vary(2400, 0.15);
    tone(g, { frequency: pitch, duration: 0.35, gain: 0.04, at });
    tone(g, { frequency: pitch * 1.505, duration: 0.25, gain: 0.025, at });
  }
}

export function gulp(g: Graph): void {
  for (const at of [0, 0.16]) {
    tone(g, { frequency: 200, glideTo: 120, duration: 0.1, gain: 0.07, at, lowpass: 600 });
    noiseBurst(g, { duration: 0.1, gain: 0.03, filter: 'bandpass', frequency: 500, at });
  }
  for (const [i, pitch] of [1568, 2093, 2637].entries()) {
    tone(g, { frequency: pitch, duration: 0.7, gain: 0.025, at: 0.38 + i * 0.07 });
  }
}

export function pageRustle(g: Graph): void {
  for (let i = 0; i < 4; i += 1) {
    noiseBurst(g, {
      duration: 0.09,
      gain: 0.045 * (1 - i * 0.15),
      filter: 'highpass',
      frequency: vary(3200, 0.2),
      at: i * 0.07 + Math.random() * 0.03,
      attack: 0.02,
    });
  }
}

export function crunch(g: Graph): void {
  for (let i = 0; i < 3; i += 1) {
    const at = i * 0.12;
    noiseBurst(g, {
      duration: 0.05,
      gain: 0.08,
      filter: 'bandpass',
      frequency: vary(1500, 0.2),
      q: 2,
      at,
    });
    noiseBurst(g, {
      duration: 0.04,
      gain: 0.05,
      filter: 'highpass',
      frequency: 4000,
      at: at + 0.015,
    });
  }
}

export function searchTap(g: Graph): void {
  tone(g, {
    frequency: 520,
    glideTo: 380,
    duration: 0.07,
    gain: 0.05,
    wave: 'triangle',
    lowpass: 1400,
  });
}

export function ahaClick(g: Graph): void {
  tone(g, { frequency: 880, duration: 0.08, gain: 0.05, wave: 'triangle' });
  tone(g, { frequency: 1320, duration: 0.18, gain: 0.05, wave: 'triangle', at: 0.07 });
}

export function whoosh(g: Graph, level = 1): void {
  noiseBurst(g, {
    duration: 0.25,
    gain: 0.07 * level,
    filter: 'bandpass',
    frequency: 500,
    glideTo: 2200,
    q: 0.8,
    attack: 0.08,
  });
}

export function hitThump(g: Graph, damage: number, level = 1): void {
  const big = damage >= 8;
  const frequency = big ? 62 : 95;
  tone(g, {
    frequency,
    glideTo: frequency * 0.5,
    duration: big ? 0.3 : 0.16,
    gain: (big ? 0.2 : 0.13) * level,
  });
  noiseBurst(g, {
    duration: big ? 0.16 : 0.08,
    gain: (big ? 0.12 : 0.07) * level,
    filter: 'lowpass',
    frequency: big ? 600 : 900,
  });
}

/** Something beaten simply folds into a soft pile of dust; nothing wet. */
export function dustyCollapse(g: Graph, level = 1): void {
  noiseBurst(g, {
    duration: 0.7,
    gain: 0.07 * level,
    filter: 'lowpass',
    frequency: 1400,
    glideTo: 250,
    attack: 0.05,
  });
  tone(g, { frequency: 120, glideTo: 50, duration: 0.4, gain: 0.07 * level });
}

export function trapSnap(g: Graph): void {
  noiseBurst(g, { duration: 0.025, gain: 0.14, filter: 'highpass', frequency: 3000 });
  tone(g, {
    frequency: 1800,
    glideTo: 600,
    duration: 0.05,
    gain: 0.06,
    wave: 'square',
    lowpass: 3000,
  });
  tone(g, { frequency: 110, duration: 0.18, gain: 0.07, at: 0.04 });
}

export function shopBell(g: Graph): void {
  for (const [pitch, gain] of [
    [1760, 0.05],
    [2349, 0.03],
    [3520, 0.015],
  ] as const) {
    tone(g, { frequency: pitch, duration: 1.1, gain });
  }
}

export function sternTone(g: Graph): void {
  tone(g, {
    frequency: 98,
    glideTo: 92,
    duration: 0.9,
    gain: 0.07,
    wave: 'sawtooth',
    lowpass: 380,
    attack: 0.08,
  });
  tone(g, {
    frequency: 147,
    duration: 0.8,
    gain: 0.04,
    wave: 'triangle',
    lowpass: 400,
    attack: 0.1,
  });
}
