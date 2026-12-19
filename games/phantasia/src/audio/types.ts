import type { Patch } from '@usr-games/kit';

export type RingId =
  | 'heartland'
  | 'ember-wood'
  | 'stonefold'
  | 'saltreach'
  | 'frostwall'
  | 'cinder-barrens'
  | 'last-mile'
  | 'beyond';

export type Appearance = 'light' | 'dark';

export type CueName =
  | 'creature-stirs'
  | 'hit'
  | 'hurt'
  | 'slip'
  | 'wits-open'
  | 'wits-solved'
  | 'wits-missed'
  | 'gold'
  | 'level-up'
  | 'treasure'
  | 'map-open'
  | 'travel'
  | 'trade'
  | 'choice'
  | 'fall'
  | 'ui-tap'
  | 'coronation'
  | 'circle';

export interface SoundLevels {
  music: number;
  effects: number;
}

export const DEFAULT_LEVELS: SoundLevels = { music: 0.35, effects: 0.6 };

/**
 * The scheduler only needs time and timers, so tests can hand it a clock they step by hand
 * instead of waiting for real seconds. Times are in milliseconds.
 */
export interface SchedulerClock {
  now(): number;
  setTimer(callback: () => void, delayMs: number): number;
  clearTimer(handle: number): void;
}

/** One thing a score does: play a patch (a phrase, a gust, a chirp burst), then wait. */
export interface ScoreEvent {
  /** Seconds of quiet before the score is asked for its next event. */
  wait: number;
  patch: Patch;
}

export interface Score {
  /** Continuous layers held under the events; they fade in on their own slow attack. */
  drones(night: boolean): readonly Patch[];
  next(random: Random, night: boolean): ScoreEvent;
}

export interface Random {
  /** A float in [0, 1). */
  next(): number;
  between(min: number, max: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
}
