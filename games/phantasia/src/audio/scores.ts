import type { Patch, Voice } from '@usr-games/kit';
import { DORIAN, PENTATONIC, midiToHz, scaleHz } from './notes';
import type { Random, RingId, Score, ScoreEvent } from './types';
import { bell, breathy, chirp, click, droneVoice, noiseSwell, pluck } from './voices';

/**
 * One generative score per ring. Each is a weighted menu of small events; the scheduler picks
 * from it with a seeded random so a ring always sounds like itself without ever looping.
 */

type Layer = readonly [weight: number, make: () => ScoreEvent];

function event(name: string, voices: Voice[], wait: number, gain = 0.6): ScoreEvent {
  return { wait, patch: { name, gain, voices } };
}

function drones(name: string, voices: Voice[], gain = 1): readonly Patch[] {
  return [{ name, gain, voices }];
}

function weighted(random: Random, layers: readonly Layer[]): ScoreEvent {
  const total = layers.reduce((sum, [weight]) => sum + weight, 0);
  let roll = random.between(0, total);
  for (const [weight, make] of layers) {
    roll -= weight;
    if (roll <= 0) return make();
  }
  return (layers[layers.length - 1] as Layer)[1]();
}

/** A phrase of 2-5 scale notes walking gently up or down, never leaping far. */
function walk(random: Random, scale: readonly number[], length: number): number[] {
  let position = Math.floor(random.between(0, scale.length));
  const picked: number[] = [];
  for (let i = 0; i < length; i++) {
    picked.push(scale[position] as number);
    position = Math.min(
      scale.length - 1,
      Math.max(0, position + random.pick([-2, -1, -1, 1, 1, 2])),
    );
  }
  return picked;
}

function harpPhrase(random: Random, scale: readonly number[], gain: number, maxNotes = 5): Voice[] {
  const voices: Voice[] = [];
  let at = 0;
  for (const frequency of walk(random, scale, Math.round(random.between(2, maxNotes)))) {
    voices.push(...pluck(frequency, at, gain));
    at += random.between(0.45, 0.9);
  }
  return voices;
}

function flutePhrase(random: Random, scale: readonly number[], gain: number, breath: number) {
  const voices: Voice[] = [];
  let at = 0;
  for (const frequency of walk(random, scale, Math.round(random.between(3, 4)))) {
    const length = random.between(1.1, 1.8);
    voices.push(...breathy(frequency, at, length, gain, breath));
    at += length * 0.85;
  }
  return voices;
}

function chirpBurst(random: Random, base: number, gain: number): Voice[] {
  const count = Math.round(random.between(2, 5));
  const voices: Voice[] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    voices.push(chirp(base * random.between(0.9, 1.25), at, gain));
    at += random.between(0.1, 0.22);
  }
  return voices;
}

function cricketPulses(random: Random, gain: number): Voice[] {
  const voices: Voice[] = [];
  const pitch = random.between(4000, 4600);
  for (let i = 0; i < 4; i++) {
    voices.push({
      wave: 'sine',
      frequency: pitch,
      delay: i * 0.075,
      attack: 0.006,
      sustain: 0.6,
      release: 0.02,
      duration: 0.05,
      gain,
    });
  }
  return voices;
}

function windGust(random: Random, lowpass: number, gain: number): Voice[] {
  const length = random.between(4, 6.5);
  return [noiseSwell(0, length * 0.4, length, lowpass, gain)];
}

function leafRustle(random: Random, gain: number): Voice[] {
  const voices: Voice[] = [];
  for (let i = 0; i < 6; i++) {
    voices.push({
      wave: 'noise',
      delay: i * random.between(0.08, 0.2),
      attack: 0.02,
      sustain: 0.4,
      release: 0.05,
      duration: random.between(0.1, 0.22),
      gain,
      lowpass: 6500,
    });
  }
  return voices;
}

function owlHoot(random: Random, gain: number): Voice[] {
  const pitch = random.between(330, 400);
  return [0, 0.75, 1.2].map((delay, index) => ({
    wave: 'sine' as const,
    frequency: pitch * (index === 0 ? 1.1 : 1),
    glideTo: pitch * 0.9,
    delay,
    attack: 0.08,
    sustain: 0.7,
    release: 0.2,
    duration: index === 0 ? 0.5 : 0.35,
    gain,
    lowpass: 900,
  }));
}

function gullCry(random: Random, gain: number): Voice[] {
  const pitch = random.between(1500, 1900);
  return [0, 0.32].map((delay) => ({
    wave: 'triangle' as const,
    frequency: pitch,
    glideTo: pitch * 0.6,
    delay,
    attack: 0.03,
    sustain: 0.6,
    release: 0.08,
    duration: 0.3,
    gain,
    lowpass: 3200,
  }));
}

const heartland: Score = (() => {
  const harp = scaleHz(60, PENTATONIC, 2);
  const night = scaleHz(55, PENTATONIC, 2);
  return {
    drones: (isNight) =>
      drones('heartland-air', [droneVoice('sine', 130.8, isNight ? 0.02 : 0.03)]),
    next(random, isNight) {
      if (isNight) {
        return weighted(random, [
          [3, () => event('crickets', cricketPulses(random, 0.06), random.between(3, 7), 0.5)],
          [1, () => event('night-harp', harpPhrase(random, night, 0.18, 3), random.between(9, 16))],
        ]);
      }
      return weighted(random, [
        [3, () => event('harp', harpPhrase(random, harp, 0.22), random.between(6, 11))],
        [
          2,
          () =>
            event(
              'birdsong',
              chirpBurst(random, random.between(2600, 3600), 0.08),
              random.between(4, 9),
              0.5,
            ),
        ],
      ]);
    },
  };
})();

const emberWood: Score = (() => {
  const dorian = scaleHz(62, DORIAN, 2);
  return {
    drones: (isNight) => drones('wood-hush', [droneVoice('sine', 98, isNight ? 0.02 : 0.03, 600)]),
    next(random, isNight) {
      if (isNight) {
        return weighted(random, [
          [2, () => event('owl', owlHoot(random, 0.22), random.between(10, 20))],
          [3, () => event('night-wind', windGust(random, 600, 0.12), random.between(5, 10), 0.5)],
        ]);
      }
      return weighted(random, [
        [3, () => event('flute', flutePhrase(random, dorian, 0.2, 0.2), random.between(7, 13))],
        [
          2,
          () =>
            event(
              'gust',
              [...windGust(random, 800, 0.12), ...leafRustle(random, 0.035)],
              random.between(5, 10),
              0.5,
            ),
        ],
      ]);
    },
  };
})();

const stonefold: Score = (() => {
  const whistle = scaleHz(67, PENTATONIC, 1);
  return {
    drones: (isNight) =>
      drones('high-wind', [
        droneVoice('sine', 110, 0.02, 500),
        ...(isNight ? [] : [droneVoice('sine', 165, 0.012, 500)]),
      ]),
    next(random, isNight) {
      return weighted(random, [
        [3, () => event('hill-wind', windGust(random, 1100, 0.1), random.between(5, 9), 0.5)],
        [
          1,
          () =>
            event(
              'sheep-bell',
              [
                ...bell(random.between(1100, 1400), 0, 0.07, 1.2),
                ...bell(random.between(1100, 1400), 0.35, 0.05, 1),
              ],
              random.between(10, 20),
            ),
        ],
        [
          isNight ? 0.5 : 2,
          () =>
            event('low-whistle', flutePhrase(random, whistle, 0.16, 0.3), random.between(9, 16)),
        ],
      ]);
    },
  };
})();

const saltreach: Score = (() => ({
  drones: (isNight) =>
    drones(
      'reed',
      isNight
        ? [droneVoice('sawtooth', 82.4, 0.05, 380), droneVoice('sawtooth', 123.5, 0.025, 380)]
        : [droneVoice('sine', 82.4, 0.025)],
    ),
  next(random, isNight) {
    return weighted(random, [
      [
        4,
        () =>
          event(
            'swell',
            [noiseSwell(0, 3, 7.5, random.between(700, 1100), 0.18)],
            random.between(2, 5),
            0.6,
          ),
      ],
      [isNight ? 0 : 1.5, () => event('gulls', gullCry(random, 0.08), random.between(8, 18), 0.5)],
    ]);
  },
}))();

const frostwall: Score = (() => {
  const chimes = scaleHz(84, PENTATONIC, 1);
  return {
    drones: () => drones('thin-air', [droneVoice('sine', 220, 0.012)]),
    next(random, isNight) {
      return weighted(random, [
        [
          3,
          () =>
            event(
              'chime',
              bell(random.pick(chimes), 0, isNight ? 0.1 : 0.14, random.between(5, 7)),
              random.between(5, 11),
            ),
        ],
        [
          2,
          () => event('thin-wind', [noiseSwell(0, 2.5, 6, 2200, 0.05)], random.between(4, 8), 0.5),
        ],
      ]);
    },
  };
})();

const cinderBarrens: Score = (() => {
  const lowNotes = [49, 52, 55, 58].map(midiToHz);
  return {
    drones: () =>
      drones('ember-hum', [droneVoice('sine', 55, 0.07), droneVoice('sawtooth', 82.4, 0.03, 220)]),
    next(random) {
      return weighted(random, [
        [
          5,
          () =>
            event(
              'embers',
              Array.from({ length: Math.round(random.between(1, 4)) }, (_, i) =>
                click(i * random.between(0.05, 0.3), random.between(0.04, 0.09)),
              ),
              random.between(0.6, 2.4),
              0.5,
            ),
        ],
        [1, () => event('low-note', pluck(random.pick(lowNotes), 0, 0.2), random.between(8, 15))],
      ]);
    },
  };
})();

const lastMile: Score = (() => {
  const toll = [196, 220, 146.8];
  return {
    drones: () =>
      drones('last-drone', [droneVoice('sine', 49, 0.06), droneVoice('sine', 73.4, 0.03)]),
    next(random) {
      return event('far-bell', bell(random.pick(toll), 0, 0.1, 7), random.between(14, 26));
    },
  };
})();

const beyond: Score = (() => {
  const chords = [
    [220, 277.2, 330],
    [196, 246.9, 293.7],
    [233.1, 293.7, 349.2],
  ];
  return {
    drones: () => drones('mist-floor', [droneVoice('sine', 110, 0.03)]),
    next(random, isNight) {
      const gain = isNight ? 0.05 : 0.07;
      const voices: Voice[] = random.pick(chords).flatMap((frequency, index) =>
        [-9, 9].map((detune) => ({
          wave: 'sine' as const,
          frequency,
          detune,
          delay: index * 0.5,
          attack: 4,
          decay: 0.3,
          sustain: 1,
          release: 0.25,
          duration: 6.5,
          gain,
        })),
      );
      return event('breath-pad', voices, random.between(3.5, 6), 0.7);
    },
  };
})();

export const SCORES: Record<RingId, Score> = {
  heartland,
  'ember-wood': emberWood,
  stonefold,
  saltreach,
  frostwall,
  'cinder-barrens': cinderBarrens,
  'last-mile': lastMile,
  beyond,
};
