// A small WebAudio voice box for this game's cues: oscillators and noise generated in code, one
// master gain in front of the speakers, nothing loaded. The game's sounds live in sound.mjs; this
// file only knows how to make them safely:
//  - the AudioContext is made on the first key, click or touch (browsers refuse it earlier);
//  - the Hall's mute and volume set the master gain, its pause and a hidden page suspend the context;
//  - a cue that fires again within its gap, or while many voices still ring, is dropped, so fast
//    play never piles up into noise.
//
// Envelopes and sweeps are lists of [seconds, value] points joined by exponential ramps.

/** The master gain at the Hall's default volume: sound here is meant to sit low under the play. */
export const MASTER_AT_HALL_DEFAULT = 0.25;

const SILENT = 0.0001;
const MAX_VOICES = 16;
const NOISE_SECONDS = 2;
const EVENTS_THAT_UNLOCK = ['pointerdown', 'keydown', 'touchstart'];

const browserContext = () => {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Context ? new Context() : null;
};

/** Ramps `param` through [seconds, value] points; the first point is where it starts. */
function automate(param, t0, points) {
  const [[firstAt, firstValue], ...rest] = points;
  param.setValueAtTime(Math.max(firstValue, SILENT), t0 + firstAt);
  for (const [at, value] of rest) param.exponentialRampToValueAtTime(Math.max(value, SILENT), t0 + at);
}

const asPoints = (value) => (Array.isArray(value) ? value : [[0, value]]);

/**
 * @param {{ createContext?: () => AudioContext | null, now?: () => number }} [options]
 *   both are replaceable so the tests can run without a browser
 */
export function createSynth({ createContext = browserContext, now = () => performance.now() } = {}) {
  let context = null;
  let master = null;
  let noise = null;
  let level = MASTER_AT_HALL_DEFAULT;
  let voices = 0;
  const holds = new Set();
  const lastPlayed = new Map();
  const beds = new Set();

  const audible = () => context !== null && level > 0 && holds.size === 0;

  /** Brings the context and the beds in line with the mute, volume and holds. */
  function settle() {
    if (!context) return;
    master.gain.setTargetAtTime(level, context.currentTime, 0.02);
    // A refused resume (no gesture yet) or suspend is harmless: the next settle tries again.
    if (holds.size === 0) Promise.resolve(context.resume?.()).catch(() => {});
    else Promise.resolve(context.suspend?.()).catch(() => {});
    for (const bed of beds) bed.sync();
  }

  function ensureContext() {
    if (context) return;
    try {
      context = createContext();
    } catch {
      context = null;
    }
    if (!context) return;
    master = context.createGain();
    master.gain.value = level;
    master.connect(context.destination);
    const length = Math.floor(context.sampleRate * NOISE_SECONDS);
    noise = context.createBuffer(1, length, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    settle();
  }

  /** Starts a source for its sounding time and counts it as a voice until it ends. */
  function runVoice(source, startAt, stopAt, offset) {
    voices++;
    source.onended = () => {
      voices--;
    };
    source.start(startAt, offset);
    source.stop(stopAt);
  }

  const kit = {
    /** For beds that need their own graph: the context, the master gain to plug into, the noise. */
    get context() {
      return context;
    },
    get output() {
      return master;
    },
    get noiseBuffer() {
      return noise;
    },
    /** One oscillator. `freq` is a number or [seconds, hertz] points; `peak` is its loudest gain. */
    tone({ type = 'sine', freq, at = 0, dur, peak = 0.3, attack = 0.004, env }) {
      const t0 = context.currentTime + 0.005 + at;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      automate(osc.frequency, t0, asPoints(freq));
      automate(gain.gain, t0, env ?? [[0, SILENT], [attack, peak], [dur, SILENT]]);
      osc.connect(gain).connect(master);
      runVoice(osc, t0, t0 + dur + 0.03, 0);
    },
    /** A burst of the generated noise through one filter whose frequency can sweep. */
    noise({ filter, at = 0, dur, peak = 0.3, attack = 0.004, env }) {
      const t0 = context.currentTime + 0.005 + at;
      const source = context.createBufferSource();
      const shaper = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = noise;
      source.loop = true;
      shaper.type = filter.type;
      shaper.Q.value = filter.q ?? 0.7;
      automate(shaper.frequency, t0, asPoints(filter.freq));
      automate(gain.gain, t0, env ?? [[0, SILENT], [attack, peak], [dur, SILENT]]);
      source.connect(shaper).connect(gain).connect(master);
      // Each burst starts somewhere else in the buffer, so two in a row never sound identical.
      runVoice(source, t0, t0 + dur + 0.03, Math.random() * (NOISE_SECONDS - 0.5));
      return { gain };
    },
  };

  return {
    /** Wakes the audio on the player's first key, click or touch. */
    unlockOnGesture(target = globalThis.document) {
      const unlock = () => {
        for (const name of EVENTS_THAT_UNLOCK) target.removeEventListener(name, unlock, true);
        ensureContext();
      };
      for (const name of EVENTS_THAT_UNLOCK) target.addEventListener(name, unlock, { capture: true, passive: true });
    },

    /** The master gain (0 is mute). The Hall's mute and volume arrive here. */
    setLevel(next) {
      level = Math.max(0, Math.min(1, Number.isFinite(next) ? next : 0));
      settle();
    },

    /** The game, the Hall or a hidden page asks for stillness; the context suspends while any hold stands. */
    hold(reason, held) {
      if (held) holds.add(reason);
      else holds.delete(reason);
      settle();
    },

    /**
     * Plays one cue unless it is too soon after the same cue, too many voices are still ringing,
     * the sound is muted or held, or the player has not yet pressed anything.
     * @returns {boolean} whether it played
     */
    play(name, build, minGapMs = 40) {
      if (!audible() || voices >= MAX_VOICES) return false;
      const at = now();
      const last = lastPlayed.get(name);
      if (last !== undefined && at - last < minGapMs) return false;
      lastPlayed.set(name, at);
      build(kit, context);
      return true;
    },

    /**
     * A bed that runs while wanted and audible. `build(kit, context)` starts it and returns a
     * `stop()` that fades it out; it never starts muted, held or before the first gesture.
     */
    bed(build) {
      let wanted = false;
      let stop = null;
      const bed = {
        sync() {
          if (wanted && audible() && !stop) stop = build(kit, context);
          else if ((!wanted || !audible()) && stop) {
            stop();
            stop = null;
          }
        },
        on() {
          wanted = true;
          bed.sync();
        },
        off() {
          wanted = false;
          bed.sync();
        },
        get running() {
          return stop !== null;
        },
      };
      beds.add(bed);
      return bed;
    },

    get unlocked() {
      return context !== null;
    },
    get level() {
      return level;
    },
    get voices() {
      return voices;
    },
  };
}
