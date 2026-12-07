import { CHARACTERS } from '../src/engine/dice/players';
import { playPairing, type ContenderName } from '../src/engine/dice/simulate';
import { TARGETS, VARIANTS, type Target, type Variant } from '../src/engine/dice/rules';

/**
 * Win rates and mistake rates for the farm characters against the perfect player and each other.
 * Usage: tsx scripts/dice-sim.ts [games] [variant] [target]   (defaults: 2000 standard 100)
 */
const games = Number(process.argv[2] ?? 2000);
const variant = (process.argv[3] ?? 'standard') as Variant;
const target = Number(process.argv[4] ?? 100) as Target;
if (!VARIANTS.includes(variant) || !TARGETS.includes(target) || !(games > 0)) {
  throw new Error('Usage: dice-sim [games] [standard|two-dice|big-pig] [50|100]');
}

const contenders: ContenderName[] = ['optimal', ...CHARACTERS];
const pad = (text: string, width: number) => text.padEnd(width);
const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

function printLine(text = ''): void {
  process.stdout.write(`${text}\n`);
}

const winShare = new Map<string, number>();
const mistakeShare = new Map<ContenderName, { decisions: number; mistakes: number }>();
for (let a = 0; a < contenders.length; a++) {
  for (let b = a + 1; b < contenders.length; b++) {
    const first = contenders[a]!;
    const second = contenders[b]!;
    const result = playPairing(first, second, games, variant, target);
    winShare.set(`${first}:${second}`, result.winsFirst / games);
    winShare.set(`${second}:${first}`, result.winsSecond / games);
    for (const side of [0, 1] as const) {
      const name = side === 0 ? first : second;
      const total = mistakeShare.get(name) ?? { decisions: 0, mistakes: 0 };
      total.decisions += result.decisions[side];
      total.mistakes += result.mistakes[side];
      mistakeShare.set(name, total);
    }
  }
}

printLine(`${variant} to ${target}, ${games} games per pairing, seats alternating`);
printLine();
printLine(
  `${pad('win rate of row v column', 26)}${contenders.map((name) => pad(name, 9)).join('')}`,
);
for (const row of contenders) {
  const cells = contenders.map((column) =>
    pad(row === column ? '-' : percent(winShare.get(`${row}:${column}`)!), 9),
  );
  printLine(`${pad(row, 26)}${cells.join('')}`);
}
printLine();
printLine('mistake rate (decisions that differ from the optimal choice)');
for (const name of contenders) {
  const total = mistakeShare.get(name)!;
  printLine(
    `${pad(name, 10)}${percent(total.mistakes / total.decisions)}  of ${total.decisions} decisions`,
  );
}
