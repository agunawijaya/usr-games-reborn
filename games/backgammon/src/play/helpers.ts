import { OFF, type Position, type Side } from '../engine/board';
import { applyStep, type Dice, type Step } from '../engine/moves';
import { type BoardLayout, checkerSpot } from '../render/layout';
import type { Arrow } from '../render/scene';

/** Keys typed into a text box are the player's words, not shortcuts. */
export function isTyping(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  return target !== null && target.closest('input, textarea, select') !== null;
}

/** "5 and 3", or "double 4s". */
export function describeRoll(dice: Dice): string {
  if (dice[0] === dice[1]) return `double ${dice[0]}s`;
  return `${dice[0]} and ${dice[1]}`;
}

/** The Coach's arrows: one per checker run, from where it starts to where it stops. */
export function arrowsFor(
  layout: BoardLayout,
  start: Position,
  side: Side,
  steps: readonly Step[],
): Arrow[] {
  const arrows: Arrow[] = [];
  let position = start;
  for (const step of steps) {
    const fromCount = position.sides[side][step.from]!;
    const from = checkerSpot(layout, side, step.from, fromCount - 1, fromCount);
    position = applyStep(position, side, step);
    const toCount = position.sides[side][step.to]!;
    const to = checkerSpot(layout, side, step.to, toCount - 1, toCount);
    // A checker that runs on with its next die extends the same arrow.
    const previous = arrows.at(-1);
    const chained =
      previous && step.from !== OFF && previous.to.x === from.x && previous.to.y === from.y;
    if (chained) arrows[arrows.length - 1] = { from: previous.from, to };
    else arrows.push({ from, to });
  }
  return arrows;
}
