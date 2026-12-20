// High scores: top 10, storage-agnostic (the page keeps them in
// localStorage). The original keeps MAXSCORES = 22 with 5 per user in a
// binary file (score.c); a browser has one player, so a flat top 10.
// Cheated games (any Override flag or action) never enter the table.

export const MAX_SCORES = 10;

export function qualifies(table, score) {
  if (score <= 0) return false;
  return table.length < MAX_SCORES || score > table[table.length - 1].score;
}

// Returns { table, rank } with rank 0-based, or rank -1 when not placed.
export function insertScore(table, entry) {
  if (entry.cheated) return { table, rank: -1 };
  if (!qualifies(table, entry.score)) return { table, rank: -1 };
  const t = [...table, entry].sort((a, b) => b.score - a.score || (a.date || 0) - (b.date || 0));
  const rank = t.indexOf(entry);
  return { table: t.slice(0, MAX_SCORES), rank: rank < MAX_SCORES ? rank : -1 };
}

export function parseTable(text) {
  try {
    const t = JSON.parse(text);
    return Array.isArray(t) ? t.filter((e) => e && Number.isFinite(e.score)).slice(0, MAX_SCORES) : [];
  } catch {
    return [];
  }
}

// The original's table, drawn at row 1 column 15 over the field
// (score.c:164-181): header, then "%5ld %5d %-8.8s %-9.9s %5d".
const pad = (s, n, left) => { s = String(s).slice(0, n); return left ? s.padEnd(n) : s.padStart(n); };
export function classicTableLines(table) {
  const lines = [`${pad('Rank', 5)} ${pad('Score', 5)} ${pad('User', 9, true)} ${pad(' ', 8, true)} ${pad('Level', 5)}`];
  table.forEach((e, i) => {
    lines.push(`${pad(i + 1, 5)} ${pad(e.score, 5)} ${pad(e.name || 'player', 8, true)} ${pad(e.autoBot ? '(autobot)' : '', 9, true)} ${pad(e.level, 5)}`);
  });
  return lines;
}
