import type { Drone, Patch, Synth } from '@usr-games/kit';
import type { Random, SchedulerClock, Score } from './types';

export const CROSSFADE_SECONDS = 2.5;
/** Night is quieter and sparser: every event is softer and the gaps grow by half. */
const NIGHT_GAIN = 0.7;
const NIGHT_STRETCH = 1.5;
const FIRST_EVENT_SECONDS = 1.5;
/** How far the music level may drift before the held drones are re-seated at the new level. */
const DRONE_LEVEL_TOLERANCE = 0.06;
const SILENT = 0.001;

interface Stream {
  score: Score;
  night: boolean;
  random: Random;
  timer: number | null;
  drones: Drone[];
  droneLevel: number;
}

export interface ScoreScheduler {
  /** Starts a score; any score already playing crossfades out. */
  start(score: Score, night: boolean, random: Random): void;
  /** Stops scheduling and fades the drones; safe to call when nothing is playing. */
  stop(fadeSeconds: number): void;
}

export function createScoreScheduler(
  synth: Synth,
  clock: SchedulerClock,
  readMusicLevel: () => number,
): ScoreScheduler {
  let stream: Stream | null = null;

  const level = (): number => Math.min(1, Math.max(0, readMusicLevel()));
  const softer = (current: Stream, patch: Patch): Patch => ({
    ...patch,
    gain: (patch.gain ?? 1) * level() * (current.night ? NIGHT_GAIN : 1),
  });

  function stopDrones(current: Stream, fade: number): void {
    for (const drone of current.drones) drone.stop(fade);
    current.drones = [];
  }

  // Drones cannot change volume once started, so a moved slider re-seats them instead.
  function syncDrones(current: Stream): void {
    const music = level();
    if (music <= SILENT) {
      stopDrones(current, 1);
      current.droneLevel = 0;
      return;
    }
    if (current.drones.length > 0 && Math.abs(music - current.droneLevel) < DRONE_LEVEL_TOLERANCE) {
      return;
    }
    stopDrones(current, CROSSFADE_SECONDS);
    current.droneLevel = music;
    current.drones = current.score
      .drones(current.night)
      .map((patch) => synth.drone(softer(current, patch)));
  }

  function scheduleIn(current: Stream, seconds: number): void {
    current.timer = clock.setTimer(() => fire(current), seconds * 1000);
  }

  function fire(current: Stream): void {
    current.timer = null;
    if (stream !== current) return;
    syncDrones(current);
    const scheduled = current.score.next(current.random, current.night);
    if (level() > SILENT) synth.play(softer(current, scheduled.patch));
    scheduleIn(current, scheduled.wait * (current.night ? NIGHT_STRETCH : 1));
  }

  function retire(fade: number): void {
    if (!stream) return;
    if (stream.timer !== null) clock.clearTimer(stream.timer);
    stopDrones(stream, fade);
    stream = null;
  }

  return {
    start(score, night, random) {
      retire(CROSSFADE_SECONDS);
      const current: Stream = { score, night, random, timer: null, drones: [], droneLevel: 0 };
      stream = current;
      syncDrones(current);
      scheduleIn(current, FIRST_EVENT_SECONDS);
    },
    stop: retire,
  };
}
