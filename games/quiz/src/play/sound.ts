import type { Drone, Patch, Synth, Voice } from '@usr-games/kit';

/**
 * The show's sounds, synthesised and quiet: a bright ding for a right answer and a softer one
 * when a slip is forgiven, the buzzer, a falling note when the answer is shown, the clatter of
 * the split-flap sign and the thump of the board landing when it turns over, a rising run when a
 * streak lights the studio, the Blitz clock's last ticks and its horn, applause, Ray's slow clap,
 * the confetti cannons, and a low murmur from the audience between questions. No files; the
 * Hall's volume and mute apply to all of it.
 */

export interface ShowSound {
  right(): void;
  forgiven(): void;
  wrong(): void;
  reveal(): void;
  flip(): void;
  /** A new question on the board: the sign's letters rattle briefly. */
  rattle(): void;
  streak(): void;
  tick(urgent: boolean): void;
  horn(): void;
  turn(): void;
  applause(strength: number): void;
  slowClap(): void;
  confetti(): void;
  key(): void;
  /** The audience's murmur while a show is on. */
  murmur(on: boolean): void;
  stop(): void;
}

const tone = (
  wave: Voice['wave'],
  frequency: number,
  delay: number,
  duration: number,
  gain: number,
  extra: Partial<Voice> = {},
): Voice => ({
  wave,
  frequency,
  delay,
  duration,
  gain,
  attack: 0.005,
  decay: duration * 0.5,
  sustain: 0.25,
  release: duration * 0.4,
  ...extra,
});

function click(delay: number, gain: number, cutoff: number, duration = 0.03): Voice {
  return {
    wave: 'noise',
    delay,
    duration,
    attack: 0.001,
    decay: duration * 0.7,
    sustain: 0,
    lowpass: cutoff,
    gain,
  };
}

/** One clap: a short band of noise with a little body underneath. */
function clap(delay: number, gain: number): Voice[] {
  return [
    click(delay, gain, 2600 + Math.random() * 1400, 0.05),
    click(delay + 0.004, gain * 0.5, 900, 0.03),
  ];
}

const DING: Patch = {
  name: 'ew-right',
  gain: 0.5,
  voices: [
    tone('triangle', 1318.5, 0, 0.32, 0.5),
    tone('sine', 2637, 0, 0.22, 0.18),
    tone('triangle', 1760, 0.09, 0.5, 0.55),
    tone('sine', 3520, 0.09, 0.3, 0.12),
  ],
};

const FORGIVEN: Patch = {
  name: 'ew-forgiven',
  gain: 0.45,
  voices: [
    tone('sine', 1046.5, 0, 0.18, 0.45, { glideTo: 1174.7 }),
    tone('triangle', 1568, 0.11, 0.42, 0.45),
  ],
};

const BUZZER: Patch = {
  name: 'ew-wrong',
  gain: 0.32,
  voices: [
    tone('square', 146.8, 0, 0.42, 0.4, { lowpass: 1100, sustain: 0.8, decay: 0.05 }),
    tone('sawtooth', 155.6, 0, 0.42, 0.3, { lowpass: 900, sustain: 0.8, decay: 0.05 }),
  ],
};

const REVEAL: Patch = {
  name: 'ew-reveal',
  gain: 0.4,
  voices: [
    tone('triangle', 523.3, 0, 0.26, 0.4, { glideTo: 466.2 }),
    tone('triangle', 392, 0.24, 0.5, 0.4, { glideTo: 349.2 }),
  ],
};

function flapClatter(count: number, spread: number, gain: number): Voice[] {
  const voices: Voice[] = [];
  for (let i = 0; i < count; i++) {
    // The ticks bunch up and then spread out, as the cells settle one after another.
    const t = (i / count) ** 1.4 * spread;
    voices.push(click(t, gain * (0.7 + Math.random() * 0.5), 3200 + Math.random() * 2400, 0.018));
  }
  return voices;
}

const STREAK: Patch = {
  name: 'ew-streak',
  gain: 0.38,
  voices: [1046.5, 1318.5, 1568, 2093, 2637].map((frequency, i) =>
    tone('triangle', frequency, i * 0.055, 0.22, 0.4),
  ),
};

const HORN: Patch = {
  name: 'ew-horn',
  gain: 0.3,
  voices: [220, 277.2, 329.6].map((frequency) =>
    tone('sawtooth', frequency, 0, 0.8, 0.3, { lowpass: 1300, sustain: 0.7, attack: 0.02 }),
  ),
};

const TURN: Patch = {
  name: 'ew-turn',
  gain: 0.35,
  voices: [tone('sine', 784, 0, 0.18, 0.4), tone('sine', 1174.7, 0.1, 0.32, 0.4)],
};

const KEY: Patch = { name: 'ew-key', gain: 0.25, voices: [click(0, 0.3, 2200, 0.02)] };

const MURMUR: Patch = {
  name: 'ew-murmur',
  gain: 0.05,
  voices: [
    { wave: 'noise', duration: 1, attack: 1.2, sustain: 1, lowpass: 420, gain: 0.6 },
    { wave: 'noise', duration: 1, attack: 1.6, sustain: 1, lowpass: 900, gain: 0.15 },
  ],
};

export function createShowSound(synth: Synth): ShowSound {
  let murmur: Drone | null = null;
  return {
    right: () => synth.play(DING),
    forgiven: () => synth.play(FORGIVEN),
    wrong: () => synth.play(BUZZER),
    reveal: () => synth.play(REVEAL),
    flip: () =>
      synth.play({
        name: 'ew-flip',
        gain: 0.42,
        voices: [
          // The swoosh of the panel, the sign's clatter, and the thump as it lands.
          {
            wave: 'noise',
            delay: 0,
            duration: 0.42,
            attack: 0.16,
            decay: 0.2,
            sustain: 0,
            lowpass: 1300,
            gain: 0.35,
          },
          ...flapClatter(26, 0.75, 0.32),
          tone('sine', 98, 0.5, 0.2, 0.6, { glideTo: 70 }),
          click(0.5, 0.3, 600, 0.06),
        ],
      }),
    rattle: () => synth.play({ name: 'ew-rattle', gain: 0.3, voices: flapClatter(12, 0.35, 0.25) }),
    streak: () => synth.play(STREAK),
    tick: (urgent) =>
      synth.play({
        name: 'ew-tick',
        gain: 0.3,
        voices: [tone('square', urgent ? 1318.5 : 987.8, 0, 0.04, 0.25, { lowpass: 3000 })],
      }),
    horn: () => synth.play(HORN),
    turn: () => synth.play(TURN),
    applause: (strength) => {
      const claps = Math.round(18 + 40 * strength);
      const voices: Voice[] = [];
      for (let i = 0; i < claps; i++) voices.push(...clap(Math.random() * (0.9 + strength), 0.22));
      synth.play({ name: 'ew-applause', gain: 0.3 + 0.15 * strength, voices });
    },
    slowClap: () => {
      const voices: Voice[] = [];
      // Slow at first, then the audience joins in.
      for (let i = 0; i < 5; i++) voices.push(...clap(i * 0.62, 0.5));
      for (let i = 0; i < 46; i++) voices.push(...clap(2.9 + Math.random() * 1.8, 0.2));
      synth.play({ name: 'ew-slow-clap', gain: 0.4, voices });
    },
    confetti: () =>
      synth.play({
        name: 'ew-confetti',
        gain: 0.4,
        voices: [
          {
            wave: 'noise',
            duration: 0.25,
            attack: 0.002,
            decay: 0.2,
            sustain: 0,
            lowpass: 2400,
            gain: 0.6,
          },
          tone('sine', 120, 0, 0.18, 0.5, { glideTo: 60 }),
          {
            wave: 'noise',
            delay: 0.12,
            duration: 0.25,
            attack: 0.002,
            decay: 0.2,
            sustain: 0,
            lowpass: 2000,
            gain: 0.5,
          },
          tone('sine', 110, 0.12, 0.18, 0.45, { glideTo: 55 }),
        ],
      }),
    key: () => synth.play(KEY),
    murmur(on) {
      if (on && !murmur) murmur = synth.drone(MURMUR);
      if (!on && murmur) {
        murmur.stop(0.8);
        murmur = null;
      }
    },
    stop() {
      murmur?.stop(0.2);
      murmur = null;
    },
  };
}

/** A synth that makes no sound: the Hall's attract mode is silent. */
export const SILENT_SYNTH: Synth = {
  play() {},
  drone: () => ({ stop() {} }),
  refresh() {},
  resume: () => Promise.resolve(),
  close: () => Promise.resolve(),
};
