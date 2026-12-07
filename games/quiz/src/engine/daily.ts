/*
 * The Daily Ten: ten questions from ten different subjects, the same for everyone on a given
 * day because the seed is the date.
 */

import { createRng, type Rng } from '@usr-games/kit';
import type { Subject } from './bank.ts';
import { makeChoices } from './choices.ts';
import { directionsFor, type Direction, type QuestionItem } from './directions.ts';

export interface DailyQuestion {
  readonly direction: Direction;
  readonly item: QuestionItem;
  readonly reversed: boolean;
  /** Always present, so the player may answer by typing or by choosing. */
  readonly options: readonly string[];
}

const DAILY_LENGTH = 10;
const REVERSE_CHANCE_DAILY = 0.4;

/** Directions that can show options; the Daily and Blitz let every question be answered by choice. */
export function playableDirections(subject: Subject): Direction[] {
  return directionsFor(subject).filter((direction) => direction.choice);
}

/** The headline direction, or its reverse when asked for and available, else any playable one. */
export function chooseDirection(
  directions: readonly Direction[],
  wantsReverse: boolean,
): Direction | undefined {
  const headline = directions.find((direction) => direction.headline);
  const reverse = directions.find((direction) => direction.reversed);
  if (wantsReverse && reverse) return reverse;
  return headline ?? directions[0];
}

export function askQuestion(direction: Direction, item: QuestionItem, rng: Rng): DailyQuestion {
  const { options } = makeChoices(direction, item, rng);
  return { direction, item, reversed: direction.reversed, options };
}

export function dailyTen(subjects: readonly Subject[], seed: string): DailyQuestion[] {
  const rng = createRng(seed);
  const playable = subjects
    .map((subject) => playableDirections(subject))
    .filter((directions) => directions.length > 0);
  if (playable.length === 0) return [];

  const questions: DailyQuestion[] = [];
  while (questions.length < DAILY_LENGTH) {
    // Each pass through the shelf uses every subject once before any repeats.
    for (const directions of rng.shuffle(playable)) {
      if (questions.length === DAILY_LENGTH) break;
      const direction = chooseDirection(directions, rng.chance(REVERSE_CHANCE_DAILY));
      if (!direction) continue;
      questions.push(askQuestion(direction, rng.pick(direction.items), rng));
    }
  }
  return questions;
}
