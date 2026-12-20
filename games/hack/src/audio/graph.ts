/**
 * The small WebAudio toolkit under Deepwick's sounds: a shared bus layout and two primitives, a
 * shaped tone and a shaped noise burst. Everything is generated at play time; there are no files.
 */

export interface Graph {
  ctx: AudioContext;
  master: GainNode;
  effects: GainNode;
  ambience: GainNode;
  noise: AudioBuffer;
}

export interface ToneOptions {
  frequency: number;
  /** Frequency at the end of the note, for glides. */
  glideTo?: number;
  /** Seconds from now. */
  at?: number;
  duration: number;
  gain: number;
  wave?: OscillatorType;
  attack?: number;
  lowpass?: number;
  /** Where the sound goes; the effects bus by default. */
  dest?: AudioNode;
}

export interface NoiseOptions {
  at?: number;
  duration: number;
  gain: number;
  filter: BiquadFilterType;
  frequency: number;
  glideTo?: number;
  q?: number;
  attack?: number;
  dest?: AudioNode;
}

const SILENCE = 0.0001;
const NOISE_SECONDS = 2;

/** Builds the buses: sources -> effects/ambience -> master -> speakers, with a soft echo send. */
export function buildGraph(ctx: AudioContext): Graph {
  const master = ctx.createGain();
  const effects = ctx.createGain();
  const ambience = ctx.createGain();
  master.connect(ctx.destination);
  effects.connect(master);
  ambience.connect(master);
  addEcho(ctx, [effects, ambience], master);
  return { ctx, master, effects, ambience, noise: makeNoise(ctx) };
}

/** A convolution-free reverb: two feedback delays of unequal length, darkened on every pass. */
function addEcho(ctx: AudioContext, sources: GainNode[], out: AudioNode): void {
  const send = ctx.createGain();
  send.gain.value = 0.22;
  for (const source of sources) source.connect(send);
  for (const seconds of [0.137, 0.211]) {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = seconds;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 1700;
    send.connect(delay);
    delay.connect(tone);
    tone.connect(feedback);
    feedback.connect(delay);
    tone.connect(out);
  }
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * NOISE_SECONDS));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

function envelope(
  param: AudioParam,
  start: number,
  peak: number,
  attack: number,
  duration: number,
) {
  param.setValueAtTime(SILENCE, start);
  param.linearRampToValueAtTime(Math.max(peak, SILENCE), start + attack);
  param.exponentialRampToValueAtTime(SILENCE, start + duration);
}

export function tone(g: Graph, o: ToneOptions): void {
  const start = g.ctx.currentTime + (o.at ?? 0);
  const osc = g.ctx.createOscillator();
  const amp = g.ctx.createGain();
  osc.type = o.wave ?? 'sine';
  osc.frequency.setValueAtTime(o.frequency, start);
  if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(o.glideTo, start + o.duration);
  envelope(amp.gain, start, o.gain, o.attack ?? 0.006, o.duration);
  osc.connect(amp);
  let tail: AudioNode = amp;
  if (o.lowpass) {
    const filter = g.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = o.lowpass;
    amp.connect(filter);
    tail = filter;
  }
  tail.connect(o.dest ?? g.effects);
  osc.start(start);
  osc.stop(start + o.duration + 0.05);
}

export function noiseBurst(g: Graph, o: NoiseOptions): void {
  const start = g.ctx.currentTime + (o.at ?? 0);
  const source = g.ctx.createBufferSource();
  source.buffer = g.noise;
  source.loop = true;
  const filter = g.ctx.createBiquadFilter();
  filter.type = o.filter;
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.frequency, start);
  if (o.glideTo) filter.frequency.exponentialRampToValueAtTime(o.glideTo, start + o.duration);
  const amp = g.ctx.createGain();
  envelope(amp.gain, start, o.gain, o.attack ?? 0.004, o.duration);
  source.connect(filter);
  filter.connect(amp);
  amp.connect(o.dest ?? g.effects);
  source.start(start, Math.random() * (NOISE_SECONDS - 0.5));
  source.stop(start + o.duration + 0.05);
}

/** A never-ending filtered noise bed, for hiss and wind. Returns what is needed to steer and stop it. */
export function noiseBed(
  g: Graph,
  filterType: BiquadFilterType,
  frequency: number,
  q: number,
  dest: AudioNode,
) {
  const source = g.ctx.createBufferSource();
  source.buffer = g.noise;
  source.loop = true;
  const filter = g.ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const level = g.ctx.createGain();
  level.gain.value = 0;
  source.connect(filter);
  filter.connect(level);
  level.connect(dest);
  source.start();
  return { source, filter, level };
}

/** Slowly sweeps an audio parameter around its current value, for breathing wind and beating hums. */
export function wobble(g: Graph, target: AudioParam, hertz: number, depth: number) {
  const lfo = g.ctx.createOscillator();
  const scale = g.ctx.createGain();
  lfo.frequency.value = hertz;
  scale.gain.value = depth;
  lfo.connect(scale);
  scale.connect(target);
  lfo.start();
  return lfo;
}

export function glideGain(g: Graph, node: GainNode, value: number, seconds = 0.05): void {
  node.gain.setTargetAtTime(value, g.ctx.currentTime, seconds);
}

/** A little pitch and level variety so a repeated sound never repeats exactly. */
export function vary(base: number, spread = 0.08): number {
  return base * (1 + (Math.random() * 2 - 1) * spread);
}
