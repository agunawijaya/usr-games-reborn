/** Creature voices, grouped by how things of that kind would sound. */
import { noiseBurst, tone, vary, type Graph } from './graph';

export type VoiceGroup =
  'rat' | 'hound' | 'bat' | 'insect' | 'blob' | 'snake' | 'big' | 'ghost' | 'folk';

const GROUPS: Record<string, readonly string[]> = {
  rat: ['giant rat', 'leprechaun', 'chameleon'],
  hound: ['jackal', 'large dog', 'jaguar', 'leocrotta', 'wumpus', 'unicorn', 'centaur'],
  bat: ['bat', 'tengu'],
  insect: ['giant ant', 'killer bee', 'giant beetle', 'scorpion', 'xan', 'yellow light'],
  blob: [
    'acid blob',
    'quivering blob',
    'gelatinous cube',
    'violet fungi',
    'floating eye',
    'mimic',
    'lurker above',
    'trapper',
    'piercer',
    'fog cloud',
    'freezing sphere',
    'giant eel',
    'rust monster',
  ],
  snake: ['snake', 'cockatrice', 'long worm', 'purple worm'],
  big: [
    'troll',
    'ettin',
    'owlbear',
    'yeti',
    'dragon',
    'umber hulk',
    'minotaur',
    'zruty',
    'demon',
    'xorn',
    'zombie',
  ],
  ghost: ['ghost', 'wraith', 'vampire', 'stalker', 'homunculus', 'quasit', 'imp', 'nymph', 'nurse'],
};

const GROUP_BY_KIND = new Map<string, VoiceGroup>(
  Object.entries(GROUPS).flatMap(([group, kinds]) =>
    kinds.map((kind) => [kind, group as VoiceGroup]),
  ),
);

export function voiceGroup(kind: string | undefined): VoiceGroup {
  return (kind && GROUP_BY_KIND.get(kind)) || 'folk';
}

/** How much of a voice reaches the hero: full when close, a murmur far away, nothing past the lantern's world. */
export function distanceLevel(tiles: number | undefined): number {
  if (tiles === undefined) return 1;
  if (tiles > 18) return 0;
  return Math.max(0.1, 1 / (1 + 0.3 * tiles));
}

export function creatureVoice(g: Graph, kind: string | undefined, level: number): void {
  if (level <= 0) return;
  VOICES[voiceGroup(kind)](g, level);
}

const VOICES: Record<VoiceGroup, (g: Graph, level: number) => void> = {
  rat(g, level) {
    for (const at of [0, 0.09]) {
      tone(g, {
        frequency: vary(2300),
        glideTo: 3300,
        duration: 0.07,
        gain: 0.04 * level,
        at,
        wave: 'triangle',
      });
    }
  },
  hound(g, level) {
    tone(g, {
      frequency: vary(95),
      glideTo: 70,
      duration: 0.55,
      gain: 0.07 * level,
      wave: 'sawtooth',
      lowpass: 320,
      attack: 0.1,
    });
    noiseBurst(g, {
      duration: 0.5,
      gain: 0.04 * level,
      filter: 'bandpass',
      frequency: 300,
      q: 2,
      attack: 0.1,
    });
  },
  bat(g, level) {
    for (let i = 0; i < 6; i += 1) {
      noiseBurst(g, {
        duration: 0.05,
        gain: 0.05 * level,
        filter: 'bandpass',
        frequency: 700,
        q: 1.5,
        at: i * 0.06,
        attack: 0.012,
      });
    }
    tone(g, { frequency: 4200, glideTo: 5200, duration: 0.05, gain: 0.015 * level, at: 0.12 });
  },
  insect(g, level) {
    tone(g, {
      frequency: vary(210),
      duration: 0.4,
      gain: 0.03 * level,
      wave: 'sawtooth',
      lowpass: 1500,
      attack: 0.08,
    });
    for (let i = 0; i < 4; i += 1) {
      noiseBurst(g, {
        duration: 0.03,
        gain: 0.03 * level,
        filter: 'highpass',
        frequency: 5000,
        at: i * 0.08,
      });
    }
  },
  blob(g, level) {
    noiseBurst(g, {
      duration: 0.35,
      gain: 0.07 * level,
      filter: 'bandpass',
      frequency: 250,
      glideTo: 700,
      q: 3,
      attack: 0.05,
    });
    tone(g, { frequency: 160, glideTo: 320, duration: 0.2, gain: 0.04 * level, at: 0.05 });
  },
  snake(g, level) {
    noiseBurst(g, {
      duration: 0.7,
      gain: 0.05 * level,
      filter: 'highpass',
      frequency: 4500,
      attack: 0.15,
    });
  },
  big(g, level) {
    tone(g, {
      frequency: vary(48),
      glideTo: 38,
      duration: 1.1,
      gain: 0.14 * level,
      wave: 'sawtooth',
      lowpass: 150,
      attack: 0.25,
    });
    noiseBurst(g, {
      duration: 0.9,
      gain: 0.05 * level,
      filter: 'lowpass',
      frequency: 200,
      attack: 0.25,
    });
  },
  ghost(g, level) {
    noiseBurst(g, {
      duration: 1.4,
      gain: 0.05 * level,
      filter: 'bandpass',
      frequency: 900,
      glideTo: 1500,
      q: 6,
      attack: 0.5,
    });
    tone(g, {
      frequency: vary(330),
      glideTo: 290,
      duration: 1.3,
      gain: 0.015 * level,
      attack: 0.5,
    });
  },
  folk(g, level) {
    tone(g, {
      frequency: vary(130),
      glideTo: 100,
      duration: 0.25,
      gain: 0.05 * level,
      wave: 'sawtooth',
      lowpass: 500,
      attack: 0.04,
    });
  },
};

export function dogPants(g: Graph): void {
  for (let i = 0; i < 3; i += 1) {
    noiseBurst(g, {
      duration: 0.14,
      gain: 0.035,
      filter: 'bandpass',
      frequency: 1700,
      q: 1,
      at: i * 0.26,
      attack: 0.04,
    });
  }
}

export function pawPatter(g: Graph): void {
  for (let i = 0; i < 4; i += 1) {
    noiseBurst(g, {
      duration: 0.03,
      gain: 0.04,
      filter: 'lowpass',
      frequency: 800,
      at: i * 0.09 + (i % 2) * 0.02,
    });
  }
}

export function catChirp(g: Graph): void {
  tone(g, {
    frequency: 620,
    glideTo: 980,
    duration: 0.14,
    gain: 0.04,
    wave: 'triangle',
    lowpass: 2000,
  });
  tone(g, {
    frequency: 760,
    glideTo: 1100,
    duration: 0.1,
    gain: 0.03,
    wave: 'triangle',
    at: 0.16,
    lowpass: 2000,
  });
}

export function catPurr(g: Graph): void {
  for (let i = 0; i < 16; i += 1) {
    noiseBurst(g, {
      duration: 0.05,
      gain: 0.03,
      filter: 'lowpass',
      frequency: 220,
      at: i * 0.07,
      attack: 0.015,
    });
  }
}
