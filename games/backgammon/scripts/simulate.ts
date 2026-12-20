import {
  createChampion,
  createGamekeeper,
  createStrategist,
  type Level,
  type Mind,
} from '../src/engine/ai/minds';
import { loadNet, type StoredNet } from '../src/engine/ai/net';
import { headToHead } from '../src/engine/autoplay';
import stored from '../src/engine/ai/weights.json' with { type: 'json' };

/**
 * The opponents against each other, single games without the cube, seats alternating:
 *
 *   pnpm --filter @usr-games/game-backgammon simulate [games] [seed]
 *
 * Prints each pairing's win rate with a 95 % interval. The results go in NOTES.md.
 */

const games = Number(process.argv[2] ?? 400);
const seed = process.argv[3] ?? 'balance';
const net = loadNet(stored as StoredNet);
const make: Record<Level, () => Mind> = {
  gamekeeper: createGamekeeper,
  strategist: createStrategist,
  champion: () => createChampion(net),
};
const pairs: [Level, Level][] = [
  ['strategist', 'gamekeeper'],
  ['champion', 'strategist'],
  ['champion', 'gamekeeper'],
];
const out = (line: string) => process.stdout.write(`${line}\n`);
for (const [a, b] of pairs) {
  const started = Date.now();
  const result = headToHead(() => [make[a](), make[b]()], games, `${seed}:${a}-${b}`);
  const rate = result.wins[0] / games;
  const margin = 1.96 * Math.sqrt((rate * (1 - rate)) / games);
  out(
    `${a} v ${b}: ${(rate * 100).toFixed(1)} % ± ${(margin * 100).toFixed(1)} (${result.wins[0]}–${result.wins[1]}, gammons ${result.gammons[0]}–${result.gammons[1]}), ${((Date.now() - started) / 1000).toFixed(0)} s`,
  );
}
