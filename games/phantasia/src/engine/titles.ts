import type { Rng } from '@usr-games/kit';
import { cellOf } from './world';
import { LEAGUE_UNITS, leagueWords } from './rivals/league';
import { remember } from './rivals/memory';
import { grailPlace } from './rivals/realm';
import {
  HERO,
  type Decree,
  type DecreeKind,
  type MemoryKind,
  type RealmState,
  type RivalState,
  type RulerWord,
} from './rivals/types';
import { roll } from './roll';
import type { Adventurer, Cell, Happening } from './types';

/**
 * The rules of titles and powers, one set for the hero and for rivals alike (the original's
 * kings, council and top title, renamed): who sits on the throne, the ruler's decrees and taxes,
 * the Circle of Sages, the Grail and the Lightbearer. Everything works in place on the `Court`,
 * which the caller has already copied, and returns the happenings it caused.
 */

export interface Court {
  realm: RealmState;
  hero: Adventurer;
  day: number;
  /** How the hero is addressed when ruling: the person's pick. */
  heroWord: RulerWord;
}

export const MAX_VOIDS = 20;
export const TAX_PERCENT = 7;
export const CIRCLE_MANA_COST = 1000;
/**
 * One look through the Farglass. The original asks the Circle's full 1000; at that price the
 * hot-and-cold hunt is ground out in rests rather than played, so a reading is a tenth of it.
 */
export const FARGLASS_READING_MANA = 100;
export const CIRCLE_LIVES = 3;
export const LIGHTBEARER_LIVES = 5;
export const THRONE_CELL: Cell = { cx: 0, cy: 0 };
/** What the hero's own tax on a purse or find is. */
const TAX_SHARE = TAX_PERCENT / 100;

export type PowerId =
  | 'send-away'
  | 'hex'
  | 'void'
  | 'gift'
  | 'collect-taxes'
  | 'heal'
  | 'seek-grail'
  | 'bless'
  | 'relocate'
  | 'send-creature'
  | 'banish';

export function isRivalId(id: string): boolean {
  return id !== HERO;
}

export function rivalOf(realm: RealmState, id: string): RivalState | null {
  return realm.rivals.find((rival) => rival.adventurer.id === id) ?? null;
}

export function actorOf(court: Court, id: string): Adventurer | null {
  return id === HERO ? court.hero : (rivalOf(court.realm, id)?.adventurer ?? null);
}

export function nameOf(court: Court, id: string): string {
  return id === HERO ? court.hero.name : (actorOf(court, id)?.name ?? 'Someone');
}

export function cellOfActor(adventurer: Adventurer): Cell {
  return cellOf(adventurer.x, adventurer.y);
}

const sameCell = (a: Cell, b: Cell): boolean => a.cx === b.cx && a.cy === b.cy;

/** A rival's own word for ruling, steady for its whole life: from its id. */
export function rulerWordOf(court: Court, id: string): RulerWord {
  if (id === HERO) return court.heroWord;
  const digits = id.replace(/\D/g, '');
  return Number(digits || 0) % 2 === 0 ? 'King' : 'Queen';
}

/** "Queen Maren" for the ruler, the plain name for anyone else. */
export function styledName(court: Court, id: string): string {
  const { throne } = court.realm;
  return throne.ruler === id ? `${throne.word} ${nameOf(court, id)}` : nameOf(court, id);
}

/** Pays the tax on a coin gain into the actor's tally; the sweep moves it to the pot. */
export function taxCoins(actor: Adventurer, gain: number): number {
  const tax = gain * TAX_SHARE;
  actor.gold -= tax;
  actor.taxPaid = (actor.taxPaid ?? 0) + tax;
  return tax;
}

/** Moves every tally into the realm's tax pot and ledger. */
export function sweepTaxes(court: Court): void {
  const { realm } = court;
  const payers: [string, Adventurer][] = [
    [HERO, court.hero],
    ...realm.rivals.map((rival): [string, Adventurer] => [rival.adventurer.id, rival.adventurer]),
  ];
  for (const [id, actor] of payers) {
    const paid = actor.taxPaid ?? 0;
    if (paid <= 0) continue;
    realm.taxPot += paid;
    realm.taxLedger[id] = (realm.taxLedger[id] ?? 0) + paid;
    actor.taxPaid = 0;
  }
}

// ---------------------------------------------------------------------------------------------
// The throne
// ---------------------------------------------------------------------------------------------

function changeRuler(court: Court, to: string | null, word: RulerWord): void {
  const { realm, day } = court;
  realm.throneHistory.push({ day, from: realm.throne.ruler, to });
  realm.throne = { ruler: to, since: day, word };
  realm.voids = [];
}

/** Anyone who is the ruler but no longer wears the title (joined the Circle, banished) leaves the throne empty. */
export function reconcileThrone(court: Court): void {
  const ruler = court.realm.throne.ruler;
  if (ruler === null) return;
  const actor = actorOf(court, ruler);
  if (!actor || actor.title !== 'ruler') changeRuler(court, null, court.realm.throne.word);
}

export type ClaimOutcome = 'crowned' | 'refused' | 'ineligible';

/**
 * A crown holder enters the Throne Hill. The throne passes to them if it is empty or its ruler is
 * away; a ruler who is present refuses the newcomer. The old ruler loses the title and one crown,
 * and every void trap is cleared (the original's rules).
 */
export function claimThrone(
  court: Court,
  claimantId: string,
): { outcome: ClaimOutcome; happenings: Happening[] } {
  const claimant = actorOf(court, claimantId);
  const { throne } = court.realm;
  const eligible =
    claimant &&
    claimant.crowns > 0 &&
    (claimant.title === 'none' || claimant.title === 'ruler') &&
    throne.ruler !== claimantId;
  if (!eligible) return { outcome: 'ineligible', happenings: [] };

  const sitting = throne.ruler ? actorOf(court, throne.ruler) : null;
  if (sitting && sameCell(cellOfActor(sitting), THRONE_CELL)) {
    return { outcome: 'refused', happenings: [] };
  }

  const happenings: Happening[] = [];
  if (sitting && throne.ruler) {
    sitting.title = 'none';
    sitting.crowns = Math.max(0, sitting.crowns - 1);
    if (throne.ruler === HERO) {
      happenings.push({
        kind: 'throne-lost',
        text: `${nameOf(court, claimantId)} has taken the throne while you were away.`,
      });
    }
  }
  claimant.title = 'ruler';
  const word = rulerWordOf(court, claimantId);
  changeRuler(court, claimantId, word);
  const name = claimant.name;
  happenings.push({
    kind: 'crowned',
    who: claimantId,
    name,
    word,
    text:
      claimantId === HERO
        ? `You are crowned. From today you are ${word} ${name}.`
        : `${word} ${name} has taken the throne.`,
  });
  return { outcome: 'crowned', happenings };
}

// ---------------------------------------------------------------------------------------------
// Taxes
// ---------------------------------------------------------------------------------------------

const TAX_MEMORY = { floor: 0.4, reach: 1.2, scale: 300 };

/** Collecting takes the whole pot, untaxed. Everyone who paid since the last time remembers it. */
export function collectTaxes(
  court: Court,
  rulerId: string,
): { amount: number; happenings: Happening[] } {
  const { realm } = court;
  const ruler = actorOf(court, rulerId)!;
  sweepTaxes(court);
  const amount = Math.floor(realm.taxPot);
  ruler.gold += amount;
  realm.taxPot -= amount;
  for (const [payerId, paid] of Object.entries(realm.taxLedger)) {
    const payer = rivalOf(realm, payerId);
    if (!payer || payerId === rulerId) continue;
    const scale = TAX_MEMORY.floor + (TAX_MEMORY.reach * paid) / (paid + TAX_MEMORY.scale);
    payer.mind.memories = remember(payer.mind.memories, payer.mind.personality, {
      kind: 'taxed',
      about: rulerId,
      day: court.day,
      scale,
    });
  }
  realm.taxLedger = {};
  return {
    amount,
    happenings: [
      {
        kind: 'taxes-collected',
        amount,
        by: rulerId,
        text:
          rulerId === HERO
            ? `You collect the realm's taxes: ${amount} gold.`
            : `${styledName(court, rulerId)} collects the realm's taxes.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// Decrees
// ---------------------------------------------------------------------------------------------

const MEMORY_FOR_DECREE: Record<DecreeKind, MemoryKind> = {
  'send-away': 'sent-away',
  hex: 'hexed',
  gift: 'gifted',
  heal: 'helped',
  bless: 'helped',
  relocate: 'sent-away',
  'send-creature': 'hexed',
};

export function hasPendingDecree(realm: RealmState, target: string): boolean {
  return realm.decrees.some((decree) => decree.target === target);
}

/**
 * Lays a decree on a target. Refused (with a plain reason) for a target that does not exist, for
 * oneself, or for a target that already has one waiting. A rival target remembers it at once.
 */
export function issueDecree(
  court: Court,
  by: string,
  target: string,
  kind: DecreeKind,
  extra: { amount?: number; monster?: number } = {},
): string | null {
  const { realm } = court;
  const issuer = actorOf(court, by);
  if (!issuer || !actorOf(court, target)) return 'There is no one of that name to reach.';
  if (target === by) return 'A decree cannot be laid on yourself.';
  if (hasPendingDecree(realm, target)) return 'A decree is already waiting on them.';
  if (kind === 'gift') {
    const gold = Math.floor(extra.amount ?? 0);
    if (gold < 1) return 'Say how much to give.';
    if (gold > issuer.gold) return 'You do not have that much gold to give.';
    issuer.gold -= gold;
    extra = { ...extra, amount: gold };
  }
  const decree: Decree = {
    target,
    kind,
    by,
    byWord: styledName(court, by),
    day: court.day,
    ...extra,
  };
  realm.decrees.push(decree);
  const rival = rivalOf(realm, target);
  if (rival) {
    rival.mind.memories = remember(rival.mind.memories, rival.mind.personality, {
      kind: MEMORY_FOR_DECREE[kind],
      about: by,
      day: court.day,
      gold: extra.amount,
    });
  }
  return null;
}

export interface DecreeEffect {
  happenings: Happening[];
  /** What the caller must do to the target's place, if anything. */
  move: 'far' | 'outward' | 'creature' | null;
}

function decreeText(
  decree: Decree,
  targetIsHero: boolean,
  targetName: string,
  what: string,
): string {
  const who = targetIsHero ? 'you' : targetName;
  return `${decree.byWord}'s decree ${what.replace('{who}', who)}`;
}

/** Applies a waiting decree's effect on the target's numbers and says what it did. */
export function applyDecree(court: Court, decree: Decree): DecreeEffect {
  const { realm } = court;
  realm.decrees = realm.decrees.filter((other) => other !== decree);
  const target = actorOf(court, decree.target);
  if (!target) return { happenings: [], move: null };
  const isHero = decree.target === HERO;
  const say = (what: string): Happening => ({
    kind: 'decree',
    by: decree.by,
    target: decree.target,
    power: decree.kind,
    text: decreeText(decree, isHero, target.name, what),
  });
  switch (decree.kind) {
    case 'send-away':
      if (target.charms > 0) {
        target.charms -= 1;
        return {
          happenings: [say('is turned aside by a charm.')],
          move: null,
        };
      }
      return { happenings: [say('sends {who} far away.')], move: 'far' };
    case 'hex':
      if (target.blessing) {
        target.blessing = false;
        return { happenings: [say('is turned aside by a blessing.')], move: null };
      }
      target.venom += 2;
      target.energy = Math.min(target.energy, 10);
      target.maxEnergy *= 0.95;
      return { happenings: [say('lays a hex on {who}: weary and unwell.')], move: null };
    case 'gift':
      target.gold += decree.amount ?? 0;
      return {
        happenings: [say(`gives {who} ${decree.amount ?? 0} gold.`)],
        move: null,
      };
    case 'heal':
      healActor(target);
      return { happenings: [say('heals {who}.')], move: null };
    case 'bless':
      blessActor(target);
      return { happenings: [say('blesses {who}.')], move: null };
    case 'relocate':
      return { happenings: [say('moves {who} outward.')], move: 'outward' };
    case 'send-creature':
      return { happenings: [say('sends a creature after {who}.')], move: 'creature' };
  }
}

/** The Circle's heal: full energy and a quarter point less venom, which may go below zero. */
export function healActor(actor: Adventurer): void {
  actor.energy = actor.maxEnergy + actor.shield;
  actor.venom -= 0.25;
}

/** The Lightbearer's blessing, as the original's: more energy, mana and a little of everything. */
export function blessActor(actor: Adventurer): void {
  actor.maxEnergy *= 1.05;
  actor.energy = actor.maxEnergy + actor.shield;
  actor.mana += 500;
  actor.strength += 0.5;
  actor.brains += 0.5;
  actor.magicLevel += 0.5;
  actor.venom = Math.min(actor.venom, 0.5);
}

// ---------------------------------------------------------------------------------------------
// Voids
// ---------------------------------------------------------------------------------------------

export function setVoid(court: Court, by: string, cell: Cell): string | null {
  const { realm } = court;
  if (sameCell(cell, THRONE_CELL)) return 'Not on the throne hill itself.';
  if (realm.voids.length >= MAX_VOIDS) return `There are already ${MAX_VOIDS} voids laid.`;
  if (realm.voids.some((trap) => sameCell(trap.cell, cell))) return 'A void already lies there.';
  realm.voids.push({ cell, by, day: court.day });
  return null;
}

/** Stepping into a void: mana ÷3, energy ÷2, gold ÷1.25; the void is spent. Returns the happening, or null. */
export function hitVoid(court: Court, id: string, cell: Cell): Happening | null {
  const { realm } = court;
  const index = realm.voids.findIndex((trap) => sameCell(trap.cell, cell));
  const actor = actorOf(court, id);
  if (index < 0 || !actor) return null;
  realm.voids.splice(index, 1);
  actor.mana /= 3;
  actor.energy = Math.max(1, actor.energy / 2);
  actor.gold = Math.floor(actor.gold / 1.25);
  const isHero = id === HERO;
  return {
    kind: 'void-hit',
    who: id,
    text: isHero
      ? 'The ground drinks the strength from you: a void. You stagger out of it.'
      : `${actor.name} stumbles into a void and staggers out of it.`,
  };
}

// ---------------------------------------------------------------------------------------------
// The Circle, the Grail and the Lightbearer
// ---------------------------------------------------------------------------------------------

export function isCircle(actor: Adventurer): boolean {
  return actor.title === 'sage' || actor.title === 'lightbearer';
}

/** Notes a title that has just changed to the Circle: a happening, and the throne vacated if it was theirs. */
export function noticeCircle(court: Court, id: string, before: Adventurer['title']): Happening[] {
  const actor = actorOf(court, id);
  if (!actor || before === 'sage' || before === 'lightbearer' || actor.title !== 'sage') return [];
  reconcileThrone(court);
  return [
    {
      kind: 'joined-circle',
      who: id,
      name: actor.name,
      text:
        id === HERO
          ? 'The Circle of Sages welcomes you. Three lives are yours, and old powers wake.'
          : `${actor.name} has joined the Circle of Sages.`,
    },
  ];
}

/**
 * Actual distance plus ROLL(-d/10, d/5), in leagues. The original rolls the error on the plane's
 * own units; rolling it on whole leagues would make the glass read true or a full league short
 * near the Grail.
 */
export function grailReadingFor(court: Court, from: Adventurer, rng: Rng): number {
  const { grail } = court.realm;
  const distance = Math.hypot(from.x - grail.x, from.y - grail.y);
  return Math.max(0, distance + roll(rng, -distance / 10, distance / 5)) / LEAGUE_UNITS;
}

export function seekGrail(court: Court, seeker: Adventurer, rng: Rng): Happening {
  const leagues = grailReadingFor(court, seeker, rng);
  const text = `Through the Farglass the Grail looks ${leagueWords(leagues)} away.`;
  if (seeker === court.hero) court.realm.lastReading = { day: court.day, leagues, text };
  return { kind: 'grail-near', leagues, text };
}

/** The chance the Grail turns a Circle member away: min(1, 2 × Shadow). */
export function grailTurnAwayChance(shadow: number): number {
  return Math.min(1, 2 * shadow);
}

export function onGrailCell(court: Court, actor: Adventurer): boolean {
  return sameCell(cellOfActor(actor), cellOf(court.realm.grail.x, court.realm.grail.y));
}

/** The words of the choice before touching the Grail, with the honest odds. */
export function grailTestWords(actor: Adventurer): string {
  if (!isCircle(actor)) {
    return 'The Grail hums. You are not yet of the Circle, so it will only stir your Shadow and lend a little mana, then leave.';
  }
  if (actor.title === 'lightbearer') return 'The Grail has nothing more to ask of a Lightbearer.';
  const percent = Math.round(grailTurnAwayChance(actor.shadow) * 100);
  return `Your Shadow gives about a ${percent} % chance the Grail turns you away. If it does, every number drops to 1, you start again at level 0, and the road is long. Touch it?`;
}

function touchedGrail(court: Court): void {
  const { realm } = court;
  realm.grailTouches += 1;
  realm.grail = grailPlace(realm.seed, realm.grailTouches);
}

/** Touching the Grail. The Grail jumps afterwards, whatever came of it. */
export function touchGrail(
  court: Court,
  id: string,
  rng: Rng,
): { outcome: 'passed' | 'turned-away' | 'stirred' | 'nothing'; happenings: Happening[] } {
  const actor = actorOf(court, id)!;
  const isHero = id === HERO;
  const grailTouched = (
    outcome: 'passed' | 'turned-away' | 'stirred',
    text: string,
  ): Happening => ({ kind: 'grail-touched', who: id, outcome, text });

  if (actor.title === 'lightbearer') return { outcome: 'nothing', happenings: [] };
  if (!isCircle(actor)) {
    actor.shadow *= actor.shadow;
    actor.mana += 1000;
    touchedGrail(court);
    return {
      outcome: 'stirred',
      happenings: [
        grailTouched(
          'stirred',
          isHero
            ? 'The Grail stirs your Shadow and lends you a little mana. It is not your hour.'
            : `${actor.name} touches the Grail and comes away unchanged.`,
        ),
      ],
    };
  }

  const turnedAway = rng.next() < grailTurnAwayChance(actor.shadow);
  touchedGrail(court);
  if (turnedAway) {
    actor.strength = actor.mana = actor.energy = actor.maxEnergy = 1;
    actor.magicLevel = actor.brains = actor.experience = actor.quickness = 1;
    actor.level = 0;
    actor.x = 1;
    actor.y = 1;
    return {
      outcome: 'turned-away',
      happenings: [
        grailTouched(
          'turned-away',
          isHero
            ? 'The Grail turns you away. Everything you were is a whisper, and you stand at the foot of the hill again.'
            : `${actor.name} is turned away by the Grail and begins again.`,
        ),
      ],
    };
  }

  const happenings: Happening[] = [];
  const previous = court.realm.lightbearer;
  if (previous && previous !== id) {
    const old = actorOf(court, previous);
    if (old) old.title = 'sage';
  }
  actor.title = 'lightbearer';
  actor.lives = LIGHTBEARER_LIVES;
  court.realm.lightbearer = id;
  happenings.push(
    grailTouched(
      'passed',
      isHero
        ? 'The Grail knows you. Light pours through you, and you are a Lightbearer.'
        : `${actor.name} has become the Lightbearer.`,
    ),
    {
      kind: 'lightbearer',
      who: id,
      name: actor.name,
      text: `${actor.name} is the Lightbearer.`,
    },
  );
  return { outcome: 'passed', happenings };
}

/**
 * A fall with lives left spends one; a Lightbearer with none is demoted to the Circle instead
 * (brains = level / 25, max energy ÷ 5, no sword or quicksilver); anyone else is done.
 */
export function spendLifeOrDemote(court: Court, actor: Adventurer): 'life' | 'demoted' | 'none' {
  if (actor.lives > 0) {
    actor.lives -= 1;
    actor.energy = actor.maxEnergy + actor.shield;
    return 'life';
  }
  if (actor.title === 'lightbearer') {
    actor.title = 'sage';
    actor.brains = actor.level / 25;
    actor.maxEnergy /= 5;
    actor.energy = actor.maxEnergy + actor.shield;
    actor.sword = 0;
    actor.quicksilver = 0;
    if (court.realm.lightbearer === (actor === court.hero ? HERO : actor.id)) {
      court.realm.lightbearer = null;
    }
    return 'demoted';
  }
  return 'none';
}

/** Banishes a rival to the Hall of Heroes: it leaves the realm, whole, for part 5 to keep. */
export function banishRival(court: Court, id: string): Happening[] {
  const { realm } = court;
  const index = realm.rivals.findIndex((rival) => rival.adventurer.id === id);
  if (index < 0) return [];
  const [gone] = realm.rivals.splice(index, 1);
  realm.banished.push(gone!);
  realm.decrees = realm.decrees.filter((decree) => decree.target !== id && decree.by !== id);
  delete realm.known[id];
  reconcileThrone(court);
  if (realm.lightbearer === id) realm.lightbearer = null;
  return [
    {
      kind: 'banished',
      rival: id,
      name: gone!.adventurer.name,
      text: `${gone!.adventurer.name} is banished to the Hall of Heroes, safe and sound.`,
    },
  ];
}
