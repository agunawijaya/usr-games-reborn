import { restoreRng, type Rng } from '@usr-games/kit';
import { adjustStats } from '../adventurer';
import { hoursPerCell } from '../clock';
import { answerWits, playCard, startFight } from '../combat';
import { pickMonster } from '../encounters';
import { acceptTreasureOffer } from '../treasure';
import { REST_HOURS, RIVAL_LAST_CIRCLE } from '../pace';
import {
  THRONE_CELL,
  applyDecree,
  claimThrone,
  collectTaxes,
  hitVoid,
  isCircle,
  issueDecree,
  noticeCircle,
  reconcileThrone,
  seekGrail,
  sweepTaxes,
  touchGrail,
  type Court,
} from '../titles';
import { buy, tradingPostStock } from '../trading';
import { journeyCells, restResult } from '../travel';
import type { Adventurer, Cell, Happening, RingId } from '../types';
import {
  RINGS,
  cellCentre,
  cellOf,
  circleOf,
  isMarsh,
  ringOfCircle,
  tradingPostIn,
} from '../world';
import { answerWitsAs, chooseCard, type FightView } from './duel';
import { feelingAbout, forgetFaded, feelsGrateful, holdsGrudge } from './memory';
import { PERSONALITIES } from './personality';
import { cellsOfRing } from './roster';
import {
  HERO,
  type HeroView,
  type IntentKind,
  type RealmHappening,
  type RealmState,
  type RivalState,
} from './types';

/** Hours between rival ticks (four a day). */
export const TICK_HOURS = REST_HOURS;
/** A rival that falls keeps away from that ring this many days. */
export const AVOID_DAYS = 3;
/** Gold lost when carried home: a fifth. */
export const FALL_GOLD_LOSS = 0.2;
/** Cells within which a grudge or gratitude sets a rival looking for the hero. */
export const SEEK_RANGE = 4;
const LOG_LIMIT = 60;
const HOURS_PER_DAY = 24;
const AGE_PER_TICK = TICK_HOURS / HOURS_PER_DAY;
const MAX_FIGHT_ROUNDS = 80;
const MAX_SPOILS_QUESTIONS = 4;

const HUNT_ENERGY_FLOOR = 0.4;
const REST_BELOW_BASE = 0.9;
const REST_BELOW_PER_RISK = 0.3;
const REST_URGENCY = 6;
const HUNT_URGENCY = 1.2;
const TRAVEL_BASE = 0.3;
const WANDERER_TRAVEL = 1;
const TRADE_URGENCY = 2;
const GRUDGE_URGENCY = 8;
const GRATITUDE_URGENCY = 2;
const COMFORT_BASE = 1;
const COMFORT_PER_LEVEL = 0.15;
const COMFORT_PER_RISK_LEVEL = 0.25;
const SHOPPING_BUDGET_SHARE = 0.8;
const MIN_GOLD_TO_SHOP = 60;
const SHIELD_PRICE_PER_POINT_CAP = 6;
const SWORD_POINTS_PER_LEVEL = 1;
const SWORD_BASE_POINTS = 2;
const SHIELD_GAIN_WORTH_A_TRIP = 2;

type Weighted = { value: IntentKind; weight: number };

interface TickContext {
  day: number;
  hour: number;
  hero: HeroView;
  happenings: RealmHappening[];
  court: Court;
}

/** Doubled from 3 by the balance pass: a crown holder should set out for the throne within a tick or two, so it changes hands a few times a week. */
const TAKE_THRONE_URGENCY = 6;
const RULE_URGENCY = 3;
const RULE_IDLE = 0.2;
const GRAIL_URGENCY = 0.8;
const DAYS_BETWEEN_TAXES = 3;
const GIFT_SHARE = 0.1;
const GIFT_CAP = 500;
const CROWN_HUNTING_LEVEL = 10;

/** Tells the hero's side of a title or power event, and the realm's log. */
function announce(ctx: TickContext, happening: Happening & { text: string }): void {
  ctx.happenings.push({ kind: 'event', happening, day: ctx.day, text: happening.text });
}

const chebyshev = (a: Cell, b: Cell): number =>
  Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy));
const sameCell = (a: Cell, b: Cell): boolean => a.cx === b.cx && a.cy === b.cy;

function cellOfRival(adventurer: Adventurer): Cell {
  return cellOf(adventurer.x, adventurer.y);
}

function ringTitle(ring: RingId): string {
  return RINGS.find((info) => info.id === ring)!.title;
}

// ---------------------------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------------------------

/** The rings rivals live and roam in for now; the far rings open with later parts. */
const OPEN_RINGS: readonly RingId[] = ['heartland', 'ember-wood'];

const cellsByCircle = new Map<number, Cell[]>();
let postCells: Cell[] | null = null;

function cellsOfCircle(circle: number): Cell[] {
  const cached = cellsByCircle.get(circle);
  if (cached) return cached;
  const cells = OPEN_RINGS.flatMap(cellsOfRing).filter((cell) => {
    const centre = cellCentre(cell);
    return circleOf(centre.x, centre.y) === circle;
  });
  cellsByCircle.set(circle, cells);
  return cells;
}

/** The trading posts inside the open rings. */
export function tradingPosts(): Cell[] {
  if (postCells) return postCells;
  postCells = OPEN_RINGS.flatMap(cellsOfRing).filter((cell) => tradingPostIn(cell) !== null);
  return postCells;
}

function nearestOf(from: Cell, cells: readonly Cell[]): Cell | null {
  let best: Cell | null = null;
  let bestDistance = Infinity;
  for (const cell of cells) {
    const distance = chebyshev(from, cell);
    if (distance < bestDistance) {
      best = cell;
      bestDistance = distance;
    }
  }
  return best;
}

function setCell(rival: RivalState, cell: Cell): void {
  const centre = cellCentre(cell);
  rival.adventurer.x = centre.x;
  rival.adventurer.y = centre.y;
}

/** How many cells a rival covers in one tick; faster levels cover more, as the hero's do. */
function cellsPerTick(level: number): number {
  return Math.max(1, Math.floor(TICK_HOURS / hoursPerCell(level)));
}

/** Walks along the straight route to `goal`, as far as one tick allows. Returns true on arrival. */
function walkToward(rival: RivalState, goal: Cell, ctx: TickContext): boolean {
  const from = cellOfRival(rival.adventurer);
  if (sameCell(from, goal)) return true;
  const route = journeyCells(from, goal).slice(0, cellsPerTick(rival.adventurer.level));
  let to = route[route.length - 1]!;
  setCell(rival, to);
  const { name, id } = rival.adventurer;
  const trap = hitVoid(ctx.court, id, to);
  if (trap && trap.kind === 'void-hit') {
    announce(ctx, trap);
    to = from;
    setCell(rival, from);
  }
  ctx.happenings.push({
    kind: 'moved',
    rivalId: id,
    name,
    from,
    to,
    day: ctx.day,
    text: `${name} moved on.`,
  });
  return sameCell(to, goal);
}

// ---------------------------------------------------------------------------------------------
// Choosing an intent
// ---------------------------------------------------------------------------------------------

function energyShare(adventurer: Adventurer): number {
  return adventurer.energy / (adventurer.maxEnergy + adventurer.shield);
}

interface Purchase {
  item: 'shield' | 'sword';
  quantity: number;
}

/** The one thing a rival would buy with its gold: a sword when it can, else a shield. */
function wantedPurchase(adventurer: Adventurer): Purchase | null {
  if (adventurer.gold < MIN_GOLD_TO_SHOP) return null;
  const budget = Math.floor(adventurer.gold * SHOPPING_BUDGET_SHARE);
  const swordCap = SWORD_BASE_POINTS + adventurer.level * SWORD_POINTS_PER_LEVEL;
  const sword = Math.min(swordCap, Math.floor(budget / 500));
  if (sword > adventurer.sword) return { item: 'sword', quantity: sword };
  const shieldCap = SHIELD_PRICE_PER_POINT_CAP * (adventurer.level + 3);
  const shield = Math.min(shieldCap, Math.floor(budget / 5));
  if (shield >= adventurer.shield + SHIELD_GAIN_WORTH_A_TRIP)
    return { item: 'shield', quantity: shield };
  return null;
}

function intentWeights(rival: RivalState, feeling: number, ctx: TickContext): Weighted[] {
  const { adventurer, mind } = rival;
  const profile = PERSONALITIES[mind.personality];
  const share = energyShare(adventurer);
  const restBelow = REST_BELOW_BASE - REST_BELOW_PER_RISK * profile.risk;
  const distance = chebyshev(cellOfRival(adventurer), ctx.hero.cell);
  const near = distance <= SEEK_RANGE;

  const weights: Weighted[] = [
    {
      value: 'rest',
      weight: share < restBelow ? ((restBelow - share) / restBelow) * REST_URGENCY : 0,
    },
    {
      value: 'hunt',
      weight: share >= HUNT_ENERGY_FLOOR ? HUNT_URGENCY * (0.5 + profile.risk) * share : 0,
    },
    {
      value: 'travel',
      weight: TRAVEL_BASE + (mind.personality === 'wandering' ? WANDERER_TRAVEL : 0),
    },
    {
      value: 'trade',
      weight:
        mind.lastTradeDay < ctx.day && wantedPurchase(adventurer)
          ? TRADE_URGENCY * (0.4 + profile.greed)
          : 0,
    },
    {
      value: 'seek-hero',
      weight:
        ctx.hero.title === 'lightbearer'
          ? 0
          : seekWeight(mind.personality, profile.gratitude, feeling, near),
    },
    { value: 'take-throne', weight: throneWeight(rival, feeling, ctx) },
    {
      value: 'rule',
      weight: ctx.court.realm.throne.ruler === adventurer.id ? ruleWeight(rival, ctx) : 0,
    },
    {
      value: 'seek-grail',
      weight:
        isCircle(adventurer) && adventurer.title !== 'lightbearer' && adventurer.farglass
          ? GRAIL_URGENCY
          : 0,
    },
  ];
  return weights.filter((entry) => entry.weight > 0);
}

/** Crown holders want the throne by ambition; a rival devoted to a ruling hero never takes it from them. */
function throneWeight(rival: RivalState, feeling: number, ctx: TickContext): number {
  const { adventurer, mind } = rival;
  if (adventurer.crowns < 1 || adventurer.title !== 'none') return 0;
  const { throne } = ctx.court.realm;
  if (throne.ruler === HERO && feeling >= 2.5) return 0;
  const sitting = throne.ruler ? ruler(ctx, throne.ruler) : null;
  const guarded = sitting && sameCell(cellOfRival(sitting), THRONE_CELL);
  const grudgeBoost = throne.ruler === HERO && holdsGrudge(mind.personality, feeling) ? 1.5 : 1;
  return (
    TAKE_THRONE_URGENCY *
    PERSONALITIES[mind.personality].ambition *
    (guarded ? 0.25 : 1) *
    grudgeBoost
  );
}

function ruler(ctx: TickContext, id: string): Adventurer | null {
  if (id === HERO) return ctx.court.hero;
  return ctx.court.realm.rivals.find((other) => other.adventurer.id === id)?.adventurer ?? null;
}

function ruleWeight(rival: RivalState, ctx: TickContext): number {
  const due = ctx.day - (rival.mind.lastRuleDay ?? 0) >= 1;
  return due ? RULE_URGENCY : RULE_IDLE;
}

function seekWeight(
  personality: RivalState['mind']['personality'],
  gratitude: number,
  feeling: number,
  heroIsNear: boolean,
): number {
  if (!heroIsNear) return 0;
  if (holdsGrudge(personality, feeling)) return GRUDGE_URGENCY;
  if (feelsGrateful(feeling)) return GRATITUDE_URGENCY * gratitude;
  return 0;
}

function chooseIntent(weights: Weighted[], rng: Rng): IntentKind {
  const pick = rng.next();
  const total = weights.reduce((sum, entry) => sum + entry.weight, 0);
  if (total <= 0) return 'rest';
  let reached = pick * total;
  for (const entry of weights) {
    reached -= entry.weight;
    if (reached < 0) return entry.value;
  }
  return weights[weights.length - 1]!.value;
}

// ---------------------------------------------------------------------------------------------
// Carrying an intent out
// ---------------------------------------------------------------------------------------------

function rest(rival: RivalState): void {
  const { adventurer } = rival;
  const circle = circleOf(adventurer.x, adventurer.y);
  const { energy, mana } = restResult(adventurer, circle);
  adventurer.energy = energy;
  adventurer.mana = mana;
}

function isAvoided(rival: RivalState, ring: RingId): boolean {
  return rival.mind.awayFrom.some((avoidance) => avoidance.ring === ring);
}

/** The circle a rival feels ready for: it grows with level, and with risk-taking. */
function comfortableCircle(rival: RivalState, rng: Rng): number {
  const { level } = rival.adventurer;
  const risk = PERSONALITIES[rival.mind.personality].risk;
  // A seasoned rival with no crown goes a little deeper, where crowns are found.
  const crownHunt = level >= CROWN_HUNTING_LEVEL && rival.adventurer.crowns === 0 ? 1 : 0;
  const comfort =
    COMFORT_BASE +
    level * (COMFORT_PER_LEVEL + COMFORT_PER_RISK_LEVEL * risk) +
    (rng.next() - 0.5) * 2 +
    crownHunt;
  return Math.min(RIVAL_LAST_CIRCLE, Math.max(1, Math.round(comfort)));
}

/** Where a rival will hunt: its comfortable circle, moved out of any ring it is avoiding. */
function huntingCircle(rival: RivalState, rng: Rng): number | null {
  const circle = comfortableCircle(rival, rng);
  if (!isAvoided(rival, ringOfCircle(circle))) return circle;
  const otherRing: RingId = ringOfCircle(circle) === 'heartland' ? 'ember-wood' : 'heartland';
  if (isAvoided(rival, otherRing)) return null;
  return otherRing === 'heartland' ? 1 : 3;
}

function fightView(rival: RivalState, fight: ReturnType<typeof startFight>['fight']): FightView {
  const { adventurer } = rival;
  return {
    personality: rival.mind.personality,
    brains: adventurer.brains,
    energyShare: Math.max(0, energyShare(adventurer)),
    foeEnergyShare: fight.foe.energy / Math.max(1, fight.foe.originalEnergy),
    foeBrains: fight.foe.brains,
    witsUsed: fight.witsUsed,
  };
}

/** Plays a whole off-screen fight with the rival's card policy. Returns how it ended. */
function resolveFight(
  rival: RivalState,
  circle: number,
  rng: Rng,
  ctx: TickContext,
  chosenMonster?: number,
): 'fell' | 'done' {
  const { adventurer } = rival;
  const monster = chosenMonster ?? pickMonster(circle, isMarsh(circle), rng);
  const { fight } = startFight(
    adventurer,
    monster,
    circle,
    rng.split(`fight:${ctx.day}:${ctx.hour}`),
  );

  for (let round = 0; !fight.ended && round < MAX_FIGHT_ROUNDS; round++) {
    if (fight.wits) {
      answerWits(fight, adventurer, answerWitsAs(adventurer.brains, fight.wits, rng));
      continue;
    }
    const card = chooseCard(fightView(rival, fight), rng);
    const result = playCard(fight, adventurer, card);
    if (result[0]?.kind === 'refused') playCard(fight, adventurer, 'strike');
  }
  if (fight.ended === 'won') takeSpoils(adventurer, fight.treasureOffer, rng);
  return fight.ended === 'fell' ? 'fell' : 'done';
}

/**
 * A rival takes whatever a won fight offers, as a player who answers yes to everything would,
 * except scrolls (they call another foe) and transporters (a rival has nowhere to be sent).
 * Without this a rival earns nothing from its fights: no gold to shop with, no crown to find.
 */
function takeSpoils(
  adventurer: Adventurer,
  first: ReturnType<typeof startFight>['fight']['treasureOffer'],
  rng: Rng,
): void {
  let offer = first;
  for (let asked = 0; offer && asked < MAX_SPOILS_QUESTIONS; asked++) {
    const decline = offer.id === 'scroll' || offer.id === 'transporter';
    offer = acceptTreasureOffer(adventurer, offer, decline ? 'no' : 'yes', rng).offer;
  }
}

/** The experience between a level and the one below, by the original's curve. */
function levelWorthOfExperience(level: number): number {
  const atLevel = (n: number) => (n <= 0 ? 0 : Math.ceil(1000 * Math.pow(n, 1 / 0.4875)));
  return atLevel(level) - atLevel(level - 1);
}

/** A fallen rival is carried home: it keeps its life, loses a fifth of its gold and a level's worth of experience. */
function carryHome(rival: RivalState, ring: RingId, ctx: TickContext): void {
  const { adventurer, mind } = rival;
  adventurer.gold = Math.floor(adventurer.gold * (1 - FALL_GOLD_LOSS));
  adventurer.experience = Math.max(
    0,
    adventurer.experience - levelWorthOfExperience(adventurer.level),
  );
  adventurer.energy = adventurer.maxEnergy + adventurer.shield;
  adventurer.venom = 0;
  setCell(rival, mind.homeCell);
  mind.awayFrom = mind.awayFrom.filter((entry) => entry.ring !== ring);
  mind.awayFrom.push({ ring, untilDay: ctx.day + AVOID_DAYS });
  mind.goal = null;
  ctx.happenings.push({
    kind: 'fell',
    rivalId: adventurer.id,
    name: adventurer.name,
    ring,
    day: ctx.day,
    text: `${adventurer.name} fell in ${ringTitle(ring)} and was carried home.`,
  });
}

function hunt(rival: RivalState, rng: Rng, ctx: TickContext): void {
  const circle = huntingCircle(rival, rng);
  if (circle === null) {
    rest(rival);
    return;
  }
  const here = cellOfRival(rival.adventurer);
  const target = nearestOf(here, cellsOfCircle(circle));
  if (!target) return;
  const atCircle = circleOf(rival.adventurer.x, rival.adventurer.y) === circle;
  if (!atCircle && !walkToward(rival, target, ctx)) return;

  const level = rival.adventurer.level;
  const crownsBefore = rival.adventurer.crowns;
  const huntedCircle = circleOf(rival.adventurer.x, rival.adventurer.y);
  const outcome = resolveFight(rival, huntedCircle, rng, ctx);
  if (rival.adventurer.crowns > crownsBefore) {
    ctx.court.realm.lastCrown = { cell: cellOfRival(rival.adventurer), day: ctx.day };
  }
  if (outcome === 'fell') {
    carryHome(rival, ringOfCircle(huntedCircle), ctx);
    return;
  }
  settleAfterFight(rival, level, rng, ctx);
}

/** Levels and titles after a fight, and a crown noted where it was found. */
function settleAfterFight(
  rival: RivalState,
  levelBefore: number,
  rng: Rng,
  ctx: TickContext,
): void {
  const { adventurer } = rival;
  const titleBefore = adventurer.title;
  adjustStats(adventurer, rng);
  for (const happening of noticeCircle(ctx.court, adventurer.id, titleBefore)) {
    announce(ctx, happening as Happening & { text: string });
  }
  if (adventurer.level > levelBefore) {
    ctx.happenings.push({
      kind: 'levelled',
      rivalId: adventurer.id,
      name: adventurer.name,
      level: adventurer.level,
      day: ctx.day,
      text: `${adventurer.name} reached level ${adventurer.level}.`,
    });
  }
}

function travel(rival: RivalState, rng: Rng, ctx: TickContext): void {
  const { mind } = rival;
  const here = cellOfRival(rival.adventurer);
  if (!mind.goal || mind.goal.kind !== 'cell' || sameCell(mind.goal.cell, here)) {
    const rings = OPEN_RINGS.filter((ring) => !isAvoided(rival, ring));
    if (rings.length === 0) {
      rest(rival);
      return;
    }
    mind.goal = { kind: 'cell', cell: rng.pick(cellsOfRing(rng.pick(rings))) };
  }
  if (walkToward(rival, mind.goal.cell, ctx)) mind.goal = null;
}

function shop(rival: RivalState, rng: Rng, post: Cell): void {
  const { adventurer } = rival;
  const want = wantedPurchase(adventurer);
  if (!want) return;
  const stocked = tradingPostStock(adventurer, cellCentre(post).x).some(
    (entry) => entry.item === want.item && entry.available,
  );
  if (!stocked) return;
  const result = buy(adventurer, want.item, want.quantity, rng);
  if (result.happening.kind === 'traded') rival.adventurer = result.hero;
}

function trade(rival: RivalState, rng: Rng, ctx: TickContext): void {
  const post = nearestOf(cellOfRival(rival.adventurer), tradingPosts());
  if (!post) return;
  if (!walkToward(rival, post, ctx)) return;
  shop(rival, rng, post);
  rival.mind.lastTradeDay = ctx.day;
}

function seekHero(rival: RivalState, ctx: TickContext, wasSeeking: boolean): void {
  const { adventurer, mind } = rival;
  if (!wasSeeking) {
    ctx.happenings.push({
      kind: 'seeks-hero',
      rivalId: adventurer.id,
      name: adventurer.name,
      day: ctx.day,
      text: `${adventurer.name} has set out to find you.`,
    });
  }
  mind.goal = { kind: 'hero', cell: ctx.hero.cell };
  walkToward(rival, ctx.hero.cell, ctx);
}

function carryOut(
  rival: RivalState,
  intent: IntentKind,
  rng: Rng,
  ctx: TickContext,
  wasSeeking: boolean,
): void {
  switch (intent) {
    case 'rest':
      rest(rival);
      break;
    case 'hunt':
      hunt(rival, rng, ctx);
      break;
    case 'travel':
      travel(rival, rng, ctx);
      break;
    case 'trade':
      trade(rival, rng, ctx);
      break;
    case 'seek-hero':
      seekHero(rival, ctx, wasSeeking);
      break;
    case 'take-throne':
      walkToward(rival, THRONE_CELL, ctx);
      break;
    case 'rule':
      if (walkToward(rival, THRONE_CELL, ctx)) ruleFromThrone(rival, rng, ctx);
      break;
    case 'seek-grail':
      seekTheGrail(rival, rng, ctx);
      break;
  }
}

// ---------------------------------------------------------------------------------------------
// Titles and powers
// ---------------------------------------------------------------------------------------------

const NUDGES: readonly Cell[] = [
  { cx: 1, cy: 0 },
  { cx: -1, cy: 0 },
  { cx: 0, cy: 1 },
  { cx: 0, cy: -1 },
];

/** Entering the Throne Hill with a crown: the throne changes hands by the original's rules. */
function claimIfAtThrone(rival: RivalState, rng: Rng, ctx: TickContext): void {
  const { adventurer } = rival;
  if (!sameCell(cellOfRival(adventurer), THRONE_CELL) || adventurer.crowns < 1) return;
  if (ctx.hero.title === 'lightbearer' && ctx.court.realm.throne.ruler === HERO) return;
  const { outcome, happenings } = claimThrone(ctx.court, adventurer.id);
  for (const happening of happenings) announce(ctx, happening as Happening & { text: string });
  if (outcome === 'refused') setCell(rival, NUDGES[Math.floor(rng.next() * NUDGES.length)]!);
}

/** The rival rules from the Throne Hill: collects taxes now and then, hexes or sends away those it holds a grudge against, and gives to those it is grateful to. */
function ruleFromThrone(rival: RivalState, rng: Rng, ctx: TickContext): void {
  const { adventurer, mind } = rival;
  const { court } = ctx;
  mind.lastRuleDay = ctx.day;
  if (ctx.day - (mind.lastTaxDay ?? 0) >= DAYS_BETWEEN_TAXES) {
    mind.lastTaxDay = ctx.day;
    for (const happening of collectTaxes(court, adventurer.id).happenings) {
      announce(ctx, happening as Happening & { text: string });
    }
  }
  const subjects = [HERO, ...court.realm.rivals.map((other) => other.adventurer.id)].filter(
    (id) => id !== adventurer.id,
  );
  let coldest: { id: string; feeling: number } | null = null;
  let warmest: { id: string; feeling: number } | null = null;
  for (const id of subjects) {
    const feeling = feelingAbout(mind.memories, mind.personality, id, ctx.day, rng);
    if (holdsGrudge(mind.personality, feeling) && (!coldest || feeling < coldest.feeling)) {
      coldest = { id, feeling };
    }
    if (feelsGrateful(feeling) && (!warmest || feeling > warmest.feeling)) {
      warmest = { id, feeling };
    }
  }
  if (coldest)
    issueDecree(court, adventurer.id, coldest.id, rng.next() < 0.5 ? 'hex' : 'send-away');
  if (warmest && adventurer.gold >= 100) {
    const amount = Math.min(GIFT_CAP, Math.floor(adventurer.gold * GIFT_SHARE));
    issueDecree(court, adventurer.id, warmest.id, 'gift', { amount });
  }
}

/** A sage with a Farglass reads the Grail's distance and walks the way it lies, as far as the open rings go. */
function seekTheGrail(rival: RivalState, rng: Rng, ctx: TickContext): void {
  const { adventurer } = rival;
  const { court } = ctx;
  seekGrail(court, adventurer, rng);
  const { grail } = court.realm;
  const bearing = Math.atan2(grail.y - adventurer.y, grail.x - adventurer.x);
  const edge = cellOf(
    Math.cos(bearing) * (RIVAL_LAST_CIRCLE - 1) * 125,
    Math.sin(bearing) * (RIVAL_LAST_CIRCLE - 1) * 125,
  );
  const goal = nearestOf(edge, cellsOfCircle(RIVAL_LAST_CIRCLE)) ?? edge;
  walkToward(rival, goal, ctx);
  const here = cellOfRival(adventurer);
  if (sameCell(here, cellOf(grail.x, grail.y))) {
    for (const happening of touchGrail(court, adventurer.id, rng).happenings) {
      announce(ctx, happening as Happening & { text: string });
    }
  }
}

/** A decree waiting for this rival takes effect at the start of its turn. */
function receiveDecrees(rival: RivalState, rng: Rng, ctx: TickContext): void {
  const { court } = ctx;
  for (const decree of court.realm.decrees.filter((d) => d.target === rival.adventurer.id)) {
    const effect = applyDecree(court, decree);
    for (const happening of effect.happenings)
      announce(ctx, happening as Happening & { text: string });
    if (effect.move === 'far') setCell(rival, rng.pick(cellsOfRing(rng.pick(OPEN_RINGS))));
    if (effect.move === 'outward') moveOutward(rival, rng);
    if (effect.move === 'creature') {
      const circle = circleOf(rival.adventurer.x, rival.adventurer.y);
      const outcome = resolveFight(rival, circle, rng, ctx, decree.monster);
      if (outcome === 'fell') carryHome(rival, ringOfCircle(circle), ctx);
    }
  }
}

/** Outward only: a cell in a circle no smaller than the rival's own. */
function moveOutward(rival: RivalState, rng: Rng): void {
  const circle = circleOf(rival.adventurer.x, rival.adventurer.y);
  const outer = OPEN_RINGS.flatMap(cellsOfRing).filter((cell) => {
    const centre = cellCentre(cell);
    return circleOf(centre.x, centre.y) >= circle;
  });
  if (outer.length > 0) setCell(rival, rng.pick(outer));
}

/** A hero-shaped placeholder at the hero's cell, for callers that gave no adventurer. */
function heroStandIn(realm: RealmState, hero: HeroView): Adventurer {
  const stand = structuredClone(realm.rivals[0]!.adventurer);
  const centre = cellCentre(hero.cell);
  return {
    ...stand,
    id: HERO,
    x: centre.x,
    y: centre.y,
    title: hero.title,
    crowns: 0,
    level: hero.level,
  };
}

function takeTurn(rival: RivalState, ctx: TickContext): void {
  const { mind } = rival;
  const rng = restoreRng(mind.rng);
  mind.awayFrom = mind.awayFrom.filter((entry) => entry.untilDay >= ctx.day);
  mind.memories = forgetFaded(mind.memories, mind.personality, ctx.day);
  rival.adventurer.age += AGE_PER_TICK;
  receiveDecrees(rival, rng, ctx);

  const feeling = feelingAbout(mind.memories, mind.personality, HERO, ctx.day, rng);
  const weights = intentWeights(rival, feeling, ctx);
  const wasSeeking = mind.intent === 'seek-hero';
  const intent = chooseIntent(weights, rng);
  mind.intent = intent;
  if (intent !== 'seek-hero' && mind.goal?.kind === 'hero') mind.goal = null;

  carryOut(rival, intent, rng, ctx, wasSeeking);
  claimIfAtThrone(rival, rng, ctx);

  mind.lastPlace = { cell: cellOfRival(rival.adventurer), day: ctx.day };
  mind.rng = rng.state();
}

/**
 * Runs every rival tick (one per 6 in-game hours) that falls after the realm's current time and
 * up to `toDay`/`toHour`, then returns the realm moved to that time and what happened. The input
 * realm is not changed. Rivals act in a fixed order; the hero is seen as of the end of the span.
 */
export function advanceRealm(
  realm: RealmState,
  toDay: number,
  toHour: number,
  hero: HeroView,
): { realm: RealmState; happenings: RealmHappening[]; hero: Adventurer | null } {
  const next = structuredClone(realm);
  const happenings: RealmHappening[] = [];
  const court: Court = {
    realm: next,
    hero: hero.adventurer ? structuredClone(hero.adventurer) : heroStandIn(next, hero),
    day: realm.day,
    heroWord: hero.rulerWord ?? 'King',
  };
  const firstTick = Math.floor((realm.day * HOURS_PER_DAY + realm.hour) / TICK_HOURS) + 1;
  const lastTick = Math.floor((toDay * HOURS_PER_DAY + toHour) / TICK_HOURS);

  for (let tick = firstTick; tick <= lastTick; tick++) {
    const clockHours = tick * TICK_HOURS;
    const ctx: TickContext = {
      day: Math.floor(clockHours / HOURS_PER_DAY),
      hour: clockHours % HOURS_PER_DAY,
      hero,
      happenings,
      court,
    };
    court.day = ctx.day;
    reconcileThrone(court);
    for (const rival of next.rivals) takeTurn(rival, ctx);
    sweepTaxes(court);
  }

  if (toDay * HOURS_PER_DAY + toHour > realm.day * HOURS_PER_DAY + realm.hour) {
    next.day = toDay;
    next.hour = toHour;
  }
  for (const happening of happenings) {
    if (happening.kind !== 'moved') next.log.push({ day: happening.day, text: happening.text });
  }
  if (next.log.length > LOG_LIMIT) next.log.splice(0, next.log.length - LOG_LIMIT);
  return { realm: next, happenings, hero: hero.adventurer ? court.hero : null };
}
