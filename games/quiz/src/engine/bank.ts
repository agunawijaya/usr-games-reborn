/*
 * Reads a question bank (see docs/BANK-FORMAT.md) into a Subject.
 *
 * Parsing reports what only the text can tell (syntax, unknown words, patterns that do not
 * compile); validate.ts judges what a well-formed bank must also satisfy.
 */

import { COLUMN_KINDS, fold, type ColumnKind } from './fold.ts';
import {
  compilePattern,
  expandPattern,
  PatternError,
  spellings,
  type CompiledPattern,
} from './pattern.ts';

export interface Column {
  readonly index: number;
  readonly label: string;
  readonly kind: ColumnKind;
}

export interface Cell {
  readonly source: string;
  readonly pattern: CompiledPattern;
  readonly shown: string;
  readonly spellings: readonly string[];
  readonly folded: readonly string[];
}

export interface Row {
  readonly index: number;
  readonly line: number;
  readonly cells: readonly (Cell | null)[];
  readonly sources: readonly string[];
}

export const SHELVES = ['Capitals', 'Science', 'Nature', 'Words', 'Culture', 'Computing'] as const;
export type Shelf = (typeof SHELVES)[number];

export interface Subject {
  readonly id: string;
  readonly title: string;
  readonly shelf: Shelf;
  readonly columns: readonly Column[];
  readonly pair: readonly [number, number];
  readonly asOf?: string;
  readonly quips: readonly string[];
  readonly rows: readonly Row[];
}

export interface BankProblem {
  readonly line: number;
  readonly message: string;
  readonly severity: 'error' | 'warning';
}

/** Spellings are expanded up to this many so that validation can still count and report them. */
export const SPELLING_CEILING = 4096;

interface LogicalLine {
  readonly number: number;
  readonly text: string;
}

interface Header {
  id?: string;
  title?: string;
  shelf?: string;
  labels?: string[];
  kindByLabel: Map<string, string>;
  pairLabels?: [string, string];
  asOf?: string;
  quips: string[];
}

function endsWithOddBackslashes(text: string): boolean {
  let count = 0;
  for (let i = text.length - 1; i >= 0 && text.charAt(i) === '\\'; i--) count++;
  return count % 2 === 1;
}

/** Joins lines that end in a single backslash with the line after them, as the original did. */
function logicalLines(text: string): LogicalLine[] {
  const physical = text.replace(/^\uFEFF/, '').split('\n');
  const lines: LogicalLine[] = [];
  for (let at = 0; at < physical.length; at++) {
    let joined = (physical[at] ?? '').replace(/\r$/, '');
    const number = at + 1;
    while (endsWithOddBackslashes(joined) && at + 1 < physical.length) {
      joined = joined.slice(0, -1) + (physical[at + 1] ?? '').replace(/\r$/, '');
      at++;
    }
    lines.push({ number, text: joined });
  }
  return lines;
}

interface RowText {
  readonly cells: string[];
  readonly reference: string;
}

/** Splits a row on unescaped colons, and cuts the reference at the first unescaped `#`. */
function splitRow(text: string): RowText {
  const cells: string[] = [];
  let current = '';
  let reference = '';
  for (let i = 0; i < text.length; i++) {
    const character = text.charAt(i);
    if (character === '\\') {
      current += character + text.charAt(i + 1);
      i++;
    } else if (character === ':') {
      cells.push(current);
      current = '';
    } else if (character === '#') {
      reference = text.slice(i + 1);
      break;
    } else {
      current += character;
    }
  }
  cells.push(current);
  return { cells: cells.map((cell) => cell.trim()), reference };
}

function parseReference(reference: string): string[] {
  return reference.split(/[\s,]+/).filter((key) => key.length > 0);
}

function applyDirective(
  header: Header,
  name: string,
  value: string,
  line: number,
  problems: BankProblem[],
): void {
  const fail = (message: string): void => {
    problems.push({ line, message, severity: 'error' });
  };
  const once = (field: 'id' | 'title' | 'shelf' | 'asOf'): void => {
    if (header[field] !== undefined) fail(`@${name} is given twice`);
    header[field] = value;
  };
  switch (name) {
    case 'id':
    case 'title':
    case 'shelf':
      once(name);
      break;
    case 'asof':
      once('asOf');
      break;
    case 'categories':
      header.labels = value.split(':').map((label) => label.trim());
      break;
    case 'kind': {
      const split = value.lastIndexOf(' ');
      if (split < 0) fail('@kind needs a label and a kind, as in "@kind Flag flag"');
      else header.kindByLabel.set(value.slice(0, split).trim(), value.slice(split + 1).trim());
      break;
    }
    case 'pair': {
      const parts = value.split('>').map((label) => label.trim());
      if (parts.length !== 2) fail('@pair must read "@pair Question label > Answer label"');
      else header.pairLabels = [parts[0] ?? '', parts[1] ?? ''];
      break;
    }
    case 'quip':
      if (value.length === 0) fail('@quip is empty');
      else header.quips.push(value);
      break;
    default:
      fail(`Unknown directive @${name}`);
  }
}

function isColumnKind(word: string): word is ColumnKind {
  return (COLUMN_KINDS as readonly string[]).includes(word);
}

function isShelf(word: string): word is Shelf {
  return (SHELVES as readonly string[]).includes(word);
}

function buildColumns(header: Header, problems: BankProblem[]): Column[] {
  const labels = header.labels ?? [];
  for (const label of header.kindByLabel.keys()) {
    if (!labels.includes(label)) {
      problems.push({
        line: 1,
        message: `@kind names "${label}", which is not a category`,
        severity: 'error',
      });
    }
  }
  return labels.map((label, index) => {
    const wanted = header.kindByLabel.get(label) ?? 'text';
    if (!isColumnKind(wanted)) {
      problems.push({
        line: 1,
        message: `Unknown column kind "${wanted}" for "${label}"`,
        severity: 'error',
      });
    }
    return { index, label, kind: isColumnKind(wanted) ? wanted : 'text' };
  });
}

export function buildCell(source: string, kind: ColumnKind): Cell {
  const pattern = compilePattern(source);
  const all = spellings(pattern, SPELLING_CEILING);
  const folded = new Set<string>();
  for (const spelling of all) {
    const text = fold(kind, spelling);
    if (text.length > 0) folded.add(text);
  }
  return { source, pattern, shown: expandPattern(pattern), spellings: all, folded: [...folded] };
}

function parseRow(
  rowText: RowText,
  line: number,
  index: number,
  columns: readonly Column[],
  problems: BankProblem[],
): Row | null {
  const cells: (Cell | null)[] = [];
  let broken = false;
  rowText.cells.forEach((source, position) => {
    if (source.length === 0) {
      cells.push(null);
      return;
    }
    const column = columns[position];
    try {
      cells.push(buildCell(source, column?.kind ?? 'text'));
    } catch (error) {
      if (!(error instanceof PatternError)) throw error;
      const where = column ? `Column ${position + 1} (${column.label})` : `Column ${position + 1}`;
      problems.push({ line, message: `${where}: ${error.message}`, severity: 'error' });
      broken = true;
    }
  });
  if (broken) return null;
  return { index, line, cells, sources: parseReference(rowText.reference) };
}

const REQUIRED_DIRECTIVES: readonly (readonly [keyof Header, string])[] = [
  ['id', '@id'],
  ['title', '@title'],
  ['shelf', '@shelf'],
  ['labels', '@categories'],
  ['pairLabels', '@pair'],
];

export function parseBank(
  text: string,
  fileName?: string,
): { subject: Subject | null; problems: BankProblem[] } {
  const problems: BankProblem[] = [];
  const header: Header = { kindByLabel: new Map(), quips: [] };
  const rowLines: LogicalLine[] = [];

  for (const line of logicalLines(text)) {
    const trimmed = line.text.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) continue;
    // A bare "@" followed by a colon is a row (the Morse symbol), not a directive.
    if (/^@[A-Za-z]/.test(trimmed)) {
      if (rowLines.length > 0) {
        problems.push({
          line: line.number,
          message: 'Directives must come before the first row',
          severity: 'error',
        });
        continue;
      }
      const match = /^@(\S+)\s*(.*)$/.exec(trimmed);
      applyDirective(
        header,
        (match?.[1] ?? '').toLowerCase(),
        match?.[2]?.trim() ?? '',
        line.number,
        problems,
      );
    } else {
      rowLines.push(line);
    }
  }

  const missing = REQUIRED_DIRECTIVES.filter(([key]) => header[key] === undefined);
  for (const [, directive] of missing) {
    problems.push({
      line: 1,
      message: `Missing ${directive}${fileName ? ` in ${fileName}` : ''}`,
      severity: 'error',
    });
  }
  if (header.shelf !== undefined && !isShelf(header.shelf)) {
    problems.push({ line: 1, message: `Unknown shelf "${header.shelf}"`, severity: 'error' });
  }
  const shelf = header.shelf;
  if (missing.length > 0 || shelf === undefined || !isShelf(shelf))
    return { subject: null, problems };

  const columns = buildColumns(header, problems);
  const pair = resolvePair(header, columns, problems);
  const rows: Row[] = [];
  for (const line of rowLines) {
    const row = parseRow(splitRow(line.text), line.number, rows.length, columns, problems);
    if (row) rows.push(row);
  }

  const subject: Subject = {
    id: header.id ?? '',
    title: header.title ?? '',
    shelf,
    columns,
    pair,
    ...(header.asOf !== undefined ? { asOf: header.asOf } : {}),
    quips: header.quips,
    rows,
  };
  return { subject, problems };
}

function resolvePair(
  header: Header,
  columns: readonly Column[],
  problems: BankProblem[],
): [number, number] {
  const labels = header.pairLabels ?? ['', ''];
  const indexes = labels.map((label) => columns.findIndex((column) => column.label === label));
  labels.forEach((label, at) => {
    if (indexes[at] === -1) {
      problems.push({
        line: 1,
        message: `@pair names "${label}", which is not a category`,
        severity: 'error',
      });
    }
  });
  return [indexes[0] ?? -1, indexes[1] ?? -1];
}
