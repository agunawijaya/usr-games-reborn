// auto.c — Christos Zoulas's auto-bot (-A), ported as written.
// Upstream: https://github.com/vattam/BSDGames/blob/master/robots/auto.c
//
// Faithful quirks, kept on purpose (tests/fidelity.test.mjs plays whole auto-bot games
// against the reference port, which is golden-tested against the C):
//  - find_moves() reads the SCREEN (winch), so the four '+' border corners
//    look like robots: it never steps next to a corner (auto.c:153-159).
//  - closest_robot() scans all 40 slots, dead ones too (y = -1, x kept), and
//    distance() compares absolute coordinates, so a dead robot looks like one
//    standing on row 1 (auto.c:82-87, 186-193).
//  - move_between() computes its slope with integer division (auto.c:303).

import { ROBOT, PLAYER, MAXROBOTS } from './constants.js';
import { charAt } from './screen.js';

const sign = (n) => (n < 0 ? -1 : n > 0 ? 1 : 0);
const abs = Math.abs;

// auto.c:82-87
const distance = (x1, y1, x2, y2) => Math.max(abs(abs(x1) - abs(x2)), abs(abs(y1) - abs(y2)));

// auto.c:92-133
const xinc = (d) => ('bhy'.includes(d) ? -1 : 'lnu'.includes(d) ? 1 : 0);
const yinc = (d) => ('kuy'.includes(d) ? -1 : 'bjn'.includes(d) ? 1 : 0);

// auto.c:138-172
function findMoves(s) {
  let ans = '';
  for (const m of '.hjklyubn') {
    const ty = s.my.y + yinc(m), tx = s.my.x + xinc(m);
    const ch = charAt(s.scr, ty, tx);
    if (ch !== 32 && ch !== PLAYER) continue;
    let bad = false;
    for (let x = tx - 1; x <= tx + 1 && !bad; x++)
      for (let y = ty - 1; y <= ty + 1; y++)
        if (charAt(s.scr, y, x) === ROBOT) { bad = true; break; }
    if (!bad) ans += m;
  }
  return ans || 't';
}

// auto.c:178-196 — dead slots included
function closestRobot(s) {
  let min = null, mindist = 1000000;
  for (let i = 0; i < MAXROBOTS; i++) {
    const r = s.robots[i];
    const d = distance(s.my.x, s.my.y, r.x, r.y);
    if (d < mindist) { min = r; mindist = d; }
  }
  return { rob: min, dist: mindist };
}

// auto.c:202-222 — stops at the first zeroed Scrap slot
function closestHeap(s) {
  let min = null, mindist = 1000000;
  for (let i = 0; i < MAXROBOTS; i++) {
    const h = s.scrap[i];
    if (h.x === 0 && h.y === 0) break;
    const d = distance(s.my.x, s.my.y, h.x, h.y);
    if (d < mindist) { min = h; mindist = d; }
  }
  return { hp: min, dist: mindist };
}

// auto.c:227-252
function moveTowards(s, dx, dy) {
  const ok = findMoves(s);
  let best = ok[0];
  if (best !== 't') {
    let judge = abs(xinc(best) - dx) + abs(yinc(best) - dy);
    for (let i = 1; i < ok.length; i++) {
      const cur = abs(xinc(ok[i]) - dx) + abs(yinc(ok[i]) - dy);
      if (cur < judge) { judge = cur; best = ok[i]; }
    }
  }
  return best;
}

// auto.c:257-266
const moveAway = (s, rob) => moveTowards(s, sign(s.my.x - rob.x), sign(s.my.y - rob.y));

// auto.c:272-324
function moveBetween(s, rob, hp) {
  const my = s.my;
  let dx, dy;
  if (my.x === rob.x) {
    dx = -sign(my.x - hp.x);
    dy = sign(my.y - rob.y);
  } else if (my.y === rob.y) {
    dx = sign(my.x - rob.x);
    dy = -sign(my.y - hp.y);
  } else {
    const slope = Math.trunc((my.y - rob.y) / (my.x - rob.x)); // int / int
    const cons = slope * rob.y;
    // sign() takes an int: the float argument is truncated first
    const line = Math.trunc(slope * hp.x + cons - hp.y);
    if (abs(my.x - rob.x) > abs(my.y - rob.y)) {
      dx = sign(my.x - rob.x);
      dy = sign(line);
    } else {
      dx = sign(line);
      dy = sign(my.y - rob.y);
    }
  }
  return moveTowards(s, dx, dy);
}

// auto.c:329-351
function between(s, rob, hp) {
  const my = s.my;
  if (hp.x > rob.x && my.x < rob.x) return false;
  if (hp.x < rob.x && my.x > rob.x) return false;
  if (hp.y < rob.y && my.y > rob.y) return false;
  if (hp.y > rob.y && my.y < rob.y) return false;
  return true;
}

// auto.c:357-386 — returns the command character code
export function automove(s) {
  const { rob, dist } = closestRobot(s);
  if (dist > 1) return 46; // '.'
  if (!s.numScrap) return moveAway(s, rob).charCodeAt(0);
  const { hp, dist: heapDist } = closestHeap(s);
  const robotHeap = distance(rob.x, rob.y, hp.x, hp.y);
  if (robotHeap <= heapDist && !between(s, rob, hp)) return moveAway(s, rob).charCodeAt(0);
  return moveBetween(s, rob, hp).charCodeAt(0);
}
