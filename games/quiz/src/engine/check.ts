/*
 * The whole-bank check shared by `pnpm banks` and the unit tests. It takes texts, not paths, so
 * the engine stays free of file access; scripts/check-banks.ts does the reading.
 */

import { parseBank, type BankProblem, type Subject } from './bank.ts';
import { directionsFor, type Direction } from './directions.ts';
import { validateSubject } from './validate.ts';

export interface BankFile {
  readonly fileName: string;
  readonly text: string;
}

export interface SubjectReport {
  readonly fileName: string;
  readonly subject: Subject | null;
  readonly directions: readonly Direction[];
  readonly problems: readonly BankProblem[];
}

/** Reads `## <subject-id>` sections and their "- `key`" list items from SOURCES.md. */
export function parseSourceKeys(markdown: string): Map<string, Set<string>> {
  const bySubject = new Map<string, Set<string>>();
  let current: Set<string> | null = null;
  for (const line of markdown.split(/\r?\n/)) {
    const section = /^##\s+`?([^`\s]+)`?\s*$/.exec(line);
    if (section) {
      current = new Set();
      bySubject.set(section[1] ?? '', current);
      continue;
    }
    const item = /^\s*[-*]\s+`([^`]+)`/.exec(line);
    if (item && current) current.add(item[1] ?? '');
  }
  return bySubject;
}

function subjectIdOf(fileName: string): string {
  return (fileName.split(/[\\/]/).pop() ?? fileName).replace(/\.txt$/, '');
}

export function checkBanks(files: readonly BankFile[], sourcesMarkdown: string): SubjectReport[] {
  const keysBySubject = parseSourceKeys(sourcesMarkdown);
  return files.map((file) => {
    const { subject, problems } = parseBank(file.text, file.fileName);
    if (!subject) return { fileName: file.fileName, subject, directions: [], problems };
    const sourceKeys = keysBySubject.get(subjectIdOf(file.fileName)) ?? new Set<string>();
    const all = [...problems, ...validateSubject(subject, { fileName: file.fileName, sourceKeys })];
    return { fileName: file.fileName, subject, directions: directionsFor(subject), problems: all };
  });
}

export function errorsOf(report: SubjectReport): BankProblem[] {
  return report.problems.filter((problem) => problem.severity === 'error');
}

export function summaryLine(report: SubjectReport): string {
  const errors = errorsOf(report).length;
  const warnings = report.problems.length - errors;
  const rows = report.subject?.rows.length ?? 0;
  const typed = report.directions.filter((direction) => direction.typed).length;
  const choice = report.directions.filter((direction) => direction.choice).length;
  return `${report.fileName}: ${rows} rows, ${report.directions.length} directions (${typed} typed, ${choice} choice), ${errors} errors, ${warnings} warnings`;
}

export function problemLine(fileName: string, problem: BankProblem): string {
  return `${fileName}:${problem.line}: ${problem.severity}: ${problem.message}`;
}
