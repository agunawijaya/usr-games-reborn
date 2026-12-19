import { playFirstSaga, type FirstSaga } from './first-saga';
import { QUEST_GOALS, type QuestGoalId } from '../engine/quest';
import { playQuest, summariseQuests, type QuestRun } from './quest';
import { playLongSaga, summariseLong, type LongSaga } from './long-saga';

/**
 * `npx tsx src/sim/run.ts --sagas 300` plays that many first sagas with the newcomer bot and
 * prints how long they last. Run it under the shared lock when it is large.
 * `--long --sagas 24 --hours 40` plays steady players instead and reports how they rise through
 * the titles.
 * `--quest --sagas 100 [--goal throne]` plays that many Daily Quests of each goal with the careful
 * quest players and reports the share finished inside thirty minutes.
 */

const CAP_MINUTES = 180;

function percentile(sorted: readonly number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!;
}

export function summarise(sagas: readonly FirstSaga[]): string {
  const minutes = sagas.map((saga) => saga.minutes).sort((a, b) => a - b);
  const early = sagas.filter((saga) => saga.minutes <= 10).length;
  const causes = new Map<string, number>();
  for (const { fell } of sagas) {
    if (!fell) continue;
    const cause = `${fell.creature} (circle ${fell.circle})`;
    causes.set(cause, (causes.get(cause) ?? 0) + 1);
  }
  const levels = new Map<number, number>();
  for (const { level } of sagas) levels.set(level, (levels.get(level) ?? 0) + 1);

  const f = (n: number) => n.toFixed(1);
  const topCauses = [...causes].sort((a, b) => b[1] - a[1]).slice(0, 8);
  return [
    `sagas ${sagas.length}, capped at ${CAP_MINUTES} min: ${sagas.filter((s) => s.capped).length}`,
    `minutes  p10 ${f(percentile(minutes, 0.1))}  p25 ${f(percentile(minutes, 0.25))}  median ${f(percentile(minutes, 0.5))}  p75 ${f(percentile(minutes, 0.75))}`,
    `ended within 10 minutes: ${((100 * early) / sagas.length).toFixed(1)} %`,
    `causes: ${topCauses.map(([cause, n]) => `${cause} x${n}`).join('; ') || 'none'}`,
    `level reached: ${[...levels]
      .sort((a, b) => a[0] - b[0])
      .map(([level, n]) => `${level}:${n}`)
      .join(' ')}`,
  ].join('\n');
}

function main(): void {
  const flag = (name: string, fallback: number): number => {
    const at = process.argv.indexOf(name);
    return at >= 0 ? Number(process.argv[at + 1]) : fallback;
  };
  const count = flag('--sagas', 100);
  if (process.argv.includes('--quest')) {
    const only = process.argv.indexOf('--goal');
    const goals = only >= 0 ? [process.argv[only + 1] as QuestGoalId] : QUEST_GOALS;
    const runs: QuestRun[] = [];
    for (const goal of goals) for (let n = 0; n < count; n++) runs.push(playQuest(goal, n));
    console.log(summariseQuests(runs));
    return;
  }
  if (process.argv.includes('--long')) {
    const hours = flag('--hours', 40);
    const sagas: LongSaga[] = [];
    for (let n = 0; n < count; n++) sagas.push(playLongSaga(n, hours));
    console.log(summariseLong(sagas, hours));
    return;
  }
  const sagas: FirstSaga[] = [];
  for (let n = 0; n < count; n++) sagas.push(playFirstSaga(n, CAP_MINUTES));
  console.log(summarise(sagas));
}

if (process.argv[1]?.endsWith('run.ts')) main();
