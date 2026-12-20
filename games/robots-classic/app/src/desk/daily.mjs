// Pied Type — the Daily Sheet. One forme a day, the same for everyone: the day's layout, its
// compositor's rules and its three proof marks all come from the date, and the number matches the
// Hall's daily numbering. One life, a score attack: the run ends when a sort reaches you. Pure:
// the date is passed in.

/** Daily #1 was this date. The same epoch as the kit's DAILY_EPOCH, so the numbers agree. */
export const DAILY_EPOCH = '2026-09-01';

const GAME_ID = 'robots-classic';
const DAY_MS = 86_400_000;
const pad = (n) => String(n).padStart(2, '0');

/** The player's local calendar date as YYYY-MM-DD. */
export function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function utcDay(key) {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

/** The public number, #1 on the epoch. */
export function dailyNumber(key) {
  return Math.max(1, Math.round(utcDay(key) - utcDay(DAILY_EPOCH)) + 1);
}

/** 0 = Monday … 6 = Sunday, like the kit's weekdayIndex. 1970-01-01 was a Thursday. */
export function weekdayIndex(key) {
  return (((Math.floor(utcDay(key)) + 3) % 7) + 7) % 7;
}

/** The seed string the kit gives a game's daily (packages/kit/src/daily/daily.ts `dailySeed`). */
export function kitDailySeed(key) {
  return `${GAME_ID}:daily:${key}`;
}

/**
 * The kit's `createRng` (packages/kit/src/rng/rng.ts) reduced to what the Daily needs: cyrb128
 * seed words, sfc32, twelve warm-up draws. Reimplemented because hosted games never import the kit;
 * the tests pin it to values taken from the real thing.
 * @param {string} seed
 * @returns {{ nextUint32(): number, next(): number }}
 */
export function kitRng(seed) {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ code, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ code, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ code, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ code, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  let a = (h1 ^ h2 ^ h3 ^ h4) >>> 0;
  let b = (h2 ^ h1) >>> 0;
  let c = (h3 ^ h1) >>> 0;
  let d = (h4 ^ h1) >>> 0;

  const nextUint32 = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
  for (let i = 0; i < 12; i++) nextUint32();
  return { nextUint32, next: () => nextUint32() / 4294967296 };
}

/**
 * The day's rules by weekday: the sorts' way of thinking, whether the game starts late (the
 * original's -a, forty sorts at once) and whether the press jumps for you when cornered (-t).
 */
const SHEETS_BY_WEEKDAY = [
  { name: 'Monday Handbill', ai: 'classic', startLevel: 1, autoTeleport: false },
  { name: 'Tuesday Broadside', ai: 'coordinated', startLevel: 1, autoTeleport: false },
  { name: 'Wednesday Late Forme', ai: 'classic', startLevel: 4, autoTeleport: false },
  { name: 'Thursday Playbill', ai: 'hunter', startLevel: 1, autoTeleport: false },
  { name: 'Friday Proof Sheet', ai: 'classic', startLevel: 1, autoTeleport: true },
  { name: 'Saturday Gazette', ai: 'coordinated', startLevel: 4, autoTeleport: false },
  { name: 'Sunday Folio', ai: 'hunter', startLevel: 4, autoTeleport: false },
];

/** Marks the day can ask for. Numbers are filled in per sheet, see `marksFor`. */
const MARK_POOL = ['no-teleport', 'chain', 'wait-bonus', 'score', 'no-hints', 'formes', 'no-stay', 'pie'];

function marksFor(kind, sheet) {
  const late = sheet.startLevel > 1;
  switch (kind) {
    case 'chain': return ['chain', late ? 6 : 4];
    case 'score': return ['score', late ? 1400 : 600];
    case 'formes': return ['formes', late ? 1 : 3];
    case 'pie': return ['pie', late ? 4 : 2];
    default: return [kind];
  }
}

/** The day's three marks: the pool shuffled by the day's stream, minus any that the rules make silly. */
function pickMarks(rng, sheet) {
  const pool = MARK_POOL.filter((kind) => !(sheet.autoTeleport && kind === 'no-teleport'));
  const kinds = [];
  while (kinds.length < 3) kinds.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  return kinds.map((kind) => marksFor(kind, sheet));
}

/** The engine seed from the key: the first draw of the kit stream, as a positive 31-bit number. */
export function engineSeed(rng) {
  return (rng.nextUint32() >>> 1) || 1;
}

/** Everything about the day's sheet: its number, name, engine options and marks. */
export function dailySheet(key) {
  const rng = kitRng(kitDailySeed(key));
  const seed = engineSeed(rng);
  const sheet = SHEETS_BY_WEEKDAY[weekdayIndex(key)];
  return {
    key,
    number: dailyNumber(key),
    name: sheet.name,
    options: { seed, ai: sheet.ai, startLevel: sheet.startLevel, autoTeleport: sheet.autoTeleport },
    tasks: pickMarks(rng, sheet),
  };
}

/**
 * One line to paste anywhere, never with a link:
 * `Pied Type #110 · Monday Handbill · forme 3 · 420 pts · ✓✓✗`
 * @param {{ number: number, name: string, level: number, score: number, marks: boolean[] }} result
 */
export function dailyShareLine({ number, name, level, score, marks }) {
  const ticks = marks.map((met) => (met ? '✓' : '✗')).join('');
  return `Pied Type #${number} · ${name} · forme ${level} · ${score} pts · ${ticks}`;
}
