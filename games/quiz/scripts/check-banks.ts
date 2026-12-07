import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBanks, errorsOf, problemLine, summaryLine } from '../src/engine/check.ts';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const banksFolder = join(packageRoot, 'src', 'banks');
const sourcesFile = join(packageRoot, 'docs', 'SOURCES.md');

function main(): number {
  const fileNames = readdirSync(banksFolder)
    .filter((name) => name.endsWith('.txt'))
    .sort();
  if (fileNames.length === 0) {
    process.stdout.write('No banks found in src/banks.\n');
    return 0;
  }
  const sources = existsSync(sourcesFile) ? readFileSync(sourcesFile, 'utf8') : '';
  const files = fileNames.map((fileName) => ({
    fileName,
    text: readFileSync(join(banksFolder, fileName), 'utf8'),
  }));

  const reports = checkBanks(files, sources);
  let errorCount = 0;
  for (const report of reports) {
    process.stdout.write(`${summaryLine(report)}\n`);
    errorCount += errorsOf(report).length;
  }
  for (const report of reports) {
    for (const problem of report.problems) {
      process.stdout.write(`${problemLine(`src/banks/${report.fileName}`, problem)}\n`);
    }
  }
  process.stdout.write(`${reports.length} subjects, ${errorCount} errors\n`);
  return errorCount > 0 ? 1 : 0;
}

process.exitCode = main();
