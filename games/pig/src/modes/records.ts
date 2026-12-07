import type { Records } from '../app/saves';
import type { DiceSummary, DrillSummary, EavesdropSummary } from './packages';

/**
 * Pure updaters for the lifetime records: each returns a new `Records` with one finished round
 * added. The packages read the result, so update first, then ask `packagesFor…`.
 */

export function recordDrill(records: Records, summary: DrillSummary): Records {
  const decode = summary.kind === 'decode';
  const rush = summary.pace === 'rush';
  return {
    ...records,
    decoded: records.decoded + (decode ? summary.right : 0),
    encoded: records.encoded + (decode ? 0 : summary.right),
    quDecoded: records.quDecoded + (decode ? summary.rightByTag.qu : 0),
    yDecoded: records.yDecoded + (decode ? summary.rightByTag.y : 0),
    dialectsFinished: {
      ...records.dialectsFinished,
      [summary.dialect]: records.dialectsFinished[summary.dialect] + 1,
    },
    bestRush: rush
      ? {
          ...records.bestRush,
          [summary.kind]: Math.max(records.bestRush[summary.kind], summary.right),
        }
      : records.bestRush,
  };
}

export function recordEavesdrop(records: Records, summary: EavesdropSummary): Records {
  return {
    ...records,
    eavesdropGames: records.eavesdropGames + 1,
    perfectEavesdrops: records.perfectEavesdrops + (summary.right === summary.of ? 1 : 0),
    secretsCaught: records.secretsCaught + (summary.secretCaught ? 1 : 0),
    dialectsFinished: {
      ...records.dialectsFinished,
      [summary.dialect]: records.dialectsFinished[summary.dialect] + 1,
    },
    gossipDays: records.gossipDays + (summary.daily ? 1 : 0),
  };
}

export function recordDice(records: Records, summary: DiceSummary): Records {
  const foxWin = summary.won && summary.opponents.includes('fox');
  return {
    ...records,
    diceGames: records.diceGames + 1,
    diceWins: records.diceWins + (summary.won ? 1 : 0),
    bestTurn: Math.max(records.bestTurn, summary.bestTurn),
    foxWins: records.foxWins + (foxWin ? 1 : 0),
    diceDays: records.diceDays + (summary.daily ? 1 : 0),
  };
}

export function recordNote(records: Records): Records {
  return { ...records, notesWritten: records.notesWritten + 1 };
}
