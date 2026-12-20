import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import {
  OFF,
  type Position,
  positionFrom,
  positionKey,
  type Side,
  startingPosition,
} from './board';
import { rollDice } from './dice';
import { applySteps, type Dice, legalPlays } from './moves';
import { TurnPlan } from './turn';

/** Every play a player can finish by picking only offered steps, as result positions. */
function finishable(plan: TurnPlan): Set<string> {
  const found = new Set<string>();
  const walk = () => {
    if (plan.complete) found.add(positionKey(plan.position));
    for (const step of plan.nextSteps()) {
      plan.move([step]);
      walk();
      plan.undo();
    }
  };
  walk();
  return found;
}

function randomTurns(
  count: number,
  seed: string,
): { position: Position; side: Side; dice: Dice }[] {
  const rng = createRng(seed);
  const out: { position: Position; side: Side; dice: Dice }[] = [];
  while (out.length < count) {
    let position = startingPosition();
    let side: Side = 0;
    const turns = rng.int(1, 70);
    for (let turn = 0; turn < turns; turn++) {
      const plays = legalPlays(position, side, rollDice(rng));
      position = plays[rng.int(0, plays.length - 1)]!.result;
      if (position.sides[side][OFF] === 15) break;
      side = side === 0 ? 1 : 0;
    }
    if (position.sides[0][OFF] === 15 || position.sides[1][OFF] === 15) continue;
    out.push({ position, side, dice: rollDice(rng) });
  }
  return out;
}

describe('a turn played by hand', () => {
  it('offers exactly the steps that lead to the legal plays, on 300 random turns', () => {
    for (const { position, side, dice } of randomTurns(300, 'turn-plan')) {
      const plan = new TurnPlan(position, side, dice);
      const legal = new Set(legalPlays(position, side, dice).map((p) => positionKey(p.result)));
      if (plan.noMove) {
        expect(plan.nextSteps()).toEqual([]);
        continue;
      }
      expect(finishable(plan)).toEqual(legal);
    }
  });

  it('never offers the smaller die when only the larger one may be played', () => {
    // Side 0 has one checker left on 24-ish ground where a 6 then nothing fits.
    const position = positionFrom({ 7: 1 }, { 24: 2, 23: 2, 22: 2, 20: 2, 19: 2, 18: 2, 17: 3 });
    const plan = new TurnPlan(position, 0, [6, 1]);
    const dice = plan.nextSteps().map((step) => step.die);
    if (plan.stepsNeeded === 1) expect(dice.every((die) => die === 6)).toBe(true);
  });

  it('lights a combined hop with both dice when one route reaches it', () => {
    const plan = new TurnPlan(startingPosition(), 0, [5, 3]);
    const fromThirteen = plan.destinations(13);
    expect(fromThirteen.map((d) => d.label).sort()).toEqual(['3', '3+5', '5'].sort());
    const hop = fromThirteen.find((d) => d.steps.length === 2)!;
    expect(hop.to).toBe(5);
    plan.move(hop.steps);
    expect(plan.complete).toBe(true);
    expect(plan.play()!.result).toEqual(applySteps(startingPosition(), 0, hop.steps));
  });

  it('undo takes back a whole hop at once', () => {
    const plan = new TurnPlan(startingPosition(), 0, [6, 4]);
    const hop = plan.destinations(24).find((d) => d.steps.length === 2)!;
    plan.move(hop.steps);
    expect(plan.diceLeft).toEqual([]);
    plan.undo();
    expect(plan.diceLeft).toEqual([6, 4]);
    expect(plan.steps).toEqual([]);
  });

  it('a double offers hops of up to four steps for one checker', () => {
    const plan = new TurnPlan(startingPosition(), 0, [2, 2]);
    const labels = plan.destinations(13).map((d) => d.label);
    expect(labels).toContain('2+2+2+2');
  });

  it('a roll that cannot be used is a finished turn with no move', () => {
    // The rival's whole home board is closed: a checker on the bar cannot come in.
    const blocked = positionFrom({ 25: 1, 6: 14 }, { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 });
    const plan = new TurnPlan(blocked, 0, [3, 5]);
    expect(plan.noMove).toBe(true);
    expect(plan.complete).toBe(true);
    expect(plan.play()!.steps).toEqual([]);
  });
});
