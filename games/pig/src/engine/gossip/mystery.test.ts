import { describe, expect, it } from 'vitest';
import { DIALECTS } from '../latin/pigout';
import { FOODS, OBJECTS, SUSPECTS, TIMES } from './cast';
import {
  createMystery,
  dailyMystery,
  distinctStoryCount,
  expandTemplate,
  isSlotName,
  mysteryKey,
} from './mystery';
import { STORY_TEMPLATES } from './stories.data';
import { isReadableWord, wordsOf } from './testWords';
import { ROUND_ROLES, type RoundRole, type SlotName } from './types';

const MAX_LINE_CHARACTERS = 42;

function slotsIn(text: string): string[] {
  return [...text.matchAll(/\{([A-Za-z0-9]+)\}/g)].map((match) => match[1]!);
}

function lowerFirst(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

describe('story data', () => {
  it('has templates for every role, each with six lines and two questions (one in a reveal)', () => {
    for (const role of ROUND_ROLES) {
      expect(STORY_TEMPLATES.some((t) => t.role === role)).toBe(true);
    }
    const ids = new Set<string>();
    for (const template of STORY_TEMPLATES) {
      expect(ROUND_ROLES).toContain(template.role);
      expect(ids.has(template.id)).toBe(false);
      ids.add(template.id);
      expect(template.lines).toHaveLength(6);
      expect(template.questions).toHaveLength(template.role === 'reveal' ? 1 : 2);
    }
  });

  it('uses known slots only, and never names the culprit in a line', () => {
    for (const template of STORY_TEMPLATES) {
      const texts = [...template.lines.map((l) => l.text), ...template.questions.map((q) => q.ask)];
      for (const text of texts) {
        for (const name of slotsIn(text)) {
          expect(isSlotName(lowerFirst(name)), `${template.id}: {${name}}`).toBe(true);
        }
      }
      for (const line of template.lines) {
        for (const name of slotsIn(line.text)) {
          expect(lowerFirst(name), `${template.id} names the culprit`).not.toBe('culprit');
        }
      }
    }
  });

  it('carries the facts each role exists to tell', () => {
    const required: Record<RoundRole, string[]> = {
      news: ['{object}', '{time}'],
      alibi: ['{cleared1}', '{cleared1Haunt}', '{cleared2}', '{cleared2Haunt}'],
      clue: ['{culpritTrace}'],
      sighting: ['{culpritSound}', '{seenTime}'],
      reveal: [],
    };
    for (const template of STORY_TEMPLATES) {
      const lines = template.lines.map((l) => l.text.replace(/\{[A-Z]/g, (m) => m.toLowerCase()));
      for (const slot of required[template.role]) {
        expect(
          lines.some((line) => line.includes(slot)),
          `${template.id} lacks ${slot}`,
        ).toBe(true);
      }
    }
  });

  it('asks only about facts that its own lines tell', () => {
    for (const template of STORY_TEMPLATES) {
      const told = new Set(template.lines.flatMap((l) => slotsIn(l.text)).map(lowerFirst));
      template.questions.forEach((question) => {
        expect(told.has(question.answer), `${template.id}: ${question.answer}`).toBe(true);
      });
    }
  });

  it('expands to lines of at most 42 characters with the longest words of every slot', () => {
    const longest = (values: readonly string[]) =>
      values.reduce((a, b) => (b.length > a.length ? b : a));
    const widest: Record<SlotName, string> = {
      object: longest(OBJECTS.map((o) => o.noun)),
      time: longest(TIMES),
      seenTime: longest(TIMES),
      food: longest(FOODS),
      culprit: longest(SUSPECTS.map((s) => s.name)),
      cleared1: longest(SUSPECTS.map((s) => s.name)),
      cleared2: longest(SUSPECTS.map((s) => s.name)),
      culpritTrace: longest(SUSPECTS.map((s) => s.trace)),
      culpritSound: longest(SUSPECTS.map((s) => s.sound)),
      culpritHaunt: longest(SUSPECTS.map((s) => s.haunt)),
      culpritSnack: longest(SUSPECTS.map((s) => s.snack)),
      cleared1Haunt: longest(SUSPECTS.map((s) => s.haunt)),
      cleared1Snack: longest(SUSPECTS.map((s) => s.snack)),
      cleared2Haunt: longest(SUSPECTS.map((s) => s.haunt)),
      cleared2Snack: longest(SUSPECTS.map((s) => s.snack)),
    };
    for (const template of STORY_TEMPLATES) {
      for (const line of template.lines) {
        const english = expandTemplate(line.text, (slot) => widest[slot]);
        expect(english.length, `${template.id}: "${english}"`).toBeLessThanOrEqual(
          MAX_LINE_CHARACTERS,
        );
      }
    }
  });
});

describe('expandTemplate', () => {
  const words = (slot: SlotName) => (slot === 'object' ? 'boots' : 'x');

  it('fills a slot and capitalises one written with a capital', () => {
    expect(expandTemplate('His {object} and {Object}.', words)).toBe('His boots and Boots.');
  });

  it('throws on an unknown slot', () => {
    expect(() => expandTemplate('The {pony} ran.', words)).toThrow(/unknown slot/);
  });
});

describe('createMystery', () => {
  it('tells the same story for the same seed, and a different one for another', () => {
    expect(createMystery('seed-1', 'berkeley')).toEqual(createMystery('seed-1', 'berkeley'));
    expect(createMystery('seed-1', 'berkeley')).not.toEqual(createMystery('seed-2', 'berkeley'));
  });

  it('draws the same facts in every dialect and changes only the whispers', () => {
    const berkeley = createMystery('seed-3', 'berkeley');
    const hay = createMystery('seed-3', 'hay');
    expect(hay.culprit).toBe(berkeley.culprit);
    expect(hay.rounds.map((r) => r.lines.map((l) => l.english))).toEqual(
      berkeley.rounds.map((r) => r.lines.map((l) => l.english)),
    );
    const whispers = (m: typeof hay) => m.rounds.flatMap((r) => r.lines.map((l) => l.pig));
    expect(whispers(hay)).not.toEqual(whispers(berkeley));
  });

  it('never throws, and always builds five rounds of six lines', () => {
    for (let i = 0; i < 2000; i++) {
      const mystery = createMystery(`seed-${i}`, DIALECTS[i % DIALECTS.length]!);
      expect(mystery.rounds.map((r) => r.role)).toEqual([...ROUND_ROLES]);
      for (const round of mystery.rounds) expect(round.lines).toHaveLength(6);
    }
  });

  it('speaks only in common dictionary words', () => {
    for (let i = 0; i < 300; i++) {
      const mystery = createMystery(`words-${i}`, 'berkeley');
      for (const round of mystery.rounds) {
        for (const text of [
          ...round.lines.map((l) => l.english),
          ...round.questions.map((q) => q.ask),
        ]) {
          const odd = wordsOf(text).filter((word) => !isReadableWord(word));
          expect(odd, text).toEqual([]);
        }
      }
    }
  });

  it('asks questions with four distinct options and the answer once', () => {
    for (let i = 0; i < 500; i++) {
      const mystery = createMystery(`q-${i}`, 'yay');
      for (const round of mystery.rounds) {
        expect(round.questions).toHaveLength(2);
        for (const question of round.questions) {
          expect(new Set(question.options).size).toBe(4);
          expect(question.options[question.answer]).toBeDefined();
          const right = question.options[question.answer]!;
          expect(question.options.filter((o) => o === right)).toHaveLength(1);
          for (const option of question.options) {
            expect(option.charAt(0)).toBe(option.charAt(0).toUpperCase());
          }
        }
      }
    }
  });

  it('puts the secret last, in the reveal, with the culprit as its answer', () => {
    for (let i = 0; i < 500; i++) {
      const mystery = createMystery(`secret-${i}`, 'berkeley');
      const secrets = mystery.rounds.flatMap((r) => r.questions.filter((q) => q.secret));
      expect(secrets).toHaveLength(1);
      const reveal = mystery.rounds[4]!;
      const secret = reveal.questions.at(-1)!;
      expect(secret.secret).toBe(true);
      const culpritName = SUSPECTS.find((s) => s.id === mystery.culprit)!.name;
      expect(secret.options[secret.answer]!.toLowerCase()).toBe(culpritName);
      expect(secret.ask).toMatch(/^So who hid the farmer's (boots|hat|bucket|scarf)\?$/);
      const names = new Set(secret.options.map((o) => o.toLowerCase()));
      for (const id of [mystery.culprit, ...mystery.cleared]) {
        expect(names.has(SUSPECTS.find((s) => s.id === id)!.name)).toBe(true);
      }
    }
  });

  it('never offers another true fact of the story as a wrong option', () => {
    for (let i = 0; i < 500; i++) {
      const mystery = createMystery(`facts-${i}`, 'berkeley');
      const story = [mystery.culprit, ...mystery.cleared].map((id) =>
        SUSPECTS.find((s) => s.id === id)!,
      );
      const trueFacts = new Set(
        story
          .flatMap((s) => [s.name, s.trace, s.sound, s.haunt, s.snack])
          .map((t) => t.toLowerCase()),
      );
      for (const round of mystery.rounds) {
        for (const question of round.questions.filter((q) => !q.secret)) {
          const right = question.options[question.answer]!.toLowerCase();
          for (const option of question.options.map((o) => o.toLowerCase())) {
            if (option !== right)
              expect(trueFacts.has(option), `${question.ask} ${option}`).toBe(false);
          }
        }
      }
    }
  });

  it('keeps wrong times away from both of the story times', () => {
    for (let i = 0; i < 300; i++) {
      const mystery = createMystery(`times-${i}`, 'berkeley');
      const clue = mystery.rounds[0]!;
      const timeQuestion = clue.questions.find((q) => q.ask.startsWith('When'))!;
      const seen = mystery.rounds[3]!.lines.map((l) => l.english)
        .join(' ')
        .toLowerCase();
      const wrong = timeQuestion.options.filter((_, index) => index !== timeQuestion.answer);
      for (const option of wrong) expect(seen).not.toContain(option.toLowerCase());
    }
  });

  it('points clues at one suspect only: traces and sounds are unique', () => {
    const traces = SUSPECTS.map((s) => s.trace);
    const sounds = SUSPECTS.map((s) => s.sound);
    expect(new Set(traces).size).toBe(SUSPECTS.length);
    expect(new Set(sounds).size).toBe(SUSPECTS.length);
  });
});

describe('daily and album helpers', () => {
  it('tells the daily gossip in Berkeley', () => {
    expect(dailyMystery('pig:daily:2026-12-05')).toEqual(
      createMystery('pig:daily:2026-12-05', 'berkeley'),
    );
  });

  it('keys the album by object and culprit', () => {
    expect(mysteryKey({ object: 'hat', culprit: 'fox' })).toBe('hat:fox');
  });

  it('counts the stories the data allows', () => {
    // 1,612,800 draws of facts times one template per round (5 each, 5 rounds).
    expect(distinctStoryCount()).toBe(1_612_800 * 5 ** 5);
  });
});
