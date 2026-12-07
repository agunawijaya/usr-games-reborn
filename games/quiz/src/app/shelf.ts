import { parseBank, SHELVES, type Row, type Subject } from '../engine/bank';
import { type Direction, directionKey, directionsFor } from '../engine/directions';
import { hasFlag } from '../render/flags';

/**
 * The subjects on the shelf, read from the bank files bundled with the game. A bank is parsed the
 * first time something asks for it. Flags the game does not draw are blanked here, so those
 * countries keep their capital questions and simply never appear in a flag question.
 */

const RAW = import.meta.glob('../banks/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const SOURCES = new Map(
  Object.entries(RAW).map(([path, text]) => [/([^/]+)\.txt$/.exec(path)![1]!, text]),
);

const parsed = new Map<string, Subject>();
const directionCache = new Map<string, Direction[]>();

function withDrawnFlagsOnly(subject: Subject): Subject {
  const flagColumns = subject.columns.filter((column) => column.kind === 'flag');
  if (flagColumns.length === 0) return subject;
  const rows: Row[] = subject.rows.map((row) => {
    const cells = row.cells.map((cell, index) =>
      cell && flagColumns.some((c) => c.index === index) && !hasFlag(cell.shown) ? null : cell,
    );
    return { ...row, cells };
  });
  return { ...subject, rows };
}

export function subject(id: string): Subject | null {
  const cached = parsed.get(id);
  if (cached) return cached;
  const text = SOURCES.get(id);
  if (text === undefined) return null;
  const { subject: read } = parseBank(text, `${id}.txt`);
  if (!read) return null;
  const ready = withDrawnFlagsOnly(read);
  parsed.set(id, ready);
  return ready;
}

/** Every subject, grouped by shelf in the shelf order and by title within a shelf. */
export function allSubjects(): Subject[] {
  const subjects = [...SOURCES.keys()].map(subject).filter((s): s is Subject => s !== null);
  return subjects.sort(
    (a, b) =>
      SHELVES.indexOf(a.shelf) - SHELVES.indexOf(b.shelf) ||
      shelfRank(a) - shelfRank(b) ||
      a.title.localeCompare(b.title),
  );
}

/** Capitals read best continent by continent, with the US states last. */
function shelfRank(subject: Subject): number {
  const order = ['capitals-europe', 'capitals-africa', 'capitals-asia', 'capitals-americas'];
  const at = order.indexOf(subject.id);
  return at === -1 ? order.length : at;
}

export function directionsOf(subject: Subject): Direction[] {
  const cached = directionCache.get(subject.id);
  if (cached) return cached;
  const directions = directionsFor(subject);
  directionCache.set(subject.id, directions);
  return directions;
}

export function findDirection(subjectId: string, ask: number, answer: number): Direction | null {
  const found = subject(subjectId);
  if (!found) return null;
  return directionsOf(found).find((d) => d.ask.index === ask && d.answer.index === answer) ?? null;
}

export function headlineOf(subject: Subject): Direction | null {
  const directions = directionsOf(subject);
  return directions.find((d) => d.headline) ?? directions[0] ?? null;
}

export { directionKey };
