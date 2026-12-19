import type { Synth } from '@usr-games/kit';
import { cuePatch } from './cues';
import { createRealClock } from './clock';
import { createRandom, hashText } from './random';
import { createScoreScheduler } from './scheduler';
import { SCORES } from './scores';
import type { Appearance, CueName, RingId, SchedulerClock, SoundLevels } from './types';

export type { Appearance, CueName, RingId, SchedulerClock, SoundLevels } from './types';
export { DEFAULT_LEVELS } from './types';
export { createManualClock, createRealClock } from './clock';
export type { ManualClock } from './clock';

export interface RingwardSound {
  setScene(ring: RingId, appearance: Appearance): void;
  cue(name: CueName): void;
  /** The Hall's pause: the score fades out and nothing is scheduled until resume. */
  pause(): void;
  resume(): void;
  destroy(): void;
}

const PAUSE_FADE_SECONDS = 0.8;
const SILENT = 0.001;

export function createRingwardSound(
  audio: Synth,
  levels: () => SoundLevels,
  clock: SchedulerClock = createRealClock(),
  seed = 1,
): RingwardSound {
  const clamp = (value: number): number => Math.min(1, Math.max(0, value));
  const scheduler = createScoreScheduler(audio, clock, () => clamp(levels().music));
  let scene: { ring: RingId; appearance: Appearance } | null = null;
  let playing = false;
  let paused = false;
  let destroyed = false;

  function startScore(): void {
    if (!scene) return;
    const stream = createRandom(seed ^ hashText(`${scene.ring}:${scene.appearance}`));
    scheduler.start(SCORES[scene.ring], scene.appearance === 'dark', stream);
    playing = true;
  }

  return {
    setScene(ring, appearance) {
      if (destroyed) return;
      const unchanged = scene?.ring === ring && scene.appearance === appearance;
      scene = { ring, appearance };
      if (paused || (unchanged && playing)) return;
      startScore();
    },
    cue(name) {
      if (destroyed) return;
      const effects = clamp(levels().effects);
      if (effects <= SILENT) return;
      const patch = cuePatch(name);
      audio.play({ ...patch, gain: (patch.gain ?? 1) * effects });
    },
    pause() {
      if (paused || destroyed) return;
      paused = true;
      playing = false;
      scheduler.stop(PAUSE_FADE_SECONDS);
    },
    resume() {
      if (!paused || destroyed) return;
      paused = false;
      startScore();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      playing = false;
      scheduler.stop(PAUSE_FADE_SECONDS);
    },
  };
}
