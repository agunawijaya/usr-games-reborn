/*
 * Any two columns of a subject make a question, either way round. This works out which of those
 * questions are fair to ask, and in which modes.
 */

import type { Cell, Column, Row, Subject } from './bank.ts';
import { fold } from './fold.ts';

export interface QuestionItem {
  readonly key: string;
  readonly row: Row;
  readonly prompt: Cell;
  readonly answer: Cell;
  readonly accepted: readonly Cell[];
}

export interface Direction {
  readonly subject: Subject;
  readonly ask: Column;
  readonly answer: Column;
  readonly typed: boolean;
  readonly choice: boolean;
  readonly items: readonly QuestionItem[];
  readonly headline: boolean;
  readonly reversed: boolean;
}

const MAX_TYPED_ANSWERS_PER_PROMPT = 3;
const MIN_DISTINCT_ANSWERS_FOR_CHOICE = 4;
const MIN_ITEMS = 4;
const CHOICE_ONLY_KINDS: readonly string[] = ['glyph', 'flag', 'clue'];

export function directionKey(direction: Direction): string {
  return `${direction.subject.id}:${direction.ask.index}>${direction.answer.index}`;
}

function canonicalAnswer(column: Column, cell: Cell): string {
  return fold(column.kind, cell.shown);
}

/** Rows that share a prompt become one item that accepts all of their answers. */
function itemsFor(subject: Subject, ask: Column, answer: Column): QuestionItem[] {
  const byPrompt = new Map<
    string,
    { first: Row; prompt: Cell; accepted: Cell[]; seen: Set<string> }
  >();
  for (const row of subject.rows) {
    const prompt = row.cells[ask.index];
    const response = row.cells[answer.index];
    if (!prompt || !response) continue;
    const promptKey = fold(ask.kind, prompt.shown);
    const answerKey = canonicalAnswer(answer, response);
    const group = byPrompt.get(promptKey);
    if (!group) {
      byPrompt.set(promptKey, {
        first: row,
        prompt,
        accepted: [response],
        seen: new Set([answerKey]),
      });
    } else if (!group.seen.has(answerKey)) {
      group.seen.add(answerKey);
      group.accepted.push(response);
    }
  }
  return [...byPrompt.entries()].map(([promptKey, group]) => {
    const answerCell = group.accepted[0] as Cell;
    return {
      key: `${promptKey}>${canonicalAnswer(answer, answerCell)}`,
      row: group.first,
      prompt: group.prompt,
      answer: answerCell,
      accepted: group.accepted,
    };
  });
}

function distinctAnswerCount(items: readonly QuestionItem[], answer: Column): number {
  return new Set(items.map((item) => canonicalAnswer(answer, item.answer))).size;
}

export function directionsFor(subject: Subject): Direction[] {
  const directions: Direction[] = [];
  const [pairAsk, pairAnswer] = subject.pair;
  for (const ask of subject.columns) {
    for (const answer of subject.columns) {
      if (ask.index === answer.index) continue;
      const items = itemsFor(subject, ask, answer);
      const typed =
        !CHOICE_ONLY_KINDS.includes(answer.kind) &&
        items.every((item) => item.accepted.length <= MAX_TYPED_ANSWERS_PER_PROMPT);
      const choice = distinctAnswerCount(items, answer) >= MIN_DISTINCT_ANSWERS_FOR_CHOICE;
      if ((!typed && !choice) || items.length < MIN_ITEMS) continue;
      directions.push({
        subject,
        ask,
        answer,
        typed,
        choice,
        items,
        headline: ask.index === pairAsk && answer.index === pairAnswer,
        reversed: ask.index === pairAnswer && answer.index === pairAsk,
      });
    }
  }
  return directions;
}
