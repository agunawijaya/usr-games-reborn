// Every binding in one table, so tests/keymap.test.js can prove there are no
// conflicts and that every command of the original is reachable.
//
// Two layers:
//   game  -> a byte for the engine, exactly what the original reads with
//            getchar() (vi keys, counts, runs, t, w, q, ^L, ESC)
//   ui    -> port affordances; these keys are unused by the original's
//            in-game command set (they would only beep there).
// Arrows, numpad, Home/End/PgUp/PgDn and the mouse are translated to the
// original's vi bytes, so the engine sees nothing new.

export const GAME_COMMANDS = {
  h: 'move left', j: 'move down', k: 'move up', l: 'move right',
  y: 'move up-left', u: 'move up-right', b: 'move down-left', n: 'move down-right',
  '.': 'stay one turn', ' ': 'stay one turn',
  H: 'run left', J: 'run down', K: 'run up', L: 'run right',
  Y: 'run up-left', U: 'run up-right', B: 'run down-left', N: 'run down-right',
  '>': 'stay until a robot is next to you',
  t: 'teleport', T: 'teleport',
  w: 'wait until you or they are all dead', W: 'wait (same as w)',
  q: 'quit (asks first)', Q: 'quit (asks first)',
  '0': 'count digit', '1': 'count digit', '2': 'count digit', '3': 'count digit', '4': 'count digit',
  '5': 'count digit', '6': 'count digit', '7': 'count digit', '8': 'count digit', '9': 'count digit',
};

// Named keys (KeyboardEvent.key) that translate to game bytes.
export const NAMED = {
  ArrowLeft: 'h', ArrowDown: 'j', ArrowUp: 'k', ArrowRight: 'l',
  Home: 'y', PageUp: 'u', End: 'b', PageDown: 'n', Clear: '.',
};

// Numpad by physical code, so NumLock digits move instead of counting.
export const NUMPAD = {
  Numpad7: 'y', Numpad8: 'k', Numpad9: 'u',
  Numpad4: 'h', Numpad5: '.', Numpad6: 'l',
  Numpad1: 'b', Numpad2: 'j', Numpad3: 'n',
  NumpadDecimal: '.',
};

export const UI_KEYS = {
  '?': 'help',
  '`': 'hints',
  '\\': 'override',
  v: 'view', // modern -> classic -> split
  p: 'preview',
  m: 'mute',
  s: 'status', // speak the situation (screen readers)
  Escape: 'close', // closes a panel; otherwise ESC goes to the game
};

const RUN = { h: 'H', j: 'J', k: 'K', l: 'L', y: 'Y', u: 'U', b: 'B', n: 'N', '.': '>' };

// Translate a keyboard event to { game: byte } | { ui: action } | null.
// ctx.panelOpen: an overlay is open (Escape closes it instead of reaching the game).
export function translate(ev, ctx = {}) {
  if (ev.altKey || ev.metaKey) return null;
  if (ev.ctrlKey) return ev.key === 'l' || ev.key === 'L' ? { game: 12 } : null; // ^L
  if (ev.code && NUMPAD[ev.code] && !(ev.key in UI_KEYS)) {
    const k = NUMPAD[ev.code];
    return { game: (ev.shiftKey ? RUN[k] : k).charCodeAt(0) };
  }
  if (NAMED[ev.key]) {
    const k = NAMED[ev.key];
    return { game: (ev.shiftKey ? RUN[k] : k).charCodeAt(0) };
  }
  if (ev.key === 'Escape') return ctx.panelOpen ? { ui: 'close' } : { game: 27 };
  if (UI_KEYS[ev.key]) return { ui: UI_KEYS[ev.key] };
  if (ev.key.length === 1 && GAME_COMMANDS[ev.key] !== undefined) return { game: ev.key.charCodeAt(0) };
  if (ev.key.length === 1 && ev.key >= ' ' && ev.key <= '~') return { game: ev.key.charCodeAt(0) }; // unknown: the original beeps
  return null;
}

// Pointer: a click on a square next to you (or on you) becomes that vi key.
export function keyForDelta(dy, dx) {
  const map = { '-1,-1': 'y', '-1,0': 'k', '-1,1': 'u', '0,-1': 'h', '0,0': '.', '0,1': 'l', '1,-1': 'b', '1,0': 'j', '1,1': 'n' };
  return map[`${dy},${dx}`] || null;
}
