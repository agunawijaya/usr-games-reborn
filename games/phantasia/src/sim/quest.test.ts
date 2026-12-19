import { describe, expect, it } from 'vitest';
import { QUEST_GOALS } from '../engine/quest';
import { QUEST_MINUTES, completionShare, playQuest, type QuestRun } from './quest';

/**
 * The Daily Quest target: a careful player finishes each goal inside thirty minutes of estimated
 * play in 40 to 70 per cent of runs. Locked on a smaller sample than `run.ts --quest` uses, with
 * room either side of the band for the sample's own noise. The runs are fixed by their seeds, so
 * this is a regression guard, not a coin toss.
 */
const SAMPLE = 30;
const BAND = { low: 0.33, high: 0.77 };

const runs = new Map<string, QuestRun[]>(
  QUEST_GOALS.map((goal) => [goal, Array.from({ length: SAMPLE }, (_, n) => playQuest(goal, n))]),
);

describe('the careful quest players', () => {
  it.each(QUEST_GOALS)('%s: finishes in time in about half of the runs', (goal) => {
    const share = completionShare(runs.get(goal)!);
    expect(share).toBeGreaterThanOrEqual(BAND.low);
    expect(share).toBeLessThanOrEqual(BAND.high);
  });

  it.each(QUEST_GOALS)('%s: never counts a win after the thirty minutes', (goal) => {
    for (const run of runs.get(goal)!) {
      if (run.completed) expect(run.minutes).toBeLessThanOrEqual(QUEST_MINUTES);
      expect(run.completed).toBe(run.won && run.minutes <= QUEST_MINUTES);
    }
  });

  it.each(['allies', 'lost-crown', 'ring-and-back'] as const)(
    '%s: a won run takes the better part of a quarter hour',
    (goal) => {
      const minutes = runs
        .get(goal)!
        .filter((run) => run.completed)
        .map((run) => run.minutes)
        .sort((a, b) => a - b);
      expect(minutes[Math.floor(minutes.length / 2)]).toBeGreaterThanOrEqual(12);
    },
  );

  it('plays the same run twice', () => {
    expect(playQuest('allies', 3)).toEqual(playQuest('allies', 3));
  });
});
