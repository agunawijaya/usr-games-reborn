import type { Position } from '../board';
import type { Dice, Step } from '../moves';

/**
 * Learn mode's nine lessons, as data the table plays through: each lesson is a list of steps,
 * each step a position on the real board, a few words from the teacher, and a task. The words
 * are ours; the arc follows the 1980 tutor's chapters (the board, moving, doubles, hitting and
 * the bar, bearing off, gammons, the cube, strategy, then a guided game).
 *
 * Positions are from the player's seat: side 0 is the player at the bottom, side 1 the rival.
 */

export type Task =
  /** Read the words and look at the board; Continue moves on. */
  | { readonly kind: 'look'; readonly highlight?: readonly number[] }
  /**
   * Play the dice. `accepts` decides whether a finished play is right; `answer` is one right
   * play, used by "Show me" and checked by the tests. `nudge` is said after a wrong play, which
   * is then taken back so the player can try again.
   */
  | {
      readonly kind: 'play';
      readonly dice: Dice;
      readonly accepts: (result: Position, steps: readonly Step[]) => boolean;
      readonly answer: readonly Step[];
      readonly nudge: string;
    }
  /** A question with a few answers to pick from, such as a pip count or a cube decision. */
  | {
      readonly kind: 'choose';
      readonly question: string;
      readonly choices: readonly string[];
      readonly correct: number;
      readonly nudge: string;
    };

export interface LessonStep {
  /** The teacher's words: one to three short sentences, all ages, our own words. */
  readonly say: string;
  readonly position: Position;
  /** The cube as it sits for this step (Lesson 7); the middle at 1 otherwise. */
  readonly cube?: { readonly value: number; readonly owner: 0 | 1 | null };
  readonly task: Task;
  /** Said when the task is done, before moving on. */
  readonly praise?: string;
  /**
   * Lesson 9's guided game: after the player's right play, the rival answers with these
   * steps (side 1's own numbering) before the next step's position.
   */
  readonly rivalReply?: { readonly dice: Dice; readonly steps: readonly Step[] };
}

export interface Lesson {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  /** One line for the lesson list. */
  readonly blurb: string;
  readonly steps: readonly LessonStep[];
}
