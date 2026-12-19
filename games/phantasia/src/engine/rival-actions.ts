import { ITEMS } from './items';
import { charmLimit } from './trading';
import {
  LEAGUE_UNITS,
  PURSE_SHARE,
  advanceRealm,
  afterDuel,
  askNews,
  challenge,
  greet,
  isHostile,
  rememberBeatingHero,
  sendHome,
  tradeOffers,
  trade,
  walkOn,
  type MeetingResult,
  type NewsFacts,
  type Offer,
  type RivalState,
} from './rivals';
import type { Acquaintance } from './rivals/types';
import { cellOfRival } from './rivals/views';
import { taxCoins } from './titles';
import type { Cell, Foe, Happening, MeetChoice, Pending, SagaState } from './types';

/**
 * How the saga and the realm meet: the clock moving the rivals on, the hero speaking to a rival in
 * the same cell, and a duel's two endings. Everything here works on a state the caller already
 * copied (`perform` does), and returns what happened for the presentation.
 */

/** What the hero loses to a rival that wins a duel: a quarter of their gold. */
export const RIVAL_TOLL_SHARE = 0.25;
/** Taking a beaten rival's purse darkens the hero's Shadow by this much. */
export const PURSE_SHADOW = 0.5;

const sameCell = (a: Cell, b: Cell): boolean => a.cx === b.cx && a.cy === b.cy;

function idsHere(state: SagaState): Set<string> {
  return new Set(
    state.realm.rivals
      .filter((rival) => sameCell(cellOfRival(rival), state.place.cell))
      .map((rival) => rival.adventurer.id),
  );
}

function rivalById(state: SagaState, id: string): { rival: RivalState; index: number } | null {
  const index = state.realm.rivals.findIndex((rival) => rival.adventurer.id === id);
  return index < 0 ? null : { rival: state.realm.rivals[index]!, index };
}

function acquaintance(state: SagaState, id: string): Acquaintance | undefined {
  return state.realm.known[id];
}

/** Records that the hero has seen these rivals here today. */
export function noteRivalsHere(state: SagaState): void {
  for (const rival of state.realm.rivals) {
    if (!sameCell(cellOfRival(rival), state.place.cell)) continue;
    const id = rival.adventurer.id;
    const before = acquaintance(state, id);
    state.realm.known[id] = {
      metOn: before?.metOn ?? null,
      lastSeen: { cell: state.place.cell, day: state.clock.day, how: 'saw' },
      lastSaid: before?.lastSaid ?? null,
    };
  }
}

/**
 * Moves the realm on to the saga's clock, once per span the clock has just moved by. Reports who
 * came into or left the hero's cell, and the realm's notable news. Fights never call this.
 */
export function runRealm(state: SagaState): Happening[] {
  const before = idsHere(state);
  const { realm, happenings, hero } = advanceRealm(state.realm, state.clock.day, state.clock.hour, {
    cell: state.place.cell,
    level: state.hero.level,
    title: state.hero.title,
    adventurer: state.hero,
    rulerWord: state.rulerWord,
  });
  state.realm = realm;
  if (hero) state.hero = hero;
  const out: Happening[] = [];
  const after = idsHere(state);
  for (const rival of state.realm.rivals) {
    const id = rival.adventurer.id;
    const name = rival.adventurer.name;
    if (after.has(id) && !before.has(id)) out.push({ kind: 'rival-arrived', rival: id, name });
    if (before.has(id) && !after.has(id)) out.push({ kind: 'rival-left', rival: id, name });
  }
  noteRivalsHere(state);
  for (const happening of happenings) {
    if (happening.kind === 'event') out.push(happening.happening);
    else if (happening.kind !== 'moved') out.push({ kind: 'realm-news', news: happening.text });
  }
  return out;
}

/** A hostile rival on the hero's trail, standing in the hero's cell: it ambushes at once. */
export function ambusher(state: SagaState): RivalState | null {
  // A cloaked hero is not seen, so no rival can ambush them.
  if (state.hero.title === 'lightbearer' || state.hero.cloaked) return null;
  return (
    state.realm.rivals.find(
      (rival) =>
        rival.mind.intent === 'seek-hero' &&
        sameCell(cellOfRival(rival), state.place.cell) &&
        isHostile(rival, state.clock.day),
    ) ?? null
  );
}

export function ambushHappening(rival: RivalState): Happening {
  const { name } = rival.adventurer;
  return {
    kind: 'ambush',
    rival: rival.adventurer.id,
    name,
    text: `${name} steps out in front of you, hand on hilt. "We have unfinished business."`,
  };
}

/** Writes a rival back into the realm, noting the meeting and what it said. */
function commit(state: SagaState, result: MeetingResult, out: Happening[]): void {
  const found = rivalById(state, result.rival.adventurer.id)!;
  state.realm.rivals[found.index] = result.rival;
  saySomething(state, result.rival, result.line, out);
}

function saySomething(state: SagaState, rival: RivalState, line: string, out: Happening[]): void {
  const { id, name } = rival.adventurer;
  const before = acquaintance(state, id);
  state.realm.known[id] = {
    metOn: before?.metOn ?? state.clock.day,
    lastSeen: { cell: state.place.cell, day: state.clock.day, how: 'saw' },
    lastSaid: line,
  };
  out.push({ kind: 'rival-said', rival: id, name, line, text: `${name}: "${line}"` });
}

function newsFacts(state: SagaState, speakerId: string): NewsFacts {
  return {
    crownCell: crownSighting(state),
    grailDistance: grailLeaguesFrom(state, speakerId),
    rivals: state.realm.rivals
      .filter((rival) => rival.adventurer.id !== speakerId)
      .map((rival) => ({
        id: rival.adventurer.id,
        name: rival.adventurer.name,
        lastCell: rival.mind.lastPlace.cell,
        lastDay: rival.mind.lastPlace.day,
      })),
  };
}

/** A rival known to carry a crown, else where one was last found. */
function crownSighting(state: SagaState): Cell | null {
  const carrier = state.realm.rivals.find((rival) => rival.adventurer.crowns > 0);
  return carrier ? carrier.mind.lastPlace.cell : (state.realm.lastCrown?.cell ?? null);
}

/** How far the Grail lies from the one telling, in leagues. */
function grailLeaguesFrom(state: SagaState, speakerId: string): number {
  const speaker = state.realm.rivals.find((rival) => rival.adventurer.id === speakerId)!;
  const { grail } = state.realm;
  return Math.hypot(speaker.adventurer.x - grail.x, speaker.adventurer.y - grail.y) / LEAGUE_UNITS;
}

export interface MeetOutcome {
  happenings: Happening[];
  /** Set when the hero challenged: the rival and the foe a card fight is built from. */
  duel: { rival: RivalState; foe: Foe } | null;
  pending: Pending | null;
  refused: string | null;
}

function refusedMeeting(reason: string): MeetOutcome {
  return { happenings: [], duel: null, pending: null, refused: reason };
}

/** What the hero does when a rival stands in the same cell. */
export function meetRival(state: SagaState, rivalId: string, choice: MeetChoice): MeetOutcome {
  const found = rivalById(state, rivalId);
  if (!found || !sameCell(cellOfRival(found.rival), state.place.cell)) {
    return refusedMeeting('They are not here.');
  }
  const { rival } = found;
  const day = state.clock.day;
  const out: Happening[] = [];
  const outcome: MeetOutcome = { happenings: out, duel: null, pending: null, refused: null };

  switch (choice) {
    case 'greet':
      commit(state, greet(rival, day), out);
      break;
    case 'walk-on':
      commit(state, walkOn(rival, day), out);
      break;
    case 'news':
      tellNews(state, rival, out);
      break;
    case 'challenge': {
      const result = challenge(rival, day);
      commit(state, result, out);
      outcome.duel = { rival: result.rival, foe: result.foe };
      break;
    }
    case 'trade': {
      // Browsing spends none of the rival's dice, so the prices on the shelf are the prices charged.
      const view = tradeOffers(rival, day);
      if (view.offers.length === 0)
        return refusedMeeting(`${rival.adventurer.name} has nothing to spare.`);
      saySomething(state, rival, view.line, out);
      outcome.pending = rivalTradePending(rival, state.hero.gold, view.offers);
      break;
    }
  }
  return outcome;
}

function tellNews(state: SagaState, rival: RivalState, out: Happening[]): void {
  const result = askNews(rival, newsFacts(state, rival.adventurer.id), state.clock.day);
  commit(state, result, out);
  const { rumour } = result;
  const { id, name } = rival.adventurer;
  out.push({
    kind: 'rival-news',
    rival: id,
    name,
    text: rumour ? rumour.text : `${name} has no news worth the telling.`,
    rumour,
  });
  if (rumour?.kind === 'rival') rememberHeard(state, rumour.rivalId, rumour.cell);
}

function rememberHeard(state: SagaState, id: string, cell: Cell): void {
  const before = acquaintance(state, id);
  const sawToday = before?.lastSeen.how === 'saw' && before.lastSeen.day >= state.clock.day;
  state.realm.known[id] = {
    metOn: before?.metOn ?? null,
    lastSeen: sawToday ? before!.lastSeen : { cell, day: state.clock.day, how: 'heard' },
    lastSaid: before?.lastSaid ?? null,
  };
}

// --- Trading with a rival ---------------------------------------------------------------------

export function rivalTradePending(rival: RivalState, heroGold: number, offers: Offer[]): Pending {
  const { id, name } = rival.adventurer;
  return {
    kind: 'choice',
    id: `rival-trade:${id}`,
    prompt: `${name} opens a pack and lays a few things out.`,
    options: [
      ...offers.map((offer) => ({
        id: `buy:${offer.item}`,
        label: `${ITEMS[offer.item].name} (${offer.quantity} to spare)`,
        available: heroGold >= offer.price,
        note: `${offer.price} gold each`,
      })),
      { id: 'leave', label: 'Walk away', available: true },
    ],
  };
}

/** Answers the rival's stall: buys `amount` of an item, then lays the shelf out again. */
export function buyFromRival(
  state: SagaState,
  rivalId: string,
  option: string,
  amount: number,
): { happenings: Happening[]; pending: Pending | null } {
  const found = rivalById(state, rivalId);
  const item = option.startsWith('buy:') ? option.slice(4) : null;
  if (!found || !item)
    return { happenings: [{ kind: 'refused', reason: 'They do not sell that.' }], pending: null };
  const day = state.clock.day;
  const view = tradeOffers(found.rival, day);
  const offer = view.offers.find((entry) => entry.item === item);
  const refuse = (reason: string) => ({
    happenings: [{ kind: 'refused' as const, reason }],
    pending: rivalTradePending(found.rival, state.hero.gold, view.offers),
  });
  if (!offer) return refuse('They do not sell that.');
  const count = Math.floor(amount);
  if (offer.item === 'charm' && state.hero.charms + count > charmLimit(state.hero)) {
    return refuse(`You can carry only ${charmLimit(state.hero)} charms at your level.`);
  }
  const result = trade(view.rival, offer, count, state.hero.gold, day);
  if (!result.sale) return refuse('That is more than you can pay for, or more than they have.');

  const { sale } = result;
  state.hero.gold -= sale.cost;
  if (sale.item === 'mana') state.hero.mana += sale.quantity;
  if (sale.item === 'amulet') state.hero.amulets += sale.quantity;
  if (sale.item === 'spring-water') state.hero.springWater += sale.quantity;
  if (sale.item === 'charm') state.hero.charms += sale.quantity;
  state.realm.rivals[found.index] = result.rival;
  const bought: Happening = {
    kind: 'traded',
    text: `You buy ${sale.quantity} ${ITEMS[sale.item].name.toLowerCase()} for ${sale.cost} gold.`,
  };
  const next = tradeOffers(result.rival, day);
  return {
    happenings: [bought],
    pending:
      next.offers.length > 0 ? rivalTradePending(result.rival, state.hero.gold, next.offers) : null,
  };
}

// --- Duels --------------------------------------------------------------------------------------

export function afterDuelPending(rival: RivalState): Pending {
  const { id, name } = rival.adventurer;
  const purse = Math.floor(rival.adventurer.gold * PURSE_SHARE);
  return {
    kind: 'choice',
    id: `after-duel:${id}`,
    prompt: `${name} lowers their guard and waits to hear what you will do.`,
    options: [
      { id: 'spare', label: 'Let them go', available: true },
      { id: 'take-purse', label: 'Take their purse', available: true, note: `${purse} gold` },
    ],
  };
}

/** The hero won a duel and chooses. Never kills; the rival goes home to recover either way. */
export function settleDuel(
  state: SagaState,
  rivalId: string,
  choice: 'spare' | 'take-purse',
): Happening[] {
  const found = rivalById(state, rivalId);
  if (!found) return [{ kind: 'refused', reason: 'They are not here.' }];
  const result = afterDuel(found.rival, choice, state.clock.day);
  const out: Happening[] = [];
  commit(state, result, out);
  if (result.purse > 0) {
    state.hero.gold += result.purse;
    taxCoins(state.hero, result.purse);
    state.hero.shadow += PURSE_SHADOW;
    out.push({
      kind: 'treasure',
      text: `You take ${result.purse} gold from ${found.rival.adventurer.name}'s purse.`,
    });
  }
  return out;
}

/** After a duel ends any other way, the rival's real energy follows the fight and it goes home if it fled. */
export function settleRivalAfterFight(
  state: SagaState,
  rivalId: string,
  foeEnergy: number,
  leaves: boolean,
): void {
  const found = rivalById(state, rivalId);
  if (!found) return;
  const rival = structuredClone(found.rival);
  rival.adventurer.energy = Math.max(1, foeEnergy);
  if (leaves) sendHome(rival);
  state.realm.rivals[found.index] = rival;
}

/**
 * The hero fell in a duel. A rival never kills: the hero is left at 1 energy, a quarter of their
 * gold poorer, and the rival remembers it won. The saga moves the hero a cell away.
 */
export function rivalTakesToll(state: SagaState, rivalId: string): Happening[] {
  const found = rivalById(state, rivalId);
  if (!found) return [];
  const toll = Math.floor(state.hero.gold * RIVAL_TOLL_SHARE);
  state.hero.gold -= toll;
  state.hero.energy = 1;
  const winner = rememberBeatingHero(found.rival, state.clock.day);
  winner.adventurer.gold += toll;
  state.realm.rivals[found.index] = winner;
  const { name } = found.rival.adventurer;
  return [
    {
      kind: 'duel-lost',
      rival: rivalId,
      name,
      text:
        toll > 0
          ? `${name} wins the duel and takes ${toll} gold, then helps you to the road. You are bruised, not broken.`
          : `${name} wins the duel and helps you to the road. You are bruised, not broken.`,
    },
  ];
}
