import { aCreature } from './names';
import { createRng, restoreRng, type Rng } from '@usr-games/kit';
import { adjustStats, rollAdventurer, type HeroSeed } from './adventurer';
import { ORIGINAL } from '../data/original-constants';
import { advanceClock, hoursPerCell, START_HOUR } from './clock';
import { answerWits, playCard, startFight, type CombatFight } from './combat';
import { gentleMarker, pickWanderer } from './gentle';
import { cartChoice, eventPrompt, isMoralChoice, resolveChoice, rollEvent } from './events';
import type { ItemId } from './items';
import { CLOAK_UPKEEP, REST_HOURS, WANDERING_CHANCE } from './pace';
import {
  afterDuelPending,
  ambushHappening,
  ambusher,
  buyFromRival,
  meetRival,
  noteRivalsHere,
  rivalTakesToll,
  runRealm,
  settleDuel,
  settleRivalAfterFight,
} from './rival-actions';
import type { HallOfHeroes } from './hall';
import { HERO, createRealm, foeFromRival, type RivalState, type RulerWord } from './rivals';
import { useHeroPower, titlesViewOf, type TitlesView } from './powers';
import { settleQuest } from './quest-settle';
import { roll } from './roll';
import {
  THRONE_CELL,
  applyDecree,
  claimThrone,
  grailTestWords,
  hitVoid,
  noticeCircle,
  onGrailCell,
  reconcileThrone,
  spendLifeOrDemote,
  sweepTaxes,
  taxCoins,
  touchGrail,
  type Court,
} from './titles';
import { sceneOfState, visitKey } from './scenes';
import { buy, sellGems, tradingPending } from './trading';
import {
  ARRIVAL,
  crossingTarget,
  journeyPlan,
  restResult,
  walkPlan,
  type JourneyPlan,
} from './travel';
import { acceptTreasureOffer, type TreasureOffer } from './treasure';
import type {
  Action,
  Adventurer,
  Cell,
  Foe,
  Happening,
  MeetChoice,
  Outcome,
  Pending,
  Place,
  SagaState,
  SceneContents,
} from './types';
import { cellKey, cellOf, circleOf, pinBeyond, placeOf, pointIn, ringOf } from './world';
import { SAVE_VERSION } from './save';

/**
 * The saga: one hero's whole game as a single state, moved on by `perform`. Every rule lives in
 * the modules this file calls; here they are put in order, the clock kept, the log written and
 * the dice threaded through, so the same seed and the same actions always give the same saga.
 */

const LOG_LENGTH = 60;

/** The hero for a new saga: re-roll `n` (0 for the first roll) draws from its own stream. */
export function rollHero(seed: string, heroSeed: HeroSeed, reroll: number): Adventurer {
  return rollAdventurer(createRng(`${seed}:hero:${reroll}`), heroSeed);
}

export function newSaga(
  seed: string,
  hero: Adventurer,
  mode: 'saga' | 'quest' = 'saga',
  hall?: HallOfHeroes,
): SagaState {
  const place = placeOfHero(hero);
  const key = cellKey(place.cell);
  const ring = ringOf(hero.x, hero.y);
  const state: SagaState = {
    version: SAVE_VERSION,
    mode,
    seed,
    rng: createRng(`${seed}:saga`).state(),
    clock: { day: 1, hour: START_HOUR },
    hero,
    place,
    seen: [key],
    visits: { [key]: 1 },
    cleared: [],
    evaded: [],
    gentle: {},
    fight: null,
    fightCreature: null,
    pending: null,
    hutDays: {},
    realm: createRealm(seed, undefined, hall?.records),
    log: [],
    stats: {
      fights: 0,
      won: 0,
      witsWon: 0,
      helped: 0,
      ringsVisited: [ring],
      farthestCircle: circleOf(hero.x, hero.y),
      goldFound: 0,
    },
    ended: null,
  };
  recordGentleVisit(state, place.cell, 1);
  return state;
}

function placeOfHero(hero: Adventurer): Place {
  const cell = cellOf(hero.x, hero.y);
  const centre = { x: cell.cx * 50, y: cell.cy * 50 };
  return { cell, u: (hero.x - centre.x) / 50 + 0.5, v: (hero.y - centre.y) / 50 + 0.5 };
}

/** What is in the cell the hero stands in, on this visit. */
export function currentScene(state: Readonly<SagaState>): SceneContents {
  return sceneOfState(state);
}

export function heroCircle(state: Readonly<SagaState>): number {
  return circleOf(state.hero.x, state.hero.y);
}

function onThroneHill(place: Place): boolean {
  return place.cell.cx === 0 && place.cell.cy === 0;
}

/** Everything `perform` works on: a private copy of the state and its dice. */
interface Turn {
  state: SagaState;
  rng: Rng;
  out: Happening[];
}

export function perform(previous: SagaState, action: Action): Outcome {
  const state = structuredClone(previous);
  const turn: Turn = { state, rng: restoreRng(state.rng), out: [] };
  if (state.ended) {
    refuse(turn, 'This tale has ended.');
  } else if (state.fight) {
    fightAction(turn, action);
  } else if (state.pending) {
    dialogAction(turn, action);
    meetAmbusher(turn);
  } else {
    exploreAction(turn, action);
    meetAmbusher(turn);
  }
  if (!state.fight) applyHeroDecrees(turn);
  noteCrowns(previous, state);
  sweepTaxes(courtOf(state));
  settleQuest(previous, state, turn.out);
  state.rng = turn.rng.state();
  writeLog(turn);
  return { state, happenings: turn.out };
}

/** The title rules read and change the saga's own hero and realm in place. */
export function courtOf(state: SagaState): Court {
  return {
    realm: state.realm,
    hero: state.hero,
    day: state.clock.day,
    heroWord: state.rulerWord ?? 'King',
  };
}

/** The data for the character sheet's "titles and powers" panel. */
export function titlesView(state: Readonly<SagaState>): TitlesView {
  return titlesViewOf(courtOf(structuredClone(state) as SagaState), state.rulerWord ?? 'King');
}

/** A crown found by the hero is remembered as the realm's last sighting. */
function noteCrowns(before: SagaState, state: SagaState): void {
  if (state.hero.crowns > before.hero.crowns) {
    state.realm.lastCrown = { cell: state.place.cell, day: state.clock.day };
  }
}

/** Decrees laid on the hero take hold once no fight is on. */
function applyHeroDecrees(turn: Turn): void {
  const { state } = turn;
  const court = courtOf(state);
  for (const decree of state.realm.decrees.filter((d) => d.target === HERO)) {
    const effect = applyDecree(court, decree);
    turn.out.push(...effect.happenings);
    if (effect.move === 'far') sentFar(turn);
  }
}

function refuse(turn: Turn, reason: string): void {
  turn.out.push({ kind: 'refused', reason });
}

// --- Exploring -------------------------------------------------------------------------------

function exploreAction(turn: Turn, action: Action): void {
  switch (action.kind) {
    case 'walk':
      return walk(turn, action.u, action.v);
    case 'cross':
      return cross(turn, action.edge);
    case 'journey':
      return journey(turn, action.to);
    case 'rest':
      return rest(turn);
    case 'seek-fight':
      return seekFight(turn);
    case 'engage':
      return engage(turn, action.creature);
    case 'visit':
      return visit(turn, action.landmark);
    case 'meet':
      return meet(turn, action.rival, action.choice);
    case 'power':
      return usePower(turn, action);
    case 'touch-grail':
      return touchTheGrail(turn);
    case 'ruler-word':
      return setRulerWord(turn, action.word);
    case 'gentle-start':
      turn.state.gentleStart = action.on;
      return;
    case 'cloak':
      return setCloak(turn, action.on);
    case 'teleport':
      return teleport(turn, action.x, action.y);
    default:
      return refuse(turn, 'That can only be done in a fight or at a stall.');
  }
}

/**
 * The place a normal move ends once the mist has had its say: past the point of no return, a move
 * that would bring both coordinates under it keeps the old value on the axis that was past it.
 */
function pinnedPlace(state: SagaState, place: Place): Place {
  const target = pointIn(place.cell, place.u, place.v);
  const pinned = pinBeyond({ x: state.hero.x, y: state.hero.y }, target);
  return pinned === target ? place : placeOf(pinned.x, pinned.y);
}

function walk(turn: Turn, u: number, v: number): void {
  const { state } = turn;
  const wanted = pinnedPlace(state, { cell: state.place.cell, u: clamp01(u), v: clamp01(v) });
  const target = { u: clamp01(wanted.u), v: clamp01(wanted.v) };
  const scene = currentScene(state);
  // A cloaked hero walks past everything: nothing notices them.
  const noticing = state.hero.cloaked ? [] : scene.creatures;
  const plan = walkPlan(state.place, target, state.hero.level, noticing, [
    ...state.cleared,
    ...state.evaded,
  ]);
  if (plan.noticedBy) {
    const at = plan.noticedBy.at;
    moveTo(turn, {
      cell: state.place.cell,
      u: state.place.u + (target.u - state.place.u) * at,
      v: state.place.v + (target.v - state.place.v) * at,
    });
    passTime(turn, plan.hours * at);
    const creature = scene.creatures.find((c) => c.id === plan.noticedBy!.creature)!;
    beginFight(turn, creature.monster, creature.id);
    return;
  }
  moveTo(turn, { cell: state.place.cell, ...target });
  passTime(turn, plan.hours);
  upkeepCloak(turn, 1);
  afterExploring(turn, plan.wanderingChance);
}

function cross(turn: Turn, edge: 'north' | 'south' | 'east' | 'west'): void {
  const { state } = turn;
  const scene = currentScene(state);
  if (!scene.exits[edge]) {
    refuse(turn, 'The way on is not open.');
    return;
  }
  const place = pinnedPlace(state, crossingTarget(state.place, edge));
  const point = pointIn(place.cell, place.u, place.v);
  if (Math.hypot(point.x - state.hero.x, point.y - state.hero.y) < 1e-6) {
    refuse(turn, 'The mist pushes you back: nothing lies that way but the way you came.');
    return;
  }
  if (cellKey(place.cell) === cellKey(state.place.cell)) moveTo(turn, place);
  else enterCell(turn, place);
  passTime(turn, hoursPerCell(state.hero.level) * 0.15);
  upkeepCloak(turn, 1);
  afterExploring(turn, WANDERING_CHANCE);
}

/** What a journey to `to` would take and risk from where the hero stands now (for the map). */
export function journeyRisk(state: Readonly<SagaState>, to: Cell): JourneyPlan {
  const plan = journeyPlan(state.hero, state.hero.level, to);
  // A cloaked hero with the mana to keep it up is not found on the road.
  const keepsCloak = state.hero.cloaked && state.hero.mana > plan.legs * CLOAK_UPKEEP;
  return keepsCloak ? { ...plan, interruptChance: 0 } : plan;
}

/**
 * A journey is made of legs, each the length of the hero's move (at least a cell) and each costing
 * one cell's walking time. It is stopped at most once, by a wandering creature, at a leg drawn from
 * the stream; the map shows the chance beforehand. After a stop the person plans again.
 */
function journey(turn: Turn, to: Cell): void {
  const { state } = turn;
  const plan = journeyPlan(state.hero, state.hero.level, to);
  if (plan.legs === 0 || cellKey(to) === cellKey(state.place.cell)) {
    refuse(turn, 'You are already there.');
    return;
  }
  const cloaked = keepCloakFor(turn, plan.legs);
  // Both draws happen on every journey, so the stream does not depend on how the dice fell.
  const strikes = turn.rng.next() < plan.interruptChance && !cloaked;
  const stopLeg = 1 + Math.floor(turn.rng.next() * plan.legs);
  const legsWalked = strikes ? stopLeg : plan.legs;

  const start = { x: state.hero.x, y: state.hero.y };
  const goal = pointIn(to, ARRIVAL.u, ARRIVAL.v);
  const share = Math.min(1, (legsWalked * plan.legUnits) / plan.distance);
  const reached =
    legsWalked >= plan.legs
      ? goal
      : { x: start.x + (goal.x - start.x) * share, y: start.y + (goal.y - start.y) * share };
  const arrival = pinBeyond(start, reached);
  const hours = legsWalked * hoursPerCell(state.hero.level);

  enterCell(
    turn,
    legsWalked >= plan.legs ? placeAtArrival(to, arrival, goal) : placeOf(arrival.x, arrival.y),
  );
  passTime(turn, hours);
  if (cloaked) upkeepCloak(turn, legsWalked);
  turn.out.push({
    kind: 'journeyed',
    legs: legsWalked,
    hours,
    interrupted: strikes,
    text: strikes
      ? 'Something stirs on the road ahead, and the journey stops short.'
      : `The road ends at last, ${legsWalked} ${legsWalked === 1 ? 'leg' : 'legs'} behind you.`,
  });
  if (strikes && !onThroneHill(state.place)) {
    beginFight(turn, pickWanderer(state, heroCircle(state), turn.rng));
    return;
  }
  afterExploring(turn, 0);
}

/** The arrival point as a place; when the mist pinned it, the pinned point is what counts. */
function placeAtArrival(
  cell: Cell,
  arrival: { x: number; y: number },
  goal: { x: number; y: number },
): Place {
  return arrival === goal ? { cell, ...ARRIVAL } : placeOf(arrival.x, arrival.y);
}

/** What a rest under the cloak returns of the usual mana. */
export const CLOAKED_REST_MANA_SHARE = 0.5;

function rest(turn: Turn): void {
  const { state } = turn;
  const restored = restResult(state.hero, heroCircle(state));
  state.hero.energy = restored.energy;
  // The original gives no mana at all under a cloak; half keeps a long cloaked trek playable
  // while the open rest stays the better one.
  const gained = Math.max(0, restored.mana - state.hero.mana);
  const share = state.hero.cloaked ? CLOAKED_REST_MANA_SHARE : 1;
  state.hero.mana = Math.floor(state.hero.mana + gained * share);
  passTime(turn, REST_HOURS);
  turn.out.push({ kind: 'rested', hours: REST_HOURS, text: 'You rest a while and feel stronger.' });
  upkeepCloak(turn, 1);
  afterExploring(turn, onThroneHill(state.place) ? 0 : WANDERING_CHANCE);
}

function seekFight(turn: Turn): void {
  const { state } = turn;
  if (onThroneHill(state.place)) {
    refuse(turn, 'Nothing prowls on the Throne Hill.');
    return;
  }
  dropCloak(turn, 'You call out, and the cloak falls away.');
  // The original marks a hero who goes looking for trouble with the faintest trace of Shadow.
  state.hero.shadow += 1e-6;
  beginFight(turn, pickWanderer(state, heroCircle(state), turn.rng));
}

function engage(turn: Turn, creatureId: string): void {
  const { state } = turn;
  const creature = currentScene(state).creatures.find((c) => c.id === creatureId);
  if (!creature || state.cleared.includes(creatureId)) {
    refuse(turn, 'It is no longer here.');
    return;
  }
  dropCloak(turn, 'You step out of hiding, and the cloak falls away.');
  beginFight(turn, creature.monster, creature.id);
}

function visit(turn: Turn, landmark: string): void {
  const { state } = turn;
  const here = currentScene(state).landmarks.find((l) => l.kind === landmark);
  if (!here) {
    refuse(turn, 'That is not here.');
    return;
  }
  switch (here.kind) {
    case 'trading-post':
      if (state.hero.cloaked) {
        refuse(turn, 'The trader cannot see you under the cloak. Drop it first.');
        return;
      }
      state.pending = tradingPending(state.hero, state.hero.x);
      return;
    case 'hermit-hut':
      return visitHermit(turn);
    case 'cart':
      if (state.cleared.includes(`${cellKey(state.place.cell)}:cart`)) {
        refuse(turn, 'The carter has gathered what could be saved and is on the road again.');
        return;
      }
      state.pending = { ...cartChoice(state.hero), prompt: eventPrompt('cart', state.hero) };
      return;
    case 'waymarker':
      turn.out.push({ kind: 'event', id: 'waymarker', text: waymarkerReading(state.hero) });
      return;
    case 'throne-hill':
      turn.out.push({
        kind: 'event',
        id: 'throne',
        text: 'The throne stands empty. Without a crown from the outer rings, it is only a chair on a hill.',
      });
      return;
    default:
      refuse(turn, 'There is nothing to do here yet.');
  }
}

/** The waymarker's carved arrow points home: how far the throne is, and which way. */
function waymarkerReading(hero: Adventurer): string {
  const leagues = Math.max(1, Math.round(Math.hypot(hero.x, hero.y) / 25));
  const angle = Math.atan2(-hero.y, -hero.x);
  const directions = [
    'east',
    'north-east',
    'north',
    'north-west',
    'west',
    'south-west',
    'south',
    'south-east',
  ];
  const index = Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return `The carved arrow points ${directions[index]}: the Throne Hill, about ${leagues} ${leagues === 1 ? 'league' : 'leagues'} away.`;
}

/**
 * After walking, crossing, journeying or resting: perhaps a wandering creature (the original's
 * one-in-five per move), otherwise perhaps one of the road's small events.
 */
function afterExploring(turn: Turn, wanderingChance: number): void {
  const { state } = turn;
  // Nothing wanders into a cloaked hero's path.
  const chance = state.hero.cloaked ? 0 : wanderingChance;
  if (chance > 0 && !onThroneHill(state.place) && turn.rng.next() < chance) {
    beginFight(turn, pickWanderer(state, heroCircle(state), turn.rng));
    return;
  }
  const event = rollEvent(
    state.hero,
    { circle: heroCircle(state), onThrone: onThroneHill(state.place), day: state.clock.day },
    turn.rng,
  );
  if (!event) {
    // The original settles the hero's numbers after every move: levels, rings, age.
    settle(turn);
    return;
  }
  if (event.kind === 'effect') {
    state.hero = event.hero;
    if (event.goldFound) {
      state.stats.goldFound += event.goldFound;
      taxCoins(state.hero, event.goldFound);
    }
    turn.out.push(event.happening);
  } else {
    state.pending = { ...event.pending, prompt: event.prompt };
    turn.out.push({ kind: 'event', id: event.pending.id, text: event.prompt });
  }
  settle(turn);
}

// --- The hermit, the cloak and the teleport ------------------------------------------------------

/**
 * A hermit's hut (one in each ring): the original's guru, receiving once a day. He turns away a
 * dark Shadow (a random draw times Shadow above 1); otherwise he cures venom, or failing that
 * sends the hero off with 50 mana and a sturdier shield.
 */
function visitHermit(turn: Turn): void {
  const { state } = turn;
  const key = cellKey(state.place.cell);
  if (state.hutDays[key] === state.clock.day) {
    refuse(turn, 'The hermit has shared his fire with you today. Come back tomorrow.');
    return;
  }
  state.hutDays[key] = state.clock.day;
  const hero = state.hero;
  let text: string;
  if (turn.rng.next() * hero.shadow > 1) {
    text =
      'The hermit looks long at your Shadow, shakes his head and closes the door gently. "Not today. Not like that."';
  } else if (hero.venom > 0) {
    hero.venom = 0;
    text = 'The hermit sits you by the fire, brews something bitter and draws the venom out.';
  } else {
    hero.mana += 50;
    hero.shield += 2;
    text =
      'The hermit shares his bread and his thinking. You leave with 50 mana and a sturdier shield.';
  }
  turn.out.push({ kind: 'event', id: 'hermit-hut', text });
  passTime(turn, 1);
  settle(turn);
}

function dropCloak(turn: Turn, text: string): void {
  const { hero } = turn.state;
  if (!hero.cloaked) return;
  hero.cloaked = false;
  turn.out.push({ kind: 'cloak', on: false, text });
}

function setCloak(turn: Turn, on: boolean): void {
  const { hero } = turn.state;
  if (!on) {
    if (!hero.cloaked) refuse(turn, 'You are not cloaked.');
    else dropCloak(turn, 'You let the cloak fall away and are seen again.');
    return;
  }
  if (hero.cloaked) return refuse(turn, 'The cloak is already up.');
  if (hero.level < ORIGINAL.cloak.experienceLevel || hero.magicLevel < ORIGINAL.cloak.level) {
    return refuse(
      turn,
      `The cloak needs level ${ORIGINAL.cloak.experienceLevel} and magic ${ORIGINAL.cloak.level}.`,
    );
  }
  if (hero.mana < ORIGINAL.cloak.mana) {
    return refuse(turn, `The cloak costs ${ORIGINAL.cloak.mana} mana to raise.`);
  }
  hero.mana -= ORIGINAL.cloak.mana;
  hero.cloaked = true;
  turn.out.push({
    kind: 'cloak',
    on: true,
    text: `You raise the cloak (${ORIGINAL.cloak.mana} mana). No one will notice you, and it costs ${CLOAK_UPKEEP} mana with every move.`,
  });
}

/** The cloak's upkeep at the end of a move: a few mana each, and it drops when mana runs thin. */
function upkeepCloak(turn: Turn, moves: number): void {
  const { hero } = turn.state;
  for (let move = 0; move < moves && hero.cloaked; move++) {
    if (hero.mana <= CLOAK_UPKEEP) {
      dropCloak(turn, 'Your mana runs thin and the cloak slips away.');
      return;
    }
    hero.mana -= CLOAK_UPKEEP;
  }
}

/** A journey of `legs` keeps the cloak only if the mana for every leg is there; otherwise it drops first. */
function keepCloakFor(turn: Turn, legs: number): boolean {
  const { hero } = turn.state;
  if (!hero.cloaked) return false;
  if (hero.mana > legs * CLOAK_UPKEEP) return true;
  dropCloak(turn, 'You do not have the mana to keep the cloak up that far, and it slips away.');
  return false;
}

/**
 * The original's teleport: it costs `(distance / 75 + 1) * 20` mana, needs level 12 and magic 40,
 * and reaches `(level + magic) * 20` units, a limit the Throne Hill waives. A transporter from a
 * find does it free, from anywhere, and past the mist.
 */
function teleport(turn: Turn, x: number, y: number): void {
  const { state } = turn;
  const { hero } = state;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return refuse(turn, 'Choose a place first.');
  const goalX = Math.floor(x);
  const goalY = Math.floor(y);
  const distance = Math.hypot(goalX - hero.x, goalY - hero.y);
  if (distance < 1) return refuse(turn, 'You are already there.');
  const forced = state.transporter === true;
  const cost = Math.ceil((distance / 75 + 1) * 20);
  if (!forced) {
    if (
      hero.level < ORIGINAL.teleport.experienceLevel ||
      hero.magicLevel < ORIGINAL.teleport.level
    ) {
      return refuse(
        turn,
        `Teleporting needs level ${ORIGINAL.teleport.experienceLevel} and magic ${ORIGINAL.teleport.level}.`,
      );
    }
    const reach = (hero.level + hero.magicLevel) * 20;
    if (distance > reach && !onThroneHill(state.place)) {
      return refuse(turn, `That is too far: you can reach about ${Math.floor(reach)} units.`);
    }
    if (hero.mana < cost) return refuse(turn, `That would take ${cost} mana.`);
    hero.mana -= cost;
  } else {
    state.transporter = false;
  }
  relocate(turn, goalX, goalY, forced);
  turn.out.push({
    kind: 'teleported',
    place: state.place,
    mana: forced ? 0 : cost,
    text: forced
      ? 'The transporter flares, and the world folds up around you.'
      : `The air folds. You step out elsewhere, ${cost} mana lighter.`,
  });
  afterExploring(turn, hero.cloaked ? 0 : WANDERING_CHANCE);
}

// --- Titles and powers -----------------------------------------------------------------------

function usePower(turn: Turn, action: Extract<Action, { kind: 'power' }>): void {
  const { state } = turn;
  const result = useHeroPower(courtOf(state), action, turn.rng);
  if (result.refused) {
    refuse(turn, result.refused);
    return;
  }
  turn.out.push(...result.happenings);
  reconcileThrone(courtOf(state));
}

function setRulerWord(turn: Turn, word: RulerWord): void {
  const { state } = turn;
  state.rulerWord = word;
  if (state.realm.throne.ruler === HERO) state.realm.throne.word = word;
}

/** The Grail asks before it acts: the honest odds, and the person may walk away. */
function touchTheGrail(turn: Turn): void {
  const { state } = turn;
  if (state.hero.cloaked) {
    refuse(turn, 'The Grail does not answer a cloaked hand. Drop the cloak first.');
    return;
  }
  if (!onGrailCell(courtOf(state), state.hero)) {
    refuse(turn, 'The Grail is not here.');
    return;
  }
  state.pending = {
    kind: 'choice',
    id: 'grail-test',
    prompt: grailTestWords(state.hero),
    options: [
      { id: 'touch', label: 'Touch the Grail', available: true },
      { id: 'walk-away', label: 'Walk away', available: true },
    ],
  };
}

function resolveGrailTest(turn: Turn, option: string): void {
  const { state } = turn;
  state.pending = null;
  if (option !== 'touch') return;
  const result = touchGrail(courtOf(state), HERO, turn.rng);
  for (const happening of result.happenings) {
    if (happening.kind === 'lightbearer') {
      // The closing scene plays once, the first time the hero becomes the Lightbearer.
      if (state.lightbearerDay !== undefined) continue;
      state.lightbearerDay = state.clock.day;
    }
    turn.out.push(happening);
  }
  if (result.outcome === 'turned-away') relocate(turn, state.hero.x, state.hero.y, true);
  settle(turn);
}

/** The hero stepped onto a cell: a void may be there, and the Throne Hill asks who rules. */
function arrivalEffects(turn: Turn): void {
  const { state } = turn;
  const court = courtOf(state);
  const trap = hitVoid(court, HERO, state.place.cell);
  if (trap) {
    turn.out.push(trap);
    nudgeAway(turn);
    return;
  }
  const { cx, cy } = state.place.cell;
  if (cx !== THRONE_CELL.cx || cy !== THRONE_CELL.cy) return;
  const claim = claimThrone(court, HERO);
  turn.out.push(...claim.happenings);
  if (claim.outcome === 'refused') {
    turn.out.push({
      kind: 'event',
      id: 'throne-refused',
      text: 'The ruler is on the hill and turns you back with a look.',
    });
    nudgeAway(turn);
  }
}

/** One cell away by the first open way, as a void or a refusal asks. */
function nudgeAway(turn: Turn): void {
  const { state } = turn;
  const scene = currentScene(state);
  const edge = (['south', 'east', 'north', 'west'] as const).find((side) => scene.exits[side]);
  if (edge) enterCell(turn, crossingTarget(state.place, edge));
}

// --- Rivals ----------------------------------------------------------------------------------

function meet(turn: Turn, rivalId: string, choice: MeetChoice): void {
  const { state } = turn;
  if (choice === 'challenge' && state.hero.cloaked) {
    refuse(turn, 'No one duels a cloaked stranger. Drop the cloak first.');
    return;
  }
  const outcome = meetRival(state, rivalId, choice);
  if (outcome.refused) {
    refuse(turn, outcome.refused);
    return;
  }
  turn.out.push(...outcome.happenings);
  if (outcome.pending) state.pending = outcome.pending;
  if (outcome.duel) beginFight(turn, 0, undefined, 1, outcome.duel);
}

/** A hostile rival on the hero's trail, in the hero's cell, starts a duel at once. */
function meetAmbusher(turn: Turn): void {
  const { state } = turn;
  if (state.fight || state.pending || state.ended) return;
  const rival = ambusher(state);
  if (!rival) return;
  const found = state.realm.rivals.findIndex(
    (other) => other.adventurer.id === rival.adventurer.id,
  );
  // It has had its say: it will not ambush again until its next tick sets it on the hero's trail.
  const settled: RivalState = structuredClone(rival);
  settled.mind.intent = 'rest';
  settled.mind.goal = null;
  state.realm.rivals[found] = settled;
  turn.out.push(ambushHappening(rival));
  beginFight(turn, 0, undefined, 1, { rival: settled, foe: foeFromRival(settled.adventurer) });
}

/** After a lost duel the rival has taken its toll; the hero is helped a cell away. */
function duelLost(turn: Turn, rivalId: string): void {
  const { state } = turn;
  turn.out = turn.out.filter((happening) => happening.kind !== 'fell');
  turn.out.push(...rivalTakesToll(state, rivalId));
  loseWisp(turn, 'In the scuffle the Wisp flits away, frightened, and does not come back.');
  const scene = currentScene(state);
  const edge = (['north', 'south', 'east', 'west'] as const).find((side) => scene.exits[side]);
  if (edge) enterCell(turn, crossingTarget(state.place, edge));
}

function duelChoice(turn: Turn, pending: Pending, action: Action): void {
  const { state } = turn;
  const rivalId = pending.id.slice('after-duel:'.length);
  let choice: 'spare' | 'take-purse' | null = null;
  if (action.kind === 'after-duel') choice = action.choice;
  else if (action.kind === 'leave') choice = 'spare';
  else if (
    action.kind === 'choose' &&
    (action.option === 'spare' || action.option === 'take-purse')
  )
    choice = action.option;
  if (!choice) {
    refuse(turn, 'Choose: let them go, or take their purse.');
    return;
  }
  turn.out.push(...settleDuel(state, rivalId, choice));
  state.pending = null;
  settle(turn);
}

// --- Fights ----------------------------------------------------------------------------------

function beginFight(
  turn: Turn,
  monster: number,
  creature?: string,
  flockCount = 1,
  duel?: { rival: RivalState; foe: Foe },
): void {
  const { state } = turn;
  const fightRng = turn.rng.split(`fight:${state.stats.fights}`);
  // Advance the main stream past the split so the next fight's stream differs.
  turn.rng.next();
  const { fight, happenings } = startFight(
    state.hero,
    monster,
    heroCircle(state),
    fightRng,
    flockCount,
    duel && {
      foe: duel.foe,
      id: duel.rival.adventurer.id,
      personality: duel.rival.mind.personality,
    },
  );
  if (state.gentleStart === false) fight.fullDanger = true;
  state.fight = fight;
  state.fightCreature = creature ?? null;
  state.stats.fights++;
  turn.out.push(
    { kind: 'fight-started', foe: fight.foe, ...(creature ? { creature } : {}) },
    // The saga's own announcement carries the scene creature, so combat's plain one is dropped.
    ...happenings.filter((happening) => happening.kind !== 'fight-started'),
  );
  closeFight(turn);
}

function fightAction(turn: Turn, action: Action): void {
  const { state } = turn;
  const fight = state.fight as CombatFight;
  if (fight.treasureOffer || state.pending) {
    dialogAction(turn, action);
    return;
  }
  if (action.kind === 'card') {
    turn.out.push(
      ...playCard(fight, state.hero, action.card, { spell: action.spell, mana: action.mana }),
    );
  } else if (action.kind === 'wits-answer') {
    const answered = answerWits(fight, state.hero, action.option);
    turn.out.push(...answered);
    // Counted from the answer itself: once the foe yields, the fight's end resets its numbers.
    if (answered.some((h) => h.kind === 'hero-acted' && h.card === 'wits' && h.damage > 0)) state.stats.witsWon++;
  } else {
    refuse(turn, 'You are in a fight: play a card.');
    return;
  }
  closeFight(turn);
}

/** Settles a fight that has ended, or turns a waiting treasure question into a dialog. */
function closeFight(turn: Turn): void {
  const { state } = turn;
  const fight = state.fight as CombatFight | null;
  if (!fight) return;
  if (fight.treasureOffer && !state.pending) {
    state.pending = offerPending(fight.treasureOffer);
    return;
  }
  if (!fight.ended) return;
  const duelRival = fight.rival?.id;
  if (duelRival)
    settleRivalAfterFight(state, duelRival, fight.foe.energy, fight.ended === 'foe-left');
  switch (fight.ended) {
    case 'won':
      state.stats.won++;
      if (duelRival) {
        const beaten = state.realm.rivals.find((rival) => rival.adventurer.id === duelRival)!;
        turn.out.push({
          kind: 'duel-won',
          rival: duelRival,
          name: beaten.adventurer.name,
          text: `${beaten.adventurer.name} yields. The duel is yours.`,
        });
        state.pending = afterDuelPending(beaten);
      }
      if (state.fightCreature) state.cleared.push(state.fightCreature);
      break;
    case 'slipped':
      if (state.fightCreature) state.evaded.push(state.fightCreature);
      if (fight.moveHero === 'near') dashAway(turn);
      break;
    case 'foe-left':
      if (state.fightCreature) state.cleared.push(state.fightCreature);
      if (fight.moveHero === 'far') sentFar(turn);
      break;
    case 'fell':
      if (duelRival) duelLost(turn, duelRival);
      else fall(turn, fight.foe.name);
      break;
  }
  state.fight = null;
  state.fightCreature = null;
  settle(turn);
}

function offerPending(offer: TreasureOffer): Pending {
  return {
    kind: 'choice',
    id: `treasure:${offer.id}`,
    prompt: offer.text,
    options: offer.options.map((o) => ({ id: o.id, label: o.label, available: true })),
  };
}

/** Slipping away: the original's short dash, a few paces off. */
function dashAway(turn: Turn): void {
  const { state } = turn;
  const x = state.hero.x + roll(turn.rng, 1, 5);
  const y = state.hero.y - roll(turn.rng, 1, 5);
  relocate(turn, x, y);
}

/** Sent far off by a creature's trick: the original's shove, outward from where the hero stands. */
function sentFar(turn: Turn): void {
  const { state } = turn;
  const circle = heroCircle(state);
  const sign = (n: number) => (n < 0 ? -1 : 1);
  const x = state.hero.x + sign(state.hero.x) * roll(turn.rng, 50 * circle, 250 * circle);
  const y = state.hero.y + sign(state.hero.y) * roll(turn.rng, 50 * circle, 250 * circle);
  relocate(turn, x, y);
}

/** Moves the hero to a plane point; only a forced move (a transporter, a turned-away touch) ignores the mist. */
function relocate(turn: Turn, x: number, y: number, forced = false): void {
  const { state } = turn;
  const goal = forced ? { x, y } : pinBeyond({ x: state.hero.x, y: state.hero.y }, { x, y });
  const place = placeOf(goal.x, goal.y);
  const placed = { cell: place.cell, u: clamp01(place.u), v: clamp01(place.v) };
  if (cellKey(place.cell) === cellKey(state.place.cell)) moveTo(turn, placed);
  else enterCell(turn, placed);
}

/** The hero has fallen: a sage with a life to spare stands again, anyone else's tale ends. */
function fall(turn: Turn, foeName: string): void {
  const { state } = turn;
  // Combat narrates the blow; whether the tale ends is the saga's to say, once.
  turn.out = turn.out.filter((happening) => happening.kind !== 'fell');
  const rescued = spendLifeOrDemote(courtOf(state), state.hero);
  if (rescued !== 'none') {
    loseWisp(turn, 'The fall startles the Wisp, and it drifts away into the dusk.');
  }
  if (rescued === 'demoted') {
    turn.out.push({
      kind: 'event',
      id: 'light-fades',
      text: 'The light leaves you, and you fall back to the Circle of Sages. The tale goes on.',
    });
    return;
  }
  if (rescued === 'life') {
    turn.out.push({
      kind: 'event',
      id: 'second-wind',
      text: 'You fall, and rise again: a life spent, the tale goes on.',
    });
    return;
  }
  const cause = foeName
    ? `Fell to ${aCreature(foeName)} in ${ringTitle(state)}.`
    : `Fell in ${ringTitle(state)}.`;
  state.ended = { cause, day: state.clock.day };
  turn.out.push({ kind: 'fell', cause });
}

/** The Wisp is lost when the hero is robbed in a duel or falls, as the original's companion was. */
function loseWisp(turn: Turn, text: string): void {
  if (!turn.state.hero.wisp) return;
  turn.state.hero.wisp = false;
  turn.out.push({ kind: 'wisp-lost', text });
}

function ringTitle(state: SagaState): string {
  const titles: Record<string, string> = {
    heartland: 'the Heartland',
    'ember-wood': 'the Ember Wood',
  };
  return titles[ringOf(state.hero.x, state.hero.y)] ?? 'the far rings';
}

// --- Dialogs ---------------------------------------------------------------------------------

function dialogAction(turn: Turn, action: Action): void {
  const { state } = turn;
  const pending = state.pending;
  if (!pending) {
    refuse(turn, 'There is nothing to answer.');
    return;
  }
  if (pending.id.startsWith('after-duel:')) return duelChoice(turn, pending, action);
  if (pending.id === 'grail-test') {
    resolveGrailTest(turn, action.kind === 'choose' ? action.option : 'walk-away');
    return;
  }
  if (action.kind === 'leave') {
    if (pending.id.startsWith('treasure:')) {
      chooseTreasure(turn, 'no');
      return;
    }
    state.pending = null;
    return;
  }
  if (action.kind !== 'choose') {
    refuse(turn, 'Answer first, or leave.');
    return;
  }
  if (pending.kind === 'trading-post') return trade(turn, action.option, action.amount ?? 1);
  if (pending.id.startsWith('rival-trade:')) return tradeWithRival(turn, pending, action);
  if (pending.id.startsWith('treasure:')) return chooseTreasure(turn, action.option);
  const result = resolveChoice(
    { hero: state.hero, stats: state.stats, circle: heroCircle(state) },
    pending.id,
    action.option,
    turn.rng,
  );
  turn.out.push(...result.happenings);
  const refused = result.happenings.some((happening) => happening.kind === 'refused');
  if (refused && (isMoralChoice(pending.id) || pending.id === 'healer')) return;
  state.hero = result.hero;
  state.stats = result.stats;
  // A cart on the road is dealt with once; the landmark remembers it for the rest of the visit.
  if (pending.id === 'cart') state.cleared.push(`${cellKey(state.place.cell)}:cart`);
  state.pending = null;
  passTime(turn, result.hours);
  settle(turn);
}

function tradeWithRival(
  turn: Turn,
  pending: Pending,
  action: { option: string; amount?: number },
): void {
  const { state } = turn;
  const rivalId = pending.id.slice('rival-trade:'.length);
  const result = buyFromRival(state, rivalId, action.option, action.amount ?? 1);
  turn.out.push(...result.happenings);
  state.pending = result.pending;
  settle(turn);
}

function trade(turn: Turn, option: string, amount: number): void {
  const { state } = turn;
  if (option === 'leave') {
    state.pending = null;
    return;
  }
  const [verb, what] = option.split(':');
  const result =
    verb === 'sell' && what === 'gems'
      ? sellGems(state.hero, amount)
      : verb === 'buy'
        ? buy(state.hero, what as ItemId, amount, turn.rng)
        : null;
  if (!result) {
    refuse(turn, 'The trader does not deal in that.');
    return;
  }
  state.hero = result.hero;
  turn.out.push(result.happening);
  settle(turn);
  // Prices and what can be afforded change with every sale.
  state.pending = tradingPending(state.hero, state.hero.x);
}

function chooseTreasure(turn: Turn, option: string): void {
  const { state } = turn;
  const fight = state.fight as CombatFight | null;
  const offer = fight?.treasureOffer;
  state.pending = null;
  if (!fight || !offer) return;
  const accepted = acceptTreasureOffer(state.hero, offer, option, turn.rng);
  fight.treasureOffer = accepted.offer;
  turn.out.push(...accepted.happenings);
  if (accepted.followUp?.kind === 'transporter') {
    state.transporter = true;
    turn.out.push({
      kind: 'treasure',
      text: 'The transporter hums and waits. Choose where on the map it should take you.',
    });
  }
  if (accepted.followUp?.kind === 'next-foe') {
    // A scroll that calls the next foe at once, with a ward ready for it.
    const monster = pickWanderer(state, heroCircle(state), turn.rng);
    state.fight = null;
    beginFight(turn, monster);
    if (state.fight) (state.fight as CombatFight).ward = accepted.followUp.ward;
    return;
  }
  closeFight(turn);
}

// --- Time, place and the hero's numbers -------------------------------------------------------

function moveTo(turn: Turn, place: Place): void {
  const { state } = turn;
  state.place = { cell: place.cell, u: clamp01(place.u), v: clamp01(place.v) };
  const point = pointIn(state.place.cell, state.place.u, state.place.v);
  state.hero.x = point.x;
  state.hero.y = point.y;
  turn.out.push({ kind: 'moved', place: state.place, hours: 0 });
}

/** Notes what the gentle first day put in this visit's scene, before anything is drawn. */
function recordGentleVisit(state: SagaState, cell: Cell, visit: number): void {
  const picks = gentleMarker(state, cell, visit);
  if (picks) state.gentle[visitKey(cell, visit)] = picks;
}

/** Steps into a cell: a new visit, so what lives there may have changed. */
function enterCell(turn: Turn, place: Place): void {
  const { state } = turn;
  const key = cellKey(place.cell);
  state.visits[key] = (state.visits[key] ?? 0) + 1;
  if (!state.seen.includes(key)) state.seen.push(key);
  state.cleared = [];
  state.evaded = [];
  state.gentle = {};
  moveTo(turn, place);
  noteRivalsHere(state);
  recordGentleVisit(state, place.cell, state.visits[key]!);
  const circle = heroCircle(state);
  const ring = ringOf(state.hero.x, state.hero.y);
  if (!state.stats.ringsVisited.includes(ring)) state.stats.ringsVisited.push(ring);
  state.stats.farthestCircle = Math.max(state.stats.farthestCircle, circle);
  turn.out.push({ kind: 'entered', scene: currentScene(state) });
  arrivalEffects(turn);
}

function passTime(turn: Turn, hours: number): void {
  const { state } = turn;
  const before = state.clock.day;
  state.clock = advanceClock(state.clock, hours);
  state.hero.age += state.clock.day - before;
  // Rivals live by the same clock; only time passing moves them, never a round of a fight.
  turn.out.push(...runRealm(state));
}

/** The original's adjuststats after every action: levels, limits, rings and age. */
function settle(turn: Turn): void {
  const { state } = turn;
  const titleBefore = state.hero.title;
  const ringBefore = state.hero.ring.kind;
  turn.out.push(...adjustStats(state.hero, turn.rng));
  turn.out.push(...ringChange(ringBefore, state.hero.ring.kind));
  turn.out.push(...noticeCircle(courtOf(state), HERO, titleBefore));
}

/** A ring that ran out while the hero was not looking: it fades, or a bad one turns on them. */
function ringChange(
  before: Adventurer['ring']['kind'],
  after: Adventurer['ring']['kind'],
): Happening[] {
  if (before === 'fading' && after === 'none') {
    return [
      {
        kind: 'ring',
        what: 'faded',
        text: 'The ring has no more to give. It dulls, and slips from your finger.',
      },
    ];
  }
  if (before === 'bad' && after === 'spoiled') {
    return [
      {
        kind: 'ring',
        what: 'hexed',
        text: 'The ring turns on you. It has spoiled, and it will sap your strength until it crumbles.',
      },
    ];
  }
  if (before === 'spoiled' && after === 'none') {
    return [
      {
        kind: 'ring',
        what: 'crumbled',
        text: 'The spoiled ring crumbles to grey dust, and you breathe again.',
      },
    ];
  }
  return [];
}

function writeLog(turn: Turn): void {
  const { state } = turn;
  for (const happening of turn.out) {
    const text =
      'text' in happening
        ? happening.text
        : happening.kind === 'level-up'
          ? `You reached level ${happening.level}.`
          : null;
    if (text) state.log.push({ day: state.clock.day, text });
  }
  if (state.log.length > LOG_LENGTH) state.log.splice(0, state.log.length - LOG_LENGTH);
}

function clamp01(n: number): number {
  return Math.min(0.999, Math.max(0.001, n));
}
