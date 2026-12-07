// robots — the engine, ported from the owner's earlier Pied Type port
// (E:\Projects\BSDGames\bsdgames\robots\ports\procedural-web\src\engine\game.js),
// itself a function-by-function port of the original control flow:
//   main.c:168-189      game loop (make_level / play_level / Level++ / epitaph)
//   init_field.c:51-131 border, legend, "Teleport!" slot
//   make_level.c:47-94  level setup, robot and player placement
//   play_level.c:47-118 turn loop, advance + wait bonuses
//   move.c:49-319       get_move, must_telep, do_move, eaten, reset_count
//   move_robs.c:47-154  move_robots, add_score, sign
//   rnd_pos.c:49-70     rejection-sampled empty cell, rand() % range
//   query.c:47-64       "Really quit?"
// Upstream: https://github.com/vattam/BSDGames/tree/master/robots
//   Copyright (c) 1980, 1993 The Regents of the University of California.
//   Original author Ken Arnold; auto-bot by Christos Zoulas. BSD licence.
//
// This port drops two things the source port carries that this build does
// not need yet (both noted in NOTES.md and left for a later prompt-16 stage):
//   - the classic curses screen — the source always guarded every screen
//     write with `if (s.scr)`, so removing the screen is just deleting
//     those guarded blocks; the rules underneath are untouched.
//   - the `-A` auto-bot (auto.js).
//
// The engine is pure JavaScript with no DOM or WebGL. It is driven one turn
// at a time: advance(state, nextKey) runs one pass of play_level's while
// loop and returns what happened as events, so a renderer can animate each
// turn.

import {
  Y_FIELDSIZE,
  X_FIELDSIZE,
  MAXROBOTS,
  ROB_SCORE,
  S_BONUS,
  ESC,
  EPITAPH,
} from './constants.js';
import { seedRng, rnd, cloneRng } from './rng.js';

const X = X_FIELDSIZE;

export const sign = (n) => (n < 0 ? -1 : n > 0 ? 1 : 0); // move_robs.c:145-153

export const AI_MODES = ['classic', 'coordinated', 'hunter'];

// The engine's own default is the original C's: `w` never stops on its
// own (safeWait: false). The safe `w` the player actually sees is a page
// decision, not an engine one — the harness passes `safeWait: true`
// explicitly when it starts a game, exactly as the reference port's
// main.js does (`{ safeWait: true, ...opts }`), so the engine stays a
// faithful match for anything that constructs a game without that
// override (tests, the fidelity suite against the reference engine).

export const DEFAULT_OPTS = Object.freeze({
  seed: 1,
  startLevel: 1,
  autoTeleport: false,
  realTime: false,
  ai: 'classic',
  safeWait: false,
});
const BLOCKED = 0;
const RET = 1;
const QUIT = 2;
const isDigit = (c) => c >= 48 && c <= 57;
const lower = (c) => (c >= 65 && c <= 90 ? c + 32 : c);
// ---------------------------------------------------------------- state

export function newGame(opts = {}) {
  const o = { ...DEFAULT_OPTS, ...opts };
  if (!AI_MODES.includes(o.ai)) throw new Error(`unknown AI mode ${o.ai}`);
  const s = {
    opts: o,
    rng: seedRng(o.seed),
    level: o.startLevel,
    score: 0,
    numRobots: 0,
    numScrap: 0,
    field: new Int8Array(Y_FIELDSIZE * X),
    heap: new Uint8Array(Y_FIELDSIZE * X),
    robots: Array.from({ length: MAXROBOTS }, () => ({ y: 0, x: 0 })),
    scrap: Array.from({ length: MAXROBOTS }, () => ({ y: 0, x: 0 })),
    my: { y: 0, x: 0 },
    dead: false,
    waiting: false,
    waitBonus: 0,
    wasBonus: false,
    running: false,
    runCh: 0,
    count: 0,
    cntMove: 0,
    gm: 'top',
    phase: 'play',
    elite: -1,
    stalled: false,
    runsBlocked: 0,
    awaitingKey: false,
    turn: 0,
    levelTurn: 0,
    log: [],
    ev: null,
  };
  makeLevel(s);
  return s;
}

function emit(s, e) {
  s.ev?.push(e);
}
const at = (y, x) => y * X + x;
// make_level.c:47-94

function makeLevel(s) {
  resetCount(s);
  s.waiting = false;
  s.waitBonus = 0;
  for (const r of s.robots) r.y = -1;
  s.my.y = -1;
  s.field.fill(0);
  s.heap.fill(0);
  let i = Math.min(s.level * 10, MAXROBOTS);
  s.numRobots = i;
  for (const c of s.scrap) {
    c.y = 0;
    c.x = 0;
  }
  s.numScrap = 0;
  while (i-- > 0) {
    const p = rndPos(s);
    s.robots[i].y = p.y;
    s.robots[i].x = p.x;
    s.field[at(p.y, p.x)]++;
  }
  const p = rndPos(s);
  s.my.y = p.y;
  s.my.x = p.x;
  s.levelTurn = 0;
  s.stalled = false;
  // Hunter-killer: the robot farthest from you is the elite (port ADR 004).
  s.elite = -1;
  if (s.opts.ai === 'hunter') {
    let best = -1;
    for (let k = 0; k < MAXROBOTS; k++) {
      const r = s.robots[k];
      if (r.y < 0) continue;
      const d = Math.max(Math.abs(r.y - s.my.y), Math.abs(r.x - s.my.x));
      if (d > best) {
        best = d;
        s.elite = k;
      }
    }
  }
  emit(s, { t: 'level', level: s.level, robots: liveRobots(s), my: { ...s.my }, elite: s.elite });
}
// rnd_pos.c:49-62 — uniform over empty cells by rejection sampling

function rndPos(s) {
  let y, x;
  do {
    y = rnd(s.rng, Y_FIELDSIZE - 1) + 1;
    x = rnd(s.rng, X_FIELDSIZE - 1) + 1;
  } while (s.field[at(y, x)] !== 0);
  return { y, x };
}
// move.c:302-309

function resetCount(s) {
  s.count = 0;
  s.running = false;
}
// move_robs.c:131-138

function addScore(s, n) {
  s.score = (s.score + n) >>> 0;
}
// ------------------------------------------------------------- the turn
/**
 * One pass of play_level's while loop (play_level.c:72-90), then — if the
 * level ended — the bonus block (92-117) and main.c's Level++ / next level /
 * epitaph. `nextKey()` returns the next input byte or null when none is ready.
 */

export function advance(s, nextKey) {
  s.ev = [];
  if (s.phase !== 'play') return { status: s.phase, events: s.ev };
  const r = getMove(s, nextKey);
  if (r === BLOCKED) {
    s.awaitingKey = true;
    return { status: 'blocked', events: s.ev };
  }
  s.awaitingKey = false;
  if (r === QUIT) {
    s.phase = 'quit';
    emit(s, { t: 'quit', score: s.score, level: s.level });
    return { status: 'quit', events: s.ev };
  }
  if (s.field[at(s.my.y, s.my.x)] !== 0) s.dead = true; // play_level.c:79-80
  if (!s.dead) moveRobots(s);
  s.turn++;
  s.levelTurn++;
  if (s.wasBonus) s.wasBonus = false;
  if (s.dead || s.numRobots <= 0) finishLevel(s);
  return { status: s.phase === 'play' ? 'turn' : s.phase, events: s.ev };
}
/**
 * `-r` real time: SIGALRM fired while get_move was blocked for a key
 * (move_robs.c:53-54, 109-113). Robots move without you; if that ends the
 * level, longjmp(End_move) abandons get_move and play_level wraps up.
 */

export function tick(s) {
  s.ev = [];
  if (s.phase !== 'play' || !s.opts.realTime || !s.awaitingKey)
    return { status: s.phase, events: s.ev, ignored: true };
  s.log.push(1);
  moveRobots(s);
  s.turn++;
  s.levelTurn++;
  emit(s, { t: 'tick' });
  if (s.dead || s.numRobots <= 0) {
    s.gm = 'top';
    s.awaitingKey = false;
    finishLevel(s);
  }
  return { status: s.phase, events: s.ev };
}

function finishLevel(s) {
  if (!s.dead) {
    s.wasBonus = false;
    if (s.level === s.opts.startLevel && s.opts.startLevel > 1) {
      addScore(s, S_BONUS);
      s.wasBonus = true;
      emit(s, { t: 'bonus', kind: 'advance', amount: S_BONUS });
    }
    if (s.waitBonus !== 0) {
      addScore(s, s.waitBonus);
      s.wasBonus = true;
      emit(s, { t: 'bonus', kind: 'wait', amount: s.waitBonus });
    }
    emit(s, { t: 'levelClear', level: s.level, score: s.score });
  }
  s.level++; // main.c:171 — runs even after a death, so Level is one ahead then
  if (!s.dead) {
    makeLevel(s);
  } else {
    s.phase = 'over';
    emit(s, { t: 'gameOver', level: s.level - 1, score: s.score, at: { ...s.my } });
  }
}
// ------------------------------------------------------------- get_move

function readKey(s, nextKey) {
  const k = nextKey();
  if (k == null) return null;
  s.log.push(k);
  return k;
}
/**
 * move.c:49-203. The for(;;) loop is resumable: `s.gm` records whether the
 * original would be at the loop top, blocked in getchar, reading the digits
 * of a count, or waiting for the answer to "Really quit?".
 */

function getMove(s, nextKey) {
  if (s.waiting) {
    const stop = (s.opts.safeWait && eaten(s, s.my.y, s.my.x)) || s.stalled;
    if (!stop) return RET; // move.c:57-58
    s.waiting = false;
    emit(s, { t: 'waitStop' });
  }
  if (s.running && s.stalled) s.running = false;
  const runs = s.runsBlocked;
  for (;;) {
    let c = -1;
    if (s.gm === 'top') {
      if (s.opts.autoTeleport && mustTelep(s)) {
        teleport(s, true);
        return ret(s);
      }
      if (s.running) c = s.runCh;
      else if (s.count !== 0) {
        // Port fix (port ADR 007): a blocked run clears Running but not the
        // count, so the original re-reads Cnt_move and loops forever
        // (confirmed by the oracle, scenario count-run-hang). Only here,
        // where the C would hang, the port drops the count instead.
        if (s.runsBlocked !== runs) {
          s.count = 0;
          s.gm = 'over';
          emit(s, { t: 'countDropped' });
        } else c = s.cntMove;
      } else s.gm = 'over';
    }
    if (s.gm === 'over') {
      c = readKey(s, nextKey) ?? -1;
      if (c === -1) return BLOCKED;
      if (isDigit(c)) {
        s.count = c - 48;
        s.gm = 'digits';
      } else s.gm = 'top';
    }
    if (s.gm === 'digits') {
      for (;;) {
        const k = readKey(s, nextKey);
        if (k == null) return BLOCKED;
        c = k;
        if (!isDigit(c)) break;
        s.count = (s.count * 10 + (c - 48)) | 0;
      }
      if (c === ESC) {
        s.gm = 'over';
        continue;
      }
      s.cntMove = c;
      s.gm = 'top';
    }
    if (s.gm === 'query') {
      const k = readKey(s, nextKey);
      if (k == null) return BLOCKED;
      c = k;
      s.gm = 'top';
      emit(s, { t: 'prompt', text: null });
      if (c === 121 || c === 89) return QUIT; // 'y' / 'Y'
      continue;
    }
    switch (c) {
      case 32:
      case 46: // ' ' '.'
        if (doMove(s, 0, 0)) return ret(s);
        break;
      case 121:
        if (doMove(s, -1, -1)) return ret(s);
        break; // y
      case 107:
        if (doMove(s, -1, 0)) return ret(s);
        break; // k
      case 117:
        if (doMove(s, -1, 1)) return ret(s);
        break; // u
      case 104:
        if (doMove(s, 0, -1)) return ret(s);
        break; // h
      case 108:
        if (doMove(s, 0, 1)) return ret(s);
        break; // l
      case 98:
        if (doMove(s, 1, -1)) return ret(s);
        break; // b
      case 106:
        if (doMove(s, 1, 0)) return ret(s);
        break; // j
      case 110:
        if (doMove(s, 1, 1)) return ret(s);
        break; // n
      case 89:
      case 85:
      case 72:
      case 74:
      case 75:
      case 76:
      case 66:
      case 78:
      case 62: // YUHJKLBN >
        s.running = true;
        s.runCh = c === 62 ? 32 : lower(c);
        emit(s, { t: 'run', ch: String.fromCharCode(s.runCh) });
        break;
      case 113:
      case 81: // q Q -> query("Really quit?")
        emit(s, { t: 'prompt', text: 'Really quit?' });
        s.gm = 'query';
        break;
      case 119:
      case 87: // w W
        // Safe wait (port ADR 005): a robot already next to you would land
        // on you in the first waiting turn, so the wait is refused like '.'.
        if (s.opts.safeWait && eaten(s, s.my.y, s.my.x)) {
          emit(s, { t: 'beep', why: 'unsafeWait' });
          resetCount(s);
          break;
        }
        s.waiting = true;
        emit(s, { t: 'wait' });
        return ret(s);
      case 116:
      case 84: // t T
        teleport(s, false);
        return ret(s);
      default:
        emit(s, { t: 'beep', why: 'key', c });
        resetCount(s);
        break;
    }
  }
}
// move.c:199-202

function ret(s) {
  if (s.count > 0) --s.count;
  return RET;
}
// move.c:172-186 (the teleport: label)

function teleport(s, auto) {
  s.running = false;
  const from = { ...s.my };
  const p = rndPos(s);
  s.my.y = p.y;
  s.my.x = p.x;
  emit(s, { t: 'teleport', from, to: { ...s.my }, auto });
}
/** move.c:210-236 — is every square I could stand on next turn fatal? */

export function mustTelep(s) {
  for (let y = -1; y <= 1; y++) {
    const ny = s.my.y + y;
    if (ny <= 0 || ny >= Y_FIELDSIZE) continue;
    for (let x = -1; x <= 1; x++) {
      const nx = s.my.x + x;
      if (nx <= 0 || nx >= X_FIELDSIZE) continue;
      if (s.field[at(ny, nx)] > 0) continue;
      if (!eaten(s, ny, nx)) return false;
    }
  }
  return true;
}
// move.c:242-273

function doMove(s, dy, dx) {
  const ny = s.my.y + dy,
    nx = s.my.x + dx;
  if (
    ny <= 0 ||
    ny >= Y_FIELDSIZE ||
    nx <= 0 ||
    nx >= X_FIELDSIZE ||
    s.field[at(ny, nx)] > 0 ||
    eaten(s, ny, nx)
  ) {
    if (s.running) {
      s.running = false;
      s.runsBlocked++;
      emit(s, { t: 'runStop' });
    } else {
      emit(s, { t: 'beep', why: 'unsafe', dy, dx });
      resetCount(s);
    }
    return false;
  }
  if (dy === 0 && dx === 0) {
    emit(s, { t: 'stay', at: { ...s.my } });
    return true;
  }
  const from = { ...s.my };
  s.my.y = ny;
  s.my.x = nx;
  emit(s, { t: 'move', from, to: { ...s.my } });
  return true;
}
/**
 * move.c:279-296 — would a robot reach this square next turn?
 * Field == 1 is a live robot; scrap heaps always count 2 or more.
 */

export function eaten(s, y, x) {
  for (let yy = y - 1; yy <= y + 1; yy++) {
    if (yy <= 0 || yy >= Y_FIELDSIZE) continue;
    for (let xx = x - 1; xx <= x + 1; xx++) {
      if (xx <= 0 || xx >= X_FIELDSIZE) continue;
      if (s.field[at(yy, xx)] === 1) return true;
    }
  }
  if (s.elite >= 0) {
    const e = s.robots[s.elite];
    if (e.y >= 0 && eliteReaches(s, e.y, e.x, y, x)) return true;
  }
  return false;
}
/** Hunter-killer: the elite takes two greedy steps; it stops early on you or on scrap (port ADR 004). */

function eliteReaches(s, ey, ex, y, x) {
  const y1 = ey + sign(y - ey),
    x1 = ex + sign(x - ex);
  if (y1 === y && x1 === x) return true;
  if (s.heap[at(y1, x1)]) return false;
  return y1 + sign(y - y1) === y && x1 + sign(x - x1) === x;
}
// ---------------------------------------------------------- move_robots
/** Coordinated tie-break order for a sidestep (port ADR 004). */
const SIDESTEPS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];
// move_robs.c:47-125

function moveRobots(s) {
  const F = s.field,
    H = s.heap,
    my = s.my;
  const moves = s.ev ? [] : null;
  const ai = s.opts.ai;
  let moved = 0;
  for (let i = 0; i < MAXROBOTS; i++) {
    const rp = s.robots[i];
    if (rp.y < 0) continue;
    F[at(rp.y, rp.x)]--;
    const fy = rp.y,
      fx = rp.x;
    let vy = -1,
      vx = -1;
    if (i === s.elite) {
      const y1 = fy + sign(my.y - fy),
        x1 = fx + sign(my.x - fx);
      if ((y1 === my.y && x1 === my.x) || H[at(y1, x1)]) {
        rp.y = y1;
        rp.x = x1;
      } else {
        vy = y1;
        vx = x1;
        rp.y = y1 + sign(my.y - y1);
        rp.x = x1 + sign(my.x - x1);
      }
    } else {
      rp.y += sign(my.y - rp.y); // move_robs.c:66-67 — the entire AI
      rp.x += sign(my.x - rp.x);
      if (ai === 'coordinated' && H[at(rp.y, rp.x)]) {
        // Sidestep wreckage only when the detour still gets strictly closer.
        const d0 = Math.max(Math.abs(my.y - fy), Math.abs(my.x - fx));
        let bd = d0,
          be = Infinity,
          by = -1,
          bx = -1;
        for (const [dy, dx] of SIDESTEPS) {
          const ny = fy + dy,
            nx = fx + dx;
          if (ny <= 0 || ny >= Y_FIELDSIZE || nx <= 0 || nx >= X_FIELDSIZE || H[at(ny, nx)])
            continue;
          const d = Math.max(Math.abs(my.y - ny), Math.abs(my.x - nx));
          const e = (my.y - ny) ** 2 + (my.x - nx) ** 2;
          if (d < bd || (d === bd && d < d0 && e < be)) {
            bd = d;
            be = e;
            by = ny;
            bx = nx;
          }
        }
        if (by >= 0) {
          rp.y = by;
          rp.x = bx;
        }
      }
    }
    if (rp.y <= 0) rp.y = 0;
    else if (rp.y >= Y_FIELDSIZE) rp.y = Y_FIELDSIZE - 1; // 68-75
    if (rp.x <= 0) rp.x = 0;
    else if (rp.x >= X_FIELDSIZE) rp.x = X_FIELDSIZE - 1;
    if (rp.y !== fy || rp.x !== fx) moved++;
    F[at(rp.y, rp.x)]++;
    moves?.push({
      i,
      from: { y: fy, x: fx },
      to: { y: rp.y, x: rp.x },
      via: vy >= 0 ? { y: vy, x: vx } : null,
      fate: null,
      elite: i === s.elite,
    });
  }
  const crashes = new Map();
  const killers = [];
  let killed = 0;
  const bonusBefore = s.waitBonus;
  for (let i = 0; i < MAXROBOTS; i++) {
    const rp = s.robots[i];
    if (rp.y < 0) continue;
    if (rp.y === my.y && rp.x === my.x) {
      s.dead = true; // move_robs.c:86-87
      killers.push(i);
    } else if (F[at(rp.y, rp.x)] > 1) {
      const sc = s.scrap[s.numScrap++];
      sc.y = rp.y;
      sc.x = rp.x;
      const key = at(rp.y, rp.x);
      let crash = crashes.get(key);
      if (!crash) {
        crash = { y: rp.y, x: rp.x, members: [], onHeap: H[key] === 1 };
        crashes.set(key, crash);
      }
      crash.members.push(i);
      rp.y = -1;
      s.numRobots--;
      if (s.waiting) s.waitBonus++;
      addScore(s, ROB_SCORE);
      killed++;
    }
  }
  for (const c of crashes.values()) H[at(c.y, c.x)] = 1;
  s.stalled = moved === 0 && killed === 0 && !s.dead;
  if (moves) {
    const fate = new Map();
    for (const c of crashes.values())
      for (const i of c.members) fate.set(i, c.onHeap ? 'scrap' : 'crash');
    for (const i of killers) fate.set(i, 'kill');
    for (const m of moves) m.fate = fate.get(m.i) ?? null;
    emit(s, {
      t: 'robots',
      moves,
      crashes: [...crashes.values()],
      killed,
      dead: s.dead,
      killers,
      waiting: s.waiting,
      waitGain: s.waitBonus - bonusBefore,
      score: s.score,
    });
  }
}
/**
 * Stage a position directly (hero-frame scenes, tests, the replay viewer's
 * samples): replaces the current level's robots, scrap and player, keeping
 * level and score. Robots take slots 0.. in the order given; heaps are
 * [y, x, n] with n >= 2 robots each. Not reachable from the game UI.
 */

export function arrange(s, { my, robots = [], heaps: hs = [], elite = -1 }) {
  s.field.fill(0);
  s.heap.fill(0);
  for (const r of s.robots) r.y = -1;
  for (const c of s.scrap) {
    c.y = 0;
    c.x = 0;
  }
  s.numScrap = 0;
  for (const [y, x, n = 2] of hs) {
    for (let k = 0; k < n; k++) {
      const c = s.scrap[s.numScrap++];
      c.y = y;
      c.x = x;
    }
    s.field[at(y, x)] += n;
    s.heap[at(y, x)] = 1;
  }
  robots.forEach(([y, x], i) => {
    s.robots[i].y = y;
    s.robots[i].x = x;
    s.field[at(y, x)]++;
  });
  s.numRobots = robots.length;
  s.my.y = my[0];
  s.my.x = my[1];
  s.elite = s.opts.ai === 'hunter' ? elite : -1;
  s.waiting = false;
  s.waitBonus = 0;
  s.stalled = false;
  resetCount(s);
  s.gm = 'top';
  return s;
}

export function liveRobots(s) {
  const out = [];
  for (let i = 0; i < MAXROBOTS; i++) {
    const r = s.robots[i];
    if (r.y >= 0) out.push({ i, y: r.y, x: r.x, elite: i === s.elite });
  }
  return out;
}
/** Scrap heaps as cells with how many robots died there. */

export function heaps(s) {
  const m = new Map();
  for (let i = 0; i < s.numScrap; i++) {
    const c = s.scrap[i];
    const k = at(c.y, c.x);
    let h = m.get(k);
    if (!h) {
      h = { y: c.y, x: c.x, n: 0 };
      m.set(k, h);
    }
    h.n++;
  }
  return [...m.values()];
}

export function frameOf(s, events = []) {
  return {
    turn: s.turn,
    level: s.level,
    score: s.score,
    my: { ...s.my },
    robots: liveRobots(s),
    heaps: heaps(s),
    waitBonus: s.waitBonus,
    waiting: s.waiting,
    phase: s.phase,
    elite: s.elite,
    epitaph: s.phase === 'over' ? { y: s.my.y, x: s.my.x } : null,
    events,
  };
}
/** A lightweight copy for look-ahead (hints, preview): no events or log, but the same rules and AI mode. */

export function simClone(s) {
  return {
    opts: s.opts,
    rng: cloneRng(s.rng),
    level: s.level,
    score: s.score,
    numRobots: s.numRobots,
    numScrap: s.numScrap,
    field: s.field.slice(),
    heap: s.heap.slice(),
    robots: s.robots.map((r) => ({ y: r.y, x: r.x })),
    scrap: s.scrap.map((c) => ({ y: c.y, x: c.x })),
    my: { ...s.my },
    dead: s.dead,
    waiting: s.waiting,
    waitBonus: s.waitBonus,
    wasBonus: false,
    running: false,
    runCh: 0,
    count: 0,
    cntMove: 0,
    gm: 'top',
    phase: s.phase,
    elite: s.elite,
    stalled: s.stalled,
    runsBlocked: 0,
    awaitingKey: false,
    turn: s.turn,
    levelTurn: s.levelTurn,
    log: [],
    ev: null,
  };
}
/** Every empty square a robot would reach next turn (the {@link eaten} set) — the danger map. */

export function dangerMap(s) {
  const out = new Uint8Array(Y_FIELDSIZE * X);
  for (let y = 1; y < Y_FIELDSIZE; y++)
    for (let x = 1; x < X_FIELDSIZE; x++)
      if (s.field[at(y, x)] === 0 && eaten(s, y, x)) out[at(y, x)] = 1;
  return out;
}
/** Where every live robot steps next turn if the player ends the turn at (py, px) — the pencil-ghost preview. */

export function predictSteps(s, py, px) {
  const sim = simClone(s);
  sim.my.y = py;
  sim.my.x = px;
  const before = sim.robots.map((r) => ({ y: r.y, x: r.x }));
  sim.ev = [];
  moveRobots(sim);
  const ev = sim.ev.find((e) => e.t === 'robots');
  return { moves: ev ? ev.moves : [], crashes: ev ? ev.crashes : [], dead: sim.dead, before };
}
