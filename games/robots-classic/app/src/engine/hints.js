// Hint planner (the backtick panel, port ADR 006). Pure look-ahead over the
// engine's own rules: robots are deterministic, so a plan is just a search
// over the player's moves. It never mutates the game.
//
// Returns the best next key with a reason, the "bait" square the best plan
// walks to, and exact forecasts for w (risky wait), > (stand still) and t.

import { simClone, simStep, canMove, eaten, mustTelep } from './game.js';
import { Y_FIELDSIZE, X_FIELDSIZE } from './constants.js';

const STEPS = [
  ['.', 0, 0], ['h', 0, -1], ['j', 1, 0], ['k', -1, 0], ['l', 0, 1],
  ['y', -1, -1], ['u', -1, 1], ['b', 1, -1], ['n', 1, 1],
];
export const STEP_KEYS = STEPS.map((s) => s[0]);

function mobility(sim) {
  let n = 0;
  for (const [, dy, dx] of STEPS) if (canMove(sim, dy, dx)) n++;
  return n;
}

function nearest(sim) {
  let d = 99;
  for (const r of sim.robots) if (r.y >= 0) d = Math.min(d, Math.max(Math.abs(r.y - sim.my.y), Math.abs(r.x - sim.my.x)));
  return d;
}

// Leaf value: clearing wins outright; then kills; then room to breathe.
function leafValue(sim, kills, depthUsed) {
  if (sim.numRobots === 0) return 1e6 - depthUsed * 10 + kills;
  const mob = mobility(sim);
  if (mob === 0) return -5e5 + kills * 100;
  return kills * 100 + mob * 4 + Math.min(nearest(sim), 6) * 2;
}

function search(sim, depth, kills, used, path, best) {
  if (depth === 0 || sim.numRobots === 0) {
    const v = leafValue(sim, kills, used);
    if (v > best.v) { best.v = v; best.path = path.slice(); best.kills = kills; best.end = { ...sim.my }; }
    return v;
  }
  let any = false;
  let top = -Infinity;
  for (const [key, dy, dx] of STEPS) {
    if (!canMove(sim, dy, dx)) continue;
    any = true;
    const c = simClone(sim);
    const k = simStep(c, dy, dx, { checked: false });
    path.push(key);
    top = Math.max(top, search(c, depth - 1, kills + k, used + 1, path, best));
    path.pop();
  }
  if (!any) {
    const v = leafValue(sim, kills, used);
    if (v > best.v) { best.v = v; best.path = path.slice(); best.kills = kills; best.end = { ...sim.my }; }
    return v;
  }
  return top;
}

// Simulate w exactly: the original risky wait (play_level with Waiting
// set), or the safe wait, which stops before a robot can reach you.
export function forecastWait(s, cap = 400) {
  const sim = simClone(s);
  const safe = !!s.opts.safeWait;
  if (safe && eaten(sim, sim.my.y, sim.my.x)) return { outcome: 'refused', turns: 0, kills: 0, bonus: 0, safe };
  sim.waiting = true;
  const start = sim.numRobots;
  let turns = 0;
  while (!sim.dead && sim.numRobots > 0 && turns < cap) {
    if (sim.stalled) break;
    if (safe && turns > 0 && eaten(sim, sim.my.y, sim.my.x)) break;
    simStep(sim, 0, 0, { checked: false });
    turns++;
  }
  const outcome = sim.dead ? 'death' : sim.numRobots === 0 ? 'clear' : safe ? 'stops' : 'stuck';
  return { outcome, turns, kills: start - sim.numRobots, bonus: outcome === 'clear' ? sim.waitBonus : 0, safe };
}

// '>' — stand still while no robot would reach you.
export function forecastStand(s, cap = 400) {
  const sim = simClone(s);
  const start = sim.numRobots;
  let turns = 0;
  while (turns < cap && sim.numRobots > 0 && !sim.stalled && canMove(sim, 0, 0)) {
    simStep(sim, 0, 0, { checked: false });
    turns++;
  }
  return { turns, kills: start - sim.numRobots, clears: sim.numRobots === 0 };
}

// Chance that a teleport lands on a square a robot reaches next turn.
export function teleportRisk(s) {
  let empty = 0, bad = 0;
  for (let y = 1; y < Y_FIELDSIZE; y++)
    for (let x = 1; x < X_FIELDSIZE; x++) {
      if (s.field[y * X_FIELDSIZE + x] !== 0) continue;
      empty++;
      if (eaten(s, y, x)) bad++;
    }
  return empty ? bad / empty : 0;
}

export function hint(s, { depth } = {}) {
  if (s.phase !== 'play') return null;
  const live = s.numRobots;
  const d = depth ?? (live <= 12 ? 4 : 3);
  const wait = forecastWait(s);
  const stand = forecastStand(s);
  const risk = teleportRisk(s);
  const trapped = mustTelep(s);
  const options = STEPS.map(([key, dy, dx]) => {
    if (!canMove(s, dy, dx)) return { key, legal: false };
    const c = simClone(s);
    const kills = simStep(c, dy, dx, { checked: false });
    const best = { v: -Infinity, path: [], kills: 0, end: null };
    const v = search(c, d - 1, kills, 1, [key], best);
    return { key, legal: true, kills, value: v, plan: best.path, planKills: best.kills, end: best.end };
  });
  const legal = options.filter((o) => o.legal).sort((a, b) => b.value - a.value);

  let advice;
  if (wait.outcome === 'clear') {
    advice = { key: 'w', text: `Wait (w) now: every robot left crashes in ${wait.turns} turn${wait.turns === 1 ? '' : 's'}; wait bonus +${wait.bonus}.`, tone: 'win' };
  } else if (!legal.length) {
    advice = { key: 't', text: `Trapped: every square is covered. Teleport (t) — ${Math.round(risk * 100)}% chance to land in reach of a robot.`, tone: 'urgent' };
  } else {
    const b = legal[0];
    const why = b.value >= 1e6 - 100 ? 'clears the level' :
      b.planKills > 0 ? `${b.planKills} robot${b.planKills === 1 ? '' : 's'} crash within ${b.plan.length} turn${b.plan.length === 1 ? '' : 's'}` :
      'keeps the most room to move';
    advice = { key: b.key, text: `Move ${b.key === '.' ? '. (stay)' : b.key}: ${why}.`, tone: b.planKills > 0 ? 'good' : 'ok' };
  }
  const bestPlan = legal[0] && legal[0].planKills > 0 ? legal[0] : null;
  return {
    advice,
    options,
    bait: bestPlan ? { y: bestPlan.end.y, x: bestPlan.end.x, path: bestPlan.plan.join(''), kills: bestPlan.planKills } : null,
    wait,
    stand,
    teleportRisk: risk,
    trapped,
    depth: d,
  };
}
