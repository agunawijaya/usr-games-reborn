import { describe, expect, it } from 'vitest';
import { memoryStorage, createSaveSlot } from '@usr-games/kit';
import { Adventure, STORYBOOK, type RandomSource } from '../engine/index.ts';
import { FRESH_PROGRESS, Progress, type ProgressSave } from './progress.ts';

const calm: RandomSource = { ran: (range) => range - 1 };
const TO_THE_LAMP_LIT = [
  'in',
  'take keys',
  'take lamp',
  'out',
  'south',
  'south',
  'south',
  'unlock grate',
  'down',
  'light lamp',
];

function setup(resume = false, storage = memoryStorage()) {
  const slot = createSaveSlot<ProgressSave>({
    storage,
    scope: 'adventure',
    key: 'progress',
    version: 1,
    defaults: () => FRESH_PROGRESS,
  });
  const installed: string[] = [];
  const progress = new Progress(slot, (id) => installed.push(id) > 0, resume);
  return { slot, installed, progress, storage };
}

function play(progress: Progress, game: Adventure, lines: readonly string[]): string[] {
  const earned: string[] = [];
  for (const line of lines) {
    progress.turnStarted(game);
    const turn = game.input(line);
    earned.push(...progress.turnEnded(game, turn.events));
  }
  return earned;
}

function newGame(): Adventure {
  const game = new Adventure({ rules: STORYBOOK, random: calm });
  game.begin();
  game.input('n');
  return game;
}

describe('Progress', () => {
  it('installs a package once, on the turn that earns it', () => {
    const { progress, installed } = setup();
    const game = newGame();
    expect(play(progress, game, TO_THE_LAMP_LIT)).toEqual(['first-light']);
    expect(installed).toEqual(['first-light']);
    // Standing in the lit cave on later turns earns nothing more.
    expect(play(progress, game, ['look', 'look'])).toEqual([]);
    expect(installed).toEqual(['first-light']);
    expect(progress.earned).toEqual(['first-light']);
  });

  it('ignores a turn that has no start to compare with', () => {
    const { progress } = setup();
    const game = new Adventure({ rules: STORYBOOK, random: calm });
    const opening = game.begin();
    expect(progress.turnEnded(game, opening.events)).toEqual([]);
  });

  it('keeps what a journey earned beside its save, and starts clean for a new one', () => {
    const first = setup();
    play(first.progress, newGame(), TO_THE_LAMP_LIT);
    const resumed = setup(true, first.storage);
    expect(resumed.progress.earned).toEqual(['first-light']);
    const fresh = setup(false, first.storage);
    expect(fresh.progress.earned).toEqual([]);
    expect(fresh.slot.load().earned).toEqual([]);
  });
});
