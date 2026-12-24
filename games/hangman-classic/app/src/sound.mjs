// Every sound of Escape the Gallows is defined here, as WebAudio recipes (no samples, no files).
// Each of the five rooms has its own voice: a pluck for a right letter, a muted note and a hint of
// the room's trap for a wrong one, a rising arpeggio when the word is solved and two slow falling
// notes when the room is lost. All of it is gentle on purpose: the room is tense, the sound is not.
//
// The game page announces `gallows:guess`, `gallows:end` and `gallows:hold` (index.html);
// bindSounds() turns those into cues. synth.mjs holds the rules about when a cue may play.

import { createSynth } from './synth.mjs';

/** A major pentatonic run (ratios to the room's base note): every right letter climbs it. */
const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
const ARPEGGIO = [1, 5 / 4, 3 / 2, 2];
const ARPEGGIO_STEP = 0.07;

/** Per room: how a note sounds, how a trap is hinted at, and the two notes of a lost room. */
const ROOMS = {
  // The hold: a wooden knock, water sloshing against the hull.
  pirate: {
    note(kit, ratio, at, level) {
      kit.tone({ freq: [[0, 300 * ratio], [0.09, 180 * ratio]], at, dur: 0.11, peak: 0.5 * level });
      kit.noise({ filter: { type: 'lowpass', freq: 700 }, at, dur: 0.03, peak: 0.15 * level });
    },
    trap(kit, at) {
      kit.noise({ filter: { type: 'lowpass', freq: [[0, 400], [0.16, 1000], [0.32, 350]], q: 0.9 }, at, dur: 0.32, peak: 0.22, attack: 0.1 });
    },
    lost: [294, 220],
  },
  // The lab: a glass tink and a hiss of gas.
  lab: {
    note(kit, ratio, at, level) {
      const ring = level < 1 ? 0.7 : 1;
      kit.tone({ freq: 1760 * ratio, at, dur: 0.2 * ring, peak: 0.22 * level, attack: 0.002 });
      kit.tone({ freq: 1760 * ratio * 2.76, at, dur: 0.12 * ring, peak: 0.08 * level, attack: 0.002 });
    },
    trap(kit, at) {
      kit.noise({ filter: { type: 'highpass', freq: 5000 }, at, dur: 0.3, peak: 0.12, attack: 0.03 });
    },
    lost: [349, 262],
  },
  // The tomb: a dry clay tap and sand trickling down.
  temple: {
    note(kit, ratio, at, level) {
      kit.tone({ type: 'triangle', freq: [[0, 420 * ratio], [0.07, 300 * ratio]], at, dur: 0.09, peak: 0.4 * level });
      kit.noise({ filter: { type: 'bandpass', freq: 1800, q: 1.2 }, at, dur: 0.03, peak: 0.12 * level });
    },
    trap(kit, at) {
      // Grains: a handful of tiny hissing ticks, unevenly spaced so it reads as sand and not rain.
      for (let grain = 0; grain < 7; grain++) {
        const wobble = (grain * 37) % 11 / 400;
        kit.noise({ filter: { type: 'bandpass', freq: 3200, q: 2 }, at: at + grain * 0.045 + wobble, dur: 0.03, peak: 0.1 });
      }
    },
    lost: [262, 196],
  },
  // The crypt: a low bell, a candle guttering.
  crypt: {
    // In the arpeggio (where `level` is below 1) glass and bell ring shorter, so the run ends in 0.4 s.
    note(kit, ratio, at, level) {
      const base = 196 * ratio;
      const ring = level < 1 ? 0.45 : 1;
      kit.tone({ freq: base, at, dur: 0.36 * ring, peak: 0.35 * level, attack: 0.006 });
      kit.tone({ freq: base * 2, at, dur: 0.3 * ring, peak: 0.12 * level, attack: 0.006 });
      kit.tone({ freq: base * 2.76, at, dur: 0.18 * ring, peak: 0.05 * level, attack: 0.006 });
    },
    trap(kit, at) {
      kit.noise({ filter: { type: 'bandpass', freq: [[0, 900], [0.2, 350]], q: 1.5 }, at, dur: 0.2, peak: 0.16, attack: 0.02 });
      kit.noise({ filter: { type: 'bandpass', freq: 500, q: 1.5 }, at: at + 0.22, dur: 0.08, peak: 0.08, attack: 0.01 });
    },
    lost: [220, 165],
  },
  // The space bridge: a short blip and one soft alarm chirp.
  void: {
    note(kit, ratio, at, level) {
      kit.tone({ freq: 880 * ratio, at, dur: 0.09, peak: 0.25 * level, attack: 0.003 });
    },
    trap(kit, at) {
      kit.tone({ freq: 1040, at, dur: 0.12, peak: 0.18, attack: 0.005 });
    },
    lost: [330, 247],
  },
};

const roomOf = (theme) => ROOMS[theme] ?? ROOMS.pirate;

/** @param {ReturnType<typeof createSynth>} synth */
export function createSounds(synth) {
  return {
    /** A letter in the word. `step` counts the letters found so far, and the pitch climbs with it. */
    correct(theme, step) {
      const ratio = PENTATONIC[Math.max(0, step - 1) % PENTATONIC.length];
      synth.play('correct', (kit) => roomOf(theme).note(kit, ratio, 0, 1), 45);
    },

    /** A letter that is not: a muted low note, then the room's trap. */
    wrong(theme) {
      synth.play('wrong', (kit) => {
        kit.tone({ type: 'triangle', freq: [[0, 150], [0.18, 105]], dur: 0.2, peak: 0.3 });
        roomOf(theme).trap(kit, 0.04);
      }, 120);
    },

    /** The last letter: the room's own note, run upward. */
    solved(theme) {
      synth.play('solved', (kit) => {
        ARPEGGIO.forEach((ratio, i) => roomOf(theme).note(kit, ratio, i * ARPEGGIO_STEP, 0.9));
      }, 400);
    },

    /** The room is lost: two slow notes falling, gently. About half a second, the longest cue here. */
    lost(theme) {
      const [first, second] = roomOf(theme).lost;
      synth.play('lost', (kit) => {
        kit.tone({ freq: first, dur: 0.3, peak: 0.28, attack: 0.02 });
        kit.tone({ freq: second, at: 0.2, dur: 0.38, peak: 0.26, attack: 0.02 });
      }, 600);
    },
  };
}

/**
 * Listens to the page's own announcements and keeps the synth held while the game is.
 * @param {EventTarget} target
 * @param {ReturnType<typeof createSounds>} sounds
 * @param {ReturnType<typeof createSynth>} synth
 */
export function bindSounds(target, sounds, synth) {
  target.addEventListener('gallows:guess', (event) => {
    const { theme, hit, solved, found } = event.detail;
    if (solved) sounds.solved(theme);
    else if (hit) sounds.correct(theme, found);
    else sounds.wrong(theme);
  });
  target.addEventListener('gallows:end', (event) => {
    if (event.detail.outcome === 'loss') sounds.lost(event.detail.theme);
  });
  target.addEventListener('gallows:hold', (event) => synth.hold('game', event.detail.held));
}

export const synth = createSynth();
export const sounds = createSounds(synth);
