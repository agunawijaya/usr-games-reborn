// Calibration for the Apprenticeship: plays each job's engine options with the hint planner as a
// stand-in player and reports which seeds the bot delivers, so every job ships with a fixed seed
// that is known to be winnable. The bot is far from a human: it never mis-clicks, but it also
// takes no risks for a score, so treat its turn counts as a rough floor, not as a target.
//
// Usage (from games/robots-classic/app, no install needed):
//   node ../scripts/calibrate.mjs                 all jobs, seeds 1..400, stops at the first margin seed
//   node ../scripts/calibrate.mjs 9 --seeds 1-50  one job (by number), a seed range
//   node ../scripts/calibrate.mjs --verify        only check the seeds written in career.mjs
//
// Real-time (-r) cannot be played by a bot that thinks between keys, so job 9 is calibrated in
// turn mode with the same seed: the forme layouts are identical, only the clock differs.

import process from 'node:process';
import { advance, newGame } from '../app/src/engine/game.js';
import { hint } from '../app/src/engine/hints.js';
import { JOBS } from '../app/src/desk/career.mjs';
import { noteTurn, startRun, summarize } from '../app/src/desk/run.mjs';

const TURN_CAP = 1500;

const print = (line) => process.stdout.write(`${line}\n`);

/** Plays one game with the planner; stops at `stopAfter` formes cleared, death, or the turn cap. */
export function playBot(options, stopAfter) {
  const game = newGame({ ...options, safeWait: true, realTime: false });
  const run = startRun({ kind: 'free', name: 'calibrate' }, game);
  let atGoal = null;
  let turns = 0;
  while (game.phase === 'play' && turns < TURN_CAP && run.formesCleared < stopAfter) {
    const advice = hint(game).advice.key;
    const keys = [advice.charCodeAt(0)];
    const result = advance(game, () => keys.shift() ?? null);
    if (result.status === 'blocked') continue;
    noteTurn(run, result.events, game);
    turns += 1;
    if (!atGoal && run.formesCleared >= (options.goalFormes ?? 1)) atGoal = summarize(run, game);
  }
  return { summary: summarize(run, game), atGoal };
}

function tryJob(job, seeds) {
  let fallback = null;
  for (const seed of seeds) {
    const { summary, atGoal } = playBot({ ...job.options, seed, goalFormes: job.goal.formes }, job.goal.formes + 1);
    if (!atGoal) continue;
    const row = { seed, formes: summary.formesCleared, turns: atGoal.turns, atGoal, died: summary.died };
    if (summary.formesCleared > job.goal.formes) return row;
    fallback ??= row;
  }
  return fallback;
}

function parseSeeds(text) {
  const [from, to] = text.split('-').map(Number);
  return Array.from({ length: (to ?? from) - from + 1 }, (_, i) => from + i);
}

function main(argv) {
  const verify = argv.includes('--verify');
  const seedsAt = argv.indexOf('--seeds');
  const seeds = seedsAt >= 0 ? parseSeeds(argv[seedsAt + 1]) : parseSeeds('1-400');
  const only = argv.find((a) => /^\d+$/.test(a));
  for (const job of JOBS) {
    if (only && job.number !== Number(only)) continue;
    const row = verify
      ? tryJob(job, [job.options.seed])
      : tryJob(job, seeds);
    if (!row) {
      print(`${String(job.number).padStart(2)} ${job.id}: NO SEED delivers (tried ${seeds.length})`);
      continue;
    }
    const g = row.atGoal;
    print(
      `${String(job.number).padStart(2)} ${job.id.padEnd(14)} seed ${String(row.seed).padStart(3)}  goal ${job.goal.formes}  ` +
      `formes ${row.formes}${row.died ? ' (then died)' : ''}  turns@goal ${row.turns}  ` +
      `tele ${g.teleports} chain ${g.maxChain} waitB ${g.waitBonuses} pie ${g.pieWrecks} stays ${g.stays} score ${g.score}`,
    );
  }
}

// Only when run directly, so a test can import playBot without starting a search.
if (process.argv[1]?.endsWith('calibrate.mjs')) main(process.argv.slice(2));
