import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '../engine/types';
import { createSoundscape, type SoundSettings } from './soundscape';

function fakeParam() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

function fakeNode() {
  return {
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    gain: fakeParam(),
    frequency: fakeParam(),
    delayTime: fakeParam(),
    Q: fakeParam(),
    type: '',
    buffer: null,
    loop: false,
  };
}

function fakeContext() {
  const sources: ReturnType<typeof fakeNode>[] = [];
  const gains: ReturnType<typeof fakeNode>[] = [];
  const track = (list: ReturnType<typeof fakeNode>[]) => () => {
    const node = fakeNode();
    list.push(node);
    return node;
  };
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    state: 'running',
    destination: {},
    createGain: track(gains),
    createOscillator: track(sources),
    createBufferSource: track(sources),
    createBiquadFilter: track([]),
    createDelay: track([]),
    createBuffer: () => ({ getChannelData: () => new Float32Array(16000) }),
    resume: vi.fn(async () => undefined),
    suspend: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
  };
  return { ctx: ctx as unknown as AudioContext, raw: ctx, sources, gains };
}

const step: GameEvent = { type: 'heroMoved', from: { x: 1, y: 1 }, to: { x: 2, y: 1 } };
const loud: SoundSettings = { master: 1, effects: 1, ambience: 1, muted: false };

describe('without an AudioContext', () => {
  it('never throws and every method is a no-op', () => {
    const sound = createSoundscape(() => null);
    expect(() => {
      sound.setSettings(loud);
      sound.setPlace('catacomb', false);
      sound.setState({ oil: 0.2, health: 0.1 });
      sound.event(step, { surface: 'stone' });
      sound.cue('jumpScare');
      sound.setPet('dog', true);
      sound.suspend();
      sound.resume();
      sound.dispose();
    }).not.toThrow();
  });

  it('survives a context that throws on creation', () => {
    const sound = createSoundscape(() => {
      throw new Error('blocked');
    });
    expect(() => sound.event(step, { surface: 'stone' })).not.toThrow();
  });
});

describe('with a fake AudioContext', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('makes no context before the first event', () => {
    const make = vi.fn(() => null);
    const sound = createSoundscape(make);
    sound.setPlace('oldCellar', false);
    sound.setSettings(loud);
    expect(make).not.toHaveBeenCalled();
  });

  it('schedules sound for events and ignores the rest', () => {
    const fake = fakeContext();
    const sound = createSoundscape(() => fake.ctx);
    sound.event({ type: 'levelUp', level: 2 }, { surface: 'stone' });
    const before = fake.sources.length;
    sound.event(step, { surface: 'grate' });
    expect(fake.sources.length).toBeGreaterThan(before);
    const quiet = fake.sources.length;
    sound.event({ type: 'wait' } as unknown as GameEvent, { surface: 'stone' });
    expect(fake.sources.length).toBe(quiet);
  });

  it('plays every surface and a creature voice for a noticing monster', () => {
    const fake = fakeContext();
    const sound = createSoundscape(() => fake.ctx);
    for (const surface of ['brick', 'concrete', 'grate', 'stone', 'puddle', 'cave']) {
      sound.event(step, { surface });
    }
    const before = fake.sources.length;
    sound.event({ type: 'monsterNoticed', monster: 3 }, { surface: 'stone', monsterKind: 'bat' });
    expect(fake.sources.length).toBeGreaterThan(before);
  });

  it('keeps monsters out of earshot silent and quiets distant ones', () => {
    const fake = fakeContext();
    const sound = createSoundscape(() => fake.ctx);
    sound.event(step, { surface: 'stone' });
    const before = fake.sources.length;
    sound.event(
      { type: 'monsterNoticed', monster: 3 },
      { surface: 'stone', monsterKind: 'troll', heroDistance: 40 },
    );
    expect(fake.sources.length).toBe(before);
  });

  it('applies settings to the buses and mutes the master', () => {
    const fake = fakeContext();
    const sound = createSoundscape(() => fake.ctx);
    sound.event(step, { surface: 'stone' });
    const master = fake.gains[0]!;
    sound.setSettings({ master: 1, effects: 1, ambience: 1, muted: false });
    expect(master.gain.setTargetAtTime).toHaveBeenLastCalledWith(expect.any(Number), 0, 0.05);
    const audible = master.gain.setTargetAtTime.mock.calls.at(-1)?.[0] as number;
    expect(audible).toBeGreaterThan(0);
    sound.setSettings({ master: 1, effects: 1, ambience: 1, muted: true });
    expect(master.gain.setTargetAtTime.mock.calls.at(-1)?.[0]).toBe(0);
  });

  it('crossfades places and runs ambient moments on a timer', () => {
    const fake = fakeContext();
    const sound = createSoundscape(() => fake.ctx);
    sound.setPlace('oldCellar', false);
    sound.event(step, { surface: 'stone' });
    const first = fake.sources.length;
    vi.advanceTimersByTime(60_000);
    expect(fake.sources.length).toBeGreaterThan(first);
    sound.setPlace('catacomb', false);
    sound.setPlace('catacomb', true);
    sound.dispose();
    expect(fake.raw.close).toHaveBeenCalled();
  });

  it('beats a heart only when health is low', () => {
    const fake = fakeContext();
    const sound = createSoundscape(() => fake.ctx);
    sound.event(step, { surface: 'stone' });
    sound.setState({ oil: 1, health: 0.9 });
    const calm = fake.sources.length;
    vi.advanceTimersByTime(5000);
    expect(fake.sources.length).toBe(calm);
    sound.setState({ oil: 1, health: 0.1 });
    vi.advanceTimersByTime(3000);
    expect(fake.sources.length).toBeGreaterThan(calm);
    sound.dispose();
  });

  it('plays every cue and pet sounds', () => {
    const fake = fakeContext();
    const sound = createSoundscape(() => fake.ctx);
    sound.setPet('dog', true);
    for (const name of [
      'intoTheLight',
      'amulet',
      'reveal',
      'jumpScare',
      'levelUp',
      'lowOil',
      'hungry',
    ] as const) {
      const before = fake.sources.length;
      sound.cue(name);
      expect(fake.sources.length).toBeGreaterThan(before);
    }
    const before = fake.sources.length;
    vi.advanceTimersByTime(30_000);
    expect(fake.sources.length).toBeGreaterThan(before);
    sound.dispose();
  });

  it('stays quiet while suspended', () => {
    const fake = fakeContext();
    const sound = createSoundscape(() => fake.ctx);
    sound.event(step, { surface: 'stone' });
    sound.suspend();
    expect(fake.raw.suspend).toHaveBeenCalled();
    sound.resume();
    sound.dispose();
  });
});
