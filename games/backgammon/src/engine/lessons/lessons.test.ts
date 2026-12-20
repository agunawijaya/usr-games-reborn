import { describe, expect, it } from 'vitest';
import { assertValid, positionKey } from '../board';
import { applySteps, legalPlays } from '../moves';
import { LESSONS } from './lessons';
import type { Task } from './types';

type PlayTask = Extract<Task, { kind: 'play' }>;
type ChooseTask = Extract<Task, { kind: 'choose' }>;

const MAX_SAY = 240;
const MAX_LINE = 240;
const MAX_CHOICE = 80;
/** Whole words only, so "mistake" and "better" are fine. */
const FORBIDDEN =
  /\b(bets?|betting|wagers?|wagering|stakes?|staked|gambl\w*|casinos?|money|cash|dollars?)\b/i;

const allSteps = LESSONS.flatMap((lesson) =>
  lesson.steps.map((step, index) => ({ lesson, step, index })),
);
const playSteps = allSteps.filter((entry) => entry.step.task.kind === 'play');

describe('the nine lessons', () => {
  it('are nine, with unique ids and numbers 1 to 9 in order', () => {
    expect(LESSONS).toHaveLength(9);
    expect(new Set(LESSONS.map((lesson) => lesson.id)).size).toBe(9);
    expect(LESSONS.map((lesson) => lesson.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const lesson of LESSONS) expect(lesson.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it('have three to seven steps, and from lesson 2 on at least two play tasks', () => {
    for (const lesson of LESSONS) {
      expect(lesson.steps.length).toBeGreaterThanOrEqual(3);
      expect(lesson.steps.length).toBeLessThanOrEqual(7);
      const plays = lesson.steps.filter((step) => step.task.kind === 'play').length;
      if (lesson.number >= 2) expect(plays, lesson.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('only use valid positions', () => {
    for (const { step } of allSteps) expect(() => assertValid(step.position)).not.toThrow();
  });

  it('keep the words short, kind and free of anything about stakes', () => {
    for (const { lesson, step, index } of allSteps) {
      const where = `${lesson.id} step ${index + 1}`;
      const texts = [step.say, step.praise ?? ''];
      const task = step.task;
      if (task.kind === 'play') texts.push(task.nudge);
      if (task.kind === 'choose') texts.push(task.question, task.nudge, ...task.choices);
      expect(step.say.length, where).toBeLessThanOrEqual(MAX_SAY);
      expect(step.say.length, where).toBeGreaterThan(0);
      for (const text of texts) {
        expect(text.length, `${where}: ${text}`).toBeLessThanOrEqual(MAX_LINE);
        expect(text, where).not.toMatch(FORBIDDEN);
      }
      if (task.kind === 'choose') {
        for (const choice of task.choices) expect(choice.length).toBeLessThanOrEqual(MAX_CHOICE);
      }
    }
    for (const lesson of LESSONS) {
      expect(`${lesson.title} ${lesson.blurb}`).not.toMatch(FORBIDDEN);
    }
  });

  it('keep the cube in match points: only lesson 7 sets one', () => {
    for (const { lesson, step } of allSteps) {
      if (step.cube) expect(lesson.id).toBe('the-cube');
    }
    const cubeSteps = LESSONS[6]!.steps.filter((step) => step.cube);
    expect(cubeSteps.length).toBeGreaterThan(0);
  });

  describe('choose tasks', () => {
    const chooseSteps = allSteps.filter((entry) => entry.step.task.kind === 'choose');
    it('have a correct answer in range and at least two choices', () => {
      expect(chooseSteps.length).toBeGreaterThan(0);
      for (const { step } of chooseSteps) {
        const task = step.task as ChooseTask;
        expect(task.choices.length).toBeGreaterThanOrEqual(2);
        expect(Number.isInteger(task.correct)).toBe(true);
        expect(task.correct).toBeGreaterThanOrEqual(0);
        expect(task.correct).toBeLessThan(task.choices.length);
      }
    });
  });

  describe('play tasks', () => {
    it('have an answer that is a legal play and is accepted', () => {
      expect(playSteps.length).toBeGreaterThan(0);
      for (const { lesson, step, index } of playSteps) {
        const task = step.task as PlayTask;
        const where = `${lesson.id} step ${index + 1}`;
        const plays = legalPlays(step.position, 0, task.dice);
        const result = applySteps(step.position, 0, task.answer);
        const legal = new Set(plays.map((play) => positionKey(play.result)));
        expect(legal.has(positionKey(result)), `${where}: answer is not legal`).toBe(true);
        expect(task.accepts(result, task.answer), `${where}: answer not accepted`).toBe(true);
      }
    });

    it('turn at least one legal play away, so the task teaches something', () => {
      for (const { lesson, step, index } of playSteps) {
        const task = step.task as PlayTask;
        const plays = legalPlays(step.position, 0, task.dice);
        if (plays.length === 1) continue;
        const rejected = plays.filter((play) => !task.accepts(play.result, play.steps));
        expect(rejected.length, `${lesson.id} step ${index + 1} rejects nothing`).toBeGreaterThan(
          0,
        );
      }
    });

    it('accept results, not step order: the answer reversed is still accepted', () => {
      for (const { lesson, step, index } of playSteps) {
        const task = step.task as PlayTask;
        const result = applySteps(step.position, 0, task.answer);
        const others = legalPlays(step.position, 0, task.dice).filter(
          (play) => positionKey(play.result) === positionKey(result),
        );
        for (const play of others) {
          expect(task.accepts(play.result, play.steps), `${lesson.id} step ${index + 1}`).toBe(
            true,
          );
        }
      }
    });
  });

  describe('the guided game', () => {
    const guided = LESSONS[8]!;

    it('is five to eight player turns of scripted play', () => {
      const turns = guided.steps.filter((step) => step.task.kind === 'play');
      expect(turns.length).toBeGreaterThanOrEqual(5);
      expect(turns.length).toBeLessThanOrEqual(8);
      for (const step of turns) expect(step.rivalReply).toBeDefined();
    });

    it('chains each position from the last: player answer, then the rival reply', () => {
      for (let i = 0; i < guided.steps.length - 1; i++) {
        const step = guided.steps[i]!;
        const next = guided.steps[i + 1]!;
        const task = step.task as PlayTask;
        const reply = step.rivalReply!;

        const afterPlayer = applySteps(step.position, 0, task.answer);
        const rivalPlays = legalPlays(afterPlayer, 1, reply.dice);
        const rivalResult = applySteps(afterPlayer, 1, reply.steps);
        expect(
          rivalPlays.some((play) => positionKey(play.result) === positionKey(rivalResult)),
          `rival reply after step ${i + 1} is not a legal play`,
        ).toBe(true);
        expect(positionKey(next.position)).toBe(positionKey(rivalResult));
      }
    });

    it('starts from the opening position and ends on a look', () => {
      expect(guided.steps[0]!.position.sides[0][24]).toBe(2);
      expect(guided.steps.at(-1)!.task.kind).toBe('look');
    });

    it('accepts more than the one scripted play where the idea has several', () => {
      const first = guided.steps[0]!.task as PlayTask;
      const accepted = legalPlays(guided.steps[0]!.position, 0, first.dice).filter((play) =>
        first.accepts(play.result, play.steps),
      );
      expect(accepted.length).toBeGreaterThanOrEqual(2);
    });
  });
});
