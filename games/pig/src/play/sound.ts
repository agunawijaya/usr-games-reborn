import type { Synth, Voice } from '@usr-games/kit';
import type { Character } from '../engine/dice/players';

/**
 * The farm's sounds, synthesised and quiet: the piglets' oinks and their whispering, a wooden
 * tok as a tile hops and a squeak as the "ay" lands, chimes for a right answer, wooden dice
 * clattering in the trough, a muddy splash, the animals' calls and an oink chorus for a win.
 * No files; the Hall's volume and mute apply to all of it.
 */

export interface FarmSound {
  oink(pitch?: number): void;
  whisper(): void;
  hop(): void;
  squeak(): void;
  right(): void;
  wrong(): void;
  clatter(strength: number): void;
  splash(): void;
  call(character: Character): void;
  chorus(): void;
  farmer(): void;
}

function noise(delay: number, duration: number, gain: number, lowpass: number): Voice {
  return {
    wave: 'noise',
    delay,
    duration,
    attack: 0.004,
    decay: duration * 0.8,
    sustain: 0,
    lowpass,
    gain,
  };
}

function tone(
  wave: Voice['wave'],
  frequency: number,
  delay: number,
  duration: number,
  gain: number,
  glideTo?: number,
  lowpass?: number,
): Voice {
  return {
    wave,
    frequency,
    glideTo,
    delay,
    duration,
    attack: 0.008,
    decay: duration * 0.5,
    sustain: 0.3,
    release: duration * 0.4,
    gain,
    lowpass,
  };
}

/** A grunt: a buzzy low tone falling in pitch, through a muffled filter, with breath. */
function grunt(delay: number, pitch: number, gain: number): Voice[] {
  return [
    tone('sawtooth', 210 * pitch, delay, 0.13, gain, 140 * pitch, 900),
    noise(delay, 0.1, gain * 0.5, 700),
  ];
}

export function createFarmSound(synth: Synth): FarmSound {
  let lastWhisper = 0;
  const play = (name: string, voices: Voice[], gain = 1) => synth.play({ name, voices, gain });
  return {
    oink(pitch = 1.2) {
      play('oink', [...grunt(0, pitch, 0.22), ...grunt(0.17, pitch * 1.08, 0.18)]);
    },
    whisper() {
      // Rate-limited: one soft breath of "psst" per word or so, never a hiss.
      const now = performance.now();
      if (now - lastWhisper < 140) return;
      lastWhisper = now;
      play('whisper', [noise(0, 0.07, 0.05, 5200), noise(0.05, 0.05, 0.03, 3600)]);
    },
    hop() {
      play('hop', [tone('triangle', 540, 0, 0.06, 0.16, 460), noise(0, 0.02, 0.08, 2600)]);
    },
    squeak() {
      play('squeak', [
        tone('sine', 1300, 0, 0.1, 0.12, 2300),
        tone('sine', 2200, 0.08, 0.06, 0.06, 1800),
      ]);
    },
    right() {
      play('right', [tone('sine', 660, 0, 0.14, 0.16), tone('sine', 990, 0.09, 0.2, 0.14)]);
    },
    wrong() {
      play('wrong', [tone('triangle', 260, 0, 0.18, 0.14, 200)]);
    },
    clatter(strength) {
      const gain = 0.08 + strength * 0.2;
      play('clatter', [
        noise(0, 0.05, gain, 2400),
        tone('triangle', 330 + strength * 120, 0, 0.05, gain * 0.7, 280),
      ]);
    },
    splash() {
      play('splash', [
        noise(0, 0.12, 0.3, 1800),
        noise(0.04, 0.25, 0.22, 900),
        noise(0.1, 0.35, 0.14, 500),
        tone('sine', 320, 0, 0.2, 0.18, 110),
      ]);
    },
    call(character) {
      if (character === 'hen') {
        play(
          'cluck',
          [0, 0.11, 0.26].map((d, i) => tone('square', 760 - i * 60, d, 0.06, 0.07, 560, 2200)),
        );
      } else if (character === 'cow') {
        play('moo', [
          { ...tone('sawtooth', 150, 0, 0.7, 0.14, 118, 650), attack: 0.12 },
          noise(0, 0.6, 0.03, 400),
        ]);
      } else if (character === 'goat') {
        // A bleat: the same note nudged up and down, so it wavers.
        play(
          'bleat',
          [0, 0.07, 0.14, 0.21].map((d, i) =>
            tone('sawtooth', i % 2 ? 450 : 410, d, 0.09, 0.08, undefined, 1500),
          ),
        );
      } else {
        play('yip', [
          tone('square', 880, 0, 0.07, 0.07, 1300, 2600),
          tone('square', 920, 0.12, 0.07, 0.06, 1400, 2600),
        ]);
      }
    },
    chorus() {
      const voices: Voice[] = [];
      [1.3, 1.0, 1.5, 1.15, 1.4].forEach((pitch, i) =>
        voices.push(...grunt(i * 0.13, pitch, 0.13)),
      );
      voices.push(
        tone('sine', 523, 0.3, 0.3, 0.1),
        tone('sine', 659, 0.42, 0.3, 0.1),
        tone('sine', 784, 0.54, 0.45, 0.1),
      );
      play('chorus', voices);
    },
    farmer() {
      // "Aha!": a warm rising hum.
      play('farmer', [
        tone('triangle', 196, 0, 0.18, 0.14, 262),
        tone('triangle', 262, 0.16, 0.3, 0.14, 330),
      ]);
    },
  };
}
