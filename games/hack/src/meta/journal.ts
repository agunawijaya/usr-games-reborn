import type { SaveSlot } from '@usr-games/kit';
import { OBJECTS } from '../data/objects.generated';
import { visibleTiles } from '../engine/fov';
import { deepestFloor, scoreOf } from '../engine/score';

import {
  WIDTH,
  type GameEvent,
  type GameState,
  type Mode,
  type Monster,
  type Role,
} from '../engine/types';
import type { SaveSlotFactory } from './slots';

/**
 * The Explorer's Journal: a record of what the player has met, learned and survived. It is
 * read-only knowledge for the player and never feeds back into the rules of a run.
 */
export const JOURNAL_VERSION = 1;

/** Cards kept in the Tombstones section; older ones fall off the end. */
const MAX_TOMBSTONES = 60;

export interface BestiaryEntry {
  met: number;
  beaten: number;
  fellTo: number;
}

export interface DiscoveryEntry {
  type: string;
  objectClass: string;
  /** The true name is known. */
  identified: boolean;
  /** What the player called it while it was a mystery. */
  label?: string;
}

/** What ended a run, as data; the interface turns it into a sentence. */
export interface DeathCause {
  by: string;
  depth: number;
}

export interface TombstoneCard {
  /** Unique per run: seed, mode and the turn it ended. */
  id: string;
  dateKey: string;
  heroName: string;
  role: Role;
  /** The hero's look as the interface names it (outfit and palette), kept as an opaque id. */
  lookId: string;
  petName: string;
  /** Floor the run ended on. */
  depth: number;
  /** Deepest floor reached. */
  floors: number;
  floorCount: number;
  turns: number;
  score: number;
  outcome: 'died' | 'escaped';
  /** Null when the hero walked out. */
  cause: DeathCause | null;
  withAmulet: boolean;
  badges: string[];
  mode: Mode;
  relaxed: boolean;
}

export interface GhostMeeting {
  /** The bones record's id. */
  id: string;
  heroName: string;
  role: Role;
  depth: number;
  mode: Mode;
  dateKey: string;
  /** The ghost has been defeated. */
  beaten: boolean;
}

export interface Journal {
  version: typeof JOURNAL_VERSION;
  bestiary: Record<string, BestiaryEntry>;
  discoveries: Record<string, DiscoveryEntry>;
  tombstones: TombstoneCard[];
  ghosts: GhostMeeting[];
  /** Badge id to the date key it was earned on. */
  badges: Record<string, string>;
  /** Monsters already counted in the run under way, so one creature is met once. */
  run: { key: string; seen: number[] };
}

export function emptyJournal(): Journal {
  return {
    version: JOURNAL_VERSION,
    bestiary: {},
    discoveries: {},
    tombstones: [],
    ghosts: [],
    badges: {},
    run: { key: '', seen: [] },
  };
}

export function journalSlot(factory: SaveSlotFactory): SaveSlot<Journal> {
  return factory<Journal>({ key: 'journal', version: JOURNAL_VERSION, defaults: emptyJournal });
}

// ---------------------------------------------------------------------------------------------
// Recording

function runKey(state: GameState): string {
  return `${state.seed}|${state.mode}`;
}

function entryFor(journal: Journal, kind: string): BestiaryEntry {
  return (journal.bestiary[kind] ??= { met: 0, beaten: 0, fellTo: 0 });
}

function findMonster(state: GameState, id: number): Monster | undefined {
  for (const floor of Object.values(state.floors)) {
    const found = floor.monsters.find((monster) => monster.id === id);
    if (found) return found;
  }
  return undefined;
}

/** A creature the hero can plainly look at: not a pet, not pretending, not hidden or invisible. */
function isPlainlyInView(monster: Monster, visible: ReadonlySet<number>): boolean {
  if (monster.tame || monster.hidden || monster.invisible) return false;
  if (monster.disguise || monster.appearsAs) return false;
  return visible.has(monster.y * WIDTH + monster.x);
}

function countNewMeetings(journal: Journal, state: GameState): void {
  if (state.status !== 'playing') return;
  const seen = new Set(journal.run.seen);
  const visible = visibleTiles(state);
  for (const monster of state.floors[state.depth]?.monsters ?? []) {
    if (seen.has(monster.id) || !isPlainlyInView(monster, visible)) continue;
    seen.add(monster.id);
    entryFor(journal, monster.kind).met += 1;
  }
  journal.run.seen = [...seen];
}

function markSeen(journal: Journal, id: number): boolean {
  if (journal.run.seen.includes(id)) return false;
  journal.run.seen.push(id);
  return true;
}

function countKill(
  journal: Journal,
  event: Extract<GameEvent, { type: 'killed' }>,
  before: GameState,
): void {
  const killer = event.by === 'hero' ? null : findMonster(before, event.by);
  if (event.by !== 'hero' && !killer?.tame) return;
  const entry = entryFor(journal, event.kind);
  if (markSeen(journal, event.monster)) entry.met += 1;
  entry.beaten += 1;
  const victim = findMonster(before, event.monster);
  if (event.by === 'hero' && victim?.ghostOf)
    markGhostBeaten(journal, before.depth, victim.ghostOf);
}

function markGhostBeaten(journal: Journal, depth: number, heroName: string): void {
  const ghost = journal.ghosts.find(
    (g) => !g.beaten && g.depth === depth && g.heroName === heroName,
  );
  if (ghost) ghost.beaten = true;
}

function countDeath(journal: Journal, event: Extract<GameEvent, { type: 'heroDied' }>): void {
  if (event.by === 'hunger' || event.by === 'poison' || event.by === 'other') return;
  const entry = entryFor(journal, event.by);
  entry.fellTo += 1;
  if (entry.met === 0) entry.met = 1;
}

/**
 * Folds one action's events into the Journal. `stateBefore` tells who killed whom (a pet's kill
 * counts as the hero's side), `stateAfter` tells who is in view now.
 */
export function recordEvents(
  journal: Journal,
  events: readonly GameEvent[],
  stateBefore: GameState,
  stateAfter: GameState,
): Journal {
  const next = structuredClone(journal);
  const key = runKey(stateAfter);
  if (next.run.key !== key) next.run = { key, seen: [] };
  for (const event of events) {
    if (event.type === 'killed') countKill(next, event, stateBefore);
    else if (event.type === 'heroDied') countDeath(next, event);
  }
  countNewMeetings(next, stateAfter);
  return next;
}

const IDENTIFIABLE = new Map(
  OBJECTS.filter((object) => !object.knownAtStart).map((object) => [object.key, object]),
);

/** Whether a type is one the player can come to know (not something known from the first turn). */
export function isLearnable(type: string): boolean {
  return IDENTIFIABLE.has(type);
}

/** Copies what the run has identified, and the player's own labels, into the Journal. */
export function recordDiscoveries(journal: Journal, state: GameState): Journal {
  const next = structuredClone(journal);
  for (const [type, discovery] of Object.entries(state.discoveries)) {
    const data = IDENTIFIABLE.get(type);
    if (!data) continue;
    const label = discovery.label?.trim();
    if (!discovery.known && !label) continue;
    const entry = (next.discoveries[type] ??= {
      type,
      objectClass: data.objectClass,
      identified: false,
    });
    if (discovery.known) entry.identified = true;
    if (label) entry.label = label;
  }
  return next;
}

/** How many types this run has identified by use (not counting what the hero knew from the start). */
export function identifiedThisRun(state: GameState): number {
  return Object.entries(state.discoveries).filter(
    ([type, discovery]) => discovery.known && IDENTIFIABLE.has(type),
  ).length;
}

export interface RunEnd {
  /** The final state: dead or escaped. */
  state: GameState;
  lookId: string;
  /** Badges earned during this run. */
  badges: readonly string[];
  dateKey: string;
  /** The pet's name from the new-game options; used when the pet is no longer in the dungeon. */
  petName?: string;
}

function petNameOf(state: GameState): string {
  for (const floor of Object.values(state.floors)) {
    const pet = floor.monsters.find((monster) => monster.pet);
    if (pet?.pet) return pet.pet.name;
  }
  return '';
}

export function tombstoneFor(end: RunEnd): TombstoneCard {
  const { state } = end;
  const escaped = state.status === 'escaped';
  return {
    id: `${state.seed}|${state.mode}|${state.turn}`,
    dateKey: end.dateKey,
    heroName: state.hero.name,
    role: state.hero.role,
    lookId: end.lookId,
    petName: petNameOf(state) || end.petName || '',
    depth: state.depth,
    floors: deepestFloor(state),
    floorCount: state.floorCount,
    turns: state.turn,
    score: scoreOf(state),
    outcome: escaped ? 'escaped' : 'died',
    cause: escaped ? null : (state.death ?? { by: 'other', depth: state.depth }),
    withAmulet: escaped && state.carriesAmulet,
    badges: [...end.badges],
    mode: state.mode,
    relaxed: state.relaxed,
  };
}

/** Adds the run's card. The same run recorded twice replaces its card instead of doubling it. */
export function recordTombstone(journal: Journal, end: RunEnd): Journal {
  if (end.state.status === 'playing') return journal;
  const next = structuredClone(journal);
  const card = tombstoneFor(end);
  next.tombstones = [card, ...next.tombstones.filter((c) => c.id !== card.id)].slice(
    0,
    MAX_TOMBSTONES,
  );
  next.run = { key: '', seen: [] };
  return next;
}

/** The part of a bones record the Journal keeps. */
export interface GhostMeta {
  id: string;
  heroName: string;
  role: Role;
  depth: number;
  mode: Mode;
}

export function recordGhost(journal: Journal, meta: GhostMeta, dateKey = ''): Journal {
  if (journal.ghosts.some((ghost) => ghost.id === meta.id)) return journal;
  const next = structuredClone(journal);
  next.ghosts.unshift({
    id: meta.id,
    heroName: meta.heroName,
    role: meta.role,
    depth: meta.depth,
    mode: meta.mode,
    dateKey,
    beaten: false,
  });
  return next;
}

export function awardBadges(journal: Journal, ids: readonly string[], dateKey: string): Journal {
  const fresh = ids.filter((id) => !(id in journal.badges));
  if (fresh.length === 0) return journal;
  const next = structuredClone(journal);
  for (const id of fresh) next.badges[id] = dateKey;
  return next;
}

// ---------------------------------------------------------------------------------------------
// Queries for the Journal screens

export interface BestiaryRow extends BestiaryEntry {
  kind: string;
}

/** Every monster kind met, most met first, then by name so the order is steady. */
export function bestiaryRows(journal: Journal): BestiaryRow[] {
  return Object.entries(journal.bestiary)
    .map(([kind, entry]) => ({ kind, ...entry }))
    .sort((a, b) => b.met - a.met || a.kind.localeCompare(b.kind));
}

export function bestiaryEntryOf(journal: Journal, kind: string): BestiaryEntry | null {
  return journal.bestiary[kind] ?? null;
}

export function discoveryRows(journal: Journal): DiscoveryEntry[] {
  return Object.values(journal.discoveries).sort(
    (a, b) => a.objectClass.localeCompare(b.objectClass) || a.type.localeCompare(b.type),
  );
}

/** Identified types per class, with how many exist, for the Discoveries progress line. */
export function discoveryProgress(
  journal: Journal,
): Record<string, { identified: number; total: number }> {
  const progress: Record<string, { identified: number; total: number }> = {};
  for (const data of IDENTIFIABLE.values()) {
    progress[data.objectClass] ??= { identified: 0, total: 0 };
    progress[data.objectClass]!.total += 1;
    if (journal.discoveries[data.key]?.identified) progress[data.objectClass]!.identified += 1;
  }
  return progress;
}

export function tombstonesNewestFirst(journal: Journal): TombstoneCard[] {
  return [...journal.tombstones];
}

export function ghostsMet(journal: Journal): GhostMeeting[] {
  return [...journal.ghosts];
}

export function journalTotals(journal: Journal): {
  kindsMet: number;
  kindsBeaten: number;
  typesIdentified: number;
  runs: number;
  ghosts: number;
} {
  const entries = Object.values(journal.bestiary);
  return {
    kindsMet: entries.filter((e) => e.met > 0).length,
    kindsBeaten: entries.filter((e) => e.beaten > 0).length,
    typesIdentified: Object.values(journal.discoveries).filter((d) => d.identified).length,
    runs: journal.tombstones.length,
    ghosts: journal.ghosts.length,
  };
}
