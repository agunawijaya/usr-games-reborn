import type { Dialect } from '../latin/pigout';

/**
 * The shape of Eavesdrop's gossip. A game of Eavesdrop is one small mystery ("who hid the
 * farmer's boots?") whispered by the two piglets over five rounds. Each round is six lines,
 * written as templates with slots, then questions about what was said. The facts behind the
 * mystery (the culprit, the two farm folk with alibis, the times) are drawn once per game from
 * a seed, so the same seed always tells the same story, and the clues of rounds three and four
 * (a trace left by the hay, a sound in the night) point at exactly one suspect.
 */

/** The farm folk who can be suspects. The first four are also the dice game's players. */
export type SuspectId = 'hen' | 'goat' | 'cow' | 'fox' | 'duck' | 'sheep' | 'cat' | 'crow';

export interface Suspect {
  id: SuspectId;
  /** How the gossip names it: "the goat". Never a pronoun; templates repeat the name. */
  name: string;
  /** What it leaves by the hay, a singular noun phrase with its article: "a chewed rope". */
  trace: string;
  /** The sound it makes, with its article: "a bleat". */
  sound: string;
  /** Where it spends the day, a place phrase: "on the woodpile". Used for alibis. */
  haunt: string;
  /** What it loves to eat, without an article: "clover". Chatter only. */
  snack: string;
}

/** The farmer's things that can go missing. Each is drawn in the hay while the piglets talk. */
export type ObjectId = 'boots' | 'hat' | 'bucket' | 'scarf';

export interface MissingObject {
  id: ObjectId;
  /** The bare noun: "boots". Templates write "his {object}" or "the {object}". */
  noun: string;
  /** The game's title in the menu, the chip and the album: "The missing boots". */
  title: string;
}

export type Speaker = 'truffle' | 'pip';

/**
 * The slots a template may use, written `{name}` in the text. A capitalised slot (`{Culprit}`)
 * gives the same words with a capital first letter, for the start of a sentence.
 *
 * - `object`: the missing thing's noun ("boots").
 * - `time`: when the farmer last saw it ("at breakfast"); `seenTime`: when the culprit was heard
 *   by the hay (another time from the same list).
 * - `culprit`, `culpritTrace`, `culpritSound`, `culpritHaunt`, `culpritSnack`: the one who did it.
 * - `cleared1`, `cleared1Haunt`, `cleared1Snack`, and the same for `cleared2`: two suspects whose
 *   alibis clear them.
 * - `food`: something from the farm's kitchen garden ("turnips"), for chatter.
 */
export type SlotName =
  | 'object'
  | 'time'
  | 'seenTime'
  | 'culprit'
  | 'culpritTrace'
  | 'culpritSound'
  | 'culpritHaunt'
  | 'culpritSnack'
  | 'cleared1'
  | 'cleared1Haunt'
  | 'cleared1Snack'
  | 'cleared2'
  | 'cleared2Haunt'
  | 'cleared2Snack'
  | 'food';

/**
 * What each round of a game is for, in order: the news of what went missing; two alibis; the
 * trace by the hay; the sound in the night; and the last round, where the piglets almost say it
 * and the player names the culprit.
 */
export type RoundRole = 'news' | 'alibi' | 'clue' | 'sighting' | 'reveal';

export const ROUND_ROLES: readonly RoundRole[] = ['news', 'alibi', 'clue', 'sighting', 'reveal'];

export interface LineTemplate {
  speaker: Speaker;
  text: string;
}

/**
 * A question about the round just heard, asked in English. The right option is the slot's
 * words; the three wrong options are the same kind of thing drawn from elsewhere (other times,
 * other suspects' traces, other objects), never another true fact of this story.
 */
export interface QuestionTemplate {
  ask: string;
  answer: SlotName;
}

export interface RoundTemplate {
  id: string;
  role: RoundRole;
  /** Exactly six lines. */
  lines: readonly LineTemplate[];
  /** Exactly two questions; one for a reveal round, whose second is always the secret. */
  questions: readonly QuestionTemplate[];
}

/** A line as heard: the English behind it and what the piglet actually whispers. */
export interface GossipLine {
  speaker: Speaker;
  english: string;
  pig: string;
}

export interface GossipQuestion {
  ask: string;
  /** Four options in English, first letter capitalised, in a seeded order. */
  options: readonly string[];
  answer: number;
  /** The last question of the last round: who did it. */
  secret: boolean;
}

export interface GossipRound {
  role: RoundRole;
  templateId: string;
  lines: readonly GossipLine[];
  questions: readonly GossipQuestion[];
}

export interface Mystery {
  seed: string;
  dialect: Dialect;
  object: ObjectId;
  title: string;
  culprit: SuspectId;
  cleared: readonly [SuspectId, SuspectId];
  rounds: readonly GossipRound[];
}
