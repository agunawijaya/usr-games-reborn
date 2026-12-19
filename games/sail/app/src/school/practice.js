// The Midshipman's School — the practice range. Pure: no DOM, no clock.
//
// After lesson 8 the player may take free gunnery practice: one anchored hulk, a wind and sea of
// their choosing, unlimited shots, and a tally of which factors the hits came from. It is the
// real engine fighting a real two-ship scenario; the range only does four things between turns:
//   * moors the hulk where she was (anchorHulk), so every shot is at the same range and angle;
//   * gives the player's empty broadsides a ready load of the chosen shot (refill), so shots
//     never run out;
//   * holds the weather the player chose (setWeather), becalmed included;
//   * brings up a fresh hulk when she strikes or sinks (freshHulk), keeping the player's ship.
// Nothing here is saved, scored or rewarded: the range is practice, not a lesson.

import {
  createGame, broadsideOdds, WIND_NAME,
  L_EMPTY, L_ROUND, L_DOUBLE, L_CHAIN, L_GRAPE, R_LOADED,
} from '../engine/index.js';
import { factorWord } from './harness.js';

export const RANGE_SCENARIO = 13; // Chesapeake and Shannon, two frigates
export const PLAYER = 0;
export const HULK = 1;
/** The player starts heading north; the hulk lies three squares off her starboard beam, parallel. */
export const START = { player: [19, 20, 1], hulk: [19, 23, 1] };
/** Strength 7 is a hurricane, which ends every action; the range never offers it. */
export const MAX_STRENGTH = 6;
export const SHOTS = [['round', L_ROUND], ['double', L_DOUBLE], ['chain', L_CHAIN], ['grape', L_GRAPE]];
export const TOWARD = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']; // winddir 1..8
export const strengthWord = (n) => WIND_NAME[n];

const NEVER = 1e9; // windchange / maxTurns: nothing changes the weather or ends the day by itself
const loadOf = (word) => SHOTS.find(([w]) => w === word)?.[1] ?? L_ROUND;

/** The wind the player asked for, held steady. */
export function setWeather(st, toward, strength) {
  st.winddir = Math.min(8, Math.max(1, Math.round(toward)));
  st.windspeed = Math.min(MAX_STRENGTH, Math.max(0, Math.round(strength)));
  st.windchange = NEVER;
  return st;
}

/**
 * The range's one liberty with the rules: the hulk is moored. A hulk that gives no orders still
 * drifts in the wind, so after every turn she is put back on her anchor position and heading.
 * (She can still be shot to pieces, and she is replaced when she is.)
 */
export function anchorHulk(st, anchor = START.hulk) {
  const [row, col, dir] = anchor;
  Object.assign(st.ships[HULK], { row, col, dir, drift: 0 });
  return st;
}

/**
 * Unlimited shots: every side of the player's ship that is empty, still loading, or loaded with
 * a different shot than the one chosen gets a ready load of the chosen shot. (Re-arming a side
 * whose shot differs means a change of shot takes effect at once, not after the next broadside.)
 */
export function refill(st, me, shot) {
  const sp = st.ships[me];
  const load = loadOf(shot);
  for (const side of ['L', 'R']) {
    const have = sp[`load${side}`];
    const ready = sp[`ready${side}`];
    if (have === L_EMPTY || have !== load || !(ready & R_LOADED)) {
      sp[`load${side}`] = load;
      sp[`ready${side}`] = R_LOADED;
    }
  }
  return st;
}

/** The hulk has struck her colours, been sunk or blown up: time for another. */
export const hulkSpent = (st) => !!(st.over || st.ships[HULK].struck || st.ships[HULK].dir === 0 || st.ships[HULK].sink);

/**
 * A fresh hulk on her anchor: the second ship of a new game of the same scenario, put into this
 * sea. The player's ship, her loads and the turn count stay as they are; the "battle over" the
 * engine declared when the hulk struck is withdrawn, since the range never ends.
 */
export function freshHulk(st) {
  const fresh = createGame({ scenarioId: RANGE_SCENARIO, playerShip: [PLAYER, HULK], seed: 1 });
  const hulk = fresh.ships[HULK];
  hulk.captain = st.ships[HULK].captain;
  st.ships[HULK] = hulk;
  // the old hulk's grapples and fouls with the player's ship are gone with her
  Object.assign(st.ships[PLAYER], { ngrap: 0, nfoul: 0 });
  st.ships[PLAYER].foul[HULK] = { count: 0, turn: 0 };
  st.ships[PLAYER].grap[HULK] = { count: 0, turn: 0 };
  st.over = false;
  st.result = null;
  anchorHulk(st);
  return st;
}

/** The range's starting state: both ships placed, the weather set, every side loaded. */
export function practiceState({ toward = 1, strength = 3, shot = 'round' } = {}) {
  const st = createGame({
    scenarioId: RANGE_SCENARIO,
    playerShip: [PLAYER, HULK],
    seed: 1813,
    captain: 'Midshipman',
    initialLoad: { L: shot, R: shot },
    maxTurns: NEVER,
  });
  Object.assign(st.ships[PLAYER], { row: START.player[0], col: START.player[1], dir: START.player[2] });
  st.ships[HULK].captain = 'target hulk';
  anchorHulk(st);
  return setWeather(st, toward, strength);
}

/**
 * Everything the range does to the state a turn produced, in one call. Returns the same state,
 * and says whether a new hulk had to be brought up.
 */
export function afterTurn(st, { weather, shot, me = PLAYER }) {
  const replaced = hulkSpent(st);
  if (replaced) freshHulk(st);
  anchorHulk(st);
  setWeather(st, weather.toward, weather.strength);
  refill(st, me, shot);
  return { st, replaced };
}

// ---------------------------------------------------------------------------
// The tally
// ---------------------------------------------------------------------------

const blank = () => ({ shots: 0, hits: 0, damage: 0 });

export function newTally() {
  return { ...blank(), factors: {} };
}

/**
 * What each broadside the orders will fire stands on: the engine's own odds, read BEFORE the turn
 * is resolved (the shot fires first, but the answer must be the state it was fired from).
 * Returns [{ side: 'L' | 'R', factors: [label, ...] }] for the sides that can actually fire.
 */
export function previewShots(st, me, orders = {}) {
  const out = [];
  for (const side of ['L', 'R']) {
    const aim = orders.fire?.[side];
    if (!aim) continue;
    const odds = broadsideOdds(st, st.ships[me], side === 'R' ? 1 : 0, aim === 'hull' ? 'hull' : 'rigging');
    if (!odds.ok) continue;
    // every shot has a range part, so the tally files it by distance, which is the thing to learn
    const label = (name) => (name === 'range table' ? `at range ${odds.range}` : factorWord(name));
    out.push({ side, factors: [...new Set(odds.parts.map(([name]) => label(name)))] });
  }
  return out;
}

/**
 * Adds one turn's broadsides to the tally: for each shot, one count on the overall line and on
 * every factor that stood behind it, whether it landed (anything at all was damaged), and the
 * damage it did. A shot that fell short counts as a shot with no hit.
 */
export function noteShots(tally, preview, events, me = PLAYER) {
  for (const shot of preview) {
    const ev = events.find((e) => e.t === 'fire' && e.from === me && e.side === shot.side);
    if (!ev) continue;
    const dealt = ev.miss || !ev.damage ? 0 : Object.values(ev.damage.table).reduce((n, v) => n + v, 0);
    const lines = [tally, ...shot.factors.map((f) => (tally.factors[f] ??= blank()))];
    for (const line of lines) {
      line.shots++;
      if (dealt > 0) line.hits++;
      line.damage += dealt;
    }
  }
  return tally;
}

/** The tally's rows for display: overall first, then each factor by how often it has been present. */
export function tallyRows(tally) {
  const rows = Object.entries(tally.factors).map(([name, v]) => ({ name, ...v }));
  rows.sort((a, b) => b.shots - a.shots || a.name.localeCompare(b.name));
  return [{ name: 'All shots', shots: tally.shots, hits: tally.hits, damage: tally.damage }, ...rows];
}


/** The orders the range gives its own ships each turn: the hulk gives none. */
export const practiceOrders = () => ({ [HULK]: {} });
