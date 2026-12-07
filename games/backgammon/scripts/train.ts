import { writeFileSync } from 'node:fs';
import { createRng, type Rng } from '@usr-games/kit';
import { OFF, other, type Position, type Side, startingPosition } from '../src/engine/board';
import { openingRoll, rollDice } from '../src/engine/dice';
import { winKind } from '../src/engine/game';
import { type Dice, legalPlays } from '../src/engine/moves';
import { createChampion, createGamekeeper, createStrategist } from '../src/engine/ai/minds';
import {
  equityOf,
  Evaluator,
  flip,
  INPUTS,
  type Net,
  OUTPUTS,
  type Outlook,
  storeNet,
} from '../src/engine/ai/net';
import { headToHead } from '../src/engine/autoplay';

/**
 * Teaches the Champion's network by self-play, from random weights, with temporal-difference
 * learning: after every move the network's judgement of the position before the roll is nudged
 * towards its judgement of the position after the move (or the real result at the end).
 *
 *   pnpm --filter @usr-games/game-backgammon exec tsx scripts/train.ts [games] [hidden] [seed]
 *
 * Writes `src/engine/ai/weights.json` and prints a check against the other two opponents every
 * so often. Everything is seeded, so the same arguments give the same weights.
 */

const games = Number(process.argv[2] ?? 200_000);
const hidden = Number(process.argv[3] ?? 64);
const seed = process.argv[4] ?? 'homeward-td-1';
const out = new URL('../src/engine/ai/weights.json', import.meta.url);

function randomNet(rng: Rng): Net {
  const fill = (size: number, scale: number) => {
    const array = new Float32Array(size);
    for (let i = 0; i < size; i++) array[i] = rng.float(-scale, scale);
    return array;
  };
  return {
    hidden,
    w1: fill(INPUTS * hidden, 0.1),
    b1: fill(hidden, 0.1),
    w2: fill(OUTPUTS * hidden, 0.1),
    b2: fill(OUTPUTS, 0.1),
  };
}

/** One gradient step moving the network's last forward output towards `target`. */
function learn(evaluator: Evaluator, target: Outlook, rate: number): void {
  const net = evaluator.net;
  const { hiddenOut, outputs } = evaluator;
  const goal = [target.win, target.winGammon, target.loseGammon];
  const outputDelta = new Float32Array(OUTPUTS);
  for (let o = 0; o < OUTPUTS; o++) {
    const value = outputs[o]!;
    outputDelta[o] = (goal[o]! - value) * value * (1 - value);
  }
  const hiddenDelta = new Float32Array(hidden);
  for (let h = 0; h < hidden; h++) {
    let sum = 0;
    for (let o = 0; o < OUTPUTS; o++) sum += outputDelta[o]! * net.w2[o * hidden + h]!;
    const activation = hiddenOut[h]!;
    hiddenDelta[h] = sum * activation * (1 - activation);
  }
  for (let o = 0; o < OUTPUTS; o++) {
    const step = rate * outputDelta[o]!;
    for (let h = 0; h < hidden; h++) net.w2[o * hidden + h]! += step * hiddenOut[h]!;
    net.b2[o]! += step;
  }
  const { indices, values, count } = evaluator.activeInputs();
  for (let k = 0; k < count; k++) {
    const row = indices[k]! * hidden;
    const value = values[k]! * rate;
    for (let h = 0; h < hidden; h++) net.w1[row + h]! += value * hiddenDelta[h]!;
  }
  for (let h = 0; h < hidden; h++) net.b1[h]! += rate * hiddenDelta[h]!;
}

function finalOutlook(position: Position, mover: Side): Outlook {
  const gammon = winKind(position, mover) !== 'single';
  return { win: 1, winGammon: gammon ? 1 : 0, loseGammon: 0 };
}

function trainGame(evaluator: Evaluator, rng: Rng, rate: number): number {
  const opening = openingRoll(rng);
  let position = startingPosition();
  let side: Side = opening.starter;
  let dice: Dice = opening.dice;
  let turns = 0;
  for (;;) {
    const plays = legalPlays(position, side, dice);
    let bestResult = plays[0]!.result;
    let bestOutlook: Outlook | null = null;
    let bestEquity = -Infinity;
    for (const play of plays) {
      const outlook = flip(evaluator.outlook(play.result, other(side)));
      const equity = equityOf(outlook);
      if (equity > bestEquity) {
        bestEquity = equity;
        bestResult = play.result;
        bestOutlook = outlook;
      }
    }
    const finished = bestResult.sides[side][OFF] === 15;
    const target = finished ? finalOutlook(bestResult, side) : bestOutlook!;
    evaluator.forward(position, side);
    learn(evaluator, target, rate);
    turns++;
    if (finished || turns > 600) return turns;
    position = bestResult;
    side = other(side);
    dice = rollDice(rng);
  }
}

const rng = createRng(seed);
const net = randomNet(rng.split('weights'));
const evaluator = new Evaluator(net);
const playRng = rng.split('play');
const started = Date.now();
const checkEvery = Math.max(1000, Math.floor(games / 10));
for (let game = 1; game <= games; game++) {
  const progress = game / games;
  const rate = 0.1 * (1 - progress) + 0.01 * progress;
  trainGame(evaluator, playRng, rate);
  if (game % checkEvery === 0 || game === games) {
    writeFileSync(out, `${JSON.stringify(storeNet(net))}\n`);
    const versusStrategist = headToHead(
      () => [createChampion(net, { depth: 0 }), createStrategist()],
      200,
      `check-s-${game}`,
    );
    const versusGamekeeper = headToHead(
      () => [createChampion(net, { depth: 0 }), createGamekeeper()],
      200,
      `check-g-${game}`,
    );
    const seconds = ((Date.now() - started) / 1000).toFixed(0);
    process.stdout.write(
      `${game} games, ${seconds} s: net 0-ply wins ${versusStrategist.wins[0]}/200 against the Strategist, ${versusGamekeeper.wins[0]}/200 against the Gamekeeper
`,
    );
  }
}
