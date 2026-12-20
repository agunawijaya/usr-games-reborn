// A 24 x 80 character screen with the handful of curses calls robots uses
// (move, addch, mvaddch, addstr, printw-by-string, clrtoeol, erase, winch).
//
// The engine "paints" into it at exactly the points the C does, so:
//  - the classic view is the original screen, character for character
//    (verified against the oracle, tests/fidelity.test.mjs, against the golden-tested reference);
//  - the auto-bot, which reads the screen with winch() (auto.c:153-159),
//    sees what the original sees — border corners included.
// Pure data, no DOM.

import { Y_SIZE, X_SIZE } from './constants.js';

export function makeScreen() {
  return { buf: new Uint8Array(Y_SIZE * X_SIZE).fill(32), y: 0, x: 0, standout: null };
}

export const cloneScreen = (s) => ({ buf: s.buf.slice(), y: s.y, x: s.x, standout: s.standout ? { ...s.standout } : null });

export function move(s, y, x) {
  if (y < 0 || y >= Y_SIZE || x < 0 || x >= X_SIZE) return false; // curses ERR: cursor stays
  s.y = y; s.x = x;
  return true;
}

export function addch(s, c) {
  s.buf[s.y * X_SIZE + s.x] = c;
  if (++s.x >= X_SIZE) { s.x = 0; if (s.y < Y_SIZE - 1) s.y++; }
}

export function mvaddch(s, y, x, c) { if (move(s, y, x)) addch(s, c); }

export function addstr(s, str) { for (let i = 0; i < str.length; i++) addch(s, str.charCodeAt(i)); }

export function clrtoeol(s) { s.buf.fill(32, s.y * X_SIZE + s.x, (s.y + 1) * X_SIZE); }

export function erase(s) { s.buf.fill(32); s.y = 0; s.x = 0; s.standout = null; }

export const winch = (s) => s.buf[s.y * X_SIZE + s.x];
export const charAt = (s, y, x) => s.buf[y * X_SIZE + x];

export function rows(s) {
  const out = [];
  for (let y = 0; y < Y_SIZE; y++) out.push(String.fromCharCode(...s.buf.subarray(y * X_SIZE, (y + 1) * X_SIZE)));
  return out;
}
