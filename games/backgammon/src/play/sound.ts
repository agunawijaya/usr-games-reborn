import type { Synth, Voice } from '@usr-games/kit';

/**
 * The table's sounds, synthesised and quiet: bone dice knocking on wood as they land, the click
 * of a checker set down on a point (a duller thud into the tray), the cube's heavier knock, and
 * the home cascade, a run of clicks climbing to a warm chord. No files; the Hall's volume and
 * mute apply to all of it.
 */

export interface TableSound {
  /** One die striking the wood, `strength` 0–1. */
  diceKnock(strength: number): void;
  /** A checker set down; `hit` adds the knock of the one sent to the bar. */
  checker(hit: boolean): void;
  tray(): void;
  pickUp(): void;
  cube(): void;
  /** A move the rules do not allow: a soft, low wooden tock, never a buzzer. */
  refuse(): void;
  cascade(gammon: boolean): void;
  lessonDone(): void;
}

function knock(delay: number, pitch: number, gain: number, length = 0.05): Voice[] {
  return [
    {
      wave: 'triangle',
      frequency: pitch,
      glideTo: pitch * 0.82,
      delay,
      duration: length,
      attack: 0.002,
      decay: length * 0.7,
      sustain: 0,
      gain,
      lowpass: 2400,
    },
    {
      wave: 'noise',
      delay,
      duration: length * 0.6,
      attack: 0.001,
      decay: length * 0.4,
      sustain: 0,
      gain: gain * 0.55,
      lowpass: 3200,
    },
  ];
}

function chime(delay: number, frequency: number, gain: number): Voice {
  return {
    wave: 'sine',
    frequency,
    delay,
    duration: 0.9,
    attack: 0.01,
    decay: 0.4,
    sustain: 0.25,
    release: 0.45,
    gain,
  };
}

export function createTableSound(synth: Synth): TableSound {
  const play = (name: string, voices: Voice[], gain = 1) => synth.play({ name, voices, gain });
  return {
    diceKnock(strength) {
      const pitch = 900 + Math.random() * 500;
      play('dice', knock(0, pitch, 0.08 + strength * 0.16, 0.04));
    },
    checker(hit) {
      const voices = knock(0, 520 + Math.random() * 60, 0.2, 0.07);
      if (hit) voices.push(...knock(0.09, 360, 0.18, 0.09));
      play('checker', voices);
    },
    tray() {
      play('tray', knock(0, 300, 0.2, 0.1));
    },
    pickUp() {
      play('pick-up', knock(0, 760, 0.07, 0.03));
    },
    cube() {
      play('cube', [...knock(0, 210, 0.26, 0.12), ...knock(0.11, 240, 0.14, 0.08)]);
    },
    refuse() {
      play('refuse', knock(0, 180, 0.14, 0.12));
    },
    cascade(gammon) {
      const voices: Voice[] = [];
      for (let i = 0; i < 6; i++) voices.push(...knock(i * 0.07, 480 + i * 70, 0.1, 0.05));
      const root = 392;
      for (const [i, ratio] of [1, 1.25, 1.5, gammon ? 2 : 1.875].entries()) {
        voices.push(chime(0.45 + i * 0.06, root * ratio, 0.07));
      }
      play('cascade', voices);
    },
    lessonDone() {
      play('lesson', [chime(0, 523, 0.07), chime(0.12, 659, 0.07), chime(0.24, 784, 0.07)]);
    },
  };
}
