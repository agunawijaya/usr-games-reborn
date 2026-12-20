// Pied Type — the day book. Every run is written up afterwards as a short account in a
// compositor's voice, from the events the run kept; the ledger keeps the most recent ones. A death
// ends on the original's own epitaph, kept on purpose. Pure.

const LEDGER_SIZE = 30;
const MAX_JUMPS_TOLD = 3;

/** The original robots(6) printed this where you fell; it is the one line here that is not ours. */
export const EPITAPH = 'AARRrrgghhhh....';

export const CHEATED_LINE = 'Stamped CHEATED: kept out of the records.';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function teleportLine(event) {
  if (!event.survived) return 'You jumped, and landed where the sorts could reach you.';
  if (event.cornered) return 'Every square around you was covered, so you jumped, and the chase began again elsewhere.';
  return 'You jumped clear across the forme to gain some room.';
}

/**
 * The account of one run.
 * @param {ReturnType<import('./run.mjs').startRun>} run
 * @param {ReturnType<import('./run.mjs').summarize>} summary
 * @returns {string[]}
 */
export function chronicleLines(run, summary) {
  const lines = [];
  let jumps = 0;
  for (const event of run.events) {
    switch (event.type) {
      case 'start':
        lines.push(`Forme ${event.level} went on the stone with ${plural(event.sorts, 'sort')} locked up. You stood in it as the maple sort.`);
        break;
      case 'chain':
        lines.push(`On one turn ${event.sorts} sorts piled into pie.`);
        break;
      case 'teleport':
        jumps += 1;
        if (jumps <= MAX_JUMPS_TOLD) lines.push(teleportLine(event));
        break;
      case 'waitBonus':
        lines.push(`You stood still and let the sorts crash themselves: wait bonus +${event.amount}.`);
        break;
      case 'advanceBonus':
        lines.push(`The late start paid out: advance bonus +${event.amount}.`);
        break;
      case 'forme':
        lines.push(`Forme ${event.level} was pulled in ${plural(event.turns, 'turn')}, ${plural(event.sorts, 'sort')} wrecked.`);
        break;
      case 'death':
        lines.push(`A sort reached the maple at row ${event.at.y}, column ${event.at.x}. The press stopped on forme ${event.level} with ${event.score} points.`);
        break;
      default:
    }
  }
  if (jumps > MAX_JUMPS_TOLD) lines.push(`${jumps - MAX_JUMPS_TOLD} more jumps went unrecorded.`);
  if (summary.quit) lines.push('You put down the composing stick and left the forme standing.');
  if (summary.delivered) lines.push(`Job delivered: ${plural(summary.formesCleared, 'forme')} cleared.`);
  if (summary.died) lines.push(EPITAPH);
  if (summary.cheated) lines.push(CHEATED_LINE);
  return lines;
}

/** @returns {Array<object>} */
export function emptyLedger() {
  return [];
}

/** The ledger with a new entry first, the oldest dropped beyond its size. */
export function addToLedger(ledger, entry) {
  return [entry, ...ledger].slice(0, LEDGER_SIZE);
}
