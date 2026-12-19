/**
 * SoundBook: all of Underfold's sound, synthesised live with WebAudio. There are no samples and no
 * audio files; every sound is an oscillator, generated noise, a filter and an envelope.
 *
 * How to use it:
 *  1. Make one SoundBook. Nothing is created yet: browsers forbid audio before a user gesture.
 *  2. Call `unlock()` from the first key press or click. It creates the AudioContext (lazily, once)
 *     and starts whatever was asked for earlier (ambience, lamp hum, caged bird).
 *  3. Call `ambience()` on entering a room; it crossfades over about 1.2 s. Call `cue()` for
 *     one-shots. `lampLow(on)` and `birdSinging(on)` run until switched off.
 *
 * Signal path: beds and cues -> ambience / effects bus -> master -> ceiling -> speakers. The
 * ceiling is a hard cap on the master gain, so no volume setting can ever get loud.
 *
 * Everything is quiet by default (master 0.35, ambience 0.5, effects 0.7). Every method is safe to
 * call before unlock, when muted and after dispose: it simply does nothing.
 *
 * The AudioContext is injectable (`createContext`) so the module runs in node tests with a fake.
 */
import type { Region } from '../rooms/recipe.ts';
import { CUE_VOICES, type CueName } from './cues.ts';
import { REGION_CHARACTER } from './regions.ts';
import {
  between,
  loopingNoise,
  makeImpulseResponse,
  makeNoiseBuffer,
  makeRandom,
  playChirps,
  playTone,
  type Random,
  type VoiceKit,
} from './synth.ts';

export type { CueName } from './cues.ts';
export { CUE_NAMES } from './cues.ts';

export type RoomSize = 'cramped' | 'small' | 'medium' | 'large' | 'giant';
export type WaterKind = 'none' | 'drip' | 'stream' | 'river' | 'falls';

export interface AmbienceSetting {
  region: Region;
  size: RoomSize;
  water: WaterKind;
  outdoors: boolean;
}

export interface Volumes {
  master: number;
  ambience: number;
  effects: number;
}

export interface SoundBookOptions {
  createContext?: () => AudioContext;
  /** Seeds drip timing, bird phrases and noise, so a run sounds the same every time. */
  seed?: number;
}

export const DEFAULT_VOLUMES: Readonly<Volumes> = { master: 0.35, ambience: 0.5, effects: 0.7 };

/** The master gain can never exceed this, whatever the volume settings say. */
export const MASTER_CEILING = 0.5;

/** Seconds a bed takes to fade in while the old one fades out. */
export const CROSSFADE_SECONDS = 1.2;

/** Echo tail length by room size, in seconds, before the region scales it. */
const ECHO_SECONDS: Record<RoomSize, number> = {
  cramped: 0.18,
  small: 0.6,
  medium: 1.2,
  large: 2.2,
  giant: 3.4,
};

/** How much of a room's sound goes through the echo. */
const ECHO_WET: Record<RoomSize, number> = {
  cramped: 0.1,
  small: 0.25,
  medium: 0.4,
  large: 0.55,
  giant: 0.7,
};

const NOISE_SECONDS = 3;

/** Everything that makes up one ambience, so it can be faded and torn down as a unit. */
interface Bed {
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  timers: Set<ReturnType<typeof setTimeout>>;
  alive: boolean;
}

interface LampHum {
  gate: GainNode;
  sources: OscillatorNode[];
  timer: ReturnType<typeof setTimeout> | undefined;
}

export class SoundBook {
  private readonly createContext: () => AudioContext;
  private readonly random: Random;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private effectsBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volumes: Volumes = { ...DEFAULT_VOLUMES };
  private muted = false;
  private disposed = false;
  private wantedSetting: AmbienceSetting | null = null;
  private currentKey = '';
  private bed: Bed | null = null;
  private wantLamp = false;
  private lamp: LampHum | null = null;
  private wantBird = false;
  private birdTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly retiring = new Set<ReturnType<typeof setTimeout>>();

  constructor(options: SoundBookOptions = {}) {
    this.createContext = options.createContext ?? (() => new AudioContext());
    this.random = makeRandom(options.seed ?? 1977);
  }

  /** Create the audio graph on the first user gesture; later calls only resume a suspended context. */
  unlock(): void {
    if (this.disposed) return;
    if (this.ctx) {
      this.resumeIfSuspended(this.ctx);
      return;
    }
    let ctx: AudioContext;
    try {
      ctx = this.createContext();
    } catch {
      return;
    }
    this.ctx = ctx;
    this.noise = makeNoiseBuffer(ctx, NOISE_SECONDS, this.random);
    this.master = ctx.createGain();
    this.ambienceBus = ctx.createGain();
    this.effectsBus = ctx.createGain();
    this.ambienceBus.connect(this.master);
    this.effectsBus.connect(this.master);
    this.master.connect(ctx.destination);
    this.applyVolumes();
    this.resumeIfSuspended(ctx);

    if (this.wantedSetting) this.startBed(this.wantedSetting);
    if (this.wantLamp) this.startLamp();
    if (this.wantBird) this.scheduleBird(0.4);
  }

  /** Volumes run 0..1; out-of-range values are clamped, and master is capped by the ceiling. */
  setVolumes(volumes: Partial<Volumes>): void {
    this.volumes = {
      master: clamp01(volumes.master ?? this.volumes.master),
      ambience: clamp01(volumes.ambience ?? this.volumes.ambience),
      effects: clamp01(volumes.effects ?? this.volumes.effects),
    };
    this.applyVolumes();
  }

  mute(on: boolean): void {
    this.muted = on;
    this.applyVolumes();
  }

  /** Crossfade to the bed for this place. Asking again for the same place changes nothing. */
  ambience(setting: AmbienceSetting): void {
    this.wantedSetting = setting;
    if (!this.isReady()) return;
    this.startBed(setting);
  }

  cue(name: CueName): void {
    const kit = this.kit(this.effectsBus);
    if (!kit || this.muted) return;
    CUE_VOICES[name](kit, kit.ctx.currentTime + 0.01);
  }

  /** A continuous stuttering lamp hum while on. */
  lampLow(on: boolean): void {
    this.wantLamp = on;
    if (!this.isReady()) return;
    if (on) this.startLamp();
    else this.stopLamp();
  }

  /** The caged bird sings a phrase every few seconds while on. */
  birdSinging(on: boolean): void {
    this.wantBird = on;
    if (!this.isReady()) return;
    if (on) this.scheduleBird(0.4);
    else this.stopBird();
  }

  dispose(): void {
    this.disposed = true;
    this.wantedSetting = null;
    this.wantLamp = false;
    this.wantBird = false;
    this.stopBird();
    this.stopLamp(true);
    if (this.bed) this.teardownBed(this.bed);
    this.bed = null;
    for (const timer of this.retiring) clearTimeout(timer);
    this.retiring.clear();
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    this.ambienceBus = null;
    this.effectsBus = null;
    if (ctx) void ctx.close().catch(() => undefined);
  }

  private isReady(): boolean {
    return this.ctx !== null && !this.disposed;
  }

  private resumeIfSuspended(ctx: AudioContext): void {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  }

  private kit(out: AudioNode | null): VoiceKit | null {
    if (!this.ctx || !this.noise || !out || this.disposed) return null;
    return { ctx: this.ctx, out, noise: this.noise, random: this.random };
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.master || !this.ambienceBus || !this.effectsBus) return;
    const now = this.ctx.currentTime;
    const master = this.muted ? 0 : this.volumes.master * MASTER_CEILING;
    this.master.gain.setTargetAtTime(Math.min(master, MASTER_CEILING), now, 0.03);
    this.ambienceBus.gain.setTargetAtTime(this.volumes.ambience, now, 0.03);
    this.effectsBus.gain.setTargetAtTime(this.volumes.effects, now, 0.03);
  }

  // Ambience

  private startBed(setting: AmbienceSetting): void {
    const key = `${setting.region}|${setting.size}|${setting.water}|${setting.outdoors}`;
    if (key === this.currentKey && this.bed) return;
    const kit = this.kit(this.ambienceBus);
    if (!kit) return;
    const now = kit.ctx.currentTime;

    const next = this.buildBed(kit, setting);
    next.gain.gain.setValueAtTime(0, now);
    next.gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS);

    if (this.bed) this.retireBed(this.bed, kit.ctx);
    this.bed = next;
    this.currentKey = key;
  }

  private retireBed(bed: Bed, ctx: BaseAudioContext): void {
    const now = ctx.currentTime;
    const gain = bed.gain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + CROSSFADE_SECONDS);
    bed.alive = false;
    for (const timer of bed.timers) clearTimeout(timer);
    bed.timers.clear();
    const stopAt = now + CROSSFADE_SECONDS + 0.1;
    for (const source of bed.sources) source.stop(stopAt);
    const cleanup = setTimeout(
      () => {
        this.retiring.delete(cleanup);
        bed.gain.disconnect();
      },
      (CROSSFADE_SECONDS + 0.2) * 1000,
    );
    this.retiring.add(cleanup);
  }

  private teardownBed(bed: Bed): void {
    bed.alive = false;
    for (const timer of bed.timers) clearTimeout(timer);
    bed.timers.clear();
    for (const source of bed.sources) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    bed.gain.disconnect();
  }

  private buildBed(kit: VoiceKit, setting: AmbienceSetting): Bed {
    const { ctx, random } = kit;
    const character = REGION_CHARACTER[setting.region];
    const gain = ctx.createGain();
    gain.connect(kit.out);
    const bed: Bed = { gain, sources: [], timers: new Set(), alive: true };
    const bedKit: VoiceKit = { ...kit, out: gain };

    const windLevel = setting.outdoors ? Math.max(character.wind, 0.45) : character.wind;
    if (windLevel > 0.02) this.addWind(bedKit, bed, windLevel, setting.outdoors);

    let wet: AudioNode | null = null;
    if (!setting.outdoors) {
      wet = this.addEcho(bedKit, setting.size, character.echo);
      this.addRoomTone(bedKit, bed);
    }
    this.addWater(bedKit, bed, setting.water);

    const dripRate = setting.outdoors ? 0 : character.drips * (setting.water === 'drip' ? 2.6 : 1);
    if (dripRate > 0) {
      const dripOut = wet ? this.dripOutput(bedKit, wet) : gain;
      this.loop(
        bed,
        () => between(random, 2200, 8500) / dripRate,
        (at) => this.playDrip({ ...bedKit, out: dripOut }, at, character.dripPitch),
      );
    }
    if (setting.outdoors) {
      this.loop(
        bed,
        () => between(random, 3000, 9000),
        (at) => playChirps(bedKit, at, 0.04),
      );
    }
    return bed;
  }

  /** A slowly breathing band of noise; outdoors it is brighter and airier. */
  private addWind(kit: VoiceKit, bed: Bed, level: number, outdoors: boolean): void {
    const { ctx, noise, random } = kit;
    const source = loopingNoise(ctx, noise, random);
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.value = outdoors ? 700 : 420;
    filter.Q.value = 0.7;
    gain.gain.value = level * 0.45;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(kit.out);
    bed.sources.push(source);
    this.addLfo(kit, bed, 0.09, filter.frequency, outdoors ? 280 : 160);
    this.addLfo(kit, bed, 0.06, gain.gain, level * 0.2);
  }

  /** A barely audible low hush, so a "silent" cave still feels like it has air in it. */
  private addRoomTone(kit: VoiceKit, bed: Bed): void {
    const { ctx, noise, random } = kit;
    const source = loopingNoise(ctx, noise, random);
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.type = 'lowpass';
    filter.frequency.value = 160;
    gain.gain.value = 0.12;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(kit.out);
    bed.sources.push(source);
  }

  /** The echo: a convolver fed from a generated impulse that lengthens with room size. */
  private addEcho(kit: VoiceKit, size: RoomSize, regionEcho: number): AudioNode | null {
    if (regionEcho <= 0) return null;
    const { ctx, random } = kit;
    const convolver = ctx.createConvolver();
    const seconds = ECHO_SECONDS[size] * regionEcho;
    convolver.buffer = makeImpulseResponse(ctx, Math.max(0.1, seconds), random);
    const level = ctx.createGain();
    level.gain.value = Math.min(1, ECHO_WET[size] * Math.min(1.4, 0.6 + regionEcho * 0.4));
    convolver.connect(level);
    level.connect(kit.out);
    return convolver;
  }

  /** Splits a drip between the dry bed and the echo. */
  private dripOutput(kit: VoiceKit, wet: AudioNode): AudioNode {
    const splitter = kit.ctx.createGain();
    splitter.connect(kit.out);
    splitter.connect(wet);
    return splitter;
  }

  private addWater(kit: VoiceKit, bed: Bed, water: WaterKind): void {
    switch (water) {
      case 'stream':
        this.addWaterBand(kit, bed, 'bandpass', 1400, 0.9, 0.18, 0.5);
        this.addWaterBand(kit, bed, 'bandpass', 700, 1.2, 0.1, 0.33);
        break;
      case 'river':
        this.addWaterBand(kit, bed, 'lowpass', 900, 0.6, 0.32, 0.15);
        this.addWaterBand(kit, bed, 'bandpass', 2200, 0.5, 0.06, 0.4);
        break;
      case 'falls':
        this.addWaterBand(kit, bed, 'lowpass', 3000, 0.5, 0.42, 0.2);
        this.addWaterBand(kit, bed, 'lowpass', 220, 0.7, 0.55, 0.1);
        break;
      default:
        break;
    }
  }

  /** One layer of water: filtered noise whose loudness wobbles slowly, so it never sits flat. */
  private addWaterBand(
    kit: VoiceKit,
    bed: Bed,
    type: BiquadFilterType,
    freq: number,
    q: number,
    level: number,
    wobbleHz: number,
  ): void {
    const { ctx, noise, random } = kit;
    const source = loopingNoise(ctx, noise, random);
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    gain.gain.value = level;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(kit.out);
    bed.sources.push(source);
    this.addLfo(kit, bed, wobbleHz, gain.gain, level * 0.3);
  }

  private addLfo(kit: VoiceKit, bed: Bed, hz: number, target: AudioParam, depth: number): void {
    const lfo = kit.ctx.createOscillator();
    const amount = kit.ctx.createGain();
    lfo.frequency.value = hz;
    amount.gain.value = depth;
    lfo.connect(amount);
    amount.connect(target);
    lfo.start();
    bed.sources.push(lfo);
  }

  /** A drop falling into a pool: a sine plink that glides upward, sometimes followed by a smaller one. */
  private playDrip(kit: VoiceKit, at: number, pitch: number): void {
    const { random } = kit;
    const freq = pitch * between(random, 0.7, 1.4);
    playTone(kit, {
      at,
      freq,
      freqEnd: freq * between(random, 1.3, 1.9),
      peak: between(random, 0.05, 0.13),
      attack: 0.003,
      release: between(random, 0.07, 0.16),
    });
    if (random() < 0.25) {
      playTone(kit, {
        at: at + between(random, 0.12, 0.3),
        freq: freq * 0.8,
        freqEnd: freq * 1.2,
        peak: 0.03,
        attack: 0.003,
        release: 0.08,
      });
    }
  }

  /** Runs `act` at random intervals for as long as the bed lives. */
  private loop(bed: Bed, nextDelayMs: () => number, act: (at: number) => void): void {
    const step = (): void => {
      const timer = setTimeout(() => {
        bed.timers.delete(timer);
        if (!bed.alive || !this.ctx) return;
        act(this.ctx.currentTime + 0.01);
        step();
      }, nextDelayMs());
      bed.timers.add(timer);
    };
    step();
  }

  // Lamp

  private startLamp(): void {
    if (this.lamp) return;
    const kit = this.kit(this.effectsBus);
    if (!kit) return;
    const { ctx } = kit;
    const gate = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    gate.gain.value = 0;
    // Two slightly detuned saws beat against each other, like a failing mains hum.
    const sources = [98, 99.6].map((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    filter.connect(gate);
    gate.connect(kit.out);
    const lamp: LampHum = { gate, sources, timer: undefined };
    this.lamp = lamp;

    const flicker = (): void => {
      if (this.lamp !== lamp || !this.ctx) return;
      const dropped = this.random() < 0.4;
      const level = dropped ? 0 : between(this.random, 0.04, 0.1);
      lamp.gate.gain.setTargetAtTime(level, this.ctx.currentTime, 0.008);
      lamp.timer = setTimeout(flicker, between(this.random, 50, 320));
    };
    flicker();
  }

  private stopLamp(immediate = false): void {
    const lamp = this.lamp;
    if (!lamp) return;
    this.lamp = null;
    if (lamp.timer !== undefined) clearTimeout(lamp.timer);
    const now = this.ctx?.currentTime ?? 0;
    lamp.gate.gain.cancelScheduledValues(now);
    lamp.gate.gain.setTargetAtTime(0, now, 0.05);
    for (const osc of lamp.sources) {
      try {
        osc.stop(immediate ? now : now + 0.3);
      } catch {
        // already stopped
      }
    }
  }

  // Caged bird

  private scheduleBird(firstDelaySeconds: number): void {
    this.stopBird();
    const sing = (delay: number): void => {
      this.birdTimer = setTimeout(() => {
        if (!this.wantBird) return;
        this.cue('bird-song');
        sing(between(this.random, 3000, 7500));
      }, delay);
    };
    sing(firstDelaySeconds * 1000);
  }

  private stopBird(): void {
    if (this.birdTimer !== undefined) clearTimeout(this.birdTimer);
    this.birdTimer = undefined;
  }
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
