// A stand-in for the browser's AudioContext that remembers what was built on it, so the tests
// can look at the master gain, the voices and when each one stops without a sound card.

export function fakeAudio() {
  const record = { oscillators: [], sources: [], gains: [], resumes: 0, suspends: 0, created: 0 };
  const clock = { ms: 0 };

  const param = (value = 0) => ({
    value,
    targets: [],
    ramps: [],
    setValueAtTime(next) {
      this.value = next;
    },
    exponentialRampToValueAtTime(next) {
      this.value = next;
      this.ramps.push(next);
    },
    linearRampToValueAtTime(next) {
      this.value = next;
    },
    cancelScheduledValues() {},
    setTargetAtTime(next) {
      this.targets.push(next);
    },
  });
  const chain = (extra) => ({ connect: (next) => next, ...extra });
  const voice = (list, extra) => {
    const node = chain({
      onended: null,
      startedAt: null,
      stoppedAt: null,
      start(at) {
        this.startedAt = at;
      },
      stop(at) {
        this.stoppedAt = at;
      },
      ...extra,
    });
    list.push(node);
    return node;
  };

  const context = {
    currentTime: 0,
    sampleRate: 8000,
    state: 'suspended',
    destination: {},
    createGain() {
      const node = chain({ gain: param(1) });
      record.gains.push(node);
      return node;
    },
    createOscillator: () => voice(record.oscillators, { type: 'sine', frequency: param(440) }),
    createBufferSource: () => voice(record.sources, { loop: false, buffer: null }),
    createBiquadFilter: () => chain({ type: 'lowpass', frequency: param(350), Q: param(1) }),
    createBuffer: (_channels, length) => ({ getChannelData: () => new Float32Array(length) }),
    resume() {
      this.state = 'running';
      record.resumes++;
      return Promise.resolve();
    },
    suspend() {
      this.state = 'suspended';
      record.suspends++;
      return Promise.resolve();
    },
  };

  return {
    context,
    clock,
    record,
    createContext() {
      record.created++;
      return context;
    },
    /** The master gain is the first gain the synth makes. */
    get master() {
      return record.gains[0];
    },
    get voices() {
      return [...record.oscillators, ...record.sources];
    },
    /** Seconds from the cue's start until its last voice stops. */
    get longestVoice() {
      return Math.max(0, ...this.voices.map((v) => v.stoppedAt ?? 0));
    },
    /** Lets every voice finish, as the browser does once its stop time has passed. */
    finishAll() {
      for (const v of this.voices) v.onended?.();
    },
    /** Forgets the voices so far (not the context or master) before the next cue is measured. */
    forgetVoices() {
      this.finishAll();
      record.oscillators.length = 0;
      record.sources.length = 0;
    },
  };
}
