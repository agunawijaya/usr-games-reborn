/**
 * Damerau-Levenshtein distance (optimal string alignment): insertions, deletions, substitutions
 * and swapped neighbours each cost one, which is what a slipped finger produces.
 */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const table: number[][] = Array.from({ length: rows }, (_, row) => {
    const line = new Array<number>(cols).fill(0);
    line[0] = row;
    return line;
  });
  for (let col = 0; col < cols; col += 1) (table[0] as number[])[col] = col;

  for (let row = 1; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) {
      const current = table[row] as number[];
      const above = table[row - 1] as number[];
      const sameLetter = a[row - 1] === b[col - 1];
      let best = Math.min(
        (above[col] ?? 0) + 1,
        (current[col - 1] ?? 0) + 1,
        (above[col - 1] ?? 0) + (sameLetter ? 0 : 1),
      );
      const swapped = row > 1 && col > 1 && a[row - 1] === b[col - 2] && a[row - 2] === b[col - 1];
      if (swapped) best = Math.min(best, ((table[row - 2] as number[])[col - 2] ?? 0) + 1);
      current[col] = best;
    }
  }
  return (table[rows - 1] as number[])[cols - 1] ?? 0;
}

/** How many slips a typed word may have and still earn a "did you mean". Short words get less room. */
export function allowedDistance(wordLength: number): number {
  if (wordLength <= 2) return 0;
  if (wordLength <= 4) return 1;
  return 2;
}
