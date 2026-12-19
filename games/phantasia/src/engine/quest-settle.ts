import { CROWN_MIN_LEVEL } from './treasure';
import { GOAL_EMOJI, ringEntryCell } from './quest-goals';
import type { QuestGoalId, QuestProgressView, QuestState } from './quest-types';
import { shadowView } from './character';
import { peekFeeling } from './rivals/meetings';
import { shownFeelingWord } from './rivals/memory';
import { HERO, type RivalState } from './rivals/types';
import { cellOfRival, directionTo } from './rivals/views';
import { THRONE_CELL } from './titles';
import type { Cell, Happening, RingId, SagaState } from './types';
import { RINGS, cellCentre, ringOf } from './world';

/**
 * Settling a quest after every action: who is warm to the hero, where the crown's hunter has got
 * to, whether the goal is met or the days are gone. It reads and edits the saga the caller already
 * copied (`perform` does) and says what happened once. It never touches a Saga.
 */

const WARM_WORDS = ['warm', 'friendly', 'devoted'];
/** Plane units across the Throne Hill's ring of circles; one circle is 125 units. */
const CIRCLE_UNITS = 125;
const CELL_UNITS = 50;
/** The nearest rival the words mention, in cells. */
const RIVAL_WORDS_RANGE = 12;

export const RING_EMOJI: Record<RingId, string> = {
  heartland: '🌾',
  'ember-wood': '🍂',
  stonefold: '🪨',
  saltreach: '🌊',
  frostwall: '❄️',
  'cinder-barrens': '🌋',
  'last-mile': '🏔️',
  beyond: '🌫️',
};

const sameCell = (a: Cell, b: Cell): boolean => a.cx === b.cx && a.cy === b.cy;
const cellDistance = (a: Cell, b: Cell): number =>
  Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy));

const cellsWords = (count: number): string => (count === 1 ? '1 cell' : `${count} cells`);

function rivalById(state: Readonly<SagaState>, id: string): RivalState {
  return state.realm.rivals.find((rival) => rival.adventurer.id === id)!;
}

function ringTitle(ring: RingId): string {
  return RINGS.find((entry) => entry.id === ring)!.title;
}

/** "the Ember Wood": the ring's name in the middle of a sentence. */
function ringInSentence(ring: RingId): string {
  return ringTitle(ring).replace(/^The /, 'the ');
}

function ringIndex(ring: RingId): number {
  return RINGS.findIndex((entry) => entry.id === ring);
}

/** Rivals whose feeling about the hero shows as warm, friendly or devoted, as the Rival panel says. */
export function alliesOf(state: Readonly<SagaState>): RivalState[] {
  return state.realm.rivals.filter((rival) =>
    WARM_WORDS.includes(
      shownFeelingWord(rival.mind.personality, peekFeeling(rival, state.clock.day)),
    ),
  );
}

export function questDaysLeft(state: Readonly<SagaState>): number {
  const { quest } = state;
  return quest ? Math.max(0, quest.deadlineDay - state.clock.day + 1) : 0;
}

/** The goal as a sentence, with its own numbers in it. */
export function questTitle(state: Readonly<SagaState>): string {
  const { quest } = state;
  if (!quest) return '';
  const { params } = quest;
  const days = `within ${params.days} days`;
  switch (quest.goal) {
    case 'throne':
      return `Take the throne ${days}.`;
    case 'ring-and-back':
      return `Walk to ${ringInSentence(params.ring!)} and come back to the Throne Hill ${days}.`;
    case 'allies':
      return `Make ${params.alliesWanted} rivals your friends, one of them in ${ringInSentence(params.ring!)}, ${days}.`;
    case 'champion':
      return `Beat ${rivalById(state, params.championId!).adventurer.name} in a duel ${days}.`;
    case 'lost-crown':
      return `Find the lost crown in ${ringInSentence(params.ring!)} before ${
        rivalById(state, params.hunter!.rivalId).adventurer.name
      } does, then carry it to the Throne Hill, ${days}.`;
  }
}

/** "7 cells east and 3 north": the way from one cell to another, as a map reference. */
export function offsetWords(from: Cell, to: Cell): string {
  const east = to.cx - from.cx;
  const north = to.cy - from.cy;
  const parts: string[] = [];
  if (east !== 0) parts.push(`${cellsWords(Math.abs(east))} ${east > 0 ? 'east' : 'west'}`);
  if (north !== 0) {
    const way = north > 0 ? 'north' : 'south';
    parts.push(parts.length === 0 ? `${cellsWords(Math.abs(north))} ${way}` : `${Math.abs(north)} ${way}`);
  }
  return parts.length === 0 ? 'right here' : parts.join(' and ');
}

/** Where the quest points the hero: the champion, the crown, the named ring's doorstep or the Throne Hill. */
export function questTarget(state: Readonly<SagaState>): Cell | null {
  const { quest } = state;
  if (!quest || quest.outcome) return null;
  switch (quest.goal) {
    case 'champion':
      return cellOfRival(rivalById(state, quest.params.championId!));
    case 'lost-crown':
      return quest.progress.crownFound ? THRONE_CELL : quest.params.crownCell!;
    case 'allies':
      return needsFriendOutside(quest) ? ringEntryCell(quest.params.ring!, state.place.cell) : null;
    case 'ring-and-back':
      return quest.progress.reachedRing
        ? THRONE_CELL
        : ringEntryCell(quest.params.ring!, state.place.cell);
    default:
      return null;
  }
}

/** The units from the throne at which a ring begins. */
function ringStartsAt(ring: RingId): number {
  return (RINGS[ringIndex(ring)]!.firstCircle - 1) * CIRCLE_UNITS;
}

function heroDistanceFromThrone(state: Readonly<SagaState>): number {
  return Math.hypot(state.hero.x, state.hero.y);
}

function hunterDaysAway(state: Readonly<SagaState>): number {
  const { quest } = state;
  const { hunter, crownCell } = quest!.params;
  const from = quest!.progress.hunterCell ?? cellOfRival(rivalById(state, hunter!.rivalId));
  const waiting = Math.max(0, hunter!.startDay - state.clock.day);
  return waiting + Math.ceil(cellDistance(from, crownCell!) / hunter!.cellsPerDay);
}

function nearestRivalWords(state: Readonly<SagaState>): string {
  const here = state.place.cell;
  let nearest: { rival: RivalState; away: number } | null = null;
  for (const rival of state.realm.rivals) {
    const away = cellDistance(cellOfRival(rival), here);
    if (!nearest || away < nearest.away) nearest = { rival, away };
  }
  if (!nearest || nearest.away > RIVAL_WORDS_RANGE) return '';
  if (nearest.away === 0) return ' A rival stands in this very place.';
  const way = directionTo(here, cellOfRival(nearest.rival));
  return ` The nearest rival is ${cellsWords(nearest.away)} ${way}.`;
}

function throneWords(state: Readonly<SagaState>): string {
  const { hero, realm } = state;
  if (realm.throne.ruler === HERO && hero.title === 'ruler') return 'You hold the throne.';
  if (hero.crowns > 0) {
    const sitting = realm.rivals.find((rival) => rival.adventurer.id === realm.throne.ruler);
    return sitting && sameCell(cellOfRival(sitting), THRONE_CELL)
      ? `${sitting.adventurer.name} is holding the Throne Hill. Wait for them to ride out.`
      : 'You carry a crown. Take it to the Throne Hill.';
  }
  return hero.level < CROWN_MIN_LEVEL
    ? `Crowns turn up in treasure from level ${CROWN_MIN_LEVEL}. You are level ${hero.level}.`
    : 'Crowns turn up in treasure. You have none yet.';
}

function ringWords(state: Readonly<SagaState>, quest: QuestState): string {
  const title = ringInSentence(quest.params.ring!);
  if (!quest.progress.reachedRing) {
    const left = Math.max(1, Math.ceil((ringStartsAt(quest.params.ring!) - heroDistanceFromThrone(state)) / CELL_UNITS));
    return `Walk on to ${title}: about ${cellsWords(left)} to go.`;
  }
  const back = cellDistance(state.place.cell, THRONE_CELL);
  return `You have stood in ${title}. Now back to the Throne Hill: ${cellsWords(back)}.`;
}

function championWords(state: Readonly<SagaState>, quest: QuestState): string {
  const champion = rivalById(state, quest.params.championId!);
  const { name, level } = champion.adventurer;
  const here = state.place.cell;
  const there = cellOfRival(champion);
  if (sameCell(here, there)) return `${name} (level ${level}) is here. You can challenge them.`;
  return `${name} (level ${level}) is ${cellsWords(cellDistance(here, there))} ${directionTo(here, there)} of you.`;
}

function crownWords(state: Readonly<SagaState>, quest: QuestState): string {
  if (quest.progress.crownFound) {
    const back = cellDistance(state.place.cell, THRONE_CELL);
    return `You carry the lost crown. Take it to the Throne Hill: ${cellsWords(back)}.`;
  }
  const hunter = rivalById(state, quest.params.hunter!.rivalId).adventurer.name;
  const days = hunterDaysAway(state);
  const where = offsetWords(state.place.cell, quest.params.crownCell!);
  return `The crown lies ${where} from here. ${hunter} is about ${days === 1 ? '1 day' : `${days} days`} from it.`;
}

/** True while no friend has been made in the named ring or beyond. */
function needsFriendOutside(quest: QuestState): boolean {
  const need = ringIndex(quest.params.ring!);
  return !quest.progress.friends.some((friend) => ringIndex(friend.ring) >= need);
}

function outsideWords(quest: QuestState): string {
  return needsFriendOutside(quest)
    ? ` None made yet in ${ringInSentence(quest.params.ring!)}.`
    : '';
}

function wordsFor(state: Readonly<SagaState>, quest: QuestState): string {
  switch (quest.goal) {
    case 'throne':
      return throneWords(state);
    case 'ring-and-back':
      return ringWords(state, quest);
    case 'allies':
      return `${alliesOf(state).length} of ${quest.params.alliesWanted} rivals are warm to you.${outsideWords(quest)}${nearestRivalWords(state)}`;
    case 'champion':
      return championWords(state, quest);
    case 'lost-crown':
      return crownWords(state, quest);
  }
}

function shareFor(state: Readonly<SagaState>, quest: QuestState): number {
  const { hero } = state;
  switch (quest.goal) {
    case 'throne': {
      if (state.realm.throne.ruler === HERO) return 1;
      return hero.crowns > 0 ? 0.6 : 0.4 * Math.min(1, hero.level / CROWN_MIN_LEVEL);
    }
    case 'ring-and-back': {
      const edge = ringStartsAt(quest.params.ring!);
      const distance = heroDistanceFromThrone(state);
      return quest.progress.reachedRing
        ? 0.5 + 0.5 * Math.max(0, 1 - distance / edge)
        : 0.5 * Math.min(1, distance / edge);
    }
    case 'allies': {
      const warm = alliesOf(state).length / quest.params.alliesWanted!;
      return Math.min(1, needsFriendOutside(quest) ? Math.min(warm, 0.75) : warm);
    }
    case 'champion': {
      const champion = rivalById(state, quest.params.championId!);
      return Math.min(0.8, hero.level / Math.max(1, champion.adventurer.level) * 0.8);
    }
    case 'lost-crown': {
      const crown = quest.params.crownCell!;
      if (quest.progress.crownFound) {
        const far = Math.max(1, cellDistance(crown, THRONE_CELL));
        return 0.5 + 0.5 * Math.max(0, 1 - cellDistance(state.place.cell, THRONE_CELL) / far);
      }
      const start = Math.max(1, cellDistance(quest.params.startCell, crown));
      return Math.max(0, Math.min(0.5, (1 - cellDistance(state.place.cell, crown) / start) / 2));
    }
  }
}

/** The quest's state of play for the HUD: honest words and a share from 0 to 1. */
export function questProgress(state: Readonly<SagaState>): QuestProgressView {
  const { quest } = state;
  if (!quest) return { outcome: null, progressWords: '', progressShare: 0 };
  if (quest.outcome === 'won') {
    return { outcome: 'won', progressWords: 'The quest is done.', progressShare: 1 };
  }
  if (quest.outcome === 'lost') {
    return {
      outcome: 'lost',
      progressWords: state.ended?.cause ?? 'The quest has ended.',
      progressShare: Math.min(0.95, shareFor(state, quest)),
    };
  }
  return {
    outcome: null,
    progressWords: wordsFor(state, quest),
    progressShare: Math.min(0.99, shareFor(state, quest)),
  };
}

// --- The share line --------------------------------------------------------------------------

/** Shadow as three marks, one for each third of the bar the character sheet shows. */
function shadowMarks(shadow: number): string {
  const filled = Math.min(3, Math.floor(shadowView(shadow).share * 3));
  return '▪'.repeat(filled) + '▫'.repeat(3 - filled);
}

function daysPlayed(state: Readonly<SagaState>, quest: QuestState): number {
  const last = quest.endedDay ?? state.clock.day;
  return Math.max(1, last - quest.startedDay + 1);
}

/**
 * The days the quest took, as the card and the share line say them: a quest that ran out of
 * time used all of its days and no more, so the numbers agree with the goal's "within N days".
 */
export function questDaysUsed(state: Readonly<SagaState>): number {
  const { quest } = state;
  if (!quest) return state.clock.day;
  return Math.min(daysPlayed(state, quest), quest.params.days);
}

/** The goal's own count, short, for the results card: what the run reached, so a loss teaches. */
export function questTally(state: Readonly<SagaState>): string {
  const { quest } = state;
  if (!quest) return '';
  const yes = (done: boolean) => (done ? 'yes' : 'not yet');
  switch (quest.goal) {
    case 'throne':
      return `Throne taken: ${yes(state.realm.throne.ruler === HERO || quest.outcome === 'won')} · Crowns ${state.hero.crowns}`;
    case 'ring-and-back':
      return `${ringInSentence(quest.params.ring!).replace(/^the /, 'The ')} reached: ${yes(quest.progress.reachedRing)} · Back at the Throne Hill: ${yes(quest.outcome === 'won')}`;
    case 'allies':
      return `Allies ${Math.max(alliesOf(state).length, quest.progress.mostAllies)} of ${quest.params.alliesWanted} · One made in ${ringInSentence(quest.params.ring!)}: ${yes(!needsFriendOutside(quest))}`;
    case 'champion':
      return `${rivalById(state, quest.params.championId!).adventurer.name} beaten: ${yes(quest.progress.championBeaten)}`;
    case 'lost-crown':
      return `Crown found: ${yes(quest.progress.crownFound)} · Carried home: ${yes(quest.outcome === 'won')}`;
  }
}

/**
 * The line the Daily Quest shares: the goal and its days, the rings walked in order, the allies
 * made, and the Shadow in thirds. For example `Ringward #42 · 👑 in 23 days · 🌾🍂🪨 · 2 allies · Shadow ▫▫▫`.
 */
export function questShareLine(state: Readonly<SagaState>, dailyNumber: number): string {
  const { quest } = state;
  if (!quest) return `Ringward #${dailyNumber}`;
  const days = questDaysUsed(state);
  const span = `${days} ${days === 1 ? 'day' : 'days'}`;
  const result = quest.outcome === 'won' ? `in ${span}` : `not in ${span}`;
  const rings = state.stats.ringsVisited.map((ring) => RING_EMOJI[ring]).join('');
  const allies = Math.max(alliesOf(state).length, quest.progress.mostAllies);
  const allyWords = `${allies} ${allies === 1 ? 'ally' : 'allies'}`;
  return [
    `Ringward #${dailyNumber}`,
    `${GOAL_EMOJI[quest.goal]} ${result}`,
    rings,
    allyWords,
    `Shadow ${shadowMarks(state.hero.shadow)}`,
  ].join(' · ');
}

// --- Settling after an action ----------------------------------------------------------------

function stepToward(from: Cell, to: Cell): Cell {
  return {
    cx: from.cx + Math.sign(to.cx - from.cx),
    cy: from.cy + Math.sign(to.cy - from.cy),
  };
}

/** The hunter walks its cells for each day that has passed since the last action. */
function advanceHunter(state: SagaState, quest: QuestState, fromDay: number): void {
  const { hunter, crownCell } = quest.params;
  if (!hunter || !crownCell) return;
  const rival = rivalById(state, hunter.rivalId);
  let cell = quest.progress.hunterCell ?? cellOfRival(rival);
  for (let day = fromDay + 1; day <= state.clock.day; day++) {
    if (day < hunter.startDay) continue;
    for (let step = 0; step < hunter.cellsPerDay && !sameCell(cell, crownCell); step++) {
      cell = stepToward(cell, crownCell);
    }
  }
  quest.progress.hunterCell = cell;
  // The hunter is a real rival: it is seen walking, so its place is where the quest says it is.
  const centre = cellCentre(cell);
  rival.adventurer.x = centre.x;
  rival.adventurer.y = centre.y;
  rival.mind.lastPlace = { cell, day: state.clock.day };
  rival.mind.intent = 'rest';
  rival.mind.goal = null;
}

/** The hero hears where the champion and the hunter are: the quest names them, so it tells. */
function keepNamesKnown(state: SagaState, quest: QuestState): void {
  const ids = [quest.params.championId, quest.params.hunter?.rivalId].filter(
    (id): id is string => id !== undefined,
  );
  for (const id of ids) {
    const cell = cellOfRival(rivalById(state, id));
    if (sameCell(cell, state.place.cell)) continue;
    const before = state.realm.known[id];
    state.realm.known[id] = {
      metOn: before?.metOn ?? null,
      lastSeen: { cell, day: state.clock.day, how: 'heard' },
      lastSaid: before?.lastSaid ?? null,
    };
  }
}

function conclude(
  state: SagaState,
  quest: QuestState,
  out: Happening[],
  outcome: 'won' | 'lost',
  cause: string,
): void {
  quest.outcome = outcome;
  quest.endedDay = state.clock.day;
  if (!state.ended) state.ended = { cause, day: state.clock.day };
  out.push({ kind: outcome === 'won' ? 'quest-won' : 'quest-lost', text: state.ended.cause });
}

const goalMet: Record<QuestGoalId, (state: SagaState, quest: QuestState, out: Happening[]) => boolean> = {
  throne: (state) => state.realm.throne.ruler === HERO && state.hero.title === 'ruler',
  'ring-and-back': (state, quest) => {
    const ring = quest.params.ring!;
    if (!quest.progress.reachedRing && ringIndex(ringOf(state.hero.x, state.hero.y)) >= ringIndex(ring)) {
      quest.progress.reachedRing = true;
    }
    return quest.progress.reachedRing && sameCell(state.place.cell, THRONE_CELL);
  },
  allies: (state, quest) =>
    alliesOf(state).length >= quest.params.alliesWanted! && !needsFriendOutside(quest),
  champion: (_state, quest, out) =>
    out.some((happening) => happening.kind === 'duel-won' && happening.rival === quest.params.championId),
  'lost-crown': (state, quest, out) => {
    if (!quest.progress.crownFound && sameCell(state.place.cell, quest.params.crownCell!)) {
      state.hero.crowns += 1;
      quest.progress.crownFound = true;
      out.push({
        kind: 'treasure',
        text: 'You lift the lost crown out of the leaves. Now to carry it home to the Throne Hill.',
      });
    }
    return quest.progress.crownFound && sameCell(state.place.cell, THRONE_CELL);
  },
};

/** Remembers where the hero stood when each rival first warmed to them. */
function noteFriends(state: SagaState, quest: QuestState): void {
  const ring = ringOf(state.hero.x, state.hero.y);
  for (const rival of alliesOf(state)) {
    const id = rival.adventurer.id;
    if (!quest.progress.friends.some((friend) => friend.id === id)) {
      quest.progress.friends.push({ id, ring });
    }
  }
}

/**
 * Called by `perform` after every action of a quest. Settles the hunter and the goal, in that
 * order, so a crown the hunter reached first is lost even if the hero stands there a moment later.
 */
export function settleQuest(before: Readonly<SagaState>, state: SagaState, out: Happening[]): void {
  const { quest } = state;
  if (state.mode !== 'quest' || !quest || quest.outcome) return;
  advanceHunter(state, quest, before.clock.day);
  keepNamesKnown(state, quest);
  noteFriends(state, quest);
  quest.progress.mostAllies = Math.max(quest.progress.mostAllies, alliesOf(state).length);

  if (state.ended) return conclude(state, quest, out, 'lost', state.ended.cause);
  const { hunter, crownCell } = quest.params;
  if (hunter && crownCell && !quest.progress.crownFound && sameCell(quest.progress.hunterCell!, crownCell)) {
    const name = rivalById(state, hunter.rivalId).adventurer.name;
    return conclude(state, quest, out, 'lost', `${name} reached the crown first.`);
  }
  if (goalMet[quest.goal](state, quest, out)) {
    const days = daysPlayed(state, quest);
    return conclude(state, quest, out, 'won', `Quest complete in ${days} ${days === 1 ? 'day' : 'days'}.`);
  }
  if (state.clock.day > quest.deadlineDay) {
    return conclude(state, quest, out, 'lost', 'The days ran out before the quest was done.');
  }
}

/** A point the map can pin for the quest, in plane units. */
export interface QuestMark {
  x: number;
  y: number;
  label: string;
}

function markAt(cell: Cell, label: string): QuestMark {
  const { x, y } = cellCentre(cell);
  return { x, y, label };
}

/**
 * What the map may pin for the quest: only what the words already tell the hero. The champion and
 * the crown's hunter are shown where the hero last heard of them, which the quest keeps current.
 */
export function questMarks(state: Readonly<SagaState>): QuestMark[] {
  const { quest } = state;
  if (!quest || quest.outcome) return [];
  const marks: QuestMark[] = [];
  const known = (id: string): Cell | null => state.realm.known[id]?.lastSeen.cell ?? null;
  const nameOf = (id: string): string => rivalById(state, id).adventurer.name;
  switch (quest.goal) {
    case 'throne':
      if (state.hero.crowns > 0) marks.push(markAt(THRONE_CELL, 'Throne Hill'));
      break;
    case 'ring-and-back': {
      const target = questTarget(state)!;
      marks.push(
        markAt(target, quest.progress.reachedRing ? 'Throne Hill' : `Edge of ${ringInSentence(quest.params.ring!)}`),
      );
      break;
    }
    case 'allies': {
      const target = questTarget(state);
      if (target) marks.push(markAt(target, `Edge of ${ringInSentence(quest.params.ring!)}`));
      break;
    }
    case 'champion': {
      const id = quest.params.championId!;
      const cell = known(id);
      if (cell) marks.push(markAt(cell, nameOf(id)));
      break;
    }
    case 'lost-crown': {
      if (quest.progress.crownFound) {
        marks.push(markAt(THRONE_CELL, 'Throne Hill'));
        break;
      }
      marks.push(markAt(quest.params.crownCell!, 'The lost crown'));
      const hunter = quest.params.hunter!.rivalId;
      const cell = known(hunter);
      if (cell) marks.push(markAt(cell, `${nameOf(hunter)}, hunting`));
      break;
    }
  }
  return marks;
}
