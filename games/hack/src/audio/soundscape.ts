/**
 * Deepwick's sound: all of it synthesised with WebAudio, quiet by default, nothing before the
 * first gesture. The context is only built when the first event or cue arrives (a key press),
 * which is also when the browser lets it speak. Without an AudioContext (tests, node) every
 * method does nothing.
 */
import type { Biome, GameEvent } from '../engine/types';
import { buildPlace, type Cancel, type Layer } from './ambience';
import { creatureVoice, catChirp, catPurr, distanceLevel, dogPants, pawPatter } from './creatures';
import * as cues from './cues';
import { buildGraph, glideGain, noiseBed, tone, type Graph } from './graph';
import * as shots from './oneShots';

export interface SoundSettings {
  master: number;
  effects: number;
  ambience: number;
  muted: boolean;
}

export type CueName =
  'intoTheLight' | 'amulet' | 'reveal' | 'jumpScare' | 'levelUp' | 'lowOil' | 'hungry';

export interface EventContext {
  surface: string;
  heroDistance?: number;
  isPet?: boolean;
  monsterKind?: string;
}

export interface Soundscape {
  setSettings(s: SoundSettings): void;
  setPlace(biome: Biome, sanctum: boolean): void;
  setState(s: { oil: number; health: number }): void;
  event(e: GameEvent, ctx: EventContext): void;
  cue(name: CueName): void;
  setPet(kind: 'dog' | 'cat' | null, near: boolean): void;
  suspend(): void;
  resume(): void;
  dispose(): void;
}

const CUES: Record<CueName, (g: Graph) => void> = {
  intoTheLight: cues.intoTheLight,
  amulet: cues.amuletFall,
  reveal: cues.revealChime,
  jumpScare: cues.jumpScare,
  levelUp: cues.levelUp,
  lowOil: cues.lowOil,
  hungry: cues.hungry,
};

type PetKind = 'dog' | 'cat';

const DEFAULT_SETTINGS: SoundSettings = { master: 0.4, effects: 0.8, ambience: 0.7, muted: false };
/** Head-room: the individual sounds are designed hot enough to read, the master trims them soft. */
const MASTER_TRIM = 0.7;
const CROSSFADE_SECONDS = 2;
const HEARTBEAT_BELOW = 0.35;

function defaultContext(): AudioContext | null {
  const Ctor =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  return Ctor ? new Ctor() : null;
}

function perceptual(volume: number): number {
  const v = Math.min(1, Math.max(0, volume));
  return v * v;
}

export function createSoundscape(make: () => AudioContext | null = defaultContext): Soundscape {
  let graph: Graph | null = null;
  let failed = false;
  let paused = false;
  let disposed = false;
  let settings = DEFAULT_SETTINGS;
  let place: { biome: Biome; sanctum: boolean } | null = null;
  let level = { oil: 1, health: 1 };
  let pet: { kind: PetKind; near: boolean } | null = null;

  let layer: Layer | null = null;
  let layerKey = '';
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let hiss: ReturnType<typeof noiseBed> | null = null;
  let petCancel: Cancel | null = null;
  let heartbeat: ReturnType<typeof setTimeout> | null = null;

  function later(run: () => void, seconds: number): ReturnType<typeof setTimeout> {
    const id = setTimeout(() => {
      timers.delete(id);
      run();
    }, seconds * 1000);
    timers.add(id);
    return id;
  }

  function speaking(): boolean {
    return graph !== null && !paused && !disposed && graph.ctx.state === 'running';
  }

  const repeat = (min: number, max: number, play: () => void): Cancel => {
    let id: ReturnType<typeof setTimeout> | null = null;
    const arm = () => {
      id = later(
        () => {
          if (speaking()) play();
          arm();
        },
        min + Math.random() * (max - min),
      );
    };
    arm();
    return () => {
      if (id !== null) {
        clearTimeout(id);
        timers.delete(id);
      }
    };
  };

  /** Builds the audio graph on first use; returns it only when sound can actually play. */
  function ensure(): Graph | null {
    if (disposed || failed) return null;
    if (!graph) {
      try {
        const ctx = make();
        if (!ctx) {
          failed = true;
          return null;
        }
        graph = buildGraph(ctx);
      } catch {
        failed = true;
        return null;
      }
      applySettings();
      applyPlace();
      applyState();
      applyPet();
    }
    if (!paused) unlock(graph);
    return graph;
  }

  function unlock(g: Graph): void {
    if (g.ctx.state === 'suspended') void Promise.resolve(g.ctx.resume()).catch(() => undefined);
  }

  function applySettings(): void {
    if (!graph) return;
    glideGain(graph, graph.master, settings.muted ? 0 : perceptual(settings.master) * MASTER_TRIM);
    glideGain(graph, graph.effects, perceptual(settings.effects));
    glideGain(graph, graph.ambience, perceptual(settings.ambience));
  }

  function applyPlace(): void {
    if (!graph || !place) return;
    const key = `${place.sanctum ? 'sanctum' : place.biome}`;
    if (key === layerKey) return;
    layerKey = key;
    retireLayer(graph);
    const fresh = buildPlace(graph, place.biome, place.sanctum, repeat);
    fade(graph, fresh.gain, 1);
    layer = fresh;
  }

  function retireLayer(g: Graph): void {
    const old = layer;
    layer = null;
    if (!old) return;
    fade(g, old.gain, 0);
    later(() => old.stop(), CROSSFADE_SECONDS + 0.3);
  }

  function fade(g: Graph, node: GainNode, to: number): void {
    const now = g.ctx.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(to, now + CROSSFADE_SECONDS);
  }

  function applyState(): void {
    if (!graph) return;
    if (!hiss) {
      hiss = noiseBed(graph, 'bandpass', 4200, 0.7, graph.ambience);
    }
    const oil = Math.min(1, Math.max(0, level.oil));
    const now = graph.ctx.currentTime;
    hiss.level.gain.setTargetAtTime(0.012 * oil, now, 0.3);
    hiss.filter.frequency.setTargetAtTime(2200 + 2400 * oil, now, 0.3);
    if (level.health < HEARTBEAT_BELOW && heartbeat === null) beat();
  }

  function beat(): void {
    heartbeat = null;
    if (level.health >= HEARTBEAT_BELOW || disposed) return;
    const urgency = 1 - Math.max(0, level.health) / HEARTBEAT_BELOW;
    if (speaking() && graph) {
      const gain = 0.1 + 0.12 * urgency;
      tone(graph, { frequency: 62, glideTo: 40, duration: 0.18, gain });
      tone(graph, { frequency: 55, glideTo: 38, duration: 0.15, gain: gain * 0.7, at: 0.2 });
    }
    heartbeat = later(beat, 1.15 - 0.55 * urgency);
  }

  function applyPet(): void {
    petCancel?.();
    petCancel = null;
    if (!graph || !pet || !pet.near) return;
    const kind = pet.kind;
    petCancel = repeat(3, 8, () => {
      if (!graph) return;
      if (kind === 'dog') (Math.random() < 0.5 ? dogPants : pawPatter)(graph);
      else (Math.random() < 0.6 ? catPurr : catChirp)(graph);
    });
  }

  function play(e: GameEvent, ctx: EventContext, g: Graph): void {
    const near = distanceLevel(ctx.heroDistance);
    switch (e.type) {
      case 'heroMoved':
        shots.footstep(g, ctx.surface);
        break;
      case 'doorOpened':
        shots.doorCreak(g);
        break;
      case 'pickedUp':
        shots.pickup(g);
        break;
      case 'gold':
        shots.coins(g, e.amount > 40 ? 5 : 3);
        break;
      case 'quaffed':
        shots.gulp(g);
        break;
      case 'read':
        shots.pageRustle(g);
        break;
      case 'ate':
        shots.crunch(g);
        break;
      case 'searchedNothing':
        shots.searchTap(g);
        break;
      case 'found':
        shots.ahaClick(g);
        break;
      case 'attack':
        playAttack(e, ctx, near, g);
        break;
      case 'killed':
        shots.dustyCollapse(g, near);
        break;
      case 'monsterNoticed':
        if (!ctx.isPet) creatureVoice(g, ctx.monsterKind, near);
        break;
      case 'trapSprung':
        shots.trapSnap(g);
        break;
      case 'shopEntered':
        shots.shopBell(g);
        break;
      case 'bought':
      case 'sold':
        shots.coins(g, 4);
        break;
      case 'shopkeeperAngry':
        shots.sternTone(g);
        break;
      default:
        break;
    }
  }

  function playAttack(
    e: Extract<GameEvent, { type: 'attack' }>,
    ctx: EventContext,
    near: number,
    g: Graph,
  ): void {
    if (e.hit) shots.hitThump(g, e.damage, near);
    else shots.whoosh(g, near);
    if (e.attacker !== 'hero' && !ctx.isPet) creatureVoice(g, ctx.monsterKind, near);
  }

  return {
    setSettings(s) {
      settings = s;
      applySettings();
    },
    setPlace(biome, sanctum) {
      place = { biome, sanctum };
      applyPlace();
    },
    setState(s) {
      level = s;
      applyState();
    },
    event(e, ctx) {
      const g = ensure();
      if (g) play(e, ctx, g);
    },
    cue(name) {
      const g = ensure();
      if (!g) return;
      if (name === 'amulet') {
        retireLayer(g);
        layerKey = 'sanctum';
      }
      CUES[name](g);
    },
    setPet(kind, near) {
      pet = kind ? { kind, near } : null;
      applyPet();
    },
    suspend() {
      paused = true;
      if (graph) void Promise.resolve(graph.ctx.suspend()).catch(() => undefined);
    },
    resume() {
      paused = false;
      if (graph) unlock(graph);
    },
    dispose() {
      disposed = true;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      layer?.stop();
      hiss?.source.stop();
      if (graph) void Promise.resolve(graph.ctx.close()).catch(() => undefined);
      graph = null;
    },
  };
}
