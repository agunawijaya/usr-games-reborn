import { composeShare } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { dailyShareInput, floorCells, type DailyShareFacts } from './daily-share';

const base: DailyShareFacts = {
  dateKey: '2026-12-10',
  floors: 12,
  deepest: 7,
  died: true,
  escaped: false,
  score: 1240,
  colourBlind: false,
};

describe('the Daily share card', () => {
  it('marks the floor of the fall and leaves unreached floors empty', () => {
    expect(floorCells(base).join(' ')).toBe(
      'hit hit hit hit hit hit miss empty empty empty empty empty',
    );
  });

  it('marks the floor where the Amulet was lifted', () => {
    const cells = floorCells({
      ...base,
      deepest: 12,
      died: false,
      escaped: true,
      amuletFloor: 12,
    });
    expect(cells.at(-1)).toBe('special');
    expect(cells.filter((c) => c === 'hit')).toHaveLength(11);
  });

  it('gives one cell per floor of the mode', () => {
    expect(floorCells({ ...base, floors: 40 })).toHaveLength(40);
  });

  it('heads a death with its floor and the score', () => {
    expect(dailyShareInput(base).headline).toBe('Floor 7 · 1,240 points');
  });

  it('heads an escape with the Amulet as out alive', () => {
    const input = dailyShareInput({
      ...base,
      died: false,
      escaped: true,
      amuletFloor: 12,
      deepest: 12,
      score: 3120,
    });
    expect(input.headline).toBe('Out alive · 3,120 points');
  });

  it('heads an escape without it plainly', () => {
    const input = dailyShareInput({ ...base, died: false, escaped: true });
    expect(input.headline).toBe('Back in daylight · 1,240 points');
  });

  it('passes the colour-blind setting through to the squares', () => {
    const text = composeShare(dailyShareInput({ ...base, colourBlind: true }));
    expect(text).toContain('🟦');
    expect(text).not.toContain('🟩');
    expect(text.split('\n')[0]).toMatch(/^Deepwick #\d+ · Floor 7/);
  });
});
