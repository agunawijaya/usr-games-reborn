import type { Mode, Role } from '../engine/types';
import {
  ALL_ROLES,
  runBatch,
  SECONDS_PER_DELIBERATE_TURN,
  SECONDS_PER_ROUTINE_TURN,
} from './harness';
import type { BotPolicy, SimSummary } from './types';

interface CliArgs {
  runs: number;
  bot: BotPolicy | 'both';
  mode: Mode;
  role: Role | null;
  seedPrefix: string;
  maxTurns: number;
}

function parseArgs(argv: readonly string[]): CliArgs {
  const args: CliArgs = {
    runs: 180,
    bot: 'cautious',
    mode: 'expedition',
    role: null,
    seedPrefix: 'sim',
    maxTurns: 10_000,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const next = argv[i + 1];
    if (flag === '--runs' && next) {
      args.runs = Math.max(1, Number.parseInt(next, 10) || args.runs);
      i += 1;
    } else if (
      flag === '--bot' &&
      (next === 'cautious' || next === 'reckless' || next === 'both')
    ) {
      args.bot = next;
      i += 1;
    } else if (
      flag === '--mode' &&
      (next === 'expedition' || next === 'daily' || next === 'classic')
    ) {
      args.mode = next;
      i += 1;
    } else if (flag === '--role' && next && (ALL_ROLES as readonly string[]).includes(next)) {
      args.role = next as Role;
      i += 1;
    } else if (flag === '--seed-prefix' && next) {
      args.seedPrefix = next;
      i += 1;
    } else if (flag === '--max-turns' && next) {
      args.maxTurns = Math.max(100, Number.parseInt(next, 10) || args.maxTurns);
      i += 1;
    }
  }
  return args;
}

const pct = (value: number): string => `${(value * 100).toFixed(1)}%`;
const num = (value: number, digits = 2): string => value.toFixed(digits);
const pad = (text: string, width: number, right = false): string =>
  right ? text.padStart(width) : text.padEnd(width);

function printSummary(summary: SimSummary, elapsedMs: number): void {
  const floorsPerRefill =
    summary.meanOilRefillsPerFloor > 0 ? 1 / summary.meanOilRefillsPerFloor : Infinity;

  console.log('');
  console.log(
    `=== Deepwick Simulation: bot=${summary.policy} mode=${summary.mode} runs=${summary.totalRuns} (${(elapsedMs / 1000).toFixed(1)}s) ===`,
  );
  console.log(
    `Human pace model: ${SECONDS_PER_ROUTINE_TURN}s/routine turn, ${SECONDS_PER_DELIBERATE_TURN}s/deliberate turn`,
  );
  console.log('');
  console.log(
    `Deepest floor:  median ${num(summary.medianDeepestFloor, 1)}  mean ${num(summary.meanDeepestFloor, 2)}  IQR [${num(summary.p25DeepestFloor, 1)}, ${num(summary.p75DeepestFloor, 1)}]`,
  );
  console.log(
    `Floor-3 stairs: ${pct(summary.floor3StairsRate)}   Wins (Amulet): ${pct(summary.winRate)}   Escaped (no Amulet): ${pct(summary.escapeWithoutAmuletRate)}   Timeouts: ${pct(summary.timeoutRate)}`,
  );
  console.log(
    `Run length:     mean ${num(summary.meanTurns, 0)} turns (${num(summary.meanMinutes, 1)} min)   median ${num(summary.medianTurns, 0)} turns (${num(summary.medianMinutes, 1)} min)`,
  );
  console.log(
    `Lantern:        ${num(summary.meanOilRefillsPerFloor, 2)} refills/floor (${Number.isFinite(floorsPerRefill) ? `1 every ${num(floorsPerRefill, 2)} floors` : 'none'})   oil-out before floor 6: ${pct(summary.oilOutBeforeFloor6Rate)}`,
  );
  console.log(
    `Food:           hunger deaths ${summary.hungerDeathCount}/${summary.totalDeaths} (${pct(summary.hungerDeathShareOfDeaths)} of deaths)   hungry ${num(summary.meanTimesHungry, 2)}/run   weak ${num(summary.meanTimesWeak, 2)}/run`,
  );
  console.log(
    `Identified:     potions ${num(summary.meanPotionsIdentified, 2)}/run   scrolls ${num(summary.meanScrollsIdentified, 2)}/run`,
  );
  console.log('');

  const header = [
    pad('Role', 9),
    pad('N', 4, true),
    pad('MedFl', 6, true),
    pad('AvgFl', 6, true),
    pad('Fl3%', 7, true),
    pad('Win%', 7, true),
    pad('Turns', 7, true),
    pad('Min', 6, true),
    pad('Oil/Fl', 7, true),
    pad('NoOil6', 7, true),
    pad('HngDth', 7, true),
    pad('Pot/Scr', 9, true),
  ].join(' ');
  console.log(header);
  console.log('-'.repeat(header.length));
  for (const r of summary.byRole) {
    console.log(
      [
        pad(r.role, 9),
        pad(String(r.runs), 4, true),
        pad(num(r.medianDeepestFloor, 1), 6, true),
        pad(num(r.meanDeepestFloor, 2), 6, true),
        pad(pct(r.floor3StairsRate), 7, true),
        pad(pct(r.winRate), 7, true),
        pad(num(r.meanTurns, 0), 7, true),
        pad(num(r.meanMinutes, 1), 6, true),
        pad(num(r.meanOilRefillsPerFloor, 2), 7, true),
        pad(pct(r.oilOutBeforeFloor6Rate), 7, true),
        pad(pct(r.hungerDeathRate), 7, true),
        pad(`${num(r.meanPotionsIdentified, 1)}/${num(r.meanScrollsIdentified, 1)}`, 9, true),
      ].join(' '),
    );
  }

  console.log('');
  console.log(
    'Top outcomes: ' +
      summary.topDeathCauses
        .slice(0, 8)
        .map((c) => `${c.cause} ${c.count} (${pct(c.share)})`)
        .join(', '),
  );
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const policies: BotPolicy[] = args.bot === 'both' ? ['cautious', 'reckless'] : [args.bot];
  const roles = args.role ? [args.role] : ALL_ROLES;

  for (const policy of policies) {
    const started = performance.now();
    const { summary } = runBatch({
      runs: args.runs,
      policy,
      mode: args.mode,
      roles,
      seedPrefix: args.seedPrefix,
      maxTurns: args.maxTurns,
    });
    printSummary(summary, performance.now() - started);
  }
}

main();
