import { restoreRng, type Rng } from '@usr-games/kit';
import { itemPrice, type ItemId } from '../items';
import type { Cell, Foe, RingId } from '../types';
import { RINGS, cellCentre, ringOf } from '../world';
import { bark, type BarkKind } from './barks';
import { foeFromRival } from './duel';
import { leagueWords } from './league';
import { feelingAbout, feelsGrateful, remember } from './memory';
import { PERSONALITIES } from './personality';
import { HERO, type Memory, type MemoryKind, type RivalState } from './types';

/**
 * What the hero can do when a rival stands in the same cell. Every function here is pure: it
 * takes a rival and returns an updated copy, the memory it added (if any), and the rival's own
 * line. The rival's random stream advances inside the copy, so a replay stays in step.
 */
export interface MeetingResult {
  rival: RivalState;
  memory: Memory | null;
  line: string;
}

const GREEDY_MARKUP = 0.5;
const GRATEFUL_DISCOUNT = 0.8;
const MAX_OFFERS = 3;
const MANA_FOR_SALE_SHARE = 0.2;
const MAX_MANA_FOR_SALE = 50;
const MAX_STACK_FOR_SALE = 3;
/** A rival's purse, taken after a duel: the gold it was carrying, less what it hid. */
export const PURSE_SHARE = 0.6;
const WRONG_PLACE = { nearest: 3, spread: 6 };
const LIE_BEND = 0.35;
const LIE_BEND_CAP = 0.8;
const GRAIL_LIE = { low: 0.4, high: 2.5 };

interface Speech {
  rival: RivalState;
  line: string;
  rng: Rng;
}

/** Copies the rival and picks one of its three lines for the moment from its own stream. */
function speak(source: RivalState, kind: BarkKind): Speech {
  const rival = structuredClone(source);
  const rng = restoreRng(rival.mind.rng);
  const line = bark(rival.mind.personality, kind, rival.adventurer.name, rng.next());
  return { rival, line, rng };
}

function close(speech: Speech): RivalState {
  speech.rival.mind.rng = speech.rng.state();
  return speech.rival;
}

/** Records a memory of the hero on the rival and returns the entry that was added or merged. */
function rememberHero(rival: RivalState, kind: MemoryKind, day: number, gold?: number): Memory {
  const { mind } = rival;
  mind.memories = remember(mind.memories, mind.personality, { kind, about: HERO, day, gold });
  return (
    mind.memories.find(
      (memory) => memory.kind === kind && memory.about === HERO && memory.day === day,
    ) ?? { kind, weight: 0, day, about: HERO }
  );
}

function feelingToward(rival: RivalState, day: number, rng: Rng): number {
  const { mind } = rival;
  return feelingAbout(mind.memories, mind.personality, HERO, day, rng);
}

/**
 * How the rival feels about the hero right now, without spending any of its dice: the same
 * recall the rival would make at this moment, so the answer is steady until its stream moves.
 */
export function peekFeeling(rival: RivalState, day: number): number {
  return feelingToward(rival, day, restoreRng(rival.mind.rng));
}

/** A hostile rival (feeling at or below -2.5) is the only kind that ambushes. */
export const HOSTILE_FEELING = -2.5;

export function isHostile(rival: RivalState, day: number): boolean {
  return peekFeeling(rival, day) <= HOSTILE_FEELING;
}

/** The rival beat the hero in a duel and remembers it. */
export function rememberBeatingHero(source: RivalState, day: number): RivalState {
  const rival = structuredClone(source);
  rememberHero(rival, 'bested', day);
  rival.mind.intent = 'rest';
  rival.mind.goal = null;
  return rival;
}

export function greet(source: RivalState, day: number): MeetingResult {
  const speech = speak(source, 'greet');
  const memory = rememberHero(speech.rival, 'greeted', day);
  return { rival: close(speech), memory, line: speech.line };
}

// ---------------------------------------------------------------------------------------------
// Trading
// ---------------------------------------------------------------------------------------------

export type SaleItem = Extract<ItemId, 'mana' | 'amulet' | 'spring-water' | 'charm'>;

export interface Offer {
  item: SaleItem;
  /** Gold per unit at this rival's prices. */
  price: number;
  /** How many the rival will part with. */
  quantity: number;
}

/** Greedy rivals charge more; a rival who feels grateful charges less. */
function markupFor(rival: RivalState, grateful: boolean): number {
  const greed = PERSONALITIES[rival.mind.personality].greed;
  return (1 + GREEDY_MARKUP * greed) * (grateful ? GRATEFUL_DISCOUNT : 1);
}

function stockOf(rival: RivalState): { item: SaleItem; quantity: number }[] {
  const { adventurer } = rival;
  const stack = (count: number) => Math.min(MAX_STACK_FOR_SALE, Math.floor(count));
  const stock: { item: SaleItem; quantity: number }[] = [
    { item: 'amulet', quantity: stack(adventurer.amulets) },
    { item: 'spring-water', quantity: stack(adventurer.springWater) },
    { item: 'charm', quantity: stack(adventurer.charms) },
    {
      item: 'mana',
      quantity: Math.min(MAX_MANA_FOR_SALE, Math.floor(adventurer.mana * MANA_FOR_SALE_SHARE)),
    },
  ];
  return stock.filter((entry) => entry.quantity > 0).slice(0, MAX_OFFERS);
}

/** What the rival would sell, a few things at its own prices. Browsing changes nothing but its dice. */
export function tradeOffers(source: RivalState, day: number): MeetingResult & { offers: Offer[] } {
  const speech = speak(source, 'trade');
  const grateful = feelsGrateful(feelingToward(speech.rival, day, speech.rng));
  const markup = markupFor(speech.rival, grateful);
  const offers = stockOf(speech.rival).map(({ item, quantity }) => ({
    item,
    quantity,
    price: Math.max(1, Math.round(itemPrice(item, speech.rival.adventurer.level) * markup)),
  }));
  return { rival: close(speech), memory: null, line: speech.line, offers };
}

export interface Sale {
  item: SaleItem;
  quantity: number;
  cost: number;
}

/**
 * Sells `quantity` of an offered item for the hero's `heroGold`. The rival hands the goods over and
 * takes the gold; the saga moves the same goods and gold on the hero's side. A sale that cannot
 * happen returns `sale: null` and leaves the rival as it was.
 */
export function trade(
  source: RivalState,
  offer: Offer,
  quantity: number,
  heroGold: number,
  day: number,
): MeetingResult & { sale: Sale | null } {
  const speech = speak(source, 'trade');
  const count = Math.floor(quantity);
  const cost = count * offer.price;
  if (!(count > 0) || count > offer.quantity || cost > heroGold) {
    return { rival: close(speech), memory: null, line: speech.line, sale: null };
  }
  const { adventurer } = speech.rival;
  adventurer.gold += cost;
  if (offer.item === 'mana') adventurer.mana -= count;
  if (offer.item === 'amulet') adventurer.amulets -= count;
  if (offer.item === 'spring-water') adventurer.springWater -= count;
  if (offer.item === 'charm') adventurer.charms -= count;
  const memory = rememberHero(speech.rival, 'traded', day);
  return {
    rival: close(speech),
    memory,
    line: speech.line,
    sale: { item: offer.item, quantity: count, cost },
  };
}

// ---------------------------------------------------------------------------------------------
// News
// ---------------------------------------------------------------------------------------------

/** What is really true in the realm right now; the saga fills this in. */
export interface NewsFacts {
  /** Where a crown was last seen, if any is known. */
  crownCell: Cell | null;
  /** How many leagues the Grail lies from the one telling, if the realm has one. */
  grailDistance: number | null;
  /** Other rivals and where they were last seen (the speaker itself is ignored). */
  rivals: { id: string; name: string; lastCell: Cell; lastDay: number }[];
}

export type Rumour =
  | { kind: 'crown'; cell: Cell; text: string; true: boolean }
  | { kind: 'grail'; distance: number; text: string; true: boolean }
  | { kind: 'rival'; rivalId: string; cell: Cell; text: string; true: boolean };

/**
 * The chance a rumour is true. A rival with no grudge tells the truth as often as its personality
 * is truthful; a grudge lowers that further; a grateful rival with real gratitude always does.
 */
export function truthChance(source: RivalState, feeling: number): number {
  const profile = PERSONALITIES[source.mind.personality];
  if (feelsGrateful(feeling) && profile.gratitude >= 0.5) return 1;
  const bitterness = Math.max(0, -feeling) * profile.grudge * LIE_BEND;
  return profile.truthful * (1 - Math.min(LIE_BEND_CAP, bitterness));
}

function ringOfCell(cell: Cell): RingId {
  const centre = cellCentre(cell);
  return ringOf(centre.x, centre.y);
}

function placeWords(cell: Cell): string {
  const title = RINGS.find((ring) => ring.id === ringOfCell(cell))!.title;
  return `${title}, near cell ${cell.cx}, ${cell.cy}`;
}

/** A place that is wrong but plausible: a few cells off the real one, in a random direction. */
function wrongPlace(real: Cell, rng: Rng): Cell {
  const bend = () => {
    const size = WRONG_PLACE.nearest + Math.floor(rng.next() * WRONG_PLACE.spread);
    return rng.next() < 0.5 ? -size : size;
  };
  return { cx: real.cx + bend(), cy: real.cy + bend() };
}

function crownRumour(facts: NewsFacts, honest: boolean, rng: Rng): Rumour | null {
  if (!facts.crownCell) return null;
  const cell = honest ? facts.crownCell : wrongPlace(facts.crownCell, rng);
  return {
    kind: 'crown',
    cell,
    true: honest,
    text: `A crown was seen glinting in ${placeWords(cell)}.`,
  };
}

function grailRumour(facts: NewsFacts, honest: boolean, rng: Rng): Rumour | null {
  if (facts.grailDistance === null) return null;
  const factor = GRAIL_LIE.low + rng.next() * (GRAIL_LIE.high - GRAIL_LIE.low);
  const leagues = honest ? facts.grailDistance : facts.grailDistance * factor;
  const distance = Math.round(leagues * 10) / 10;
  return {
    kind: 'grail',
    distance,
    true: honest,
    text: `They say the Grail lies ${leagueWords(distance)} from here.`,
  };
}

function rivalRumour(
  facts: NewsFacts,
  speakerId: string,
  honest: boolean,
  rng: Rng,
): Rumour | null {
  const others = facts.rivals.filter((other) => other.id !== speakerId);
  if (others.length === 0) return null;
  const subject = others[Math.floor(rng.next() * others.length)]!;
  const cell = honest ? subject.lastCell : wrongPlace(subject.lastCell, rng);
  return {
    kind: 'rival',
    rivalId: subject.id,
    cell,
    true: honest,
    text: `${subject.name} was last seen in ${placeWords(cell)}.`,
  };
}

/** One rumour, true or false by the rival's honesty. It has nothing to tell if the realm has no news yet. */
export function askNews(
  source: RivalState,
  facts: NewsFacts,
  day: number,
): MeetingResult & { rumour: Rumour | null } {
  const speech = speak(source, 'news');
  const feeling = feelingToward(speech.rival, day, speech.rng);
  const honest = speech.rng.next() < truthChance(speech.rival, feeling);
  const start = Math.floor(speech.rng.next() * 3);
  const makers = [
    () => crownRumour(facts, honest, speech.rng),
    () => grailRumour(facts, honest, speech.rng),
    () => rivalRumour(facts, speech.rival.adventurer.id, honest, speech.rng),
  ];
  let rumour: Rumour | null = null;
  for (let step = 0; step < makers.length && !rumour; step++) {
    rumour = makers[(start + step) % makers.length]!();
  }
  return { rival: close(speech), memory: null, line: speech.line, rumour };
}

// ---------------------------------------------------------------------------------------------
// Duels and parting
// ---------------------------------------------------------------------------------------------

/** Challenges the rival: it remembers being fought, and hands over the foe a card fight needs. */
export function challenge(source: RivalState, day: number): MeetingResult & { foe: Foe } {
  const speech = speak(source, 'challenge');
  const memory = rememberHero(speech.rival, 'fought', day);
  const foe = foeFromRival(speech.rival.adventurer);
  return { rival: close(speech), memory, line: speech.line, foe };
}

/** Walking on from a rival that came looking for you is being sent away; otherwise it is only a nod. */
export function walkOn(source: RivalState, day: number): MeetingResult {
  const speech = speak(source, 'walk-on');
  const memory =
    speech.rival.mind.intent === 'seek-hero' ? rememberHero(speech.rival, 'sent-away', day) : null;
  return { rival: close(speech), memory, line: speech.line };
}

/** A beaten rival goes home to recover, whatever the hero decides. */
export function sendHome(rival: RivalState): void {
  const { adventurer, mind } = rival;
  const centre = cellCentre(mind.homeCell);
  adventurer.x = centre.x;
  adventurer.y = centre.y;
  adventurer.energy = adventurer.maxEnergy + adventurer.shield;
  mind.goal = null;
  mind.intent = 'rest';
}

/** The hero beat the rival and chooses: let it go (a good memory) or take its purse (a bad one). */
export function afterDuel(
  source: RivalState,
  choice: 'spare' | 'take-purse',
  day: number,
): MeetingResult & { purse: number } {
  const spare = choice === 'spare';
  const speech = speak(source, spare ? 'spared' : 'robbed');
  const { adventurer } = speech.rival;
  const purse = spare ? 0 : Math.floor(adventurer.gold * PURSE_SHARE);
  adventurer.gold -= purse;
  const memory = rememberHero(
    speech.rival,
    spare ? 'spared' : 'robbed',
    day,
    spare ? undefined : purse,
  );
  sendHome(speech.rival);
  return { rival: close(speech), memory, line: speech.line, purse };
}
