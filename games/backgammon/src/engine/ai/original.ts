import { BAR, mirror, OFF, type Position, type Side } from '../board';
import { applyStep, type Dice, type Step, stepFor } from '../moves';

/**
 * The 1980 Berkeley computer player, ported line for line from `backgammon/move.c`,
 * `backgammon/extra.c` and `common_source/{allow,one,odds}.c` (BSD licence, the Regents of the
 * University of California; see CREDITS.md). It plays the "Gamekeeper" opponent.
 *
 * It keeps the original's own board: one array of 26 where white counts negative and moves down
 * to 0, red counts positive and moves up to 25, and the off counters run 15 short until a side
 * has all its men home. Our side 0 plays white's seat and side 1 red's, so side 0's point p is
 * the same number and side 1's point p is 25 − p.
 *
 * Its brain compares candidate positions one pair at a time on a few human ideas (the chance of
 * being hit, men on the bar, open men, the farthest man back, the chance to free men, protected
 * points), with a random threshold on each test. Its quirks are kept as they are, because they
 * are its character: see NOTES.md for each one.
 */

/** The original's `rnum(r)`: a number from 0 to r − 1. */
export type Rnum = (range: number) => number;

/**
 * What the 1980 player carries from one move to the next. Its "chosen so far" values are C
 * statics; every one is refreshed by the first candidate of each move except `endman`, the
 * farthest man back, which a race move never updates. So in a race it compares against the
 * value left by its last move before the race, a leftover the port keeps on purpose.
 */
export interface OriginalMemory {
  readonly endman: number;
}

export const FRESH_MEMORY: OriginalMemory = { endman: 0 };

interface Candidate {
  board: Int32Array;
  inMen: [number, number];
  offMen: [number, number];
  starts: number[];
  finishes: number[];
}

/** The machine's globals, as in `back.h`, for one decision. */
class Machine {
  board = new Int32Array(26);
  dice: [number, number] = [0, 0];
  d0 = 0;
  cturn: 1 | -1 = 1;
  bar = 0;
  home = 25;
  inMen: [number, number] = [0, 0];
  offMen: [number, number] = [0, 0];
  p = [0, 0, 0, 0, 0];
  g = [0, 0, 0, 0, 0];
  h = [0, 0, 0, 0];
  mvlim = 0;
  table = new Int32Array(36);
  queue: Candidate[] = [];

  // The "chosen so far" values of move.c, compared against each candidate.
  race = false;
  ch = 0;
  op = 0;
  pt = 0;
  em = 0;
  frc = 0;
  frp = 0;
  chance = 0;
  openmen = 0;
  points = 0;
  endman = 0;
  barmen = 0;
  menin = 0;
  menoff = 0;
  oldfrc = 0;
  oldfrp = 0;
  cp = [0, 0, 0, 0, 0];
  cg = [0, 0, 0, 0, 0];

  constructor(readonly rnum: Rnum) {}

  get me(): 0 | 1 {
    return this.cturn === 1 ? 1 : 0;
  }
  get opp(): 0 | 1 {
    return this.cturn === 1 ? 0 : 1;
  }

  setTurn(cturn: 1 | -1): void {
    this.cturn = cturn;
    this.home = cturn === 1 ? 25 : 0;
    this.bar = cturn === 1 ? 0 : 25;
  }

  swap(): void {
    const [a, b] = this.dice;
    this.dice = [b, a];
    this.d0 = 1 - this.d0;
  }

  checkd(d: number): number {
    if (this.d0 !== d) this.swap();
    return 0;
  }

  last(): number {
    for (let i = this.home - 6 * this.cturn; i !== this.home; i += this.cturn) {
      if (this.board[i]! * this.cturn > 0) return Math.abs(this.home - i);
    }
    return -1;
  }

  makmove(i: number): number {
    const { cturn, home, bar, board } = this;
    const d = this.d0;
    const n = Math.abs(this.g[i]! - this.p[i]!);
    const max = this.offMen[this.me] < 0 ? 7 : this.last();
    if (board[this.p[i]!]! * cturn <= 0) return this.checkd(d) + 2;
    if (this.g[i] !== home && board[this.g[i]!]! * cturn < -1) return this.checkd(d) + 3;
    const [D0, D1] = this.dice;
    if (i || D0 === D1) {
      if (n === max ? D1 < n : D1 !== n) return this.checkd(d) + 1;
    } else {
      if (n === max ? D0 < n && D1 < n : D0 !== n && D1 !== n) return this.checkd(d) + 1;
      if (n === max ? D0 < n : D0 !== n) {
        if (this.d0) return this.checkd(d) + 1;
        this.swap();
      }
    }
    if (this.g[i] === home && this.offMen[this.me] < 0) return this.checkd(d) + 4;
    this.h[i] = 0;
    board[this.p[i]!]! -= cturn;
    if (this.g[i] !== home) {
      const goal = this.g[i]!;
      if (board[goal] === -cturn) {
        board[home]! -= cturn;
        board[goal] = 0;
        this.h[i] = 1;
        if (Math.abs(bar - goal) < 7) {
          this.inMen[this.opp]--;
          if (this.offMen[this.opp] >= 0) this.offMen[this.opp] -= 15;
        }
      }
      board[goal]! += cturn;
      if (Math.abs(home - goal) < 7 && Math.abs(home - this.p[i]!) > 6) {
        this.inMen[this.me]++;
        if (this.inMen[this.me] + this.offMen[this.me] === 0) this.offMen[this.me] += 15;
      }
    } else {
      this.offMen[this.me]++;
      this.inMen[this.me]--;
    }
    return 0;
  }

  backone(i: number): void {
    const { cturn, home, bar, board } = this;
    const start = this.p[i]!;
    const goal = this.g[i]!;
    board[start]! += cturn;
    if (goal !== home) {
      board[goal]! -= cturn;
      if (Math.abs(goal - home) < 7 && Math.abs(start - home) > 6) {
        this.inMen[this.me]--;
        if (this.inMen[this.me] + this.offMen[this.me] < 15 && this.offMen[this.me] >= 0) {
          this.offMen[this.me] -= 15;
        }
      }
    } else {
      this.offMen[this.me]--;
      this.inMen[this.me]++;
    }
    if (this.h[i]) {
      board[home]! += cturn;
      board[goal] = -cturn;
      if (Math.abs(bar - goal) < 7) {
        this.inMen[this.opp]++;
        if (this.inMen[this.opp] + this.offMen[this.opp] === 0) this.offMen[this.opp] += 15;
      }
    }
  }

  movback(i: number): void {
    for (let j = i - 1; j >= 0; j--) this.backone(j);
  }

  /** `movallow`: how many dice the roll lets the side use. */
  movallow(): number {
    const { cturn, home, bar } = this;
    if (this.d0) this.swap();
    const m = this.dice[0] === this.dice[1] ? 4 : 2;
    for (let k = 0; k < 4; k++) this.p[k] = bar;
    let i = 0;
    let iold = 0;
    while (i < m) {
      if (this.offMen[this.me] === 15) break;
      this.h[i] = 0;
      if (this.board[bar]) {
        this.g[i] = bar + cturn * (i === 1 || m === 4 ? this.dice[1] : this.dice[0]);
        if (this.makmove(i) !== 0) {
          if (this.d0 || m === 4) break;
          this.swap();
          this.movback(i);
          if (i > iold) iold = i;
          for (let k = 0; k < 4; k++) this.p[k] = bar;
          i = 0;
        } else {
          i++;
        }
        continue;
      }
      this.p[i]! += cturn;
      if (this.p[i] === home) {
        if (i > iold) iold = i;
        if (m === 2 && i) {
          this.movback(i);
          this.p[i] = bar;
          i--;
          if (this.p[i] !== bar) continue;
          else if (this.d0) break;
          this.swap();
          continue;
        }
        if (this.d0 || m === 4) break;
        this.swap();
        this.movback(i);
        for (let k = 0; k < 4; k++) this.p[k] = bar;
        i = 0;
        continue;
      }
      this.g[i] = this.p[i]! + cturn * (i === 1 || m === 4 ? this.dice[1] : this.dice[0]);
      if (this.g[i]! * cturn > home) {
        if (this.offMen[this.me] >= 0) this.g[i] = home;
        else continue;
      }
      if (this.board[this.p[i]!]! * cturn > 0 && this.makmove(i) === 0) i++;
    }
    this.movback(i);
    return iold > i ? iold : i;
  }

  /** `trymove`: every way to play `mvlim` dice, each result sent to the sorted queue. */
  trymove(mvnum: number, swapped: number): void {
    const { cturn, home, bar } = this;
    if (mvnum === this.mvlim) {
      this.binsert(this.bsave());
      return;
    }
    if (this.d0 === swapped) this.swap();
    const rval = this.dice[mvnum !== 0 ? 1 : 0];
    for (let pos = bar; pos !== home; pos += cturn) {
      if (this.d0 === swapped) this.swap();
      if (this.board[bar] !== 0 && pos !== bar) break;
      if (this.board[pos]! * cturn <= 0) continue;
      this.p[mvnum] = pos;
      this.g[mvnum] = pos + rval * cturn;
      if (this.g[mvnum]! * cturn >= home) {
        if (this.offMen[this.me] < 0) break;
        this.g[mvnum] = home;
      }
      if (this.makmove(mvnum)) continue;
      this.trymove(mvnum + 1, 2);
      this.backone(mvnum);
    }
    if (!swapped && this.dice[0] !== this.dice[1]) this.trymove(0, 1);
  }

  bsave(): Candidate {
    return {
      board: this.board.slice(),
      inMen: [this.inMen[0], this.inMen[1]],
      offMen: [this.offMen[0], this.offMen[1]],
      starts: this.p.slice(0, this.mvlim),
      finishes: this.g.slice(0, this.mvlim),
    };
  }

  bcomp(a: Candidate, b: Candidate): number {
    for (let i = 0; i < 26; i++) {
      const result = this.cturn * (a.board[i]! - b.board[i]!);
      if (result) return result;
    }
    return 0;
  }

  /** Keeps the queue sorted by board; a duplicate board keeps the lower move sequence. */
  binsert(candidate: Candidate): void {
    for (let index = 0; index < this.queue.length; index++) {
      const incumbent = this.queue[index]!;
      const result = this.bcomp(candidate, incumbent);
      if (result < 0) {
        this.queue.splice(index, 0, candidate);
        return;
      }
      if (result === 0) {
        this.mvcheck(incumbent, candidate);
        return;
      }
    }
    this.queue.push(candidate);
  }

  mvcheck(incumbent: Candidate, candidate: Candidate): void {
    let i = 0;
    for (; i < this.mvlim; i++) {
      const result = this.cturn * (candidate.starts[i]! - incumbent.starts[i]!);
      if (result > 0) return;
      if (result < 0) break;
    }
    if (i === this.mvlim) return;
    incumbent.starts = candidate.starts.slice();
    incumbent.finishes = candidate.finishes.slice();
  }

  boardcopy(s: Candidate): void {
    this.board.set(s.board);
    this.inMen = [s.inMen[0], s.inMen[1]];
    this.offMen = [s.offMen[0], s.offMen[1]];
    for (let i = 0; i < this.mvlim; i++) {
      this.p[i] = s.starts[i]!;
      this.g[i] = s.finishes[i]!;
    }
  }

  pickmove(): void {
    const now = this.bsave();
    while (this.queue.length > 0) {
      this.boardcopy(this.queue.shift()!);
      this.movcmp();
    }
    this.boardcopy(now);
  }

  movcmp(): void {
    const { cturn, bar, home, board } = this;
    this.odds(0, 0, 0);
    if (!this.race) {
      this.ch = this.op = this.pt = 0;
      for (let i = 1; i < 25; i++) {
        if (board[i] === cturn) this.ch = this.canhit(i, 1);
        // The original adds every point here, not just the open ones (kept as it is).
        this.op += Math.abs(bar - i);
      }
      for (let i = bar + cturn; i !== home; i += cturn) {
        if (board[i]! * cturn > 1) this.pt += Math.abs(bar - i);
      }
      this.frc = this.freemen(bar) + this.trapped(bar, cturn);
      this.frp = this.freemen(home) + this.trapped(home, -cturn);
    }
    let em = bar;
    for (; em !== home; em += cturn) if (board[em]! * cturn > 0) break;
    this.em = Math.abs(home - em);
    if ((this.cp[0] === 0 && this.cg[0] === 0) || this.movegood()) {
      for (let i = 0; i < this.mvlim; i++) {
        this.cp[i] = this.p[i]!;
        this.cg[i] = this.g[i]!;
      }
      if (!this.race) {
        this.chance = this.ch;
        this.openmen = this.op;
        this.points = this.pt;
        this.endman = this.em;
        this.barmen = Math.abs(board[home]!);
        this.oldfrc = this.frc;
        this.oldfrp = this.frp;
      }
      this.menin = this.inMen[this.me];
      this.menoff = this.offMen[this.me];
    }
  }

  movegood(): boolean {
    const off = this.offMen[this.me];
    const inner = this.inMen[this.me];
    if (off === 15) return true;
    if (this.menoff === 15) return false;
    if (this.race) {
      if (off - this.menoff) return off > this.menoff;
      if (this.endman - this.em) return this.endman > this.em;
      if (this.menin === 15) return false;
      if (inner === 15) return true;
      if (inner - this.menin) return inner > this.menin;
      return this.rnum(2) !== 0;
    }
    let n = this.barmen - Math.abs(this.board[this.home]!);
    if (Math.abs(this.chance - this.ch) + 25 * n > this.rnum(150)) {
      return n ? n < 0 : this.ch < this.chance;
    }
    if (off - this.menoff) return off > this.menoff;
    if (Math.abs(this.openmen - this.op) > 7 + this.rnum(12)) return this.openmen > this.op;
    if (n) return n < 0;
    if (Math.abs(this.endman - this.em) > this.rnum(2)) return this.endman > this.em;
    if (Math.abs(this.frc - this.oldfrc) > this.rnum(2)) return this.frc < this.oldfrc;
    n = this.pt - this.points;
    if (Math.abs(n) > this.rnum(4)) return n > 0;
    if (inner - this.menin) return inner > this.menin;
    if (Math.abs(this.frp - this.oldfrp) > this.rnum(2)) return this.frp > this.oldfrp;
    return this.rnum(2) !== 0;
  }

  odds(r1: number, r2: number, val: number): void {
    if (r1 === 0) {
      this.table.fill(0);
      return;
    }
    r1--;
    if (r2-- === 0) {
      for (let i = 0; i < 6; i++) {
        this.table[i * 6 + r1]! += val;
        this.table[r1 * 6 + i]! += val;
      }
    } else {
      this.table[r2 * 6 + r1]! += val;
      this.table[r1 * 6 + r2]! += val;
    }
  }

  count(): number {
    let total = 0;
    for (const cell of this.table) total += cell;
    return total;
  }

  canhit(i: number, c: number): number {
    const board = this.board;
    if (c === 0) this.odds(0, 0, 0);
    const a = board[i]! > 0 ? -1 : 1;
    const b = board[i]! > 0 ? 25 : 0;
    const place = Math.abs(25 - b - i);
    const menstuck = Math.abs(board[b]!);
    for (let j = b; j !== i; j += a) {
      if (board[j]! * a > 0) {
        const diff = Math.abs(j - i);
        const addon = place + (board[j]! * a > 2 || j === b ? 5 : 0);
        // The original also meant to count shots that need both dice, but its test asks for
        // j == b and j != b at once, so that branch never runs; we keep it out the same way.
        if ((j === b || menstuck < 2) && diff < 7) this.odds(diff, 0, addon);
      }
      if (j === b && menstuck > 1) break;
    }
    return this.count();
  }

  freemen(b: number): number {
    const board = this.board;
    this.odds(0, 0, 0);
    if (board[b] === 0) return 0;
    const inc = b === 0 ? 1 : -1;
    const lim = b === 0 ? 7 : 18;
    for (let i = b + inc; i !== lim; i += inc) {
      if (board[i]! * inc < -1) this.odds(Math.abs(b - i), 0, Math.abs(board[b]!));
    }
    if (Math.abs(board[b]!) === 1) return Math.trunc((36 - this.count()) / 5);
    return Math.trunc(this.count() / 5);
  }

  trapped(n: number, inc: number): number {
    const board = this.board;
    let ct = 0;
    const l = n + 7 * inc;
    for (let i = n + inc; i !== l; i += inc) {
      this.odds(0, 0, 0);
      const c = Math.abs(i - l);
      if (board[i]! * inc > 0) {
        for (let j = c; j < 13; j++) {
          if (board[i + inc * j]! * inc < -1) {
            if (j < 7) this.odds(j, 0, 1);
            for (let k = 1; k < 7 && k < j; k++) if (j - k < 7) this.odds(k, j - k, 1);
          }
        }
        ct += Math.abs(board[i]!) * (36 - this.count());
      }
    }
    return Math.trunc(ct / 5);
  }

  evalPips(): number {
    let j = 0;
    for (let i = 0; i < 26; i++) {
      const men = this.board[i]!;
      j += men >= 0 ? i * men : (25 - i) * men;
    }
    j += 25 * (this.offMen[1] >= 0 ? this.offMen[1] : this.offMen[1] + 15);
    j -= 25 * (this.offMen[0] >= 0 ? this.offMen[0] : this.offMen[0] + 15);
    return j;
  }

  /** `dblgood`: would the side to move double here? (It also refuses a double it would make.) */
  dblgood(): boolean {
    let n = this.evalPips() * this.cturn;
    let offc = this.offMen[this.me];
    let offo = this.offMen[this.opp];
    if (offc > -15 || offo > -15) {
      if (offc < 0 && offo < 0) {
        offc += 15;
        offo += 15;
        n += Math.trunc(((offc - offo) * 7) / 2);
      } else if (offc < 0) {
        offc += 15;
        n -= Math.trunc((offo * 7) / 2);
      } else if (offo < 0) {
        offo += 15;
        n += Math.trunc((offc * 7) / 2);
      }
      if (offc < 8 && offo > 8) n -= 7;
      if (offc < 10 && offo > 10) n -= 7;
      if (offc < 12 && offo > 12) n -= 7;
      if (offo < 8 && offc > 8) n += 7;
      if (offo < 10 && offc > 10) n += 7;
      if (offo < 12 && offc > 12) n += 7;
      n += Math.trunc(((offc - offo) * 7) / 2);
    }
    n -= this.freemen(this.bar);
    n += this.freemen(this.home);
    n += this.trapped(this.home, -this.cturn);
    n -= this.trapped(this.bar, this.cturn);
    return n > 10 + this.rnum(7);
  }

  /** The heart of `move()`: count the dice, try every play, keep the one the tests prefer. */
  choose(): { starts: number[]; finishes: number[] } {
    this.race = this.isRaceNow();
    this.mvlim = this.movallow();
    if (this.mvlim === 0) return { starts: [], finishes: [] };
    for (let i = 0; i < 4; i++) this.cp[i] = this.cg[i] = 0;
    this.queue = [];
    this.trymove(0, 0);
    this.pickmove();
    if (this.d0) this.swap();
    return { starts: this.cp.slice(0, this.mvlim), finishes: this.cg.slice(0, this.mvlim) };
  }

  /** move.c's race test: red's rearmost man already past white's last one. */
  isRaceNow(): boolean {
    let l = 0;
    for (let i = 0; i < 26; i++) if (this.board[i]! < 0) l = i;
    let i = 0;
    for (; i < l; i++) if (this.board[i]! > 0) break;
    return i === l;
  }
}

/** The original's view of a position, for tests and the capture harness. */
export interface OriginalSnapshot {
  readonly board: readonly number[];
  readonly inMen: readonly [number, number];
  readonly offMen: readonly [number, number];
}

/** Converts our position into the original's arrays: side 0 is white, side 1 red. */
export function toOriginal(position: Position): OriginalSnapshot {
  const board = new Array<number>(26).fill(0);
  const [white, red] = position.sides;
  for (let point = 1; point <= 24; point++) {
    board[point] = board[point]! - white[point]!;
    board[mirror(point)] = board[mirror(point)]! + red[point]!;
  }
  board[25] = 0 - white[BAR]!; // 0 − n rather than −n, so an empty bar reads 0, not −0
  board[0] = red[BAR]!;
  const homeCount = (points: Uint8Array) => {
    let count = 0;
    for (let point = 1; point <= 6; point++) count += points[point]!;
    return count;
  };
  const offCounter = (points: Uint8Array) =>
    homeCount(points) + points[OFF]! === 15 ? points[OFF]! : points[OFF]! - 15;
  return {
    board,
    inMen: [homeCount(white), homeCount(red)],
    offMen: [offCounter(white), offCounter(red)],
  };
}

function loadMachine(machine: Machine, snapshot: OriginalSnapshot, cturn: 1 | -1): void {
  machine.board.set(snapshot.board);
  machine.inMen = [snapshot.inMen[0], snapshot.inMen[1]];
  machine.offMen = [snapshot.offMen[0], snapshot.offMen[1]];
  machine.setTurn(cturn);
}

/** The original's choice, in its own numbers: start and finish of each move, in order. */
export function originalChoice(
  snapshot: OriginalSnapshot,
  cturn: 1 | -1,
  dice: Dice,
  rnum: Rnum,
  memory: OriginalMemory = FRESH_MEMORY,
): { starts: number[]; finishes: number[]; memory: OriginalMemory } {
  const machine = new Machine(rnum);
  loadMachine(machine, snapshot, cturn);
  machine.endman = memory.endman;
  machine.dice = [dice[0], dice[1]];
  machine.d0 = 0;
  const choice = machine.choose();
  return { ...choice, memory: { endman: machine.endman } };
}

export function originalWouldDouble(
  snapshot: OriginalSnapshot,
  cturn: 1 | -1,
  rnum: Rnum,
): boolean {
  const machine = new Machine(rnum);
  loadMachine(machine, snapshot, cturn);
  return machine.dblgood();
}

function cturnFor(side: Side): 1 | -1 {
  return side === 0 ? -1 : 1;
}

/** Turns an original board number into the side's own point number. */
function ownPoint(side: Side, absolute: number): number {
  return side === 0 ? absolute : 25 - absolute;
}

/** The Gamekeeper's move for our engine, as steps on our board. */
export function gamekeeperSteps(
  position: Position,
  side: Side,
  dice: Dice,
  rnum: Rnum,
  memory: OriginalMemory = FRESH_MEMORY,
): { steps: Step[]; memory: OriginalMemory } {
  const choice = originalChoice(toOriginal(position), cturnFor(side), dice, rnum, memory);
  const steps: Step[] = [];
  let current = position;
  const diceLeft = dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [dice[0], dice[1]];
  for (let i = 0; i < choice.starts.length; i++) {
    const from = ownPoint(side, choice.starts[i]!);
    const to = ownPoint(side, choice.finishes[i]!);
    const distance = from - to;
    const exact = diceLeft.indexOf(distance);
    const dieIndex =
      exact >= 0
        ? exact
        : diceLeft.indexOf(Math.min(...diceLeft.filter((die) => die > distance && to === OFF)));
    const step = dieIndex >= 0 ? stepFor(current, side, from, diceLeft[dieIndex]!) : null;
    if (!step) throw new Error(`The 1980 player chose a move our board refuses: ${from}-${to}`);
    steps.push(step);
    current = applyStep(current, side, step);
    diceLeft.splice(dieIndex, 1);
  }
  return { steps, memory: choice.memory };
}

/** The Gamekeeper doubles when the original would; it takes when the original would not double. */
export function gamekeeperDoubles(position: Position, side: Side, rnum: Rnum): boolean {
  return originalWouldDouble(toOriginal(position), cturnFor(side), rnum);
}

export function gamekeeperTakes(position: Position, doubler: Side, rnum: Rnum): boolean {
  return !originalWouldDouble(toOriginal(position), cturnFor(doubler), rnum);
}
