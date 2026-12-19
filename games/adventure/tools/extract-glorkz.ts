/**
 * Build-time extractor: reads the BSD adventure data file `glorkz` and writes the typed modules in
 * games/adventure/src/data.
 *
 * Run from the repository root:
 *   corepack pnpm exec tsx games/adventure/tools/extract-glorkz.ts [path/to/glorkz]
 *
 * The file is found from, in order: the first argument, $ORIGINALS_DIR/adventure/glorkz (a
 * Windows path such as E:\Projects\BSDGames\BSDGames-master is mapped to /mnt/e/... on Linux),
 * and the default originals checkout on this machine. The output is deterministic, so running it
 * twice leaves the working tree unchanged.
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { emitModules } from './glorkz-emitter.ts';
import { parseGlorkz } from './glorkz-parser.ts';

const DEFAULT_ORIGINALS_DIR = '/mnt/e/Projects/BSDGames/BSDGames-master';
const toolsDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(toolsDir, '../src/data');

/** Maps `E:\a\b` to `/mnt/e/a/b` when running under Linux, leaves other paths alone. */
export function toLocalPath(path: string, platform: string = process.platform): string {
  const drive = /^([A-Za-z]):[\\/](.*)$/.exec(path);
  if (!drive || platform === 'win32') return path;
  const [, letter = '', rest = ''] = drive;
  return `/mnt/${letter.toLowerCase()}/${rest.replaceAll('\\', '/')}`;
}

export function locateGlorkz(
  argument: string | undefined,
  originalsDir: string | undefined,
): string {
  if (argument) return resolve(toLocalPath(argument));
  const root = originalsDir ? toLocalPath(originalsDir) : DEFAULT_ORIGINALS_DIR;
  return join(root, 'adventure', 'glorkz');
}

async function main(): Promise<void> {
  const glorkzPath = locateGlorkz(process.argv[2], process.env['ORIGINALS_DIR']);
  const data = parseGlorkz(readFileSync(glorkzPath, 'utf8'));
  mkdirSync(outputDir, { recursive: true });
  const modules = emitModules(data);
  for (const [fileName, source] of modules) {
    const target = join(outputDir, fileName);
    const options = (await resolveConfig(target)) ?? {};
    writeFileSync(target, await format(source, { ...options, parser: 'typescript' }));
  }
  process.stdout.write(`Wrote ${modules.size} modules to ${outputDir} from ${glorkzPath}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
