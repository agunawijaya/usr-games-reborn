import { describe, expect, it } from 'vitest';
import { BAR, OFF, positionFrom, startingPosition } from './board';
import {
  completions,
  formatClassic,
  formatCompact,
  matchLegalPlay,
  parseNotation,
  resolveMoves,
} from './notation';

const start = { position: startingPosition(), side: 0 as const };

function read(text: string, dice: [number, number], position = start.position) {
  const parsed = parseNotation(text);
  if (!parsed.ok) return { error: parsed.error.message };
  const resolved = resolveMoves({ position, side: 0, dice }, parsed.moves);
  if (!resolved.ok) return { error: resolved.error.message };
  return {
    moves: resolved.steps.map((step) => `${step.from}-${step.to}`).join(','),
    complete: resolved.complete,
  };
}

describe('the 1980 move language', () => {
  it('reads start-finish and start/roll', () => {
    expect(read('13-10,10-6', [4, 3])).toEqual({ moves: '13-10,10-6', complete: true });
    expect(read('13/4,9/3', [4, 3])).toEqual({ moves: '13-9,9-6', complete: true });
    expect(read('13-9-6', [4, 3])).toEqual({ moves: '13-9,9-6', complete: true });
  });

  it('reads 13/34 as two checkers leaving 13', () => {
    expect(read('13/34', [4, 3])).toEqual({ moves: '13-10,13-9', complete: true });
  });

  it('chains a slash on from where the last checker stopped', () => {
    expect(read('13/3/4', [4, 3])).toEqual({ moves: '13-10,10-6', complete: true });
  });

  it('takes spaces as separators and mixes both forms', () => {
    expect(read('13/3 13-9', [4, 3])).toEqual({ moves: '13-10,13-9', complete: true });
  });

  it('lets one checker hop with both dice when the routes end the same', () => {
    expect(read('13-6', [4, 3])).toEqual({ moves: '13-10,10-6', complete: true });
  });

  it('asks which way when two routes end differently', () => {
    // 13-10 would hit a blot on 10 and 13-9 would not: the hop must say which.
    const position = positionFrom({ 13: 15 }, { 15: 1, 24: 14 });
    expect(read('13-6', [4, 3], position).error).toMatch(
      /Say which way: 13-9-6 or 13-10-6|Say which way: 13-10-6 or 13-9-6/,
    );
  });

  it('uses b for the bar and h for home', () => {
    const fromBar = positionFrom({ 25: 1, 6: 14 }, { 13: 15 });
    expect(read('b-20', [5, 2], fromBar)).toEqual({ moves: '25-20', complete: false });
    expect(read('b/5,6/2', [5, 2], fromBar)).toEqual({ moves: '25-20,6-4', complete: true });
    const bearing = positionFrom({ 6: 3, 4: 2 }, { 13: 15 });
    expect(read('6-h,4/4', [6, 4], bearing)).toEqual({ moves: '6-0,4-0', complete: true });
    expect(read('6/6,6/4', [6, 4], bearing)).toEqual({ moves: '6-0,6-2', complete: true });
  });

  it('explains what is wrong in plain words', () => {
    expect(read('14-10', [4, 3]).error).toMatch(/no checker on point 14/);
    expect(read('13-8', [4, 3]).error).toMatch(/does not fit/);
    expect(read('6-8', [4, 3]).error).toMatch(/backwards/);
    expect(read('13/5', [4, 3]).error).toMatch(/no 5 left/);
    expect(read('6/5', [6, 5]).error).toMatch(/held by your rival/);
    expect(read('13-10,13-9,8-5', [4, 3]).error).toMatch(/more moves than your dice/);
    expect(read('13x', [4, 3]).error).toMatch(/not part of a move/);
    expect(read('6-h', [6, 5]).error).toMatch(/Not all your checkers are home/);
    const fromBar = positionFrom({ 25: 1, 6: 14 }, { 13: 15 });
    expect(read('6/2', [5, 2], fromBar).error).toMatch(/on the bar/);
  });

  it('reports a turn that is not finished yet', () => {
    expect(read('13-10', [4, 3])).toEqual({ moves: '13-10', complete: false });
  });

  it('accepts a finished turn only when it is one of the legal plays', () => {
    const turn = { position: start.position, side: 0 as const, dice: [4, 3] as [number, number] };
    const parsed = parseNotation('24-21,13-9');
    if (!parsed.ok) throw new Error('should parse');
    const resolved = resolveMoves(turn, parsed.moves);
    if (!resolved.ok) throw new Error('should resolve');
    expect(matchLegalPlay(turn, resolved.steps)).not.toBeNull();
  });

  it('suggests what can come next', () => {
    const turn = { position: start.position, side: 0 as const, dice: [4, 3] as [number, number] };
    expect(completions(turn, '13')).toEqual(['13-9', '13-10']);
    expect(completions(turn, '13-9,')).toContain('13-9, 9-6');
  });

  it('writes plays back the way the original printed them', () => {
    const steps = [
      { from: 13, to: 10, die: 3, hit: false },
      { from: 10, to: 6, die: 4, hit: false },
    ];
    expect(formatClassic(steps)).toBe('13-10,10-6');
    expect(formatCompact(steps)).toBe('13-10-6');
    expect(
      formatClassic([
        { from: BAR, to: 20, die: 5, hit: false },
        { from: 4, to: OFF, die: 4, hit: false },
      ]),
    ).toBe('b-20,4-h');
  });
});
