import { describe, expect, it } from 'vitest';
import { vocabulary } from '../data/vocabulary.ts';
import { chips, complete, interpret } from './index.ts';
import { editDistance } from './distance.ts';
import { codesFor, stemOf } from './lexicon.ts';
import { VERB_SYNONYMS, NOUN_SYNONYMS, DIRECTION_SYNONYMS, ADJECTIVE_NOUNS } from './tables.ts';
import type { ParseContext } from './types.ts';

const lamp = { number: 2, name: 'Brass lantern', words: ['lantern', 'lamp', 'light', 'brass'] };
const axe = { number: 28, name: "Dwarf's axe", words: ['axe', 'dwarvish'] };
const bird = { number: 8, name: 'Little bird', words: ['bird'] };
const cage = { number: 4, name: 'Wicker cage', words: ['cage', 'wicker'] };
const food = { number: 19, name: 'Tasty food', words: ['food', 'rations'] };
const keys = { number: 1, name: 'Set of keys', words: ['keys', 'key'] };
const rock = { name: 'rock', words: ['boulder', 'stone'] };
const stream = { name: 'stream', words: ['water', 'brook'] };

function context(overrides: Partial<ParseContext> = {}): ParseContext {
  return {
    visibleObjects: [lamp, axe],
    scenery: [rock, stream],
    usedMagicWords: new Set(),
    ...overrides,
  };
}

const line = (input: string, ctx = context()) => interpret(input, ctx);
const engine = (text: string) => ({ kind: 'engine', line: text });

describe('natural phrases', () => {
  it('drops articles and politeness', () => {
    expect(line('please take the axe')).toEqual(engine('take axe'));
    expect(line('take my axe, please')).toEqual(engine('take axe'));
    expect(line('  TAKE   An Axe ')).toEqual(engine('take axe'));
  });

  it('folds particle verbs', () => {
    expect(line('pick up the shiny axe')).toEqual(engine('take axe'));
    expect(line('pick the axe up')).toEqual(engine('take axe'));
    expect(line('put down the lamp')).toEqual(engine('drop lamp'));
    expect(line('put the lamp down')).toEqual(engine('drop lamp'));
    expect(line('put lamp')).toEqual(engine('drop lamp'));
    expect(line('turn on the lamp')).toEqual(engine('light lamp'));
    expect(line('turn the lamp off')).toEqual(engine('extinguish lamp'));
    expect(line('switch off lantern')).toEqual(engine('extinguish lamp'));
    expect(line('lantern on')).toEqual(engine('light lamp'));
  });

  it('turns verbs the original lacks into ones it has', () => {
    expect(line('grab axe')).toEqual(engine('take axe'));
    expect(line('discard the axe')).toEqual(engine('drop axe'));
    expect(line('give food to the bird', context({ visibleObjects: [food, bird] }))).toEqual(
      engine('feed food'),
    );
    expect(line('shut the lamp')).toEqual(engine('close lamp'));
  });

  it('understands adjectives that name an object', () => {
    expect(line('take the brass lantern')).toEqual(engine('take lamp'));
    expect(line('take brass')).toEqual(engine('take lamp'));
    expect(line('take dwarvish axe')).toEqual(engine('take axe'));
    expect(line('take the little bird', context({ visibleObjects: [bird] }))).toEqual(
      engine('take bird'),
    );
    expect(line('open the wicker cage', context({ visibleObjects: [cage] }))).toEqual(
      engine('open cage'),
    );
    expect(line('take wicker', context({ visibleObjects: [cage] }))).toEqual(engine('take cage'));
  });

  it('keeps the original behaviour for words it knows', () => {
    expect(line('light lamp')).toEqual(engine('light lamp'));
    expect(line('score')).toEqual(engine('score'));
    expect(line('unlock grate')).toEqual(engine('unlock grate'));
    expect(line('inventory')).toEqual(engine('inventory'));
  });

  it('handles a thing named by a synonym alone', () => {
    expect(line('lantern')).toEqual(engine('lamp'));
    expect(line('take light')).toEqual(engine('take lamp'));
  });

  it('forgives a plural', () => {
    expect(line('take keys', context({ visibleObjects: [keys] }))).toEqual(engine('take keys'));
    expect(line('take lanterns')).toEqual(engine('take lamp'));
  });

  it('reads "it" as the last thing named', () => {
    expect(line('drop it', context({ lastLine: 'take axe' }))).toEqual(engine('drop axe'));
  });
});

describe('abbreviations and movement', () => {
  it('knows the one-letter shorthands', () => {
    expect(line('i')).toEqual(engine('inventory'));
    expect(line('inv')).toEqual(engine('inv'));
    expect(line('l')).toEqual(engine('look'));
    expect(line('x')).toEqual(engine('look'));
    for (const direction of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'u', 'd']) {
      expect(line(direction)).toEqual(engine(direction));
    }
  });

  it('keeps spelled-out directions', () => {
    expect(line('up')).toEqual(engine('up'));
    expect(line('down')).toEqual(engine('down'));
    expect(line('in')).toEqual(engine('in'));
    expect(line('out')).toEqual(engine('out'));
  });

  it('folds compass corners the original would cut to "north"', () => {
    expect(line('northeast')).toEqual(engine('ne'));
    expect(line('go north west')).toEqual(engine('nw'));
    expect(line('walk south-east')).toEqual(engine('se'));
  });

  it('goes where the reader says', () => {
    expect(line('go north')).toEqual(engine('north'));
    expect(line('walk north')).toEqual(engine('north'));
    expect(line('run west')).toEqual(engine('west'));
    expect(line('head south')).toEqual(engine('south'));
    expect(line('go up')).toEqual(engine('up'));
  });

  it('enters the building at the end of the road with a word the original accepts', () => {
    for (const phrase of [
      'go into the building',
      'enter the building',
      'walk to the house',
      'go inside',
    ]) {
      const result = line(phrase);
      expect(result.kind).toBe('engine');
      if (result.kind !== 'engine') continue;
      // Location 1 sends building, house, enter, in and east to the same room.
      expect(['building', 'house', 'inside', 'insid']).toContain(result.line);
      expect(codesFor(result.line).some((code) => code < 1000)).toBe(true);
    }
  });

  it('enters a grate or door that is here', () => {
    const grate = { number: 3, name: 'Steel grate', words: ['grate'] };
    expect(line('go through the grate', context({ visibleObjects: [grate] }))).toEqual(
      engine('enter'),
    );
  });

  it('repeats the last line', () => {
    expect(line('again', context({ lastLine: 'take axe' }))).toEqual(engine('take axe'));
    expect(line('g', context({ lastLine: 'north' }))).toEqual(engine('north'));
    expect(line('again')).toEqual({ kind: 'empty' });
  });
});

describe('look and examine', () => {
  it('uses the original look for a bare look', () => {
    expect(line('look')).toEqual(engine('look'));
    expect(line('look around')).toEqual(engine('look'));
    expect(line('examine')).toEqual(engine('look'));
  });

  it('sends a closer look at an object to the engine under the original verb', () => {
    expect(line('look at the lamp')).toEqual(engine('examine lamp'));
    expect(line('inspect axe')).toEqual(engine('examine axe'));
    expect(line('x lantern')).toEqual(engine('examine lamp'));
  });

  it('answers a closer look at scenery itself', () => {
    expect(line('look at the rock')).toEqual({ kind: 'scenery', verb: 'examine', noun: 'rock' });
    expect(line('examine boulder')).toEqual({ kind: 'scenery', verb: 'examine', noun: 'rock' });
  });
});

describe('scenery', () => {
  it('maps verbs to scenery lines', () => {
    expect(line('take the rock')).toEqual({ kind: 'scenery', verb: 'take', noun: 'rock' });
    expect(line('drink the water')).toEqual({ kind: 'scenery', verb: 'drink', noun: 'stream' });
    expect(line('listen to the stream')).toEqual({
      kind: 'scenery',
      verb: 'listen',
      noun: 'stream',
    });
    expect(line('smash the stone')).toEqual({ kind: 'scenery', verb: 'break', noun: 'rock' });
    expect(line('climb the rock')).toEqual({ kind: 'scenery', verb: 'climb', noun: 'rock' });
  });

  it('falls back to a look for verbs scenery does not answer', () => {
    expect(line('wave at the brook')).toEqual({ kind: 'scenery', verb: 'examine', noun: 'stream' });
  });

  it('lets the original move the reader when a motion word is also scenery', () => {
    expect(line('go to the stream')).toEqual(engine('stream'));
    expect(line('stream')).toEqual(engine('stream'));
  });

  it('prefers a visible object over scenery with the same word', () => {
    const bottle = { number: 21, name: 'Water in the bottle', words: ['water', 'bottle'] };
    expect(line('drink water', context({ visibleObjects: [bottle] }))).toEqual(
      engine('drink water'),
    );
  });
});

describe('unknown, not here, scenery', () => {
  it('flags a word nobody knows', () => {
    expect(line('take banana')).toEqual({ kind: 'unknown', word: 'banana' });
    expect(line('frobnicate')).toEqual({ kind: 'unknown', word: 'frobnicate' });
    expect(line('take axe and lamp')).toMatchObject({ kind: 'unknown', word: 'and' });
  });

  it('suggests a close word', () => {
    expect(line('tkae axe')).toEqual({ kind: 'unknown', word: 'tkae', suggestion: 'take' });
    expect(line('take axx')).toEqual({ kind: 'unknown', word: 'axx', suggestion: 'axe' });
    expect(line('invnetory')).toEqual({
      kind: 'unknown',
      word: 'invnetory',
      suggestion: 'inventory',
    });
    expect(line('take lamop')).toMatchObject({ suggestion: 'lamp' });
  });

  it('suggests words from the room scenery', () => {
    expect(line('examine boulderr')).toMatchObject({ kind: 'unknown', suggestion: 'boulder' });
  });

  it('gives no suggestion when nothing is close', () => {
    expect(line('zzzzzz')).toEqual({ kind: 'unknown', word: 'zzzzzz' });
  });

  it('hands a known object that is not here to the engine', () => {
    expect(line('take diamonds')).toEqual(engine('take diamonds'));
    expect(line('take bird')).toEqual(engine('take bird'));
  });

  it('answers scenery without bothering the engine', () => {
    expect(line('examine stream')).toEqual({ kind: 'scenery', verb: 'examine', noun: 'stream' });
  });

  it('does nothing for an empty or all-filler line', () => {
    expect(line('')).toEqual({ kind: 'empty' });
    expect(line('   ')).toEqual({ kind: 'empty' });
    expect(line('please the')).toEqual({ kind: 'empty' });
  });
});

describe('meta words', () => {
  it('opens the book screens', () => {
    expect(line('map')).toEqual({ kind: 'meta', action: 'map' });
    expect(line('open the bag')).toEqual({ kind: 'meta', action: 'bag' });
    expect(line('backpack')).toEqual({ kind: 'meta', action: 'bag' });
    expect(line('hint')).toEqual({ kind: 'meta', action: 'hint' });
    expect(line('i need a hint')).toEqual({ kind: 'meta', action: 'hint' });
    expect(line('help')).toEqual({ kind: 'meta', action: 'help' });
    expect(line('?')).toEqual({ kind: 'meta', action: 'help' });
  });
});

describe('magic words', () => {
  const magic = ['xyzzy', 'plugh', 'plover', 'fee', 'fie', 'foe', 'foo'];

  it('passes magic words to the engine when typed', () => {
    for (const word of magic) expect(line(word)).toEqual(engine(word));
    expect(line('say xyzzy')).toEqual(engine('say xyzzy'));
  });

  it('never suggests a magic word before it has been used', () => {
    for (const typo of ['xyzy', 'plgh', 'plovr', 'fo', 'fei', 'xyzz']) {
      const result = line(`take ${typo}`);
      expect(result).toMatchObject({ kind: 'unknown' });
      if (result.kind === 'unknown') expect(magic).not.toContain(result.suggestion);
    }
  });

  it('never completes a magic word before it has been used', () => {
    for (const prefix of ['x', 'xy', 'pl', 'plu', 'plo', 'fe', 'fi', 'fo', 'say ', 'say x']) {
      expect(
        complete(prefix, context()).filter((entry) => magic.some((word) => entry.endsWith(word))),
      ).toEqual([]);
    }
  });

  it('offers a magic word again once it has been used', () => {
    const used = context({ usedMagicWords: new Set(['xyzzy']) });
    expect(complete('xy', used)).toContain('xyzzy');
    expect(complete('say ', used)).toEqual(['say xyzzy']);
    expect(line('xyyzy', used)).toBeDefined();
    expect(line('take xyzy', used)).toMatchObject({ suggestion: 'xyzzy' });
  });
});

describe('autocomplete', () => {
  it('completes a verb, curated verbs first', () => {
    expect(complete('ta', context())[0]).toBe('take');
    expect(complete('dr', context())[0]).toBe('drop');
    expect(complete('inv', context())[0]).toBe('inventory');
    expect(complete('ex', context())[0]).toBe('examine');
  });

  it('completes the second word from what is here', () => {
    expect(complete('take a', context())).toEqual(['take axe']);
    expect(complete('drop l', context())).toEqual(['drop lantern']);
    expect(complete('take z', context())).toEqual([]);
  });

  it('lists everything here after a verb and a space', () => {
    const all = complete('take ', context());
    expect(all).toContain('take axe');
    expect(all.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps a synonym the reader typed', () => {
    expect(complete('grab a', context())).toEqual(['grab axe']);
  });

  it('adds scenery for looking verbs only', () => {
    expect(complete('examine r', context())).toContain('examine rock');
    expect(complete('take r', context())).not.toContain('take rock');
  });

  it('offers directions after go', () => {
    expect(complete('go n', context())).toEqual(['go north', 'go northeast', 'go northwest']);
  });

  it('offers nothing for an empty prefix or a lone verb', () => {
    expect(complete('', context())).toEqual([]);
    expect(complete('inventory ', context())).toEqual([]);
  });
});

describe('word chips', () => {
  it('trims verbs to what makes sense', () => {
    const bare = chips(context({ visibleObjects: [axe] }));
    expect(bare.verbs).toContain('take');
    expect(bare.verbs).toContain('look');
    expect(bare.verbs).not.toContain('light');
    expect(bare.verbs).not.toContain('extinguish');
    expect(bare.verbs).not.toContain('feed');
    expect(bare.verbs).not.toContain('eat');
  });

  it('shows light and extinguish only with the lamp to hand', () => {
    const withLamp = chips(context());
    expect(withLamp.verbs).toContain('light');
    expect(withLamp.verbs).toContain('extinguish');
  });

  it('shows feed only with food and a creature', () => {
    expect(chips(context({ visibleObjects: [food] })).verbs).not.toContain('feed');
    expect(chips(context({ visibleObjects: [bird] })).verbs).not.toContain('feed');
    const both = chips(context({ visibleObjects: [food, bird] }));
    expect(both.verbs).toContain('feed');
    expect(both.verbs).toContain('eat');
  });

  it('keeps take and drop out of an empty place but not look, inventory or score', () => {
    const empty = chips(context({ visibleObjects: [], scenery: [] }));
    expect(empty.verbs).toEqual(['look', 'inventory', 'score']);
    expect(empty.here).toEqual([]);
  });

  it('lists what is here', () => {
    expect(chips(context()).here).toEqual(['brass lantern', "dwarf's axe"]);
  });

  it('offers a drink where a stream runs', () => {
    expect(chips(context({ visibleObjects: [] })).verbs).toContain('drink');
  });
});

describe('tables', () => {
  const originalWord = (word: string) => codesFor(word).length > 0;

  it('only translates into words the original knows', () => {
    for (const target of new Set(Object.values(VERB_SYNONYMS)))
      expect(originalWord(target)).toBe(true);
    for (const target of new Set(Object.values(NOUN_SYNONYMS)))
      expect(originalWord(target)).toBe(true);
    for (const target of new Set(Object.values(DIRECTION_SYNONYMS)))
      expect(originalWord(target)).toBe(true);
    for (const target of new Set(Object.values(ADJECTIVE_NOUNS)))
      expect(originalWord(target)).toBe(true);
  });

  it('indexes the vocabulary by five-letter stem', () => {
    expect(codesFor('lantern')).toContain(1002);
    expect(stemOf('lantern')).toBe('lante');
    expect(vocabulary.length).toBeGreaterThan(200);
  });

  it('measures slips including swapped neighbours', () => {
    expect(editDistance('take', 'tkae')).toBe(1);
    expect(editDistance('axe', 'axx')).toBe(1);
    expect(editDistance('lamp', 'lamp')).toBe(0);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
});
