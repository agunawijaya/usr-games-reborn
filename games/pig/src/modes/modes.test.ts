import { describe, expect, it } from 'vitest';
import { DEFAULT_RECORDS, type Records } from '../app/saves';
import { type AlbumStory, addStory, addSticker, albumFrom, emptyAlbum } from './album';
import {
  type DiceSummary,
  type DrillSummary,
  type EavesdropSummary,
  PACKAGES,
  packagesForDice,
  packagesForDrill,
  packagesForEavesdrop,
  packagesForNote,
  statsForDice,
  statsForDrill,
  statsForEavesdrop,
  xpEventsForDice,
  xpEventsForDrill,
  xpEventsForEavesdrop,
} from './packages';
import { recordDice, recordDrill, recordEavesdrop, recordNote } from './records';

const drill = (change: Partial<DrillSummary> = {}): DrillSummary => ({
  kind: 'decode',
  dialect: 'berkeley',
  pace: 'calm',
  prompts: 10,
  right: 7,
  rightByTag: { qu: 0, y: 0 },
  allCapsPhraseRight: false,
  seconds: 80,
  ...change,
});

const eavesdrop = (change: Partial<EavesdropSummary> = {}): EavesdropSummary => ({
  dialect: 'berkeley',
  daily: false,
  right: 6,
  of: 10,
  secretCaught: false,
  seconds: 120,
  ...change,
});

const dice = (change: Partial<DiceSummary> = {}): DiceSummary => ({
  variant: 'standard',
  target: 100,
  won: false,
  yourScore: 60,
  scores: [60, 100],
  opponents: ['cow'],
  bestTurn: 20,
  daily: false,
  ...change,
});

const earnedBy = (summary: DrillSummary, records: Records = DEFAULT_RECORDS()) =>
  packagesForDrill(summary, recordDrill(records, summary));

describe('packages', () => {
  it('are the twelve we promised, with the hidden one hidden', () => {
    expect(PACKAGES.map((p) => p.id)).toEqual([
      'first-oink',
      'qu-queen',
      'y-not',
      'all-caps',
      'dialect-hopper',
      'eavesdropper',
      'ate-too-much',
      'pig-out',
      'hundred-in-one',
      'beat-the-fox',
      'daily-gossip-7',
      'daily-regular',
    ]);
    expect(PACKAGES.find((p) => p.id === 'ate-too-much')?.hidden).toBe(true);
  });

  it('first oink needs one decoded word, in Decode only', () => {
    expect(earnedBy(drill({ right: 0 }))).toEqual([]);
    expect(earnedBy(drill({ right: 1 }))).toContain('first-oink');
    expect(earnedBy(drill({ kind: 'encode', right: 5 }))).not.toContain('first-oink');
  });

  it('qu queen and y not count lifetime decodes, ten each', () => {
    let records = DEFAULT_RECORDS();
    const round = drill({ rightByTag: { qu: 4, y: 4 } });
    for (let i = 0; i < 2; i++) {
      records = recordDrill(records, round);
      expect(packagesForDrill(round, records)).toEqual(['first-oink']);
    }
    records = recordDrill(records, round);
    const earned = packagesForDrill(round, records);
    expect(earned).toContain('qu-queen');
    expect(earned).toContain('y-not');
  });

  it('loud and clear needs a capital-letter phrase right', () => {
    expect(earnedBy(drill({ allCapsPhraseRight: true }))).toContain('all-caps');
    expect(earnedBy(drill())).not.toContain('all-caps');
  });

  it('dialect hopper wants a finished round in each dialect, Eavesdrop included', () => {
    let records = recordDrill(DEFAULT_RECORDS(), drill({ dialect: 'berkeley', kind: 'encode' }));
    records = recordDrill(records, drill({ dialect: 'yay' }));
    expect(packagesForDrill(drill(), records)).not.toContain('dialect-hopper');
    const summary = eavesdrop({ dialect: 'hay' });
    records = recordEavesdrop(records, summary);
    expect(packagesForEavesdrop(summary, records)).toContain('dialect-hopper');
  });

  it('eavesdropper wants every answer right; the gossip column wants seven days', () => {
    expect(packagesForEavesdrop(eavesdrop(), DEFAULT_RECORDS())).toEqual([]);
    expect(packagesForEavesdrop(eavesdrop({ right: 10 }), DEFAULT_RECORDS())).toContain(
      'eavesdropper',
    );
    let records = DEFAULT_RECORDS();
    const daily = eavesdrop({ daily: true });
    for (let day = 0; day < 7; day++) {
      expect(packagesForEavesdrop(daily, records)).not.toContain('daily-gossip-7');
      records = recordEavesdrop(records, daily);
    }
    expect(packagesForEavesdrop(daily, records)).toContain('daily-gossip-7');
  });

  it('the Pig packages', () => {
    expect(packagesForDice(dice(), DEFAULT_RECORDS())).toEqual([]);
    expect(packagesForDice(dice({ won: true }), DEFAULT_RECORDS())).toEqual(['pig-out']);
    expect(
      packagesForDice(dice({ won: true, opponents: ['hen', 'fox'] }), DEFAULT_RECORDS()),
    ).toEqual(['pig-out', 'beat-the-fox']);
    expect(packagesForDice(dice({ bestTurn: 100 }), DEFAULT_RECORDS())).toEqual(['hundred-in-one']);
    expect(packagesForDice(dice({ won: false, opponents: ['fox'] }), DEFAULT_RECORDS())).toEqual(
      [],
    );
    const regular = { ...DEFAULT_RECORDS(), diceDays: 7 };
    expect(packagesForDice(dice({ daily: true }), regular)).toContain('daily-regular');
  });

  it('the hidden note package', () => {
    expect(packagesForNote({ ateTooMuch: true })).toEqual(['ate-too-much']);
    expect(packagesForNote({ ateTooMuch: false })).toEqual([]);
  });
});

describe('xp and stats', () => {
  const inRange = (events: { xp: number }[]) => {
    for (const event of events) {
      expect(event.xp).toBeGreaterThanOrEqual(0);
      expect(event.xp).toBeLessThanOrEqual(25);
    }
    expect(events.reduce((sum, e) => sum + e.xp, 0)).toBeLessThanOrEqual(30);
  };

  it('drills: right answers up to 12, a perfect Calm round +6', () => {
    expect(xpEventsForDrill(drill({ right: 7 }))).toEqual([{ id: 'answers', xp: 7 }]);
    expect(xpEventsForDrill(drill({ right: 10 }))).toEqual([
      { id: 'answers', xp: 10 },
      { id: 'perfect-calm', xp: 6 },
    ]);
    expect(xpEventsForDrill(drill({ pace: 'rush', prompts: 30, right: 30 }))).toEqual([
      { id: 'answers', xp: 12 },
    ]);
    expect(xpEventsForDrill(drill({ right: 0 }))).toEqual([]);
    inRange(xpEventsForDrill(drill({ right: 10 })));
  });

  it('eavesdrop: a point per right answer up to 8, secret +8, perfect +10, daily +4', () => {
    const best = eavesdrop({ right: 10, secretCaught: true, daily: true });
    expect(xpEventsForEavesdrop(best)).toEqual([
      { id: 'answers', xp: 8 },
      { id: 'secret', xp: 8 },
      { id: 'perfect', xp: 10 },
      { id: 'daily', xp: 4 },
    ]);
    inRange(xpEventsForEavesdrop(best));
    expect(xpEventsForEavesdrop(eavesdrop({ right: 3 }))).toEqual([{ id: 'answers', xp: 3 }]);
  });

  it('dice: a win +8, +4 with the fox, hundred-in-one +12, a Daily +4', () => {
    expect(xpEventsForDice(dice())).toEqual([]);
    expect(xpEventsForDice(dice({ won: true }))).toEqual([{ id: 'win', xp: 8 }]);
    const best = dice({ won: true, opponents: ['fox'], bestTurn: 100, daily: true });
    expect(xpEventsForDice(best)).toEqual([
      { id: 'win', xp: 8 },
      { id: 'fox', xp: 4 },
      { id: 'hundred-in-one', xp: 12 },
      { id: 'daily', xp: 4 },
    ]);
    inRange(xpEventsForDice(best));
  });

  it('stats for the cron goals', () => {
    expect(statsForDrill(drill({ right: 8 }))).toEqual({ decoded: 8 });
    expect(statsForDrill(drill({ kind: 'encode', right: 8 }))).toEqual({ decoded: 0 });
    expect(statsForEavesdrop(eavesdrop({ secretCaught: true }))).toEqual({ secretsCaught: 1 });
    expect(statsForDice(dice({ won: true }))).toEqual({ diceWins: 1 });
    expect(statsForDice(dice())).toEqual({ diceWins: 0 });
  });
});

describe('records', () => {
  it('add each finished round', () => {
    let records = recordDrill(
      DEFAULT_RECORDS(),
      drill({ pace: 'rush', prompts: 30, right: 22, rightByTag: { qu: 2, y: 1 } }),
    );
    records = recordDrill(records, drill({ pace: 'rush', right: 15 }));
    records = recordDrill(records, drill({ kind: 'encode', dialect: 'hay', right: 6 }));
    records = recordEavesdrop(records, eavesdrop({ right: 10, secretCaught: true, daily: true }));
    records = recordDice(
      records,
      dice({ won: true, opponents: ['fox'], bestTurn: 31, daily: true }),
    );
    records = recordNote(records);
    expect(records).toMatchObject({
      decoded: 37,
      encoded: 6,
      quDecoded: 2,
      yDecoded: 1,
      dialectsFinished: { berkeley: 3, yay: 0, hay: 1 },
      bestRush: { decode: 22, encode: 0 },
      eavesdropGames: 1,
      perfectEavesdrops: 1,
      secretsCaught: 1,
      gossipDays: 1,
      diceGames: 1,
      diceWins: 1,
      foxWins: 1,
      bestTurn: 31,
      diceDays: 1,
      notesWritten: 1,
    });
  });
});

describe('album', () => {
  const story = (change: Partial<AlbumStory> = {}): AlbumStory => ({
    key: 'hat:fox',
    title: 'The missing hat',
    object: 'hat',
    culprit: 'fox',
    date: '2026-12-01',
    right: 6,
    of: 10,
    daily: false,
    ...change,
  });

  it('keeps one entry per mystery: the best score, then the latest day', () => {
    let album = addStory(emptyAlbum(), story());
    album = addStory(album, story({ date: '2026-12-02', right: 4 }));
    expect(album.stories).toEqual([story()]);
    album = addStory(album, story({ date: '2026-12-03', right: 8 }));
    expect(album.stories).toEqual([story({ date: '2026-12-03', right: 8 })]);
    album = addStory(album, story({ date: '2026-12-04', right: 8 }));
    expect(album.stories[0]!.date).toBe('2026-12-04');
  });

  it('lists the newest first', () => {
    let album = addStory(emptyAlbum(), story({ key: 'hat:fox', date: '2026-12-01' }));
    album = addStory(
      album,
      story({ key: 'boots:cat', object: 'boots', culprit: 'cat', date: '2026-12-03' }),
    );
    album = addStory(
      album,
      story({ key: 'scarf:hen', object: 'scarf', culprit: 'hen', date: '2026-12-02' }),
    );
    expect(album.stories.map((s) => s.key)).toEqual(['boots:cat', 'scarf:hen', 'hat:fox']);
  });

  it('gives a sticker only for a perfect Calm round', () => {
    let album = addSticker(emptyAlbum(), { dialect: 'yay', pace: 'calm', prompts: 10, right: 9 });
    expect(album.stickers.yay).toEqual({ right: 9, perfect: false });
    album = addSticker(album, { dialect: 'yay', pace: 'rush', prompts: 40, right: 40 });
    expect(album.stickers.yay.perfect).toBe(false);
    album = addSticker(album, { dialect: 'yay', pace: 'calm', prompts: 10, right: 10 });
    album = addSticker(album, { dialect: 'yay', pace: 'calm', prompts: 10, right: 2 });
    expect(album.stickers.yay).toEqual({ right: 10, perfect: true });
    expect(album.stickers.hay.perfect).toBe(false);
  });

  it('falls back to empty on a corrupt save and drops bad entries', () => {
    expect(albumFrom('junk')).toEqual(emptyAlbum());
    expect(albumFrom(null)).toEqual(emptyAlbum());
    const repaired = albumFrom({
      stories: [story(), { key: 1 }, story({ key: 'x', object: 'piano' as never })],
      stickers: { berkeley: { right: 99, perfect: true }, yay: 'no' },
    });
    expect(repaired.stories).toEqual([story()]);
    expect(repaired.stickers.berkeley).toEqual({ right: 10, perfect: true });
    expect(repaired.stickers.yay).toEqual({ right: 0, perfect: false });
  });
});
