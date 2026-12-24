// Every sound of Broken Well is defined here, as WebAudio recipes (no samples, no files). It is
// stone on stone: gravel ticks as a block slides, a scrape as it turns, a heavy dull thunk when it
// lands, a crumbling cascade when a row gives way, a low rumble when the rubble rises, and a warm
// struck-bar chime when the shift is done. synth.mjs holds the rules about when a cue may play.
//
// The engine (engine.js) has no event hooks and its rules stay untouched, so the sounds are
// found by looking at the live game once a frame: observe() compares what the game is now with
// what it was and names what happened (changesBetween).

import { createSynth } from './synth.mjs';

const SILENT = 0.0001;
/** The longest cascade is for four rows; each row clears its own handful of stones. */
const GRAINS_PER_ROW = 2;
const GRAINS_BASE = 4;

/**
 * What the game looks like for the sounds' purposes.
 * @param {object | null} game  the engine's WellGame
 */
export function snapshot(game) {
  const piece = game?.current ?? null;
  return {
    game,
    hasPiece: Boolean(piece),
    x: piece?.x ?? 0,
    y: piece?.y ?? 0,
    rotation: piece?.rotation ?? 0,
    locked: game?.piecesLocked ?? 0,
    hardDrops: game?.hardDrops ?? 0,
    lines: game?.lines ?? 0,
    rubble: game?.rubbleRowsSurvived ?? 0,
    softDropping: Boolean(game?.keys?.down),
  };
}

/**
 * Names what happened between two frames of the same shift, in the order it is heard.
 * @returns {Array<{ cue: 'move' | 'rotate' | 'softDrop' | 'lock' | 'clear' | 'flood', hard?: boolean, rows?: number }>}
 */
export function changesBetween(before, now) {
  if (!before || before.game !== now.game) return [];
  const heard = [];
  if (now.locked > before.locked) {
    heard.push({ cue: 'lock', hard: now.hardDrops > before.hardDrops });
    if (now.lines > before.lines) heard.push({ cue: 'clear', rows: now.lines - before.lines });
  } else if (before.hasPiece && now.hasPiece) {
    if (now.rotation !== before.rotation) heard.push({ cue: 'rotate' });
    else if (now.x !== before.x) heard.push({ cue: 'move' });
    else if (now.y > before.y && now.softDropping) heard.push({ cue: 'softDrop' });
  }
  if (now.rubble > before.rubble) heard.push({ cue: 'flood' });
  return heard;
}

/** @param {ReturnType<typeof createSynth>} synth */
export function createSounds(synth) {
  let before = null;

  const cues = {
    /** A block slides a column: a tiny gravel tick. */
    move() {
      synth.play('move', (kit) => {
        kit.noise({ filter: { type: 'highpass', freq: 3500 }, dur: 0.025, peak: 0.25, attack: 0.002 });
      }, 30);
    },

    /** A block turns: a short stone scrape. */
    rotate() {
      synth.play('rotate', (kit) => {
        kit.noise({
          filter: { type: 'bandpass', freq: [[0, 900], [0.09, 1600]], q: 1.2 },
          dur: 0.09,
          env: [[0, SILENT], [0.01, 0.25], [0.04, 0.12], [0.06, 0.22], [0.09, SILENT]],
        });
      }, 50);
    },

    /** One row of a soft drop: barely there. */
    softDrop() {
      synth.play('softDrop', (kit) => {
        kit.noise({ filter: { type: 'bandpass', freq: 1200, q: 0.8 }, dur: 0.015, peak: 0.08, attack: 0.002 });
      }, 45);
    },

    /** A block lands: a heavy dull thunk, firmer for a hard drop than for a slow settle. */
    lock(hard) {
      const weight = hard ? 1 : 0.7;
      synth.play('lock', (kit) => {
        kit.tone({ freq: [[0, 95], [0.14, 70]], dur: 0.16, peak: 0.6 * weight, attack: 0.003 });
        kit.noise({ filter: { type: 'lowpass', freq: 400 }, dur: 0.04, peak: 0.3 * weight, attack: 0.001 });
      }, 60);
    },

    /** Rows give way: stones fall in a cascade whose pitch drops, longer and fuller for more rows. */
    clear(rows) {
      synth.play('clear', (kit) => {
        const fullRows = Math.min(rows, 4);
        const grains = GRAINS_BASE + GRAINS_PER_ROW * fullRows;
        const span = 0.3 + 0.03 * fullRows;
        for (let i = 0; i < grains; i++) {
          const along = i / (grains - 1);
          // Later stones are lower and a little further apart, as a pile settles.
          const at = 0.05 + span * along * along * 0.5 + span * along * 0.5;
          kit.noise({
            filter: { type: 'bandpass', freq: 2400 * 0.2 ** along, q: 1.4 },
            at,
            dur: 0.05,
            peak: 0.4 + 0.05 * fullRows,
            attack: 0.003,
          });
        }
        if (fullRows >= 3) kit.tone({ freq: [[0, 80], [0.4, 55]], at: 0.05, dur: 0.45, peak: 0.25, attack: 0.04 });
      }, 150);
    },

    /** The rubble rises: a low, distant rumble that swells and fades. About a second. */
    flood() {
      synth.play('flood', (kit) => {
        kit.noise({ filter: { type: 'lowpass', freq: [[0, 120], [0.45, 190], [0.95, 100]], q: 0.9 }, dur: 0.95, peak: 0.5, attack: 0.35 });
        kit.tone({ freq: 70, dur: 0.95, peak: 0.22, attack: 0.35 });
      }, 400);
    },

    /** The shift is done: a warm two-note chime, like a struck metal bar. About a second. */
    shiftComplete() {
      synth.play('shiftComplete', (kit) => {
        // A beat late, so it follows the last stones down instead of landing on them.
        kit.tone({ type: 'triangle', freq: 440, at: 0.25, dur: 0.8, peak: 0.3, attack: 0.004 });
        kit.tone({ freq: 880, at: 0.25, dur: 0.5, peak: 0.05, attack: 0.004 });
        kit.tone({ type: 'triangle', freq: 659.25, at: 0.41, dur: 0.8, peak: 0.26, attack: 0.004 });
        kit.tone({ freq: 1318.5, at: 0.41, dur: 0.5, peak: 0.045, attack: 0.004 });
      }, 1500);
    },
  };

  return {
    ...cues,

    /** A new shift: the first look at it has nothing to compare with. */
    reset() {
      before = null;
    },

    /** Looks at the well once and plays whatever has changed since the last look. */
    observe(game) {
      const now = snapshot(game);
      for (const change of changesBetween(before, now)) {
        if (change.cue === 'lock') cues.lock(change.hard);
        else if (change.cue === 'clear') cues.clear(change.rows);
        else cues[change.cue]();
      }
      before = now;
    },
  };
}

export const synth = createSynth();
export const sounds = createSounds(synth);
