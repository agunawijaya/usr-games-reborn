import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeAudioContext } from './fake-audio-context.ts';
import { CUE_NAMES } from './cues.ts';
import { REGION_CHARACTER } from './regions.ts';
import { CROSSFADE_SECONDS, MASTER_CEILING, SoundBook, type AmbienceSetting } from './soundbook.ts';

function makeBook(): { book: SoundBook; ctx: FakeAudioContext; made: () => number } {
  const ctx = new FakeAudioContext();
  let made = 0;
  const book = new SoundBook({
    createContext: () => {
      made += 1;
      return ctx.asContext();
    },
  });
  return { book, ctx, made: () => made };
}

const cave: AmbienceSetting = {
  region: 'upper-cave',
  size: 'medium',
  water: 'none',
  outdoors: false,
};
const hall: AmbienceSetting = { region: 'mists', size: 'giant', water: 'river', outdoors: false };

afterEach(() => vi.useRealTimers());

describe('SoundBook lifecycle', () => {
  it('creates nothing before unlock, then exactly one context', () => {
    vi.useFakeTimers();
    const { book, ctx, made } = makeBook();
    book.ambience(cave);
    book.cue('fold');
    book.lampLow(true);
    book.setVolumes({ master: 1 });
    expect(made()).toBe(0);
    expect(ctx.nodes).toHaveLength(0);

    book.unlock();
    book.unlock();
    expect(made()).toBe(1);
    expect(ctx.nodes.length).toBeGreaterThan(0);
    book.dispose();
  });

  it('starts what was asked for before the first gesture once unlocked', () => {
    vi.useFakeTimers();
    const { book, ctx } = makeBook();
    book.ambience(hall);
    book.unlock();
    expect(ctx.ofKind('convolver')).toHaveLength(1);
    book.dispose();
  });

  it('resumes a suspended context', () => {
    const { book, ctx } = makeBook();
    ctx.state = 'suspended';
    book.unlock();
    expect(ctx.state).toBe('running');
  });

  it('closes the context on dispose and ignores later calls', () => {
    vi.useFakeTimers();
    const { book, ctx, made } = makeBook();
    book.unlock();
    book.dispose();
    expect(ctx.closed).toBe(true);
    book.unlock();
    book.cue('axe');
    expect(made()).toBe(1);
  });
});

describe('volumes', () => {
  it('uses quiet defaults', () => {
    const { book, ctx } = makeBook();
    book.unlock();
    const [ambienceBus, effectsBus] = [ctx.ofKind('gain')[1], ctx.ofKind('gain')[2]];
    expect(ambienceBus?.gain.value).toBe(0.5);
    expect(effectsBus?.gain.value).toBe(0.7);
  });

  it('clamps volumes and never lets master pass the ceiling', () => {
    const { book, ctx } = makeBook();
    book.unlock();
    const [master, ambienceBus, effectsBus] = ctx.ofKind('gain');
    book.setVolumes({ master: 9, ambience: -3, effects: Number.NaN });
    expect(master?.gain.value).toBeLessThanOrEqual(MASTER_CEILING);
    expect(master?.gain.value).toBe(MASTER_CEILING);
    expect(ambienceBus?.gain.value).toBe(0);
    expect(effectsBus?.gain.value).toBe(0);
  });

  it('silences the master when muted and restores it after', () => {
    const { book, ctx } = makeBook();
    book.unlock();
    const master = ctx.ofKind('gain')[0];
    book.mute(true);
    expect(master?.gain.value).toBe(0);
    book.mute(false);
    expect(master?.gain.value).toBeCloseTo(0.35 * MASTER_CEILING);
  });
});

describe('ambience', () => {
  it('crossfades: the old bed ramps down and is stopped afterwards', () => {
    vi.useFakeTimers();
    const { book, ctx } = makeBook();
    book.unlock();
    book.ambience(cave);
    const firstBed = ctx
      .ofKind('gain')
      .find((g) => g.gain.events.some((e) => e.kind === 'linear' && e.value === 1));
    expect(firstBed).toBeDefined();
    const firstSources = ctx.nodes.filter((n) => n.started !== undefined);

    ctx.currentTime = 10;
    book.ambience(hall);

    const fadeOut = firstBed?.gain.events.find((e) => e.kind === 'linear' && e.value === 0);
    expect(fadeOut?.time).toBeCloseTo(10 + CROSSFADE_SECONDS);
    for (const source of firstSources) {
      const stops = source.stopTimes.filter((t): t is number => t !== undefined);
      expect(stops.length).toBeGreaterThan(0);
      expect(Math.min(...stops)).toBeGreaterThanOrEqual(10 + CROSSFADE_SECONDS);
    }
    vi.advanceTimersByTime(2000);
    expect(firstBed?.disconnected).toBe(true);
    book.dispose();
  });

  it('ignores a repeat of the same setting', () => {
    vi.useFakeTimers();
    const { book, ctx } = makeBook();
    book.unlock();
    book.ambience(cave);
    const count = ctx.nodes.length;
    book.ambience({ ...cave });
    expect(ctx.nodes).toHaveLength(count);
    book.dispose();
  });

  it('makes a longer echo for bigger rooms and none outdoors', () => {
    vi.useFakeTimers();
    const lengthFor = (setting: AmbienceSetting): number => {
      const { book, ctx } = makeBook();
      book.unlock();
      book.ambience(setting);
      const longest = ctx.buffers.reduce(
        (max, b) => (b.numberOfChannels === 2 ? Math.max(max, b.length) : max),
        0,
      );
      const echoes = ctx.ofKind('convolver').length;
      book.dispose();
      return echoes === 0 ? 0 : longest;
    };
    const small = lengthFor({ ...cave, size: 'small' });
    const giant = lengthFor({ ...cave, size: 'giant' });
    expect(giant).toBeGreaterThan(small);
    expect(lengthFor({ region: 'surface', size: 'large', water: 'none', outdoors: true })).toBe(0);
  });

  it('gives close, dry passages a shorter echo than the mists', () => {
    expect(REGION_CHARACTER['low-passages'].echo).toBeLessThan(REGION_CHARACTER.mists.echo);
  });

  it('adds water layers only where there is water', () => {
    vi.useFakeTimers();
    const filtersFor = (water: AmbienceSetting['water']): number => {
      const { book, ctx } = makeBook();
      book.unlock();
      book.ambience({ ...cave, water });
      const count = ctx.ofKind('filter').length;
      book.dispose();
      return count;
    };
    expect(filtersFor('falls')).toBeGreaterThan(filtersFor('none'));
    expect(filtersFor('river')).toBeGreaterThan(filtersFor('none'));
  });

  it('drips at random times while the bed lives and stops when it is replaced', () => {
    vi.useFakeTimers();
    const { book, ctx } = makeBook();
    book.unlock();
    book.ambience(cave);
    const before = ctx.ofKind('oscillator').length;
    vi.advanceTimersByTime(30000);
    expect(ctx.ofKind('oscillator').length).toBeGreaterThan(before);
    book.dispose();
    const after = ctx.nodes.length;
    vi.advanceTimersByTime(30000);
    expect(ctx.nodes).toHaveLength(after);
  });
});

describe('cues', () => {
  it('are harmless before unlock and when muted', () => {
    const { book, ctx } = makeBook();
    for (const name of CUE_NAMES) expect(() => book.cue(name)).not.toThrow();
    book.unlock();
    book.mute(true);
    const count = ctx.nodes.length;
    for (const name of CUE_NAMES) expect(() => book.cue(name)).not.toThrow();
    expect(ctx.nodes).toHaveLength(count);
  });

  it('every cue makes sound once unlocked', () => {
    for (const name of CUE_NAMES) {
      const { book, ctx } = makeBook();
      book.unlock();
      const count = ctx.nodes.length;
      book.cue(name);
      expect(ctx.nodes.length, name).toBeGreaterThan(count);
    }
  });

  it('runs the lamp stutter and the caged bird only while switched on', () => {
    vi.useFakeTimers();
    const { book, ctx } = makeBook();
    book.unlock();
    book.lampLow(true);
    const gate = ctx.ofKind('gain').at(-1);
    vi.advanceTimersByTime(2000);
    expect(gate?.gain.events.filter((e) => e.kind === 'target').length).toBeGreaterThan(3);
    book.lampLow(false);
    const settled = gate?.gain.events.length;
    vi.advanceTimersByTime(2000);
    expect(gate?.gain.events.length).toBe(settled! + 0);

    const before = ctx.nodes.length;
    book.birdSinging(true);
    vi.advanceTimersByTime(9000);
    expect(ctx.nodes.length).toBeGreaterThan(before);
    book.birdSinging(false);
    const quiet = ctx.nodes.length;
    vi.advanceTimersByTime(20000);
    expect(ctx.nodes).toHaveLength(quiet);
    book.dispose();
  });
});
