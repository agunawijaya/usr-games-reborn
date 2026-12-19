/** Small building blocks over WebAudio: seeded randomness, generated noise and envelopes. */

export type Random = () => number;

/** Mulberry32: tiny, fast and repeatable, so a given seed always drips the same way. */
export function makeRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function between(random: Random, low: number, high: number): number {
  return low + random() * (high - low);
}

export function makeNoiseBuffer(
  ctx: BaseAudioContext,
  seconds: number,
  random: Random,
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = random() * 2 - 1;
  return buffer;
}

/**
 * A room's echo: stereo noise that fades exponentially. Longer rooms get a longer tail, and the
 * tail is darkened a little (a running low-pass) because far walls swallow the highs first.
 */
export function makeImpulseResponse(
  ctx: BaseAudioContext,
  seconds: number,
  random: Random,
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let dark = 0;
    for (let i = 0; i < length; i += 1) {
      const fade = Math.exp((-6.9 * i) / length);
      dark += (random() * 2 - 1 - dark) * 0.5;
      data[i] = dark * fade;
    }
  }
  return buffer;
}

const SILENCE = 0.0001;

/** A quick rise and an exponential fall: the shape of nearly every sound here. */
export function pluckEnvelope(
  param: AudioParam,
  at: number,
  peak: number,
  attack: number,
  release: number,
): void {
  param.setValueAtTime(SILENCE, at);
  param.linearRampToValueAtTime(peak, at + attack);
  param.exponentialRampToValueAtTime(SILENCE, at + attack + release);
}

export function loopingNoise(
  ctx: BaseAudioContext,
  noise: AudioBuffer,
  random: Random,
): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  source.start(0, random() * noise.duration);
  return source;
}

export interface VoiceKit {
  ctx: BaseAudioContext;
  out: AudioNode;
  noise: AudioBuffer;
  random: Random;
}

export interface ToneSpec {
  at: number;
  freq: number;
  /** Where the pitch glides to by the end, if it moves. */
  freqEnd?: number;
  type?: OscillatorType;
  peak: number;
  attack?: number;
  release: number;
}

export function playTone(kit: VoiceKit, spec: ToneSpec): void {
  const { ctx, out } = kit;
  const attack = spec.attack ?? 0.005;
  const end = spec.at + attack + spec.release;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = spec.type ?? 'sine';
  osc.frequency.setValueAtTime(spec.freq, spec.at);
  if (spec.freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(spec.freqEnd, end);
  pluckEnvelope(gain.gain, spec.at, spec.peak, attack, spec.release);
  osc.connect(gain);
  gain.connect(out);
  osc.start(spec.at);
  osc.stop(end + 0.05);
  osc.onended = () => gain.disconnect();
}

export interface NoiseSpec {
  at: number;
  filter: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  peak: number;
  attack?: number;
  release: number;
}

export function playNoise(kit: VoiceKit, spec: NoiseSpec): void {
  const { ctx, out, noise, random } = kit;
  const attack = spec.attack ?? 0.004;
  const end = spec.at + attack + spec.release;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = noise;
  filter.type = spec.filter;
  filter.Q.value = spec.q ?? 0.8;
  filter.frequency.setValueAtTime(spec.freq, spec.at);
  if (spec.freqEnd !== undefined) filter.frequency.exponentialRampToValueAtTime(spec.freqEnd, end);
  pluckEnvelope(gain.gain, spec.at, spec.peak, attack, spec.release);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  source.start(spec.at, random() * Math.max(0, noise.duration - 1));
  source.stop(end + 0.05);
  source.onended = () => gain.disconnect();
}

/** One bird phrase: a few quick chirps that glide up or down, each with its own pitch. */
export function playChirps(kit: VoiceKit, at: number, peak: number): void {
  const { random } = kit;
  const count = 2 + Math.floor(random() * 3);
  let time = at;
  for (let i = 0; i < count; i += 1) {
    const base = between(random, 2300, 3700);
    const rising = random() < 0.6;
    playTone(kit, {
      at: time,
      freq: base,
      freqEnd: rising ? base * 1.35 : base * 0.72,
      peak,
      attack: 0.01,
      release: between(random, 0.07, 0.14),
    });
    time += between(random, 0.11, 0.2);
  }
}
