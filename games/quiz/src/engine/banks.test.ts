import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkBanks, errorsOf, problemLine } from './check.ts';

const banksFolder = new URL('../banks/', import.meta.url);
const sourcesFile = new URL('../../docs/SOURCES.md', import.meta.url);

const bankNames = existsSync(banksFolder)
  ? readdirSync(banksFolder)
      .filter((name) => name.endsWith('.txt'))
      .sort()
  : [];

describe.skipIf(bankNames.length === 0)('the real banks', () => {
  const sources = existsSync(sourcesFile) ? readFileSync(sourcesFile, 'utf8') : '';
  const files = bankNames.map((fileName) => ({
    fileName,
    text: readFileSync(new URL(fileName, banksFolder), 'utf8'),
  }));
  const reports = checkBanks(files, sources);

  it.each(reports.map((report) => [report.fileName, report] as const))(
    '%s has no structural errors',
    (name, report) => {
      const messages = errorsOf(report).map((problem) => problemLine(name, problem));
      expect(messages).toEqual([]);
    },
  );

  it('offers at least one direction per subject', () => {
    for (const report of reports) {
      expect(report.directions.length, report.fileName).toBeGreaterThan(0);
    }
  });
});
