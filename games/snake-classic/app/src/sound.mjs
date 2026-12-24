// Every sound of Talon's Shadow is defined here, as WebAudio recipes (no samples, no files).
// A snake in a field, a bird of prey hunting it: the field breathes (a very soft grass rustle),
// fruit is eaten with a round wooden "tok", the bird's shadow comes on as a low airy whoosh that
// swells as it nears, and its swoop is a short falling whistle. Being caught is a soft muffled
// thud, never a scare. synth.mjs holds the rules about when a cue may play.
//
// The game reports what happens on window.TalonGame's event stream; onEvent() maps it to cues.

import { createSynth } from './synth.mjs';

/** The first three notes of a major pentatonic: root, third and fifth, for the way out. */
const ESCAPE_NOTES = [523.25, 659.25, 783.99];
const ESCAPE_STEP = 0.09;

const SILENT = 0.0001;

/**
 * @param {ReturnType<typeof createSynth>} synth
 * @param {{ eagle?: () => { lockMs?: number, diveMs?: number } }} [world]  what the field says about the bird
 */
export function createSounds(synth, { eagle = () => ({}) } = {}) {
  let goal = Infinity;
  let reachedGoal = false;
  // The whooshes of the bird's approach, so that a flight ending can cut them short.
  let approach = [];

  /** The field's own breath: filtered noise under a gentle rise and fall that never quite repeats. */
  const rustle = synth.bed((kit) => {
    const context = kit.context;
    const t = context.currentTime;
    const source = context.createBufferSource();
    const low = context.createBiquadFilter();
    const high = context.createBiquadFilter();
    const level = context.createGain();
    source.buffer = kit.noiseBuffer;
    source.loop = true;
    high.type = 'highpass';
    high.frequency.value = 900;
    low.type = 'lowpass';
    low.frequency.value = 3200;
    level.gain.setValueAtTime(SILENT, t);
    level.gain.linearRampToValueAtTime(0.08, t + 1.2);
    source.connect(high).connect(low).connect(level).connect(kit.output);
    // Two swells at unrelated speeds: together they wander like wind over grass.
    const swells = [[0.11, 0.035], [0.29, 0.02]].map(([rate, depth]) => {
      const swell = context.createOscillator();
      const amount = context.createGain();
      swell.frequency.value = rate;
      amount.gain.value = depth;
      swell.connect(amount).connect(level.gain);
      swell.start(t);
      return swell;
    });
    source.start(t, Math.random());
    return () => {
      const now = context.currentTime;
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(0, now, 0.15);
      for (const node of [source, ...swells]) node.stop(now + 0.8);
    };
  });

  /** Lets one whoosh die away quickly, at once when a flight ends under it. */
  function cutApproach() {
    for (const { gain, context } of approach) {
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.05);
    }
    approach = [];
  }

  /** A low band of air that grows over `seconds`. `strength` is the loudest it gets. */
  function whoosh(name, seconds, from, to, strength) {
    synth.play(name, (kit) => {
      const voice = kit.noise({
        filter: { type: 'bandpass', freq: [[0, from], [seconds, to]], q: 0.7 },
        dur: seconds,
        env: [[0, SILENT], [seconds * 0.94, strength], [seconds, SILENT]],
      });
      approach.push({ gain: voice.gain, context: kit.context });
    }, 200);
  }

  return {
    /** The goal count that earns the bright overtone when fruit reaches it; Infinity for none. */
    setGoal(count) {
      goal = count;
    },

    /** The round wooden "tok" of fruit eaten; reaching the goal count adds a little higher ring. */
    pickup(carried) {
      const reached = carried >= goal && !reachedGoal;
      if (reached) reachedGoal = true;
      synth.play('pickup', (kit) => {
        kit.tone({ freq: [[0, 520], [0.09, 380]], dur: 0.09, peak: 0.5 });
        if (reached) kit.tone({ freq: [[0, 1040], [0.09, 760]], at: 0.02, dur: 0.14, peak: 0.12 });
      }, 30);
    },

    /** The bird takes aim: its shadow starts to come on, over the time it takes to lock. */
    shadow(quarryIsYou) {
      const seconds = Math.max(0.5, (eagle().lockMs ?? 1500) / 1000);
      whoosh('shadow', seconds, 220, 520, quarryIsYou ? 0.35 : 0.12);
    },

    /** The dive: a falling whistle, and the whoosh swells over the dive's own length. */
    swoop(quarryIsYou) {
      const seconds = Math.max(0.4, (eagle().diveMs ?? 1100) / 1000);
      synth.play('swoop', (kit) => {
        kit.tone({ freq: [[0, 1500], [0.32, 520]], dur: 0.34, peak: quarryIsYou ? 0.14 : 0.05, attack: 0.03 });
      }, 200);
      whoosh('dive', seconds, 400, 1100, quarryIsYou ? 0.5 : 0.15);
    },

    /** A peck that knocks fruit loose: one dry click. */
    peck() {
      synth.play('peck', (kit) => {
        kit.noise({ filter: { type: 'bandpass', freq: 3000, q: 1.5 }, dur: 0.02, peak: 0.7, attack: 0.001 });
        kit.tone({ freq: 1400, dur: 0.012, peak: 0.12, attack: 0.001 });
      }, 60);
    },

    /** Shedding the tail: a quick paper rip, the noise torn in three catches. */
    shed() {
      synth.play('shed', (kit) => {
        kit.noise({
          filter: { type: 'highpass', freq: [[0, 1500], [0.22, 5200]], q: 0.8 },
          dur: 0.22,
          env: [[0, SILENT], [0.01, 0.3], [0.05, 0.1], [0.07, 0.3], [0.12, 0.12], [0.15, 0.25], [0.22, SILENT]],
        });
      }, 300);
    },

    /** Away over an edge: three light plucks climbing a pentatonic. */
    escape() {
      synth.play('escape', (kit) => {
        ESCAPE_NOTES.forEach((freq, i) => kit.tone({ type: 'triangle', freq, at: i * ESCAPE_STEP, dur: 0.18, peak: 0.3, attack: 0.003 }));
      }, 500);
    },

    /** Caught: a soft, muffled thud. */
    caught() {
      synth.play('caught', (kit) => {
        kit.tone({ freq: [[0, 110], [0.2, 70]], dur: 0.25, peak: 0.5, attack: 0.01 });
        kit.noise({ filter: { type: 'lowpass', freq: 200 }, dur: 0.08, peak: 0.2, attack: 0.005 });
      }, 500);
    },

    /** The field's breath: on while a flight or a challenge is under way. */
    fieldOpens() {
      reachedGoal = false;
      approach = [];
      rustle.on();
    },

    /** A flight is over or given up: the breath and any whoosh in the air die away. */
    fieldCloses() {
      rustle.off();
      cutApproach();
    },

    /**
     * What the game says happens on the field.
     * @param {{ type: string, score?: number, quarry?: string }} event
     */
    onEvent(event) {
      switch (event.type) {
        case 'start':
          this.fieldOpens();
          break;
        case 'pickup':
          this.pickup(event.score ?? 0);
          break;
        case 'lock':
          this.shadow(event.quarry === 'you');
          break;
        case 'dive':
          this.swoop(event.quarry === 'you');
          break;
        case 'pecked':
          this.peck();
          break;
        case 'shed':
          this.shed();
          break;
        case 'escape':
          this.fieldCloses();
          this.escape();
          break;
        case 'caught':
          this.fieldCloses();
          this.caught();
          break;
        case 'challenge-over':
          this.fieldCloses();
          break;
      }
    },
  };
}

export const synth = createSynth();
export const sounds = createSounds(synth, { eagle: () => globalThis.TalonGame?.peek().eagle ?? {} });
