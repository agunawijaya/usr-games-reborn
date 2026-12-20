import type { RngState } from '@usr-games/kit';
import type { Adventurer, Cell, Happening, RingId, Title } from '../types';

/** The eight ways a rival thinks (ADR 0002). */
export type PersonalityId =
  'proud' | 'greedy' | 'honourable' | 'cautious' | 'reckless' | 'scheming' | 'kindly' | 'wandering';

/** What the hero can do to a rival, or for it, that it may remember. */
export type MemoryKind =
  | 'helped'
  | 'gifted'
  | 'spared'
  | 'traded'
  | 'greeted'
  | 'taxed'
  | 'hexed'
  | 'sent-away'
  | 'fought'
  | 'robbed'
  /** The rival beat the hero in a duel: it remembers that with some satisfaction. */
  | 'bested';

/** One thing a rival remembers. `about` is `HERO` or another rival's id. */
export interface Memory {
  kind: MemoryKind;
  weight: number;
  day: number;
  about: string;
}

/** The `about` value for memories of the person's hero. */
export const HERO = 'hero';

/**
 * What a rival has chosen to do this tick. The last three are typed stubs: titles arrive in a later
 * part, and nothing chooses them yet.
 */
export type IntentKind =
  'hunt' | 'travel' | 'trade' | 'rest' | 'seek-hero' | 'take-throne' | 'rule' | 'seek-grail';

/** Where a rival is heading, if anywhere. */
export type Goal =
  { kind: 'cell'; cell: Cell } | { kind: 'post'; cell: Cell } | { kind: 'hero'; cell: Cell };

/** A ring a rival is keeping away from after a fall, until the end of day `untilDay`. */
export interface Avoidance {
  ring: RingId;
  untilDay: number;
}

/** Everything a rival carries in its head. Plain JSON, so it saves and hashes. */
export interface RivalMind {
  personality: PersonalityId;
  memories: Memory[];
  /** The rival's own random stream, so its life never shifts when the hero's dice do. */
  rng: RngState;
  intent: IntentKind;
  goal: Goal | null;
  homeRing: RingId;
  homeCell: Cell;
  lastPlace: { cell: Cell; day: number };
  awayFrom: Avoidance[];
  lastTradeDay: number;
  /** The last day it ruled from the throne: decrees and taxes. */
  lastRuleDay?: number;
  /** The last day it collected the taxes. */
  lastTaxDay?: number;
  /** Set when this rival is a past hero of the person's, back from the Hall of Heroes. */
  returning?: { recordId: string; highestTitle: Title; ruled: boolean };
}

export interface RivalState {
  adventurer: Adventurer;
  mind: RivalMind;
}

export interface RealmLogEntry {
  day: number;
  text: string;
}

/** What the hero knows of one rival: met in person, or only heard of. */
export interface Acquaintance {
  /** The day they first met face to face, or null if the hero has only heard of them. */
  metOn: number | null;
  /** Where the hero last saw them or was told they were. */
  lastSeen: { cell: Cell; day: number; how: 'saw' | 'heard' };
  /** The last thing the rival said to the hero. */
  lastSaid: string | null;
}

/** How a ruler is named: the hero chooses theirs on the new-hero screen. */
export type RulerWord = 'King' | 'Queen' | 'Ruler';

/** Who sits on the throne, and since when. `ruler` is `HERO`, a rival's id, or null if empty. */
export interface Throne {
  ruler: string | null;
  since: number;
  word: RulerWord;
}

export interface ThroneChange {
  day: number;
  from: string | null;
  to: string | null;
}

/** A trap on a cell: whoever steps in loses mana, energy and gold, and the trap is spent. */
export interface Void {
  cell: Cell;
  by: string;
  day: number;
}

export type DecreeKind =
  'send-away' | 'hex' | 'gift' | 'heal' | 'bless' | 'relocate' | 'send-creature';

/** A power waiting for its target's next turn. A target has at most one. */
export interface Decree {
  target: string;
  kind: DecreeKind;
  by: string;
  /** How the issuer is addressed in the words of the decree: "Queen Maren". */
  byWord: string;
  day: number;
  amount?: number;
  monster?: number;
}

export interface GrailReading {
  day: number;
  leagues: number;
  text: string;
}

/** The living realm the saga holds: its rivals, what the hero knows of them, and its news. */
export interface RealmState {
  seed: string;
  day: number;
  hour: number;
  rivals: RivalState[];
  log: RealmLogEntry[];
  /** Rivals the hero has met or heard of, by id. Unknown rivals are not listed. */
  known: Record<string, Acquaintance>;
  throne: Throne;
  /** Every change of ruler, for the balance pass to count. */
  throneHistory: ThroneChange[];
  /** Coins taxed from every gain since the ruler last collected. */
  taxPot: number;
  /** What each payer has paid into the pot since the last collection. */
  taxLedger: Record<string, number>;
  voids: Void[];
  decrees: Decree[];
  /** The Grail's place on the plane; it jumps after every touch. */
  grail: { x: number; y: number };
  grailTouches: number;
  /** The Farglass's last reading for the hero. */
  lastReading: GrailReading | null;
  /** Where a crown was last found, for rumours. */
  lastCrown: { cell: Cell; day: number } | null;
  /** The Lightbearer's id (`HERO` or a rival), if the realm has one. */
  lightbearer: string | null;
  /** Rivals banished to the Hall of Heroes; part 5 stores them. */
  banished: RivalState[];
}

/** What a rival may know about the hero when it chooses. Read-only, supplied by the saga. */
export interface HeroView {
  cell: Cell;
  level: number;
  title: Title;
  /**
   * The whole hero, when the saga has one to give. Rules that touch the hero (a rival taking the
   * throne from a ruling hero, a void on the hero's cell) need it; the result hands back the copy.
   */
  adventurer?: Adventurer;
  rulerWord?: RulerWord;
}

/** Things that happened in the realm while the clock ran, for the log and the map. */
export type RealmHappening =
  | { kind: 'levelled'; rivalId: string; name: string; level: number; day: number; text: string }
  | {
      kind: 'moved';
      rivalId: string;
      name: string;
      from: Cell;
      to: Cell;
      day: number;
      text: string;
    }
  | { kind: 'fell'; rivalId: string; name: string; ring: RingId; day: number; text: string }
  | { kind: 'seeks-hero'; rivalId: string; name: string; day: number; text: string }
  /** A title, throne or power event that the hero's presentation shows as its own happening. */
  | { kind: 'event'; happening: Happening; day: number; text: string };

/** The word the Rival panel shows for a rival's feeling toward the hero. */
export type FeelingWord =
  'devoted' | 'friendly' | 'warm' | 'neutral' | 'wary' | 'resentful' | 'hostile';
