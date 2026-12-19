import { describe, expect, it } from 'vitest';
import { patchDuration } from '@usr-games/kit';
import type { Patch } from '@usr-games/kit';
import { createManualClock } from './clock';
import { CUE_NAMES, cuePatch } from './cues';
import { createFakeSynth } from './fakeSynth';
import { createRingwardSound, DEFAULT_LEVELS } from './index';
import type { RingId, SoundLevels } from './types';

const RINGS: RingId[] = [
  'heartland',
  'ember-wood',
  'stonefold',
  'saltreach',
  'frostwall',
  'cinder-barrens',
  'last-mile',
  'beyond',
];
const MINUTE = 60_000;

function setup(levels: SoundLevels = DEFAULT_LEVELS, seed?: number) {
  const synth = createFakeSynth();
  const clock = createManualClock();
  const sound = createRingwardSound(synth, () => levels, clock, seed);
  return { synth, clock, sound };
}

function expectValidPatch(patch: Patch, oneShot: boolean): void {
  expect(patch.voices.length).toBeGreaterThan(0);
  expect(patch.gain ?? 1).toBeLessThanOrEqual(1);
  for (const voice of patch.voices) {
    for (const hz of [voice.frequency, voice.glideTo]) {
      if (hz === undefined) continue;
      expect(hz).toBeGreaterThanOrEqual(20);
      expect(hz).toBeLessThanOrEqual(12000);
    }
    if (voice.lowpass !== undefined) {
      expect(voice.lowpass).toBeGreaterThanOrEqual(20);
      expect(voice.lowpass).toBeLessThanOrEqual(12000);
    }
    expect(voice.duration).toBeGreaterThan(0);
    expect(voice.gain ?? 0.5).toBeLessThanOrEqual(1);
  }
  if (oneShot) expect(patchDuration(patch)).toBeLessThan(8);
}

describe('cues', () => {
  it('has a valid short patch for every cue', () => {
    expect(CUE_NAMES).toHaveLength(18);
    for (const name of CUE_NAMES) expectValidPatch(cuePatch(name), true);
  });

  it('makes the coronation fanfare about four seconds long', () => {
    const length = patchDuration(cuePatch('coronation'));
    expect(length).toBeGreaterThan(3.5);
    expect(length).toBeLessThan(4.5);
  });

  it('scales a cue by the effects slider and stays silent at zero', () => {
    const levels = { music: 0.35, effects: 0.5 };
    const { synth, sound } = setup(levels);
    sound.cue('gold');
    expect(synth.played[0]?.gain).toBeCloseTo((cuePatch('gold').gain ?? 1) * 0.5);
    levels.effects = 0;
    sound.cue('gold');
    expect(synth.played).toHaveLength(1);
  });
});

describe('scores', () => {
  it('plays valid patches for every ring, day and night', () => {
    for (const ring of RINGS) {
      for (const appearance of ['light', 'dark'] as const) {
        const { synth, clock, sound } = setup();
        sound.setScene(ring, appearance);
        clock.advance(5 * MINUTE);
        expect(synth.drones.length).toBeGreaterThan(0);
        expect(synth.played.length).toBeGreaterThan(0);
        synth.played.forEach((patch) => expectValidPatch(patch, true));
        synth.drones.forEach((drone) => expectValidPatch(drone.patch, false));
        sound.destroy();
      }
    }
  });

  it('writes the same notes for the same ring and seed, and others for another seed', () => {
    const run = (seed: number) => {
      const { synth, clock, sound } = setup(DEFAULT_LEVELS, seed);
      sound.setScene('heartland', 'light');
      clock.advance(2 * MINUTE);
      return JSON.stringify(synth.played);
    };
    expect(run(7)).toBe(run(7));
    expect(run(7)).not.toBe(run(8));
  });

  it('is quieter and sparser at night', () => {
    const count = (appearance: 'light' | 'dark') => {
      const { synth, clock, sound } = setup();
      sound.setScene('heartland', appearance);
      clock.advance(10 * MINUTE);
      return synth.played.length;
    };
    expect(count('dark')).toBeLessThan(count('light'));
  });

  it('stays silent but keeps time when music is at zero', () => {
    const { synth, clock, sound } = setup({ music: 0, effects: 0.6 });
    sound.setScene('heartland', 'light');
    clock.advance(MINUTE);
    expect(synth.played).toHaveLength(0);
    expect(synth.drones).toHaveLength(0);
    expect(clock.pendingTimers()).toBe(1);
  });

  it('re-seats the drones when the music slider moves', () => {
    const levels = { music: 0.2, effects: 0.6 };
    const { synth, clock, sound } = setup(levels);
    sound.setScene('cinder-barrens', 'light');
    levels.music = 0.8;
    clock.advance(5000);
    expect(synth.drones.length).toBe(2);
    expect(synth.liveDrones()).toHaveLength(1);
  });
});

describe('scene changes', () => {
  it('crossfades a ring change and stops the old drones', () => {
    const { synth, clock, sound } = setup();
    sound.setScene('heartland', 'light');
    clock.advance(10_000);
    const old = synth.liveDrones();
    sound.setScene('saltreach', 'light');
    expect(old.every((drone) => drone.stoppedWithFade === 2.5)).toBe(true);
    expect(synth.liveDrones().every((drone) => !old.includes(drone))).toBe(true);
    expect(clock.pendingTimers()).toBe(1);
  });

  it('ignores a repeated scene', () => {
    const { synth, sound } = setup();
    sound.setScene('frostwall', 'dark');
    const started = synth.drones.length;
    sound.setScene('frostwall', 'dark');
    expect(synth.drones).toHaveLength(started);
  });
});

describe('pause and destroy', () => {
  it('stops scheduling on pause and resumes afterwards', () => {
    const { synth, clock, sound } = setup();
    sound.setScene('heartland', 'light');
    clock.advance(MINUTE);
    sound.pause();
    const before = synth.played.length;
    expect(synth.liveDrones()).toHaveLength(0);
    expect(clock.pendingTimers()).toBe(0);
    clock.advance(5 * MINUTE);
    expect(synth.played).toHaveLength(before);
    sound.resume();
    clock.advance(MINUTE);
    expect(synth.played.length).toBeGreaterThan(before);
    expect(synth.liveDrones().length).toBeGreaterThan(0);
  });

  it('remembers a scene chosen while paused', () => {
    const { synth, clock, sound } = setup();
    sound.pause();
    sound.setScene('beyond', 'light');
    expect(synth.drones).toHaveLength(0);
    sound.resume();
    expect(synth.liveDrones().length).toBeGreaterThan(0);
    expect(clock.pendingTimers()).toBe(1);
  });

  it('leaves no timers or drones after destroy', () => {
    const { synth, clock, sound } = setup();
    sound.setScene('ember-wood', 'dark');
    clock.advance(MINUTE);
    sound.destroy();
    expect(clock.pendingTimers()).toBe(0);
    expect(synth.liveDrones()).toHaveLength(0);
    sound.setScene('heartland', 'light');
    expect(clock.pendingTimers()).toBe(0);
  });
});
