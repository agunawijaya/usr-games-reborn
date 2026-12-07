// robots.h:51-75 — constants of the original, by name.
// Upstream: https://github.com/vattam/BSDGames/blob/master/robots/robots.h
//
// Note the field geometry: Field[][] is 23 x 60, but row 0 and column 0 hold
// the border, so the playable cells are rows 1..22 and columns 1..59
// (do_move, move.c:250; rnd_pos, rnd_pos.c:56-57). The right and bottom
// borders sit just outside the array at column 60 and row 23.
export const Y_FIELDSIZE = 23;
export const X_FIELDSIZE = 60;
export const MAXLEVELS = 4;
export const MAXROBOTS = MAXLEVELS * 10; // 40
export const ROB_SCORE = 10;
export const S_BONUS = 60 * ROB_SCORE; // 600
export const ROBOT = 43; // '+'
export const HEAP = 42; // '*'
export const PLAYER = 64; // '@'
export const ESC = 27;
export const EPITAPH = 'AARRrrgghhhh....';

// The playable interior.
export const ROW_MAX = Y_FIELDSIZE - 1; // 22
export const COL_MAX = X_FIELDSIZE - 1; // 59
export const ROWS = ROW_MAX; // 22 (row 0 is the border)
export const COLS = COL_MAX; // 59 (col 0 is the border)

/** A direction key's row/column delta (move.c:119-150). */
export const DIRS = {
  y: [-1, -1],
  k: [-1, 0],
  u: [-1, 1],
  h: [0, -1],
  l: [0, 1],
  b: [1, -1],
  j: [1, 0],
  n: [1, 1],
};
