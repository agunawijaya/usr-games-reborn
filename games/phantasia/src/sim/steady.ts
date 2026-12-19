import { createRng } from '@usr-games/kit';
import { cardInfo } from '../engine/combat';
import { CLASS_TABLE } from '../data/class-table';
import { currentScene, heroCircle, titlesView } from '../engine/saga';
import { creatureThreat, threatOf, type ThreatBand } from '../engine/threat';
import type { Edge } from '../engine/travel';
import { tradingPostStock } from '../engine/trading';
import { FARGLASS_READING_MANA, grailTurnAwayChance } from '../engine/titles';
import type { Action, Adventurer, Cell, SagaState } from '../engine/types';
import { HERO } from '../engine/rivals/types';
import { LEAGUE_UNITS, shownUnits } from '../engine/rivals/league';
import { cellOf, circleOf } from '../engine/world';

/**
 * A bot that plays like an experienced, human player. It reads only what the screen shows (the
 * danger band of the creature in front of it, the cards' numbers, energy, gold, the map, the
 * Farglass's readings) and drives the engine through `perform`. It is deliberately imperfect: it
 * sometimes forgets to rest, sometimes misreads a puzzle, sometimes leaves a shop early.
 *
 * Its day: hunt creatures in the circle it feels ready for, rest when hurt, shop when the purse has
 * grown, move out a circle when it keeps winning easily and in when it does not, go for the
 * throne once it carries a crown, rule for a while, join the Circle when the level comes, then buy
 * a Farglass and walk to the Grail by its readings.
 */

/** Below this share of energy, finishing the foe is not worth the one more blow it might land. */
const ALMOST_DOWN = 0.25;
const SLIP_BELOW = 0.5;
/** Blows of the worst size seen that the hero wants energy for before it risks another round. */
/** The share of its remaining energy a hero accepts to spend on finishing a fight. */
const COST_TOLERATED = 0.8;
const HITS_TO_SPARE = 3;
/** A player does not spend turns on an escape that fails more often than it works. */
const SLIP_WORTH_TRYING = 0.45;
const SLIP_NOTICED_CHANCE = 0.85;
const REST_BELOW = 0.9;
/** Nobody goes looking for a fight this worn down. */
const MUST_REST_BELOW = 0.75;
const REST_CHANCE = 0.95;
const WITS_SOLVE_CHANCE = 0.85;
const FEINT_CHANCE = 0.1;
const BOLT_CHANCE = 0.5;
const BOLT_MANA = 3;
const HELP_CHANCE = 0.8;
/** The creatures met lately; a run of easy ones sends the hero outward, a hard one back in. */
const RECENT_FIGHTS = 10;
/** Average share of fights it expects to win lately: above this it steps out, below the other it steps back. */
const CIRCLES_PER_LEVEL = 0.13;
const FRESH_FOR_EVEN = 0.9;
/** Win shares it will take on: nearly certain ones always, fair ones only when fresh and not every time. */
const SURE_ENOUGH = 0.995;
const FAIR_ENOUGH = 0.97;
const EVEN_CHANCE = 0.5;
/** A circle whose last creatures were all this safe is one it will call a wanderer in. */
const CALL_WANDERER_ABOVE = 0.97;
const CALL_WANDERER_CHANCE = 0.35;
/** Of its crossings, this share go any which way instead of toward the circle it wants. */
const WANDER_SHARE = 0.25;
const ONE_EDGE: Record<Edge, { cx: number; cy: number }> = {
  north: { cx: 0, cy: 1 },
  south: { cx: 0, cy: -1 },
  east: { cx: 1, cy: 0 },
  west: { cx: -1, cy: 0 },
};
const STEP_OUT_ABOVE = 0.998;
const STEP_BACK_BELOW = 0.985;
const FRIGHTENED_BY = 0.9;
const SHOP_MIN_GOLD = 150;
/** What a trader pays for a gem, as the stall's own line says. */
const GEM_PRICE = 1000;
const SHOP_BUDGET_SHARE = 0.8;
const SWORD_BASE = 2;
const SHIELD_PER_LEVEL = 6;
const SHIELD_WORTH_A_TRIP = 2;
/** Books sharpen brains, and slipping away is a contest of brains and speed. */
const BOOKS_FROM_LEVEL = 8;
/** Amulets turn a hex aside, and a hex at the wrong moment ends a hero. */
const PROTECTIONS_WANTED = 3;
const FARGLASS_PRICE_ROOM = 4300;
const FARGLASS_MIN_POST_N = 3;
/** Post n stands about 1.13 n squared circles out. */
const POST_CIRCLE_PER_N = 0.88;
const MANA_FOR_READINGS = 6000;
const DAYS_BETWEEN_TAX_TRIPS = 4;
const MIN_POT_FOR_TRIP = 150;
/** How long a refused ruler waits, in rests, before knocking again. */
const REST_BEFORE_RETRY = 2;
const GRAIL_SHADOW_LIMIT = 0.05;
const GRAIL_TRIANGLE_SHARE = 0.8;
const GRAIL_STEP_SHARE = 0.7;
/** A reading this short puts the Grail in or next to the hero's own cell (a cell is 50 units across). */
const GRAIL_HERE_UNITS = 60;
const GRAIL_ATTEMPT_LIMIT = 200;
const CROSS_CELL_UNITS = 50;
const CLOAK_PER_LEG = 3;
const CLOAK_RAISE_MANA = 35;
const MIN_HOP_LEGS = 4;
const HOP_SAFETY = 0.9;
/** The share of the mana pool a long hop starts with. */
const HOP_POOL_SHARE = 0.9;
/** Spare mana over the bare cost of the legs, and what the readings on the road take. */
const TREK_MANA_MARGIN = 1.25;
const TREK_READING_MANA = 12 * FARGLASS_READING_MANA;
/** The least mana a sage can hold and still trek: a hop of a few hundred legs and the readings on it. */
const TREK_MIN_MANA = 1500;
/** Each reading is off by up to a tenth of its distance, plus the words' rounding; two readings, with room to spare. */
const READING_ERROR_SHARE = 0.25;
/** How far off the line to the guess a surveyor steps, as a share of the distance to it. */
const SIDESTEP_SHARE = 0.3;
/** Inside this distance the glass's words are coarse beside its error, so it is read a few times from each spot. */
const NEAR_UNITS = 10 * LEAGUE_UNITS;
const LOOKS_NEAR = 3;
const MAX_READINGS_KEPT = 8;
const READINGS_USED = 4;
const RING_SAMPLES = 90;
const NUDGE_ROUNDS = 60;
const SWEEP: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [-1, 0],
  [0, -1],
  [0, -1],
  [1, 0],
  [1, 0],
];

/** Players learn the rule of thumb that a circle is worth a few levels; they do not go further out than that. */
function circleForLevel(level: number): number {
  return Math.max(1, Math.round(1 + level * CIRCLES_PER_LEVEL));
}

export interface Steady {
  next(state: SagaState): Action;
}

interface Reading {
  x: number;
  y: number;
  units: number;
  /** How many times the Farglass was read from this spot. */
  looks: number;
}

/** The trading posts stand where x = y = 100 n squared, in all four diagonals. */
function postCell(n: number, quadrant: number): Cell {
  const half = (2 * n * n) | 0;
  const sx = quadrant % 2 === 0 ? 1 : -1;
  const sy = quadrant < 2 ? 1 : -1;
  return { cx: sx * half, cy: sy * half };
}

export interface SteadyOptions {
  /** The circle it hunts in at the start, for a hero who begins well past level 0. */
  startTarget?: number;
}

export function createSteady(seed: string, options: SteadyOptions = {}): Steady {
  const rng = createRng(`${seed}:steady`);
  const decided = new Set<string>();
  const bands = new Map<number, ThreatBand>();
  const bearing = Math.floor(rng.next() * 4);
  const throneCell: Cell = { cx: 0, cy: 0 };

  let target = options.startTarget ?? 1;
  const recent: number[] = [];
  let lastFights = 0;
  let hitsFight = -1;
  let biggestHit = 0;
  let lostSoFar = 0;
  let roundsSoFar = 0;
  let energyBefore: number | null = null;
  let shopAt = SHOP_MIN_GOLD;
  let lastTaxDay = 0;
  let waitedRests = 0;
  let readings: Reading[] = [];
  let grailAttempts = 0;
  let trekking = false;
  let awaitingReading = false;
  let touchTried = false;
  let sweepIndex = 0;
  let sweepSide = 1;

  const chance = (p: number): boolean => rng.next() < p;
  const share = (state: SagaState): number => {
    const { hero } = state;
    return hero.energy / (hero.maxEnergy + hero.shield);
  };

  function cellDistance(a: Cell, b: Cell): number {
    return Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy));
  }

  /** A cell on the hunting bearing whose circle is the one the hero wants. */
  function huntingCell(circle: number): Cell {
    const along = Math.max(1, Math.round(((circle - 0.5) * 125) / (CROSS_CELL_UNITS * Math.SQRT2)));
    const sx = bearing % 2 === 0 ? 1 : -1;
    const sy = bearing < 2 ? 1 : -1;
    return { cx: sx * along, cy: sy * along };
  }

  function atHuntingCircle(state: SagaState): boolean {
    const here = heroCircle(state);
    const slack = Math.max(0, Math.round(target * 0.15));
    return Math.abs(here - Math.round(target)) <= slack;
  }

  // ---- Learning from fights ----------------------------------------------------------------

  /** A wanderer that came to the hero is judged when the fight begins; scene creatures when first seen. */
  function noteFightStart(state: SagaState): void {
    if (!state.fight || state.stats.fights === lastFights) return;
    lastFights = state.stats.fights;
    if (state.fightCreature !== null) return;
    recent.push(threatOf(state.hero, state.fight.foe.monster, state.fight.circle).winChance);
    if (recent.length > RECENT_FIGHTS) recent.shift();
  }

  /** What the last few creatures looked like decides whether the circle is too soft or too hard. */
  function reconsiderCircle(hero: Adventurer): void {
    if (recent.length === 0) return;
    const average = recent.reduce((sum, win) => sum + win, 0) / recent.length;
    const worst = Math.min(...recent);
    const step = Math.max(1, Math.round(target * 0.12));
    if (average < STEP_BACK_BELOW || worst < FRIGHTENED_BY) {
      target = Math.max(1, target - step);
      recent.length = 0;
    } else if (recent.length === RECENT_FIGHTS && average >= STEP_OUT_ABOVE) {
      target = Math.min(target + step, circleForLevel(hero.level));
      recent.length = 0;
    }
  }

  // ---- Dialogs -----------------------------------------------------------------------------

  function answerPending(state: SagaState): Action {
    const pending = state.pending!;
    const open = pending.options.filter((option) => option.available);
    if (pending.kind === 'trading-post') return shop(state);
    if (pending.id === 'grail-test') {
      const safe = grailTurnAwayChance(state.hero.shadow) <= GRAIL_SHADOW_LIMIT * 2;
      return { kind: 'choose', option: safe ? 'touch' : 'walk-away' };
    }
    if (pending.id.startsWith('after-duel:'))
      return { kind: 'after-duel', rival: pending.id.slice(11), choice: 'spare' };
    if (pending.id === 'treasure:transporter') return { kind: 'choose', option: 'no' };
    if (pending.id.startsWith('treasure:')) return { kind: 'choose', option: 'yes' };
    if (open.some((option) => option.id === 'help')) {
      return { kind: 'choose', option: chance(HELP_CHANCE) ? 'help' : 'walk-on' };
    }
    const kind = open.find((option) => option.id === 'free' || option.id === 'accept');
    return {
      kind: 'choose',
      option: (kind ?? open.find((o) => o.id === 'walk-on') ?? open[0] ?? pending.options[0]!).id,
    };
  }

  // ---- Shopping ----------------------------------------------------------------------------

  interface Purchase {
    item: 'sword' | 'shield' | 'book' | 'amulet' | 'farglass' | 'mana' | 'dawn-stone';
    quantity: number;
  }

  function wanted(state: SagaState): Purchase | null {
    const { hero } = state;
    const stock = tradingPostStock(hero, hero.x);
    const can = (item: string) => stock.find((entry) => entry.item === item && entry.available);
    const budget = Math.floor(hero.gold * SHOP_BUDGET_SHARE);
    if (
      !hero.farglass &&
      (hero.title === 'sage' || hero.title === 'lightbearer') &&
      can('farglass')
    ) {
      return { item: 'farglass', quantity: 1 };
    }
    if (hero.farglass && hero.mana < MANA_FOR_READINGS && can('mana')) {
      return { item: 'mana', quantity: Math.min(hero.gold, MANA_FOR_READINGS - hero.mana) };
    }
    if (hero.shadow > GRAIL_SHADOW_LIMIT && hero.title === 'sage' && can('dawn-stone')) {
      return { item: 'dawn-stone', quantity: Math.min(can('dawn-stone')!.maxQuantity, 8) };
    }
    const sword = Math.min(SWORD_BASE + hero.level, Math.floor(budget / 500));
    if (sword > hero.sword && can('sword')) return { item: 'sword', quantity: sword };
    const shield = Math.min(SHIELD_PER_LEVEL * (hero.level + 3), Math.floor(budget / 5));
    if (shield >= hero.shield + SHIELD_WORTH_A_TRIP && can('shield')) {
      return { item: 'shield', quantity: shield };
    }
    const amulet = can('amulet');
    if (amulet && hero.amulets < PROTECTIONS_WANTED && budget >= 400) {
      return {
        item: 'amulet',
        quantity: Math.min(PROTECTIONS_WANTED - hero.amulets, Math.floor(budget / 400)),
      };
    }
    const books = can('book');
    if (books && hero.level >= BOOKS_FROM_LEVEL && budget >= 400) {
      return { item: 'book', quantity: Math.min(books.maxQuantity, Math.floor(budget / 400)) };
    }
    return null;
  }

  function shop(state: SagaState): Action {
    if (state.hero.gems > 0)
      return { kind: 'choose', option: 'sell:gems', amount: state.hero.gems };
    const want = wanted(state);
    if (!want || chance(0.04)) {
      // Back for more once the purse has grown by half again, and never for pocket change.
      shopAt = Math.floor(state.hero.gold * 1.5) + SHOP_MIN_GOLD;
      return { kind: 'leave' };
    }
    return { kind: 'choose', option: `buy:${want.item}`, amount: want.quantity };
  }

  /** Whether a trip to a post is worth it now: the purse has grown and something is wanted. */
  function wantsToShop(state: SagaState): boolean {
    const { hero } = state;
    const needsFarglass = !hero.farglass && (hero.title === 'sage' || hero.title === 'lightbearer');
    if (needsFarglass) return hero.gold + hero.gems * GEM_PRICE >= FARGLASS_PRICE_ROOM;
    if (hero.farglass && hero.mana < 1500) return hero.gold + hero.gems * GEM_PRICE >= 2000;
    return hero.gold + hero.gems * GEM_PRICE >= shopAt;
  }

  /** The nearest post that is not far past the circle the hero hunts in; the Farglass needs a big one. */
  function postFor(state: SagaState): Cell {
    const { hero } = state;
    const needsFarglass = !hero.farglass && (hero.title === 'sage' || hero.title === 'lightbearer');
    const comfortable = Math.max(1, Math.floor(Math.sqrt(target * POST_CIRCLE_PER_N)));
    return postCell(Math.max(comfortable, needsFarglass ? FARGLASS_MIN_POST_N : 1), bearing);
  }

  // ---- Fights ------------------------------------------------------------------------------

  function fightMove(state: SagaState): Action {
    const { fight, hero } = state;
    if (!fight) return { kind: 'leave' };
    if (fight.wits) {
      const { answer, options } = fight.wits;
      return {
        kind: 'wits-answer',
        option: chance(WITS_SOLVE_CHANCE) ? answer : (answer + 1) % options.length,
      };
    }
    const number = state.stats.fights;
    if (number !== hitsFight) {
      hitsFight = number;
      biggestHit = 0;
      lostSoFar = 0;
      roundsSoFar = 0;
      energyBefore = null;
    }
    if (!bands.has(number)) bands.set(number, threatOf(hero, fight.foe.monster, fight.circle).band);
    const band = bands.get(number)!;
    const cards = cardInfo(fight, hero);
    const available = (id: string) => cards.find((card) => card.card === id)?.available === true;
    const spells = cards.find((card) => card.card === 'spell')?.spells ?? [];

    if (
      band === 'deadly' &&
      (cards.find((card) => card.card === 'slip')?.chance ?? 0) >= SLIP_WORTH_TRYING &&
      chance(SLIP_NOTICED_CHANCE)
    ) {
      return { kind: 'card', card: 'slip' };
    }
    if ((band === 'hard' || band === 'deadly') && available('wits') && !fight.witsUsed) {
      return { kind: 'card', card: 'wits' };
    }
    if (energyBefore !== null) {
      biggestHit = Math.max(biggestHit, energyBefore - hero.energy);
      lostSoFar += Math.max(0, energyBefore - hero.energy);
      roundsSoFar++;
    }
    energyBefore = hero.energy;
    // A player counts blows: when two more of the worst one seen would end it, or the fight would
    // cost more than is left at the rate it has been going, it is time to run.
    const strikeDamage = cards.find((card) => card.card === 'strike')?.damage;
    const perStrike = strikeDamage ? Math.max(1, (strikeDamage.min + strikeDamage.max) / 2) : 1;
    const stillToLose =
      roundsSoFar > 0 ? (Math.ceil(fight.foe.energy / perStrike) * lostSoFar) / roundsSoFar : 0;
    const wounded =
      hero.energy < SLIP_BELOW * (hero.maxEnergy + hero.shield) ||
      hero.energy < HITS_TO_SPARE * biggestHit ||
      stillToLose > COST_TOLERATED * hero.energy;
    const strikeEnds =
      (cards.find((card) => card.card === 'strike')?.damage?.endsFight ?? 0) >= 0.5;
    const slipChance = cards.find((card) => card.card === 'slip')?.chance ?? 0;
    if (
      wounded &&
      !(strikeEnds && hero.energy > ALMOST_DOWN * (hero.maxEnergy + hero.shield)) &&
      slipChance >= SLIP_WORTH_TRYING &&
      chance(SLIP_NOTICED_CHANCE)
    ) {
      return { kind: 'card', card: 'slip' };
    }
    const ring = spells.find((spell) => spell.id === 'ring');
    if (ring?.available && band !== 'easy') return { kind: 'card', card: 'spell', spell: 'ring' };
    const bolt = spells.find((spell) => spell.id === 'bolt');
    if (bolt?.available && chance(BOLT_CHANCE)) {
      return { kind: 'card', card: 'spell', spell: 'bolt', mana: Math.min(hero.mana, BOLT_MANA) };
    }
    if (chance(FEINT_CHANCE)) return { kind: 'card', card: 'feint' };
    return { kind: 'card', card: 'strike' };
  }

  // ---- The throne --------------------------------------------------------------------------

  function atThrone(state: SagaState): boolean {
    return state.place.cell.cx === 0 && state.place.cell.cy === 0;
  }

  /** What the ruler does once on the Throne Hill: taxes, a gift to someone it knows. */
  function rule(state: SagaState): Action | null {
    const view = titlesView(state);
    const taxes = view.powers.find((power) => power.id === 'collect-taxes');
    if (taxes?.available && state.realm.taxPot >= 1) {
      lastTaxDay = state.clock.day;
      return { kind: 'power', power: 'collect-taxes' };
    }
    const friends = Object.keys(state.realm.known).filter((id) =>
      state.realm.rivals.some((rival) => rival.adventurer.id === id),
    );
    const gold = Math.floor(state.hero.gold * 0.05);
    if (friends.length > 0 && gold >= 50 && chance(0.3)) {
      const friend = friends[Math.floor(rng.next() * friends.length)]!;
      if (!state.realm.decrees.some((decree) => decree.target === friend)) {
        return { kind: 'power', power: 'gift', target: friend, amount: Math.min(gold, 500) };
      }
    }
    return null;
  }

  function throneAction(state: SagaState): Action | null {
    const { hero, realm } = state;
    const rules = realm.throne.ruler === HERO && hero.title === 'ruler';
    if (atThrone(state)) {
      if (rules) {
        const done = rule(state);
        if (done) return done;
        return null;
      }
      if (hero.crowns > 0 && hero.title === 'none') {
        if (waitedRests < REST_BEFORE_RETRY) {
          waitedRests++;
          return { kind: 'rest' };
        }
        waitedRests = 0;
        return { kind: 'cross', edge: 'south' };
      }
      return null;
    }
    const wantsClaim = hero.crowns > 0 && hero.title === 'none';
    const wantsTaxes =
      rules &&
      state.clock.day - lastTaxDay >= DAYS_BETWEEN_TAX_TRIPS &&
      realm.taxPot >= MIN_POT_FOR_TRIP;
    if (wantsClaim || wantsTaxes) {
      if (cellDistance(state.place.cell, throneCell) === 0) return null;
      return { kind: 'journey', to: throneCell };
    }
    return null;
  }

  // ---- The Grail ---------------------------------------------------------------------------

  /** How badly a guess disagrees with the readings, each weighted by how exact that reading is. */
  function misfitOf(guess: { x: number; y: number }, used: readonly Reading[]): number {
    return used.reduce(
      (sum, r) =>
        sum + ((Math.hypot(guess.x - r.x, guess.y - r.y) - r.units) / Math.max(r.units, 1)) ** 2,
      0,
    );
  }

  /**
   * Where the Grail most likely lies: start from points on each near reading's ring, keep the one
   * the other readings like best, and nudge it with ever smaller steps.
   */
  function locate(everything: readonly Reading[]): { x: number; y: number } | null {
    // The nearest readings pin the Grail down best: a reading's error is a tenth of its own distance.
    const used = [...everything].sort((a, b) => a.units - b.units).slice(0, READINGS_USED);
    if (used.length === 0) return null;
    let best = { x: used[0]!.x + used[0]!.units, y: used[0]!.y };
    let bestMisfit = Infinity;
    for (const ring of used) {
      for (let k = 0; k < RING_SAMPLES; k++) {
        const angle = (2 * Math.PI * k) / RING_SAMPLES;
        const guess = {
          x: ring.x + Math.cos(angle) * ring.units,
          y: ring.y + Math.sin(angle) * ring.units,
        };
        const misfit = misfitOf(guess, used);
        if (misfit < bestMisfit) {
          bestMisfit = misfit;
          best = guess;
        }
      }
    }
    let step = used[0]!.units / 8;
    for (let round = 0; round < NUDGE_ROUNDS; round++) {
      for (let k = 0; k < 8; k++) {
        const angle = (Math.PI * k) / 4;
        const guess = { x: best.x + Math.cos(angle) * step, y: best.y + Math.sin(angle) * step };
        const misfit = misfitOf(guess, used);
        if (misfit < bestMisfit) {
          bestMisfit = misfit;
          best = guess;
        }
      }
      step *= 0.8;
    }
    return best;
  }

  /** A new reading can differ from the last by the walk between them and both readings' own errors. */
  function agreesWithLast(reading: Reading): boolean {
    const last = readings[readings.length - 1];
    if (!last) return true;
    const walked = Math.hypot(reading.x - last.x, reading.y - last.y);
    return Math.abs(reading.units - last.units) <= walked + LEAGUE_UNITS + READING_ERROR_SHARE * (reading.units + last.units);
  }

  /**
   * Keeps what the Farglass said from where the hero stands. Near the Grail the glass reads true or
   * a league short, never long, so repeated looks from one spot keep the largest. A distance that
   * leaps past what the walking explains means someone moved the Grail: the old readings go.
   */
  function noteReading(hero: Adventurer, units: number): void {
    const last = readings[readings.length - 1];
    if (last && last.x === hero.x && last.y === hero.y) {
      last.units = Math.max(last.units, units);
      last.looks++;
      return;
    }
    const reading: Reading = { x: hero.x, y: hero.y, units, looks: 1 };
    if (!agreesWithLast(reading)) readings = [];
    readings.push(reading);
  }

  function lookAgain(hero: Adventurer): Action {
    if (hero.mana < FARGLASS_READING_MANA) return { kind: 'rest' };
    awaitingReading = true;
    return { kind: 'power', power: 'seek-grail' };
  }

  /** Whether the saga's hero stands where the last reading was taken. */
  function standingAtLastReading(state: SagaState): boolean {
    const last = readings[readings.length - 1];
    return last !== undefined && last.x === state.hero.x && last.y === state.hero.y;
  }

  /**
   * A sage reads the Grail once at home and sizes the journey: cloaked legs cost three mana each,
   * and a rest out in the far rings is the one thing that kills. It sets out only when the most
   * mana it can hold carries it there and leaves enough for the readings on the way.
   */
  function grailAction(state: SagaState): Action | null {
    const { hero, realm } = state;
    if (!hero.farglass || hero.title !== 'sage' || hero.shadow > GRAIL_SHADOW_LIMIT) return null;
    if (grailAttempts > GRAIL_ATTEMPT_LIMIT) return null;

    if (awaitingReading) {
      awaitingReading = false;
      const said = realm.lastReading;
      if (said) {
        grailAttempts++;
        // Only what the words say: the screen never shows the glass's exact figure.
        noteReading(hero, shownUnits(said.leagues));
        const current = readings[readings.length - 1]!;
        if (current.units < NEAR_UNITS && current.looks < LOOKS_NEAR) return lookAgain(hero);
      }
    }
    if (readings.length === 0) {
      if (hero.mana < FARGLASS_READING_MANA) return { kind: 'rest' };
      awaitingReading = true;
      return { kind: 'power', power: 'seek-grail' };
    }
    if (!trekking) {
      // A rest under the cloak gives mana back, so the pool need not cover the whole way: it must
      // carry a hop and a few readings, and the road is walked in hops with cloaked rests between.
      if (manaCeiling(hero) < TREK_MIN_MANA) return null;
      const home = readings[0]!;
      const legs = Math.ceil(home.units / Math.max(CROSS_CELL_UNITS, hero.level * 1.5 + 1));
      const need = legs * CLOAK_PER_LEG * TREK_MANA_MARGIN + TREK_READING_MANA;
      if (hero.mana < Math.min(need, manaCeiling(hero) * 0.97)) return { kind: 'rest' };
      trekking = true;
    }
    if (!standingAtLastReading(state)) {
      if (hero.mana < FARGLASS_READING_MANA + CLOAK_RAISE_MANA) return { kind: 'rest' };
      awaitingReading = true;
      return { kind: 'power', power: 'seek-grail' };
    }
    const here = readings[readings.length - 1]!;
    if (here.units < GRAIL_HERE_UNITS) return touchOrSweep(state);
    return nextGrailMove(state);
  }

  function manaCeiling(hero: Adventurer): number {
    return (
      hero.level *
        CLASS_TABLE[hero.classId === 'wildcard' ? 'fighter' : hero.classId].maxManaPerLevel +
      1000
    );
  }

  /** Close enough to touch: the Grail answers only on its own cell, so a miss tries the next cell over. */
  function touchOrSweep(state: SagaState): Action {
    if (!touchTried) {
      // The cloak comes off first (the Grail answers no cloaked hand), so the touch counts as tried
      // only once the hand is bare.
      touchTried = !state.hero.cloaked;
      return { kind: 'touch-grail' };
    }
    const offset = SWEEP[sweepIndex++ % SWEEP.length]!;
    touchTried = false;
    readings = [];
    return {
      kind: 'journey',
      to: { cx: state.place.cell.cx + offset[0], cy: state.place.cell.cy + offset[1] },
    };
  }

  function nextGrailMove(state: SagaState): Action {
    const { hero } = state;
    const latest = readings[readings.length - 1]!;
    const spread = Math.max(CROSS_CELL_UNITS, latest.units * GRAIL_TRIANGLE_SHARE);
    if (readings.length === 1) return stepTo(state, hero.x + spread, hero.y);
    if (readings.length === 2) {
      const [a, b] = readings as [Reading, Reading];
      const along = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return stepTo(
        state,
        hero.x - ((b.y - a.y) / along) * spread,
        hero.y + ((b.x - a.x) / along) * spread,
      );
    }
    const guess = locate(readings);
    if (readings.length > MAX_READINGS_KEPT) readings.shift();
    if (!guess) return stepTo(state, hero.x + spread, hero.y + spread);
    const dx = guess.x - hero.x;
    const dy = guess.y - hero.y;
    const away = Math.hypot(dx, dy);
    const share = away < CROSS_CELL_UNITS * 3 ? 1 : GRAIL_STEP_SHARE;
    // Walking straight at the guess puts every reading on one line, and readings on a line cannot
    // tell which side the Grail lies: a surveyor steps off the line, one side then the other.
    const sidestep = away < CROSS_CELL_UNITS * 3 ? 0 : SIDESTEP_SHARE * away * (sweepSide *= -1);
    return stepTo(
      state,
      hero.x + dx * share - (dy / away) * sidestep,
      hero.y + dy * share + (dx / away) * sidestep,
    );
  }

  /**
   * Walks toward a plane point, in hops short enough for the cloak to last: three mana a leg, so a
   * hero short of mana rests first rather than crossing the far rings in the open.
   */
  function stepTo(state: SagaState, x: number, y: number): Action {
    const { hero } = state;
    const leg = Math.max(CROSS_CELL_UNITS, hero.level * 1.5 + 1);
    const distance = Math.hypot(x - hero.x, y - hero.y);
    // A traveller fills the pool before setting out rather than creeping on what is left in it:
    // a cloaked rest is cheap, and a hop that is a few legs long reads the Grail no better.
    const reserve = CLOAK_RAISE_MANA + FARGLASS_READING_MANA;
    const wantedMana = Math.min(
      (distance / leg) * CLOAK_PER_LEG + reserve,
      manaCeiling(hero) * HOP_POOL_SHARE,
    );
    if (hero.mana < Math.max(wantedMana, reserve + MIN_HOP_LEGS * CLOAK_PER_LEG)) {
      return { kind: 'rest' };
    }
    const legsAllowed = Math.floor((hero.mana - reserve) / CLOAK_PER_LEG);
    const reach = legsAllowed * leg * HOP_SAFETY;
    const share = distance <= reach ? 1 : reach / distance;
    const cell = cellOf(hero.x + (x - hero.x) * share, hero.y + (y - hero.y) * share);
    const here = state.place.cell;
    // The point lies inside the cell the hero stands in: that is as close as the readings can say.
    if (cell.cx === here.cx && cell.cy === here.cy) return touchOrSweep(state);
    return { kind: 'journey', to: cell };
  }

  // ---- Hunting -----------------------------------------------------------------------------

  /**
   * The screen shows a creature's danger before the hero walks up to it, so it picks its fights:
   * nearly certain ones always, fair ones when fresh and not every time, never the rest. With no one
   * to fight in the scene it crosses on, now and then calling a wanderer when the circle has been gentle.
   */
  function huntStep(state: SagaState): Action {
    const scene = currentScene(state);
    for (const creature of scene.creatures) {
      if (decided.has(creature.id) || state.cleared.includes(creature.id)) continue;
      if (state.evaded.includes(creature.id)) continue;
      decided.add(creature.id);
      const threat = creatureThreat(state, creature.id)!;
      recent.push(threat.winChance);
      if (recent.length > RECENT_FIGHTS) recent.shift();
      const sure = threat.winChance >= SURE_ENOUGH;
      const fresh = share(state) >= FRESH_FOR_EVEN;
      if (sure || (threat.winChance >= FAIR_ENOUGH && fresh && chance(EVEN_CHANCE))) {
        return { kind: 'engage', creature: creature.id };
      }
    }
    const comfortable = recent.length > 0 && Math.min(...recent) >= CALL_WANDERER_ABOVE;
    if (comfortable && chance(CALL_WANDERER_CHANCE)) return { kind: 'seek-fight' };
    return crossToward(state, scene);
  }

  /** Crosses to the neighbouring cell whose circle is nearest the one it wants. */
  function crossToward(state: SagaState, scene: ReturnType<typeof currentScene>): Action {
    const { cx, cy } = state.place.cell;
    const open = (Object.keys(ONE_EDGE) as Edge[]).filter((edge) => scene.exits[edge]);
    const wanted = Math.round(target);
    const misses = (edge: Edge): number =>
      Math.abs(circleOf((cx + ONE_EDGE[edge].cx) * 50, (cy + ONE_EDGE[edge].cy) * 50) - wanted);
    const best = Math.min(...open.map(misses));
    const roaming = open.filter((edge) => misses(edge) <= best + 1);
    const choices = chance(WANDER_SHARE) ? roaming : open.filter((edge) => misses(edge) === best);
    return { kind: 'cross', edge: choices[Math.floor(rng.next() * choices.length)]! };
  }

  // ---- The cloak ---------------------------------------------------------------------------

  /** Roads are walked cloaked when the hero can; hunting and resting are done in the open. */
  function withCloak(state: SagaState, action: Action): Action {
    const { hero } = state;
    if (action.kind === 'journey') {
      const legs = Math.ceil(
        Math.hypot(...legsVector(state, action.to)) / Math.max(50, hero.level * 1.5 + 1),
      );
      const ready =
        hero.level >= 7 &&
        hero.magicLevel >= 20 &&
        hero.mana > CLOAK_RAISE_MANA + CLOAK_PER_LEG * legs;
      return ready && !hero.cloaked ? { kind: 'cloak', on: true } : action;
    }
    // On the Grail trek a rest stays under the cloak: half the mana, but nothing comes.
    const trekRest = trekking && action.kind === 'rest';
    if (trekRest && !hero.cloaked && hero.mana > CLOAK_RAISE_MANA + CLOAK_PER_LEG * 2) {
      return { kind: 'cloak', on: true };
    }
    const restCloaked = trekRest && hero.mana > CLOAK_PER_LEG * 2;
    const needsOpenAir = [
      ...(restCloaked ? [] : ['rest']),
      'touch-grail',
      'visit',
      'seek-fight',
      'engage',
      'cross',
      'leave',
    ].includes(action.kind);
    if (hero.cloaked && needsOpenAir) return { kind: 'cloak', on: false };
    return action;
  }

  function legsVector(state: SagaState, to: Cell): [number, number] {
    return [to.cx * 50 - state.hero.x, to.cy * 50 - state.hero.y];
  }

  // ---- Exploring ---------------------------------------------------------------------------

  function exploreMove(state: SagaState): Action {
    const { hero } = state;
    const tired = share(state);
    if (tired < MUST_REST_BELOW || (tired < REST_BELOW && chance(REST_CHANCE)))
      return { kind: 'rest' };

    const throne = throneAction(state);
    if (throne) return throne;

    if (hero.title === 'sage') {
      const grail = grailAction(state);
      if (grail) return grail;
    }

    if (wantsToShop(state)) {
      const post = postFor(state);
      if (cellDistance(state.place.cell, post) > 0) return { kind: 'journey', to: post };
      return { kind: 'visit', landmark: 'trading-post' };
    }

    if (!atHuntingCircle(state)) return { kind: 'journey', to: huntingCell(Math.round(target)) };
    return huntStep(state);
  }

  return {
    next(state) {
      noteFightStart(state);
      if (!state.fight && !state.pending) reconsiderCircle(state.hero);
      if (state.pending) return answerPending(state);
      if (state.fight) return fightMove(state);
      return withCloak(state, exploreMove(state));
    },
  };
}
