// Deterministic replays: a game is its options (seed included) plus the
// exact bytes the engine consumed (s.log; 1 = a real-time tick). Re-running
// them through the engine reproduces every turn, so a replay file is tiny and
// the viewer can rebuild any frame. Cheated games are not replayable (the
// Override panel changes rules mid-game) and are marked as such.

import { newGame, advance, tick, frameOf } from './game.js';

export { frameOf };

export const REPLAY_VERSION = 1;

export function makeReplay(s, meta = {}) {
  return {
    v: REPLAY_VERSION,
    opts: { ...s.opts },
    log: String.fromCharCode(...s.log),
    score: s.score,
    level: s.phase === 'over' ? s.level - 1 : s.level,
    turns: s.turn,
    cheated: !!s.cheated,
    ...meta,
  };
}


// Re-run a replay. Returns every frame (one per turn, plus the start).
export function runReplay(rep, { maxTurns = 200000 } = {}) {
  if (rep.v !== REPLAY_VERSION) throw new Error(`unsupported replay version ${rep.v}`);
  const s = newGame(rep.opts);
  const frames = [frameOf(s, [{ t: 'level', level: s.level }])];
  const log = rep.log;
  let i = 0;
  const next = () => (i < log.length && log.charCodeAt(i) !== 1 ? log.charCodeAt(i++) : null);
  for (let t = 0; t < maxTurns && s.phase === 'play'; t++) {
    const r = advance(s, next);
    if (r.status === 'blocked') {
      if (r.events.length) frames.push(frameOf(s, r.events));
      if (i < log.length && log.charCodeAt(i) === 1) {
        i++;
        const k = tick(s);
        frames.push(frameOf(s, k.events));
        continue;
      }
      break;
    }
    frames.push(frameOf(s, r.events));
  }
  return { state: s, frames, consumed: i, complete: i === log.length };
}

// A stable fingerprint of the game state, for determinism tests.
export function stateHash(s) {
  let h = 2166136261;
  const mix = (v) => { h ^= v & 0xffff; h = Math.imul(h, 16777619); h ^= v >>> 16; h = Math.imul(h, 16777619); };
  mix(s.level); mix(s.score); mix(s.numRobots); mix(s.numScrap); mix(s.my.y); mix(s.my.x);
  mix(s.dead ? 1 : 0); mix(s.waitBonus); mix(s.turn);
  for (const r of s.robots) { mix(r.y + 1); mix(r.x); }
  for (let i = 0; i < s.numScrap; i++) { mix(s.scrap[i].y); mix(s.scrap[i].x); }
  return (h >>> 0).toString(16);
}
