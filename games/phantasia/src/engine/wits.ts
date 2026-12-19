import type { Rng } from '@usr-games/kit';

import type { WitsKind, WitsPuzzle } from './types';

export type WitsDifficulty = 0 | 1 | 2 | 3;

const SECONDS_BY_DIFFICULTY: readonly number[] = [12, 10, 9, 8];
const RUNE_COUNT = 6;
const KINDS: readonly WitsKind[] = ['pattern', 'rune', 'sequence', 'riddle'];

/** A clever foe makes a harder puzzle: the ratio of its brains to the hero's picks the step. */
export function witsDifficulty(heroBrains: number, foeBrains: number): WitsDifficulty {
  if (heroBrains <= 0) return 3;
  const ratio = foeBrains / heroBrains;
  if (ratio < 0.5) return 0;
  if (ratio < 1) return 1;
  if (ratio < 2) return 2;
  return 3;
}

export function createPuzzle(rng: Rng, difficulty: WitsDifficulty): WitsPuzzle {
  const kind = rng.pick(KINDS);
  const seconds = SECONDS_BY_DIFFICULTY[difficulty]!;
  const body = BUILDERS[kind](rng, difficulty);
  const options = rng.shuffle(body.choices);
  return {
    kind,
    prompt: body.prompt,
    shown: body.shown,
    options,
    answer: options.indexOf(body.correct),
    seconds,
  };
}

interface PuzzleBody {
  prompt: string;
  shown: string[];
  /** All four options, the right one included. */
  choices: string[];
  correct: string;
}

const BUILDERS: Record<WitsKind, (rng: Rng, difficulty: WitsDifficulty) => PuzzleBody> = {
  pattern: patternPuzzle,
  rune: runePuzzle,
  sequence: sequencePuzzle,
  riddle: riddlePuzzle,
};

function runeId(index: number): string {
  return `rune${index}`;
}

function shuffledRunes(rng: Rng): string[] {
  return rng.shuffle(Array.from({ length: RUNE_COUNT }, (_, index) => runeId(index)));
}

const PATTERN_PERIOD: readonly number[] = [2, 3, 3, 4];
const PATTERN_SHOWN: readonly number[] = [5, 6, 8, 9];

/** A short motif repeats; the row stops one rune before its end and the player names the missing one. */
function patternPuzzle(rng: Rng, difficulty: WitsDifficulty): PuzzleBody {
  const runes = shuffledRunes(rng);
  const period = PATTERN_PERIOD[difficulty]!;
  const motif = runes.slice(0, period);
  const shownCount = PATTERN_SHOWN[difficulty]!;
  const shown = Array.from({ length: shownCount }, (_, i) => motif[i % period]!);
  const correct = motif[shownCount % period]!;
  const decoys = runes.filter((rune) => rune !== correct).slice(0, 3);
  return {
    prompt: 'Which rune comes next in the row?',
    shown,
    choices: [correct, ...decoys],
    correct,
  };
}

/** How often each of the three other runes shows up in the row, by difficulty. */
const DECOY_COUNTS: readonly (readonly number[])[] = [
  [1, 1, 0],
  [1, 3, 0],
  [3, 1, 1],
  [3, 3, 1],
];

/**
 * Exactly one rune appears twice. The decoys appear once, three times or not at all, so the count,
 * not a colour or a shape, is what the player has to read.
 */
function runePuzzle(rng: Rng, difficulty: WitsDifficulty): PuzzleBody {
  const [target, ...decoys] = shuffledRunes(rng).slice(0, 4) as [string, string, string, string];
  const counts = DECOY_COUNTS[difficulty]!;
  const row = [target, target];
  decoys.forEach((decoy, i) => {
    for (let n = 0; n < counts[i]!; n++) row.push(decoy);
  });
  return {
    prompt: 'Which rune appears exactly twice?',
    shown: rng.shuffle(row),
    choices: [target, ...decoys],
    correct: target,
  };
}

interface Sequence {
  terms: number[];
  next: number;
  /** A typical step, used to make wrong answers that look plausible. */
  step: number;
}

function arithmetic(rng: Rng, difficulty: WitsDifficulty, count: number): Sequence {
  const step = rng.int(2, 4 + difficulty * 3);
  const start = rng.int(1, 12);
  const terms = Array.from({ length: count + 1 }, (_, i) => start + step * i);
  return { terms: terms.slice(0, count), next: terms[count]!, step };
}

function geometric(rng: Rng, difficulty: WitsDifficulty, count: number): Sequence {
  const ratio = rng.int(2, difficulty > 1 ? 4 : 3);
  const start = rng.int(1, 4);
  const terms = Array.from({ length: count + 1 }, (_, i) => start * ratio ** i);
  return { terms: terms.slice(0, count), next: terms[count]!, step: terms[count - 1]! };
}

/** Climb by one amount, fall back by a smaller one, and repeat. */
function alternating(rng: Rng, difficulty: WitsDifficulty, count: number): Sequence {
  const up = rng.int(3, 6 + difficulty * 2);
  const down = rng.int(1, up - 1);
  const terms = [rng.int(5, 15)];
  for (let i = 1; i <= count; i++) terms.push(terms[i - 1]! + (i % 2 === 1 ? up : -down));
  return { terms: terms.slice(0, count), next: terms[count]!, step: up };
}

function sequencePuzzle(rng: Rng, difficulty: WitsDifficulty): PuzzleBody {
  const count = difficulty < 2 ? 4 : 5;
  const makers = difficulty === 0 ? [arithmetic] : [arithmetic, geometric, alternating];
  const { terms, next, step } = rng.pick(makers)(rng, difficulty, count);
  const nearMisses = [
    next + 1,
    next - 1,
    next + step,
    next - step,
    next * 2,
    next + 2,
    next - 2,
    next + 3,
  ];
  const wrong = [...new Set(nearMisses)].filter((value) => value !== next);
  const decoys = rng.shuffle(wrong).slice(0, 3);
  return {
    prompt: 'Which number comes next?',
    shown: terms.map(String),
    choices: [next, ...decoys].map(String),
    correct: String(next),
  };
}

interface Riddle {
  prompt: string;
  /** The right answer first, then three wrong ones. */
  answers: [string, string, string, string];
}

/** Written for Ringward. Every answer is a plain everyday thing, and each wrong option could almost fit. */
export const RIDDLES: readonly Riddle[] = [
  {
    prompt: "I borrow the sun's glow at night but have no light of my own. What am I?",
    answers: ['The moon', 'A lantern', 'A firefly', 'A candle'],
  },
  {
    prompt: 'I have a face and two hands, yet I never wave hello. What am I?',
    answers: ['A clock', 'A scarecrow', 'A map', 'A mirror'],
  },
  {
    prompt: 'I have a spine but no bones, and a great many stories inside. What am I?',
    answers: ['A book', 'A cactus', 'A ladder', 'A fish'],
  },
  {
    prompt: 'I run all day and never tire, and I never leave my bed. What am I?',
    answers: ['A river', 'A kettle', 'A hound', 'A cart'],
  },
  {
    prompt: 'You must give me before you can keep me, and no one can see me. What am I?',
    answers: ['A promise', 'A breath', 'A shadow', 'A coin'],
  },
  {
    prompt:
      'I wear a woolly coat all winter, and in summer the shepherd keeps the coat. What am I?',
    answers: ['A sheep', 'A tree', 'A bear', 'A goat'],
  },
  {
    prompt: 'I am full of holes, yet I hold a great deal of water. What am I?',
    answers: ['A sponge', 'A net', 'A sieve', 'A basket'],
  },
  {
    prompt: 'I follow you through the sunshine and vanish when it gets dark. What am I?',
    answers: ['A shadow', 'A dog', 'An echo', 'A breeze'],
  },
  {
    prompt: 'I answer in every language, yet I have never learned a word. What am I?',
    answers: ['An echo', 'A bell', 'A mirror', 'A map'],
  },
  {
    prompt: 'I have many teeth but never bite, and all I do is tidy your hair. What am I?',
    answers: ['A comb', 'A saw', 'A zipper', 'A rake'],
  },
  {
    prompt: 'I am longest at sunrise, shortest at noon, and every tree owns one of me. What am I?',
    answers: ['Its shadow', 'Its leaves', 'Its roots', 'Its bark'],
  },
  {
    prompt: 'Lift my lid and you smell supper; wait too long and I bubble over. What am I?',
    answers: ['A soup pot', 'A drum', 'A well', 'A hat'],
  },
  {
    prompt:
      'I have roots, a trunk and branches, and I show who in a family belongs to whom. What am I?',
    answers: ['A family tree', 'An oak', 'A road map', 'A ladder'],
  },
  {
    prompt: 'The more I dry, the wetter I get. What am I?',
    answers: ['A towel', 'The sun', 'A sponge', 'A fire'],
  },
  {
    prompt: 'I wear a dark cloak and hang far-off suns in it for you to admire. What am I?',
    answers: ['The night sky', 'A cave', 'A well', 'A chimney'],
  },
  {
    prompt: 'I sink on purpose so that a ship will stay put. What am I?',
    answers: ['An anchor', 'A sail', 'A mast', 'A lantern'],
  },
  {
    prompt: 'I am cracked before I am used, and nobody is sorry about it. What am I?',
    answers: ['An egg', 'A window', 'A plate', 'A drum'],
  },
  {
    prompt: 'I have no legs, yet I travel the world in the corner of an envelope. What am I?',
    answers: ['A stamp', 'A postman', 'A coin', 'A letter'],
  },
  {
    prompt: 'I belong to you alone, yet everyone you meet uses me more than you do. What am I?',
    answers: ['Your name', 'Your hat', 'Your shadow', 'Your coat'],
  },
  {
    prompt: 'I carry my house, leave a silver trail, and take my time over everything. What am I?',
    answers: ['A snail', 'A beetle', 'A crab', 'A worm'],
  },
  {
    prompt: 'Plant me in spring and by summer I am a tall, sunny-faced giant. What am I?',
    answers: ['A sunflower', 'A pumpkin', 'A cabbage', 'A fern'],
  },
  {
    prompt: 'I wear many jackets, and peeling them makes you cry. What am I?',
    answers: ['An onion', 'A pepper', 'A leek', 'A potato'],
  },
  {
    prompt: 'You give me to a lock so that it will let you in. What am I?',
    answers: ['A key', 'A hammer', 'A coin', 'A rope'],
  },
  {
    prompt:
      'I fall from the sky in the cold, and children turn me into friends with carrot noses. What am I?',
    answers: ['Snow', 'Rain', 'Hail', 'Fog'],
  },
  {
    prompt: 'I spin on a string, go down, and come right back up again. What am I?',
    answers: ['A yo-yo', 'A spinning top', 'A kite', 'A bell'],
  },
  {
    prompt: 'I have a trunk but am no tree, and two great ears that flap in the heat. What am I?',
    answers: ['An elephant', 'A hippo', 'A walrus', 'A rhino'],
  },
  {
    prompt:
      'When the fire has gone to sleep I am what glows red and soft beneath the ash. What am I?',
    answers: ['Embers', 'Frost', 'Moss', 'Sand'],
  },
];

function riddlePuzzle(rng: Rng): PuzzleBody {
  const riddle = rng.pick(RIDDLES);
  return {
    prompt: riddle.prompt,
    shown: [],
    choices: [...riddle.answers],
    correct: riddle.answers[0],
  };
}
