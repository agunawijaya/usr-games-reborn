/*
 * What a finished bank must satisfy beyond parsing: the header makes sense, every row cites a
 * known source, and every spelling a pattern describes is one the original's non-backtracking
 * matcher really accepts.
 */

import type { BankProblem, Cell, Column, Row, Subject } from './bank.ts';
import { matchPattern } from './pattern.ts';

export interface ValidationOptions {
  readonly fileName: string;
  readonly sourceKeys?: ReadonlySet<string>;
}

const MAX_SPELLINGS = 512;
const MIN_COLUMNS = 2;
const MAX_COLUMNS = 5;
const MIN_QUIPS = 3;
const MAX_QUIPS = 5;
const COMFORTABLE_ROW_COUNT = 40;
const REJECTED_SPELLINGS_REPORTED_PER_CELL = 3;

function fileNameToId(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  return base.replace(/\.txt$/, '');
}

function error(line: number, message: string): BankProblem {
  return { line, message, severity: 'error' };
}

function warning(line: number, message: string): BankProblem {
  return { line, message, severity: 'warning' };
}

function headerProblems(subject: Subject, fileName: string): BankProblem[] {
  const problems: BankProblem[] = [];
  const expectedId = fileNameToId(fileName);
  if (subject.id !== expectedId) {
    problems.push(error(1, `@id "${subject.id}" must equal the file name "${expectedId}"`));
  }
  if (subject.columns.length < MIN_COLUMNS || subject.columns.length > MAX_COLUMNS) {
    problems.push(
      error(
        1,
        `A subject has ${MIN_COLUMNS} to ${MAX_COLUMNS} columns, not ${subject.columns.length}`,
      ),
    );
  }
  const [questionColumn, answerColumn] = subject.pair;
  if (questionColumn === answerColumn && questionColumn >= 0) {
    problems.push(error(1, '@pair must name two different columns'));
  }
  if (subject.shelf === 'Capitals' && subject.asOf === undefined) {
    problems.push(error(1, 'The Capitals shelf needs an @asof date'));
  }
  if (subject.quips.length < MIN_QUIPS || subject.quips.length > MAX_QUIPS) {
    problems.push(
      error(
        1,
        `A subject has ${MIN_QUIPS} to ${MAX_QUIPS} @quip lines, not ${subject.quips.length}`,
      ),
    );
  }
  return problems;
}

function sourceKey(reference: string): string {
  const colon = reference.indexOf(':');
  return colon < 0 ? reference : reference.slice(0, colon);
}

function referenceProblems(row: Row, sourceKeys: ReadonlySet<string> | undefined): BankProblem[] {
  if (row.sources.length === 0) return [error(row.line, 'The row has no source reference (# key)')];
  if (!sourceKeys) return [];
  return row.sources
    .filter((reference) => !sourceKeys.has(sourceKey(reference)))
    .map((reference) =>
      error(
        row.line,
        `Source "${sourceKey(reference)}" is not listed in SOURCES.md for this subject`,
      ),
    );
}

function shapeProblems(row: Row, columns: readonly Column[]): BankProblem[] {
  const problems: BankProblem[] = [];
  if (row.cells.length !== columns.length) {
    problems.push(
      error(
        row.line,
        `The row has ${row.cells.length} cells but the subject has ${columns.length} columns`,
      ),
    );
  }
  const filled = row.cells.filter((cell) => cell !== null).length;
  if (filled < 2) problems.push(error(row.line, 'A row needs at least two filled cells'));
  return problems;
}

const KIND_RULES: Readonly<Record<string, { test: RegExp; expectation: string }>> = {
  number: { test: /^\d+$/, expectation: 'digits only' },
  sequence: { test: /^\d+(, \d+)*$/, expectation: 'numbers separated by ", "' },
  morse: { test: /^[.-]+( [.-]+)*$/, expectation: 'dots and dashes, letters separated by spaces' },
  flag: { test: /^[a-z]{2}$/, expectation: 'two lower-case letters' },
};

function kindProblems(row: Row, cell: Cell, column: Column): BankProblem[] {
  const rule = KIND_RULES[column.kind];
  if (!rule) return [];
  const malformed = cell.spellings.find((spelling) => !rule.test.test(spelling));
  if (malformed === undefined) return [];
  return [
    error(
      row.line,
      `${column.label}: "${malformed}" is not a valid ${column.kind} (${rule.expectation})`,
    ),
  ];
}

function spellingProblems(row: Row, cell: Cell, column: Column): BankProblem[] {
  if (cell.spellings.length > MAX_SPELLINGS) {
    return [
      error(
        row.line,
        `${column.label}: the pattern describes ${cell.spellings.length} spellings, more than ${MAX_SPELLINGS}`,
      ),
    ];
  }
  const rejected = cell.spellings.filter((spelling) => !matchPattern(cell.pattern, spelling));
  const problems = rejected
    .slice(0, REJECTED_SPELLINGS_REPORTED_PER_CELL)
    .map((spelling) =>
      error(
        row.line,
        `${column.label}: the matcher rejects its own spelling "${spelling}" because it never backtracks; put the longer alternative before the shorter one that begins it`,
      ),
    );
  if (rejected.length > problems.length) {
    problems.push(
      error(
        row.line,
        `${column.label}: ${rejected.length - problems.length} more spellings are rejected`,
      ),
    );
  }
  return problems;
}

function cellProblems(row: Row, columns: readonly Column[]): BankProblem[] {
  const problems: BankProblem[] = [];
  row.cells.forEach((cell, position) => {
    const column = columns[position];
    if (!cell || !column) return;
    problems.push(...spellingProblems(row, cell, column), ...kindProblems(row, cell, column));
  });
  return problems;
}

function repeatedRowProblems(rows: readonly Row[]): BankProblem[] {
  const firstLineOf = new Map<string, number>();
  const problems: BankProblem[] = [];
  for (const row of rows) {
    const signature = row.cells.map((cell) => cell?.source ?? '').join('\u0001');
    const first = firstLineOf.get(signature);
    if (first === undefined) firstLineOf.set(signature, row.line);
    else problems.push(warning(row.line, `The row repeats the one on line ${first}`));
  }
  return problems;
}

export function validateSubject(subject: Subject, options: ValidationOptions): BankProblem[] {
  const problems = headerProblems(subject, options.fileName);
  for (const row of subject.rows) {
    problems.push(
      ...shapeProblems(row, subject.columns),
      ...referenceProblems(row, options.sourceKeys),
      ...cellProblems(row, subject.columns),
    );
  }
  problems.push(...repeatedRowProblems(subject.rows));
  if (subject.rows.length < COMFORTABLE_ROW_COUNT) {
    problems.push(
      warning(
        1,
        `Only ${subject.rows.length} rows; banks are meant to have ${COMFORTABLE_ROW_COUNT} or more`,
      ),
    );
  }
  return problems;
}
