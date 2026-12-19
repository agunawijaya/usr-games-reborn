import { describe, expect, it } from 'vitest';
import { Adventure, CLASSIC, STORYBOOK } from './index.ts';
import type { GameEvent, RandomSource, RuleBook, Turn } from './index.ts';

/** A steady source that never fires an unlikely event. */
const calm: RandomSource = { ran: (range) => range - 1 };

function start(rules: RuleBook, instructions: 'y' | 'n'): { game: Adventure; events: GameEvent[] } {
  const game = new Adventure({ rules, random: calm });
  game.begin();
  const events = [...game.input(instructions).events];
  return { game, events };
}

function play(game: Adventure, lines: readonly string[]): Turn[] {
  return lines.map((line) => game.input(line));
}

const TO_THE_PIT_WINDOW = ['in', 'get lamp', 'lamp on', 'plugh', 'w', 'jump'];

describe('the lamp', () => {
  it('lasts 330 turns in Classic unless the player asked for instructions', () => {
    expect(start(CLASSIC, 'n').game.view().lampTurnsLeft).toBe(330);
    expect(start(CLASSIC, 'y').game.view().lampTurnsLeft).toBe(1000);
  });

  it('always lasts 1000 turns in Storybook', () => {
    expect(start(STORYBOOK, 'n').game.view().lampTurnsLeft).toBe(1000);
  });
});

describe('knives', () => {
  it('hit about half as often in Storybook', () => {
    expect(CLASSIC.knifeHitPerMillePerStep).toBe(95);
    expect(STORYBOOK.knifeHitPerMillePerStep).toBe(48);
  });
});

describe('dying', () => {
  const dieOnce = (game: Adventure): Turn => {
    const turns = play(game, TO_THE_PIT_WINDOW);
    const last = turns[turns.length - 1];
    if (last === undefined) throw new Error('no turns');
    return last;
  };

  it('ends the Classic game at the third death', () => {
    const { game } = start(CLASSIC, 'n');
    expect(dieOnce(game).awaiting).toBe('yes-no');
    game.input('y');
    play(game, ['out', 'get lamp', 'lamp on', 'in']);
    expect(dieOnce(game).awaiting).toBe('yes-no');
    game.input('y');
    play(game, ['out', 'get lamp', 'lamp on', 'in']);
    dieOnce(game);
    expect(game.input('y').awaiting).toBe('ended');
  });

  it('lets the Storybook player come back again and again, 10 points each', () => {
    const { game } = start(STORYBOOK, 'n');
    const before = game.view().score;
    for (let death = 1; death <= 5; death++) {
      expect(dieOnce(game).awaiting).toBe('yes-no');
      const answer = game.input('y');
      expect(answer.awaiting).toBe('command');
      expect(answer.events).toContainEqual({ type: 'reincarnated', location: 3 });
      expect(game.view().deaths).toBe(death);
      play(game, ['out', 'get lamp', 'lamp on', 'in']);
    }
    // Five deaths cost 50; reaching the deep cave earned the 25 points for meeting the dwarves.
    expect(game.view().score).toBe(before - 50 + 25);
  });
});

describe('hints', () => {
  const standAtTheGrate = ['in', 'get lamp', 'out', 's', 's', 's', 'look', 'look', 'look', 'look'];

  it('Classic asks and charges', () => {
    const { game } = start(CLASSIC, 'n');
    const turns = play(game, standAtTheGrate);
    expect(turns.some((turn) => turn.awaiting === 'yes-no')).toBe(true);
    expect(turns.flatMap((turn) => turn.events)).toContainEqual({ type: 'hint-offered', hint: 4 });
  });

  it('Storybook announces once, never asks and never charges', () => {
    const { game } = start(STORYBOOK, 'n');
    const before = game.view().score;
    const turns = play(game, standAtTheGrate);
    const announced = turns
      .flatMap((turn) => turn.events)
      .filter((e) => e.type === 'hint-available');
    expect(announced).toHaveLength(1);
    expect(turns.every((turn) => turn.awaiting === 'command')).toBe(true);
    expect(game.view().score).toBe(before);
  });
});

describe('saving', () => {
  it('only saves at a command prompt', () => {
    const game = new Adventure({ rules: CLASSIC, random: calm });
    game.begin();
    expect(() => game.save()).toThrow();
  });

  it('restores a game that carries on exactly as the original would have', () => {
    const { game } = start(CLASSIC, 'n');
    play(game, ['in', 'get lamp', 'lamp on', 'plugh', 'e', 'u', 's', 'get gold']);
    const saved = JSON.parse(JSON.stringify(game.save())) as ReturnType<Adventure['save']>;
    expect(saved.version).toBe(1);

    const twin = new Adventure({ rules: CLASSIC, random: calm, saved });
    expect(twin.begin().awaiting).toBe('command');
    expect(twin.view()).toEqual(game.view());

    const next = ['n', 's', 'look', 'drop gold', 'score', 'n'];
    expect(play(twin, next)).toEqual(play(game, next));
  });

  it('refuses a save made under other rules', () => {
    const { game } = start(CLASSIC, 'n');
    const saved = game.save();
    expect(() => new Adventure({ rules: STORYBOOK, random: calm, saved })).toThrow();
  });
});

describe('objectsAt', () => {
  it('lists what lies at a location, fixed objects included', () => {
    const { game } = start(CLASSIC, 'n');
    const inBuilding = game.objectsAt(3).map((entry) => entry.object);
    expect(inBuilding).toEqual(expect.arrayContaining([1, 2, 19, 20]));
    expect(game.objectsAt(8).map((entry) => entry.object)).toContain(3);
  });
});

describe('the dragon', () => {
  it('asks "With what?" outside the command prompt, and "yes" vanquishes it', () => {
    const { game } = start(STORYBOOK, 'n');
    play(game, ['in', 'get lamp', 'lamp on']);
    game.arrange({ location: 69 });
    expect(game.input('s').text).toContain('A huge green fierce dragon bars the way!');
    expect(game.input('kill dragon').text).toContain('With what?  Your bare hands?');
    // The question is read like a command, but the game cannot be saved in the middle of it.
    expect(game.view().awaiting).toBe('command');
    expect(game.canSave).toBe(false);
    expect(game.input('yes').text).toContain('You have just vanquished a dragon');
    expect(game.canSave).toBe(true);
  });
});
