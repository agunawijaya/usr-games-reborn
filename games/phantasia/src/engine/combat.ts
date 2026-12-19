import { restoreRng, type Rng } from '@usr-games/kit';

import { creatureName } from '../data/monster-names';
import { ORIGINAL } from '../data/original-constants';
import { slipIsSure } from './mercy';
import { createFoe, rollCreature } from './monsters';
import { chooseCard } from './rivals/duel';
import { PACE } from './pace';
import { capitalised, theCreature } from './names';
import { contestChance, drandom, roll } from './roll';
import { awardTreasure } from './treasure';
import type {
  Adventurer,
  CardId,
  Fight,
  Foe,
  HandOption,
  Happening,
  Intent,
  SpecialKind,
  SpellId,
} from './types';
import type { PersonalityId } from './rivals/types';
import { createPuzzle, witsDifficulty } from './wits';

/** A fight as the engine keeps it; the shared `Fight` holds everything the rules need. */
export type CombatFight = Fight;

export interface CardOptions {
  spell?: HandOption;
  mana?: number;
}

export interface DamageRange {
  min: number;
  max: number;
  /** The exact chance that one hit takes the foe's last energy. */
  endsFight: number;
}

export interface SpellOption {
  id: HandOption;
  label: string;
  level: number;
  mana: number;
  available: boolean;
  reason?: string;
  /** All or nothing: the chance it works. */
  chance?: number;
  /** Bolt: the damage range of each point of mana spent. */
  damagePerMana?: { min: number; max: number };
}

export interface CardInfo {
  card: CardId;
  label: string;
  available: boolean;
  reason?: string;
  damage?: DamageRange;
  /** Slip: the exact chance of getting away. */
  chance?: number;
  spells?: SpellOption[];
  /** Graze: the experience it takes from the foe. */
  experience?: number;
}

const QUEUE_LENGTH = 8;
const SPECIAL_CHANCE = 0.2;
const FLOCK_BASE_PERCENT = 100;
const TREASURE_BASE_CHANCE = 0.2;
const TREASURE_DECAY = 0.4;
const HISTORY_LINES = 12;
const SHRIEKER_FRIENDS = { base: 70, interval: 30 };
const JABBERWOCK_FRIENDS = [55, 77] as const;

const CARD_LABELS: Record<CardId, string> = {
  strike: 'Strike',
  feint: 'Feint',
  slip: 'Slip away',
  spell: 'Spell',
  graze: 'Graze',
  wits: 'Battle of wits',
};

const SPELL_LABELS: Record<SpellId, string> = {
  'all-or-nothing': 'All or nothing',
  bolt: 'Bolt',
  ward: 'Ward',
  transform: 'Transform',
  might: 'Might',
  unseen: 'Unseen',
  'send-away': 'Send away',
  hold: 'Hold',
};

const SPELL_ORDER: readonly SpellId[] = [
  'all-or-nothing',
  'bolt',
  'ward',
  'transform',
  'might',
  'unseen',
  'send-away',
  'hold',
];

/** The foe's own turns never come from arbitration: these two only act when the hero has hit them. */
/** Some creatures never act unless they are struck first: the turn strip says so instead of guessing. */
export function actsOnlyWhenHit(foe: Foe): boolean {
  return foe.special === 'dread' || foe.special === 'shrieker';
}

interface Round {
  fight: CombatFight;
  hero: Adventurer;
  rng: Rng;
  out: Happening[];
}

function openRound(fight: CombatFight, hero: Adventurer): Round {
  return { fight, hero, rng: restoreRng(fight.order.rng), out: [] };
}

function closeRound(round: Round): Happening[] {
  round.fight.order.rng = round.rng.state();
  return round.out;
}

function textOf(happening: Happening): string | null {
  switch (happening.kind) {
    case 'refused':
      return happening.reason;
    case 'fell':
      return happening.cause;
    case 'hero-acted':
    case 'foe-acted':
    case 'fight-won':
    case 'fled':
    case 'foe-fled':
    case 'flocked':
    case 'treasure':
    case 'ring':
    case 'wisp-lost':
      return happening.text;
    default:
      return null;
  }
}

function say(round: Round, happening: Happening): void {
  round.out.push(happening);
  const line = textOf(happening);
  if (line === null) return;
  const lines = round.fight.lines;
  lines.push(line);
  if (lines.length > HISTORY_LINES) lines.splice(0, lines.length - HISTORY_LINES);
}

/** The foe as a sentence names it: "the sprite", or "something" when the hero cannot see. */
function foeName(round: Round): string {
  if (round.hero.blind) return 'something';
  // A rival has a proper name and needs no article.
  return round.fight.rival ? round.fight.foe.name : theCreature(round.fight.foe.name);
}

/** The same, starting a sentence. */
function foeAtStart(round: Round): string {
  return capitalised(foeName(round));
}

function refill(round: Round): void {
  const { queue } = round.fight.order;
  while (queue.length < QUEUE_LENGTH) queue.push([round.rng.next(), round.rng.next()]);
}

/**
 * Begins a fight with creature `monster` in `circle`. The fight's own random stream is `fightRng`;
 * everything the fight rolls afterwards comes from it, so a fight replays from its saved state.
 */
export function startFight(
  hero: Adventurer,
  monster: number,
  circle: number,
  fightRng: Rng,
  flockCount = 1,
  duel?: { foe: Foe; id: string; personality: PersonalityId },
): { fight: CombatFight; happenings: Happening[] } {
  const foe = duel ? duel.foe : createFoe(monster, circle, hero, fightRng);
  const fight: CombatFight = {
    foe,
    flockCount,
    ward: 0,
    witsUsed: false,
    heroFirst: hero.blessing,
    order: { rng: fightRng.state(), queue: [] },
    nextSpecial: 0,
    wits: null,
    lines: [],
    ended: null,
    moveHero: null,
    round: 0,
    circle,
    treasureOffer: null,
    ...(duel ? { rival: { id: duel.id, personality: duel.personality } } : {}),
  };
  const round = openRound(fight, hero);
  refill(round);
  fight.nextSpecial = round.rng.next();
  say(round, { kind: 'fight-started', foe });
  meetFoe(round);
  runTurns(round);
  return { fight, happenings: closeRound(round) };
}

/** What happens the moment a foe appears, before anyone acts: the unicorn, and the dread's weak spot. */
function meetFoe(round: Round): void {
  const { fight, hero } = round;
  const { foe } = fight;
  if (foe.special === 'unicorn') {
    if (hero.wisp) {
      hero.wisp = false;
      foe.energy = 0;
      say(round, {
        kind: 'hero-acted',
        card: 'wits',
        damage: 0,
        text: `${foeAtStart(round)} bows to the little light beside you.`,
      });
      say(round, { kind: 'wisp-lost', text: 'The Wisp drifts off, content, its errand done.' });
    } else {
      foeLeaves(round, `${foeAtStart(round)} catches your scent and bounds away.`);
    }
  } else if (foe.special === 'dread' && hero.blessing && hero.charms > 0) {
    hero.blessing = false;
    hero.charms -= 1;
    foe.energy = 0;
    say(round, {
      kind: 'hero-acted',
      card: 'wits',
      damage: 0,
      text: `Blessing and charm together: ${foeName(round)} cannot stand against them.`,
    });
  }
}

function endFight(round: Round, how: NonNullable<Fight['ended']>): void {
  round.fight.ended = how;
  round.fight.wits = null;
  round.hero.ring.inUse = false;
}

/** The original's `cancelmonster`: nothing to win from a foe that leaves of its own accord. */
function foeLeaves(round: Round, line: string): void {
  const { foe } = round.fight;
  foe.energy = 0;
  foe.experience = 0;
  foe.treasureType = 0;
  foe.flock = 0;
  say(round, { kind: 'foe-fled', text: line });
  endFight(round, 'foe-left');
}

/** Puts a different creature in the same fight; the ward, the flock count and the blessing carry over. */
function swapFoe(round: Round, monster: number): void {
  const { fight, hero } = round;
  fight.foe = createFoe(monster, fight.circle, hero, round.rng);
  fight.witsUsed = false;
  fight.wits = null;
  say(round, { kind: 'fight-started', foe: fight.foe });
  meetFoe(round);
}

/**
 * Settles whatever the last move left behind: a fallen hero, a foe that has given up (experience,
 * the flock, treasure). Returns true when the fight is over.
 */
function settle(round: Round): boolean {
  const { fight, hero } = round;
  for (;;) {
    if (fight.ended) return true;
    if (hero.energy <= 0 && ringSavesTheHero(round)) continue;
    if (hero.energy <= 0) {
      say(round, { kind: 'fell', cause: `Felled by ${fight.foe.name}` });
      endFight(round, 'fell');
      return true;
    }
    if (fight.foe.energy > 0) return false;
    if (!foeYields(round)) return true;
  }
}

/** Rings count in creature fights only: the original's duels never used them. */
function ringIsLive(round: Round): boolean {
  const { kind } = round.hero.ring;
  return !round.fight.rival && (kind === 'fading' || kind === 'unfading' || kind === 'bad');
}

/**
 * A good ring in use saves the hero from a fall once (the original's order in death): the ring
 * is spent, a twelfth of their energy comes back, and a crown is lost if they carry any.
 */
function ringSavesTheHero(round: Round): boolean {
  const { hero } = round;
  const { kind, inUse } = hero.ring;
  if (!inUse || !ringIsLive(round) || kind === 'bad') return false;
  hero.ring = { kind: 'none', duration: 0, inUse: false };
  hero.energy = hero.maxEnergy / 12 + 1;
  if (hero.crowns > 0) hero.crowns -= 1;
  say(round, {
    kind: 'ring',
    what: 'saved',
    text: 'The ring flares white as you fall, catches you, and crumbles to dust.',
  });
  return true;
}

function sameShapeAsOriginal(round: Round): boolean {
  const { foe } = round.fight;
  return foe.special === 'mimic' && !round.hero.blind && foe.name !== creatureName(foe.monster);
}

/** A foe at zero energy yields. Returns true when a flocking friend takes its place and the fight goes on. */
function foeYields(round: Round): boolean {
  const { fight, hero } = round;
  const { foe } = fight;
  const gained = Math.floor(foe.experience * PACE.experience);
  hero.experience += gained;
  const parting = sameShapeAsOriginal(round) ? ' Its borrowed shape melts back into a mimic.' : '';
  say(round, {
    kind: 'fight-won',
    experience: gained,
    // The amount travels in `experience`; the words leave it out, the screen shows the progress.
    text: `${foeAtStart(round)} yields and folds away.${parting}`,
  });

  if (drandom(round.rng) < foe.flock / FLOCK_BASE_PERCENT) {
    fight.flockCount += 1;
    fight.foe = createFoe(foe.monster, fight.circle, hero, round.rng);
    fight.heroFirst = false;
    fight.witsUsed = false;
    fight.wits = null;
    say(round, {
      kind: 'flocked',
      foe: fight.foe,
      text: 'More of them come out of the undergrowth.',
    });
    meetFoe(round);
    return true;
  }

  const odds =
    TREASURE_BASE_CHANCE + TREASURE_DECAY ** (Math.floor(fight.flockCount / 3) + fight.circle / 3);
  if (fight.circle > 1 && foe.treasureType > 0 && drandom(round.rng) > odds) {
    const { happenings, offer } = awardTreasure(hero, foe.treasureType, fight.circle, round.rng);
    for (const happening of happenings) say(round, happening);
    if (offer) {
      fight.treasureOffer = offer;
      say(round, { kind: 'treasure', text: offer.text });
    }
  }
  endFight(round, 'won');
  return false;
}

function foeActsThisRound(
  foe: Foe,
  hero: Adventurer,
  heroFirst: boolean,
  pair: [number, number],
): boolean {
  return pair[0] * foe.speed > pair[1] * hero.speed && !actsOnlyWhenHit(foe) && !heroFirst;
}

/**
 * The original's arbitration loop: every round the foe's speed climbs by one (up to its top speed),
 * one queued pair of draws decides who acts, and the foe acts until the hero's turn comes round.
 */
function runTurns(round: Round): void {
  const { fight, hero } = round;
  for (;;) {
    if (settle(round)) return;
    // The original settles the hero's numbers every round, and any ring held keeps energy full.
    if (ringIsLive(round)) hero.energy = Math.max(hero.energy, hero.maxEnergy + hero.shield);
    fight.round += 1;
    const { foe } = fight;
    foe.speed = Math.min(foe.speed + 1, foe.maxSpeed);
    const pair = fight.order.queue.shift()!;
    refill(round);
    if (!foeActsThisRound(foe, hero, fight.heroFirst, pair)) {
      fight.heroFirst = false;
      return;
    }
    foeTurn(round);
  }
}

/** Resolves the foe's turns until it is the hero's move. */
export function advanceToHero(fight: CombatFight, hero: Adventurer): Happening[] {
  const round = openRound(fight, hero);
  runTurns(round);
  return closeRound(round);
}

// ---------------------------------------------------------------------------------------------
// The foe's turn
// ---------------------------------------------------------------------------------------------

function foeTurn(round: Round): void {
  const { fight } = round;
  chooseFoeAction(round);
  fight.nextSpecial = round.rng.next();
}

/** Kinds whose turn is never a coin-flip between a plain hit and a special. */
const SPECIAL_EVERY_TURN: readonly SpecialKind[] = [
  'none',
  'dread',
  'shrieker',
  'experience-eater',
  'faerie',
];

/** Lighter blows a rival can choose: a sure half-strength hit, and a glancing one. */
const RIVAL_FEINT_SHARE = 0.5;
const RIVAL_GRAZE_SHARE = 0.4;

/**
 * A rival adventurer's turn follows its own card policy (`chooseCard`): it strikes mostly, feints
 * or grazes now and then, and breaks off when it is low (cautious rivals sooner). It never tries
 * the battle of wits against the hero, and nobody is ever killed: a rival that breaks off simply
 * leaves, as a creature that gives up does.
 */
function rivalTurn(round: Round): void {
  const { fight, hero } = round;
  const { foe, rival } = fight;
  const card = chooseCard(
    {
      personality: rival!.personality,
      brains: foe.brains,
      energyShare: foe.energy / Math.max(1, foe.originalEnergy),
      foeEnergyShare: hero.energy / Math.max(1, hero.maxEnergy + hero.shield),
      foeBrains: hero.brains,
      witsUsed: true,
    },
    round.rng,
  );
  switch (card) {
    case 'slip':
      return foeLeaves(round, `${foe.name} breaks off, bruised, and limps away.`);
    case 'feint':
      return hitHero(round, foe.strength * RIVAL_FEINT_SHARE + 0.5);
    case 'graze':
      return hitHero(round, drandom(round.rng) * foe.strength * RIVAL_GRAZE_SHARE + 0.5);
    default:
      return normalHit(round);
  }
}

function chooseFoeAction(round: Round): void {
  const { fight, hero } = round;
  const { foe } = fight;
  if (fight.rival) return rivalTurn(round);
  switch (foe.special) {
    case 'dread':
      return hitHero(round, (hero.energy + fight.ward) * 1.02);
    case 'shrieker':
      return callBiggerFriend(round);
    case 'experience-eater':
      return takeExperience(round);
    case 'faerie':
      if (hero.springWater > 0) return springWaterBanishes(round);
      return normalHit(round);
    case 'none':
      return normalHit(round);
    default:
      if (fight.nextSpecial > SPECIAL_CHANCE) return normalHit(round);
      return (SPECIALS[foe.special] ?? hesitate)(round);
  }
}

function normalHit(round: Round): void {
  hitHero(round, drandom(round.rng) * round.fight.foe.strength + 0.5);
}

/** The ward takes a hit first and only what is left reaches the hero's energy. */
function hitHero(round: Round, damage: number): void {
  const { fight, hero } = round;
  const absorbed = Math.min(fight.ward, damage);
  fight.ward -= absorbed;
  hero.energy -= damage - absorbed;
  const shown = Math.round(damage);
  const note =
    absorbed >= damage && damage > 0
      ? ' The ward takes it all.'
      : absorbed > 0
        ? ' The ward softens it.'
        : '';
  say(round, {
    kind: 'foe-acted',
    damage,
    text: `${foeAtStart(round)} strikes for ${shown}.${note}`,
  });
}

function special(round: Round, text: string, damage = 0): void {
  say(round, { kind: 'foe-acted', damage, special: round.fight.foe.special, text });
}

function callBiggerFriend(round: Round): void {
  special(round, `${foeAtStart(round)} lets out a shriek and a much bigger friend wanders in.`);
  swapFoe(round, rollCreature(round.rng, SHRIEKER_FRIENDS.base, SHRIEKER_FRIENDS.interval));
}

function takeExperience(round: Round): void {
  const { hero, fight } = round;
  const taken = Math.min(hero.experience, roll(round.rng, 10, fight.foe.strength));
  hero.experience -= taken;
  special(round, `${foeAtStart(round)} nibbles ${taken} experience from your memory.`);
}

function springWaterBanishes(round: Round): void {
  round.hero.springWater -= 1;
  round.fight.foe.energy = 0;
  special(round, `A splash of spring water, and ${foeName(round)} gives in with a giggle.`);
}

function hesitate(round: Round): void {
  special(round, `${foeAtStart(round)} circles you, thinking better of it.`);
}

function drainStrength(round: Round): void {
  const { hero, fight } = round;
  const taken = Math.min(hero.strength, roll(round.rng, 1, (fight.circle - 1) / 2));
  hero.strength -= taken;
  hero.might -= taken;
  special(round, `${foeAtStart(round)} wears ${taken} of your strength thin.`);
}

/** The original's `scramblestats`: swaps two of six numbers. The draw 0 to 4 never lands on the last one. */
function scrambleStats(hero: Adventurer, rng: Rng): void {
  const values = [hero.strength, hero.mana, hero.brains, hero.magicLevel, hero.energy, hero.shadow];
  const first = roll(rng, 0, 5);
  const second = roll(rng, 0, 5);
  [values[first], values[second]] = [values[second]!, values[first]!];
  [hero.strength, hero.mana, hero.brains, hero.magicLevel, hero.energy, hero.shadow] = values as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
}

function turnGems(round: Round): void {
  const { hero } = round;
  if (hero.farglass) {
    hero.farglass = false;
    special(round, `${foeAtStart(round)} slips your farglass away with a flourish.`);
  } else if (drandom(round.rng) > 0.5) {
    // The original adds the gem count to the gold one for one, not at the gem's value; kept as written.
    hero.gold += hero.gems;
    hero.gems = 0;
    special(round, `${foeAtStart(round)} waves a hand and your gems turn to gold.`);
  } else {
    scrambleStats(hero, round.rng);
    special(round, `${foeAtStart(round)} shuffles your numbers like a deck of cards.`);
  }
}

function sendFar(round: Round): void {
  special(round, `${foeAtStart(round)} whisks you off to somewhere you have never been.`);
  round.fight.moveHero = 'far';
  foeLeaves(round, `${foeAtStart(round)} dusts off its hands and is gone.`);
}

function drinkMana(round: Round): void {
  const { hero, fight } = round;
  const taken = Math.min(hero.mana, Math.floor(roll(round.rng, 0, 7.5 * fight.circle)));
  hero.mana -= taken;
  special(round, `${foeAtStart(round)} sips ${taken} of your mana.`);
}

/**
 * The original asks whether to give the ring up. Ringward does not ask: the hero keeps the ring
 * and the foe takes a fifth of their brains instead, as the original does when the answer is no
 * (or when there is no ring to take).
 */
function huntRing(round: Round): void {
  round.hero.brains *= 0.8;
  special(round, `${foeAtStart(round)} stares so hard it clouds a fifth of your thoughts.`);
}

function stealHoard(round: Round): void {
  round.hero.gold = Math.floor(round.hero.gold / 2);
  round.hero.gems = Math.floor(round.hero.gems / 2);
  special(round, `${foeAtStart(round)} grabs half your gold and gems and flaps away.`);
  foeLeaves(round, `${foeAtStart(round)} is a speck in the sky.`);
}

function pickPocket(round: Round): void {
  round.hero.gold = Math.max(0, round.hero.gold - 1);
  special(round, `${foeAtStart(round)} lifts one gold piece and scurries off.`);
  foeLeaves(round, `${foeAtStart(round)} is already round the corner.`);
}

/** The original takes one away from the venom here instead of adding; ported as written. */
function bitePoisonMild(round: Round): void {
  round.hero.venom -= 1;
  special(round, `${foeAtStart(round)} bites you, and the sting is oddly soothing.`);
}

function nibble(round: Round): void {
  round.hero.venom += 0.25;
  special(round, `${foeAtStart(round)} nibbles your ankle and leaves a faint fever.`);
}

function leaveFumes(round: Round): void {
  round.hero.energy /= 2;
  special(round, `${foeAtStart(round)} lets out a truly terrible smell, giggles and scampers off.`);
  foeLeaves(round, `${foeAtStart(round)} is gone, trailing a green haze.`);
}

function snatchRing(round: Round): void {
  const { hero } = round;
  if (hero.ring.kind === 'none') {
    special(round, `${foeAtStart(round)} pats your pockets, finds no ring, and sulks.`);
  } else if (drandom(round.rng) > 0.1) {
    special(round, `${foeAtStart(round)} grabs for your ring, but you hold on tight.`);
  } else {
    hero.ring = { kind: 'none', duration: 0, inUse: false };
    special(round, `${foeAtStart(round)} pulls your ring off your finger and runs.`);
    foeLeaves(round, `${foeAtStart(round)} vanishes with its prize.`);
  }
}

function pierceWard(round: Round): void {
  const { hero, fight } = round;
  const damage = Math.min(roll(round.rng, 15, fight.circle * 10), hero.energy);
  hero.energy -= damage;
  special(
    round,
    `${foeAtStart(round)} slips a sting straight through your ward for ${damage}.`,
    damage,
  );
}

function eatMetal(round: Round): void {
  const { hero } = round;
  hero.crowns = 0;
  hero.sword = 0;
  hero.shield = 0;
  hero.gold = 0;
  special(
    round,
    `${foeAtStart(round)} crunches up your crowns, blade, shield and gold, and burps.`,
  );
  foeLeaves(round, `${foeAtStart(round)} wanders off, clinking.`);
}

function bitePoisonDeep(round: Round): void {
  round.hero.venom += 5;
  round.hero.quickness -= 1;
  special(
    round,
    `${foeAtStart(round)} bites deep. A strong fever sets in and your feet feel slow.`,
  );
}

function leaveFriend(round: Round): void {
  special(round, `${foeAtStart(round)} flaps off and leaves you with one of its friends.`);
  swapFoe(round, JABBERWOCK_FRIENDS[drandom(round.rng) > 0.5 ? 1 : 0]);
}

function regrow(round: Round): void {
  const { foe } = round.fight;
  foe.energy += Math.floor((foe.originalEnergy - foe.energy) / 2);
  foe.strength = foe.originalStrength;
  foe.melee = 0;
  foe.skirmish = 0;
  foe.maxSpeed = foe.originalSpeed;
  special(round, `${foeAtStart(round)} knits itself back together, a little at a time.`);
}

function blind(round: Round): void {
  const { hero } = round;
  if (hero.blind) {
    special(round, `${foeAtStart(round)} squints hard at you, but there is nothing left to dim.`);
    return;
  }
  hero.blind = true;
  special(round, `${foeAtStart(round)} flashes a light that leaves you seeing spots.`);
}

type FoeSpecial = (round: Round) => void;

const SPECIALS: Partial<Record<SpecialKind, FoeSpecial>> = {
  'strength-thief': drainStrength,
  'gem-turner': turnGems,
  sender: sendFar,
  'mana-drinker': drinkMana,
  'ring-hunter': huntRing,
  'hoard-thief': stealHoard,
  pickpocket: pickPocket,
  'venom-biter': bitePoisonMild,
  nibbler: nibble,
  fumer: leaveFumes,
  'ring-snatcher': snatchRing,
  piercer: pierceWard,
  'metal-eater': eatMetal,
  'deep-venom': bitePoisonDeep,
  jabberwock: leaveFriend,
  regrower: regrow,
  blinder: blind,
};

// ---------------------------------------------------------------------------------------------
// The hero's cards
// ---------------------------------------------------------------------------------------------

function strikeRange(hero: Adventurer): { base: number; interval: number } {
  return { base: hero.might / 2 + 5 + ringBonus(hero), interval: 1.3 * hero.might };
}

function feintRange(hero: Adventurer): { base: number; interval: number } {
  return { base: hero.might / 3 + 3 + ringBonus(hero), interval: 1.1 * hero.might };
}

function ringBonus(hero: Adventurer): number {
  return hero.ring.inUse ? hero.might : 0;
}

function grazeExperience(foe: Foe): number {
  return Math.floor(Math.floor(foe.experience / 10) * PACE.experience);
}

/** Why a card cannot be played right now, or null when it can. */
function refusalFor(
  fight: CombatFight,
  hero: Adventurer,
  card: CardId,
  options: CardOptions,
): string | null {
  if (fight.ended) return 'The fight is over.';
  if (fight.wits) return 'Answer the puzzle first.';
  if (card === 'wits' && fight.witsUsed) return 'You have already tried that this fight.';
  if (card === 'spell') return spellRefusal(fight, hero, options);
  return null;
}

function ringRefusal(hero: Adventurer, fight: CombatFight): string | null {
  const { kind, inUse } = hero.ring;
  if (fight.rival) return 'A ring does nothing in a duel.';
  if (kind === 'none') return 'You carry no ring.';
  if (kind === 'spoiled') return 'The ring has spoiled and will not answer.';
  return inUse ? 'The ring is already on.' : null;
}

function spellRefusal(fight: CombatFight, hero: Adventurer, options: CardOptions): string | null {
  const { spell } = options;
  if (spell === 'ring') return ringRefusal(hero, fight);
  if (!spell || !(spell in ORIGINAL.spells)) return 'Choose a spell first.';
  const cost = ORIGINAL.spells[spell];
  if (hero.magicLevel < cost.level) return 'You do not know that spell yet.';
  if (spell === 'bolt') {
    return boltMana(hero, options) < 1 ? 'Spend at least one point of mana on a bolt.' : null;
  }
  if (spell !== 'all-or-nothing' && hero.mana < cost.mana) return 'Not enough mana for that spell.';
  return null;
}

function boltMana(hero: Adventurer, options: CardOptions): number {
  const wanted = Math.floor(options.mana ?? hero.mana);
  return Math.max(0, Math.min(wanted, Math.floor(hero.mana)));
}

export function playCard(
  fight: CombatFight,
  hero: Adventurer,
  card: CardId,
  options: CardOptions = {},
): Happening[] {
  const reason = refusalFor(fight, hero, card, options);
  if (reason) return [{ kind: 'refused', reason }];

  const round = openRound(fight, hero);
  fight.lines = [];
  switch (card) {
    case 'strike':
      strike(round);
      break;
    case 'feint':
      feint(round);
      break;
    case 'slip':
      slip(round);
      break;
    case 'spell':
      castSpell(round, options);
      break;
    case 'graze':
      graze(round);
      break;
    case 'wits':
      openWits(round);
      return closeRound(round);
  }
  runTurns(round);
  return closeRound(round);
}

/** Subtracts from the foe; a dread or shrieker that survives the blow answers at once. */
function hitFoe(round: Round, damage: number): void {
  const { foe } = round.fight;
  foe.energy -= damage;
  if (foe.energy > 0 && actsOnlyWhenHit(foe)) foeTurn(round);
}

function heroSays(
  round: Round,
  card: CardId,
  damage: number,
  text: string,
  spell?: HandOption,
): void {
  const happening: Happening = { kind: 'hero-acted', card, damage, text };
  if (spell) happening.spell = spell;
  say(round, happening);
}

function strike(round: Round): void {
  const { foe } = round.fight;
  const { base, interval } = strikeRange(round.hero);
  const damage = roll(round.rng, base, interval);
  foe.melee += damage;
  foe.strength =
    foe.originalStrength - ((foe.melee / foe.originalEnergy) * foe.originalStrength) / 4;
  heroSays(round, 'strike', damage, `You strike ${foeName(round)} for ${damage}.`);
  hitFoe(round, damage);
}

function feint(round: Round): void {
  const { foe } = round.fight;
  const { base, interval } = feintRange(round.hero);
  const damage = roll(round.rng, base, interval);
  foe.skirmish += damage;
  foe.maxSpeed = foe.originalSpeed - ((foe.skirmish / foe.originalEnergy) * foe.originalSpeed) / 4;
  heroSays(
    round,
    'feint',
    damage,
    `You feint and cut ${foeName(round)} for ${damage}, and it slows.`,
  );
  hitFoe(round, damage);
}

function slip(round: Round): void {
  const { fight, hero } = round;
  const { foe } = fight;
  const alwaysWorks = actsOnlyWhenHit(foe);
  const outpaces = () =>
    drandom(round.rng) * hero.speed * hero.brains > drandom(round.rng) * foe.speed * foe.brains;
  if (slipIsSure(fight.circle, fight.fullDanger) || (foe.special !== 'mimic' && (alwaysWorks || outpaces()))) {
    foe.energy = 0;
    foe.experience = 0;
    foe.treasureType = 0;
    foe.flock = 0;
    fight.moveHero = 'near';
    say(round, { kind: 'fled', text: 'You slip away through the undergrowth.' });
    endFight(round, 'slipped');
  } else {
    heroSays(round, 'slip', 0, `${foeAtStart(round)} is still right behind you!`);
  }
}

function graze(round: Round): void {
  const { fight, hero } = round;
  const { foe } = fight;
  const damage = 1 + hero.sword;
  const taken = grazeExperience(foe);
  hero.experience += taken;
  foe.experience *= 0.92;
  foe.maxSpeed += 2;
  foe.speed = foe.speed < 0 ? 0 : foe.speed + 2;
  if (foe.special === 'dread') {
    hero.quickness /= 2;
    fight.moveHero = 'far';
    heroSays(
      round,
      'graze',
      damage,
      `You nick ${foeName(round)}, and it is furious. It sends you far away.`,
    );
    foeLeaves(round, `${foeAtStart(round)} is gone in a swirl of cold air.`);
    return;
  }
  heroSays(
    round,
    'graze',
    damage,
    `You graze ${foeName(round)} for ${damage} and learn a little (+${taken} experience).`,
  );
  hitFoe(round, damage);
}

function openWits(round: Round): void {
  const { fight, hero } = round;
  fight.wits = createPuzzle(round.rng, witsDifficulty(hero.brains, fight.foe.brains));
  heroSays(round, 'wits', 0, `You look ${foeName(round)} in the eye and pose a puzzle.`);
}

/**
 * Settles the battle of wits once the answer is in (`-1` when the time ran out). A right answer
 * makes the foe yield; a wrong one spends the turn.
 */
export function answerWits(fight: CombatFight, hero: Adventurer, option: number): Happening[] {
  if (!fight.wits || fight.ended)
    return [{ kind: 'refused', reason: 'There is no puzzle to answer.' }];
  const round = openRound(fight, hero);
  fight.lines = [];
  const solved = option === fight.wits.answer;
  fight.wits = null;
  fight.witsUsed = true;
  if (solved) {
    const damage = Math.max(0, fight.foe.energy);
    fight.foe.energy = 0;
    heroSays(round, 'wits', damage, `Solved! ${capitalised(foeName(round))} blinks, laughs and yields.`);
  } else {
    const line =
      option < 0
        ? 'Time ran out, and it saw through you.'
        : `${foeAtStart(round)} saw through you.`;
    heroSays(round, 'wits', 0, line);
  }
  runTurns(round);
  return closeRound(round);
}

// ---------------------------------------------------------------------------------------------
// Spells
// ---------------------------------------------------------------------------------------------

function castSpell(round: Round, options: CardOptions): void {
  const spell = options.spell!;
  if (spell === 'ring') return putOnRing(round);
  switch (spell) {
    case 'all-or-nothing':
      return allOrNothing(round);
    case 'bolt':
      return bolt(round, options);
    case 'ward':
      return spendAndCast(round, spell, wardUp);
    case 'transform':
      return spendAndCast(round, spell, transform);
    case 'might':
      return spendAndCast(round, spell, strengthen);
    case 'unseen':
      return spendAndCast(round, spell, fade);
    case 'send-away':
      return spendAndCast(round, spell, sendAway);
    case 'hold':
      return spendAndCast(round, spell, hold);
  }
}

/**
 * The original's "use ring": the ring goes in use for the rest of the fight, adding the hero's
 * might to every strike and feint, and a ring that fades loses one from its duration for each
 * press (the original's quirk: duration only counts down here, never while it sits unused).
 * A ring that has run out is settled when the fight ends, so it still works for this one.
 */
function putOnRing(round: Round): void {
  const { hero } = round;
  hero.ring.inUse = true;
  if (hero.ring.kind !== 'unfading') hero.ring.duration -= 1;
  const spent = hero.ring.duration <= 0 && hero.ring.kind !== 'unfading';
  const warning = !spent
    ? ''
    : hero.ring.kind === 'bad'
      ? ' It turns cold at the edges; this is the last time it will behave.'
      : ' It is nearly spent; this is its last fight.';
  say(round, {
    kind: 'ring',
    what: 'put-on',
    text: `You slip the ring on. Your arms feel twice as strong.${warning}`,
  });
}

function spendAndCast(round: Round, spell: SpellId, effect: (round: Round) => void): void {
  round.hero.mana -= ORIGINAL.spells[spell].mana;
  effect(round);
}

function allOrNothing(round: Round): void {
  const { fight, hero } = round;
  const { foe } = fight;
  let damage = 0;
  if (drandom(round.rng) < 0.25) {
    damage = foe.energy * 1.01 + 1;
    if (foe.special === 'dread') damage *= 0.9;
    heroSays(
      round,
      'spell',
      damage,
      `The bold spell lands, and ${foeName(round)} reels.`,
      'all-or-nothing',
    );
  } else {
    foe.strength *= 2;
    foe.originalStrength = foe.strength;
    foe.maxSpeed *= 2;
    foe.originalSpeed *= 2;
    foe.speed = Math.max(1, foe.speed * 2);
    heroSays(
      round,
      'spell',
      0,
      `The bold spell turns back, and ${foeName(round)} grows stronger and quicker.`,
      'all-or-nothing',
    );
  }
  if (hero.mana >= ORIGINAL.spells['all-or-nothing'].mana)
    hero.mana -= ORIGINAL.spells['all-or-nothing'].mana;
  hitFoe(round, damage);
}

function bolt(round: Round, options: CardOptions): void {
  const { fight, hero } = round;
  const spent = boltMana(hero, options);
  hero.mana -= spent;
  const damage =
    fight.foe.special === 'dread'
      ? 0
      : spent * roll(round.rng, 15, Math.sqrt(hero.magicLevel / 3 + 1));
  heroSays(round, 'spell', damage, `A bolt of light leaves your hand for ${damage}.`, 'bolt');
  hitFoe(round, damage);
}

function wardUp(round: Round): void {
  const { fight, hero } = round;
  fight.ward = (hero.maxEnergy + hero.shield) * 4.2 + 45;
  heroSays(round, 'spell', 0, 'A shimmering ward rises around you.', 'ward');
}

function transform(round: Round): void {
  heroSays(
    round,
    'spell',
    0,
    `${foeAtStart(round)} blurs and becomes something else.`,
    'transform',
  );
  swapFoe(round, rollCreature(round.rng, 0, 100));
}

function strengthen(round: Round): void {
  const { hero } = round;
  hero.might += (1.2 * (hero.strength + hero.sword) + 5 - hero.might) / 2;
  heroSays(
    round,
    'spell',
    0,
    `Strength surges through your arms (${Math.round(hero.might)}).`,
    'might',
  );
}

function fade(round: Round): void {
  const { hero } = round;
  hero.speed += (1.2 * (hero.quickness + hero.quicksilver) + 5 - hero.speed) / 2;
  heroSays(
    round,
    'spell',
    0,
    `You flicker and feel light on your feet (${Math.round(hero.speed)}).`,
    'unseen',
  );
}

function sendAway(round: Round): void {
  const { fight, hero } = round;
  const { foe } = fight;
  if (hero.brains + hero.magicLevel < (foe.experience / 200) * drandom(round.rng)) {
    fight.moveHero = 'far';
    heroSays(round, 'spell', 0, 'The spell turns back on you and sends you far away.', 'send-away');
    foeLeaves(round, `${foeAtStart(round)} watches you go.`);
    return;
  }
  if (drandom(round.rng) < 0.3) foe.treasureType = 0;
  foe.energy = 0;
  heroSays(round, 'spell', 0, `${foeAtStart(round)} is whisked away.`, 'send-away');
}

function hold(round: Round): void {
  const { hero } = round;
  const { foe } = round.fight;
  if (hero.magicLevel > (foe.experience / 1000) * drandom(round.rng)) {
    foe.speed = -2;
    heroSays(round, 'spell', 0, `${foeAtStart(round)} freezes in place.`, 'hold');
  } else {
    heroSays(round, 'spell', 0, `${foeAtStart(round)} shrugs the spell off.`, 'hold');
  }
}

// ---------------------------------------------------------------------------------------------
// What the cards show
// ---------------------------------------------------------------------------------------------

/** The values `floor(base + interval · u)` can take, and the exact chance of reaching `need`. */
function damageRange(base: number, interval: number, foeEnergy: number): DamageRange {
  const min = Math.floor(base);
  const max = Math.max(min, Math.ceil(base + interval) - 1);
  const need = Math.ceil(foeEnergy);
  const endsFight =
    interval <= 0 ? (min >= need ? 1 : 0) : clamp01((base + interval - need) / interval);
  return { min, max, endsFight };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function slipChance(fight: CombatFight, hero: Adventurer): number {
  const { foe } = fight;
  if (slipIsSure(fight.circle, fight.fullDanger)) return 1;
  if (foe.special === 'mimic') return 0;
  if (actsOnlyWhenHit(foe)) return 1;
  return contestChance(hero.speed * hero.brains, foe.speed * foe.brains);
}

function ringOption(fight: CombatFight, hero: Adventurer): SpellOption | null {
  if (fight.rival || hero.ring.kind === 'none') return null;
  const reason = ringRefusal(hero, fight);
  const option: SpellOption = {
    id: 'ring',
    label: 'Put on the ring',
    level: 0,
    mana: 0,
    available: reason === null,
  };
  if (reason) option.reason = reason;
  return option;
}

function spellOptions(fight: CombatFight, hero: Adventurer): SpellOption[] {
  const spells = SPELL_ORDER.filter((id) => hero.magicLevel >= ORIGINAL.spells[id].level).map(
    (id) => {
      const { level, mana } = ORIGINAL.spells[id];
      const option: SpellOption = { id, label: SPELL_LABELS[id], level, mana, available: true };
      if (id === 'all-or-nothing') option.chance = 0.25;
      if (id === 'bolt') {
        const sides = Math.sqrt(hero.magicLevel / 3 + 1);
        option.damagePerMana = { min: 15, max: Math.max(15, Math.ceil(15 + sides) - 1) };
        option.available = hero.mana >= 1;
      } else if (id !== 'all-or-nothing') {
        option.available = hero.mana >= mana;
      }
      if (!option.available) option.reason = 'Not enough mana.';
      return option;
    },
  );
  const ring = ringOption(fight, hero);
  return ring ? [...spells, ring] : spells;
}

/** Everything the card hand shows, with honest numbers worked out exactly. */
export function cardInfo(fight: CombatFight, hero: Adventurer): CardInfo[] {
  const over = fight.ended !== null;
  const blocked = over ? 'The fight is over.' : fight.wits ? 'Answer the puzzle first.' : undefined;
  const base = (card: CardId): CardInfo => ({
    card,
    label: CARD_LABELS[card],
    available: !blocked,
  });
  const withReason = (info: CardInfo): CardInfo => (blocked ? { ...info, reason: blocked } : info);

  const strikeSpec = strikeRange(hero);
  const feintSpec = feintRange(hero);
  const grazeDamage = 1 + hero.sword;
  const spells = spellOptions(fight, hero);
  const canCast = !blocked && spells.some((spell) => spell.available);
  const witsReason = fight.witsUsed ? 'Already tried this fight.' : blocked;

  return [
    withReason({
      ...base('strike'),
      damage: damageRange(strikeSpec.base, strikeSpec.interval, fight.foe.energy),
    }),
    withReason({
      ...base('feint'),
      damage: damageRange(feintSpec.base, feintSpec.interval, fight.foe.energy),
    }),
    withReason({ ...base('slip'), chance: slipChance(fight, hero) }),
    {
      ...base('spell'),
      available: canCast,
      spells,
      ...(canCast ? {} : { reason: blocked ?? 'You know no spell you can cast.' }),
    },
    withReason({
      ...base('graze'),
      damage: {
        min: grazeDamage,
        max: grazeDamage,
        endsFight: grazeDamage >= fight.foe.energy ? 1 : 0,
      },
      experience: grazeExperience(fight.foe),
    }),
    {
      ...base('wits'),
      available: !witsReason,
      ...(witsReason ? { reason: witsReason } : {}),
    },
  ];
}

/** Who acts next, from the pairs already rolled. The first entry is the hero's turn now. */
export function turnStrip(fight: CombatFight, hero: Adventurer, length = 6): ('hero' | 'foe')[] {
  if (fight.ended) return [];
  const strip: ('hero' | 'foe')[] = ['hero'];
  let speed = fight.foe.speed;
  for (const pair of fight.order.queue) {
    if (strip.length >= length) break;
    speed = Math.min(speed + 1, fight.foe.maxSpeed);
    const foeActs = pair[0] * speed > pair[1] * hero.speed && !actsOnlyWhenHit(fight.foe);
    strip.push(foeActs ? 'foe' : 'hero');
  }
  return strip;
}

/** The icon over the foe: what its next action will be. */
export function intent(fight: CombatFight): Intent {
  const { foe } = fight;
  if (foe.special === 'shrieker') return 'shriek';
  if (foe.special === 'experience-eater') return 'special';
  if (SPECIAL_EVERY_TURN.includes(foe.special)) return 'attack';
  if (fight.nextSpecial > SPECIAL_CHANCE) return 'attack';
  return foe.special === 'regrower' ? 'regrow' : 'special';
}
