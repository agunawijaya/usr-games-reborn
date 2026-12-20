// The hint planner looks ahead by running the real engine, so its forecasts
// must come true exactly when the player takes the advised key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance, arrange, canMove } from '../src/engine/game.js';
import { hint, forecastWait, forecastStand, teleportRisk } from '../src/engine/hints.js';

const run = (s, str) => {
  let i = 0;
  const next = () => (i < str.length ? str.charCodeAt(i++) : null);
  for (let n = 0; n < 3000; n++) { const r = advance(s, next); if (r.status !== 'turn') return r.status; }
};

test('the w forecast comes true', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = newGame({ seed });
    const f = forecastWait(s);
    const before = s.score;
    run(s, 'w');
    if (f.outcome === 'death') assert.equal(s.phase, 'over', `seed ${seed}`);
    else {
      assert.equal(f.outcome, 'clear');
      assert.equal(s.level, 2);
      assert.equal(s.score - before, f.kills * 10 + f.bonus, `seed ${seed}`);
    }
  }
});

test('the > forecast comes true', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = newGame({ seed });
    const f = forecastStand(s);
    const t0 = s.turn;
    run(s, '>');
    if (!f.clears) assert.equal(s.turn - t0, f.turns, `seed ${seed}`);
  }
});

test('advice is always a playable key, and w only when waiting wins', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = newGame({ seed, startLevel: 2 });
    const h = hint(s);
    const k = h.advice.key;
    if (k === 'w') assert.equal(h.wait.outcome, 'clear');
    else if (k === 't') assert.equal(h.trapped || !h.options.some((o) => o.legal), true);
    else {
      const d = { '.': [0, 0], h: [0, -1], j: [1, 0], k: [-1, 0], l: [0, 1], y: [-1, -1], u: [-1, 1], b: [1, -1], n: [1, 1] }[k];
      assert.ok(canMove(s, ...d), `seed ${seed}: ${k} is legal`);
    }
  }
});

test('the planner spots a crash you can lure robots into', () => {
  // two robots that meet at (10,30) in two turns if you hold still at (12,30)
  const s = arrange(newGame({ seed: 1 }), { my: [12, 30], robots: [[8, 28], [8, 32], [20, 50]] });
  const h = hint(s, { depth: 3 });
  assert.ok(h.bait, 'a bait square is proposed');
  assert.ok(h.bait.kills >= 2);
});

test('when trapped the advice is to teleport', () => {
  const s = arrange(newGame({ seed: 1 }), { my: [11, 30], robots: [[10, 30], [12, 30]] });
  const h = hint(s);
  assert.equal(h.trapped, true);
  assert.equal(h.advice.key, 't');
  assert.ok(teleportRisk(s) >= 0 && teleportRisk(s) < 0.2);
});

test('planning stays quick with forty robots', () => {
  const s = newGame({ seed: 5, startLevel: 4 });
  const t0 = performance.now();
  hint(s);
  assert.ok(performance.now() - t0 < 400);
});

test('the safe-wait forecast comes true as well', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = newGame({ seed, safeWait: true });
    const f = forecastWait(s);
    const before = s.score, t0 = s.turn;
    const status = run(s, 'w');
    if (f.outcome === 'refused') { assert.equal(s.turn, t0); continue; }
    assert.equal(s.dead, false, `seed ${seed}`);
    if (f.outcome === 'clear') assert.equal(s.level, 2, `seed ${seed}`);
    else { assert.equal(f.outcome, 'stops'); assert.equal(s.turn - t0, f.turns, `seed ${seed}`); assert.equal(status, 'blocked'); }
    assert.ok(s.score - before >= f.kills * 10);
  }
});
