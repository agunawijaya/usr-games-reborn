import type { RngState } from '@usr-games/kit';
import type { Rumour } from './rivals/meetings';
import type { QuestState } from './quest-types';
import type { PersonalityId, RealmState, RulerWord } from './rivals/types';

/**
 * The shared shapes of Ringward's rules engine. Everything here is plain JSON so a whole saga can
 * be saved, hashed and replayed. The engine never touches the DOM or the renderer; the renderer
 * reads these shapes and sends `Action`s back.
 */

export type ClassId = 'mage' | 'fighter' | 'elf' | 'dwarf' | 'halfling' | 'wildcard';

/** The original's ring kinds, renamed: one that fades, one that never does, a bad one, a spoiled one. */
export type RingKind = 'none' | 'fading' | 'unfading' | 'bad' | 'spoiled';

/** In-game titles (never the Hall's ranks). The original's king, council and elders, renamed. */
export type Title = 'none' | 'ruler' | 'sage' | 'lightbearer' | 'former-lightbearer';

/**
 * One adventurer: the player's hero or a rival. Both use this shape and the same rules; only the
 * controller differs (see `Controller`). Numbers follow the original's player record, renamed.
 */
export interface Adventurer {
  id: string;
  name: string;
  classId: ClassId;
  /** The look the renderer builds the figure from (see `actors/adventurer/look.ts`). */
  look: AdventurerLookData;
  experience: number;
  level: number;
  strength: number;
  sword: number;
  /** Effective strength: strength weakened by venom, plus the sword. Derived by `adjustStats`. */
  might: number;
  energy: number;
  maxEnergy: number;
  shield: number;
  quickness: number;
  quicksilver: number;
  /** Effective quickness: quickness plus quicksilver, slowed by heavy gold. Derived. */
  speed: number;
  magicLevel: number;
  mana: number;
  brains: number;
  /** The original's poison. */
  venom: number;
  gold: number;
  gems: number;
  /** The original's sin, renamed: a meter of dark deeds (§3.9). */
  shadow: number;
  x: number;
  y: number;
  ring: { kind: RingKind; duration: number; inUse: boolean };
  /** Days lived; stats weaken a little every `AGE_DAYS` (the original's `N_AGE`). */
  age: number;
  degenerated: number;
  title: Title;
  /** Extra lives granted by the Circle of Sages, as the original's council had. */
  lives: number;
  crowns: number;
  charms: number;
  amulets: number;
  /** The original's holy water. */
  springWater: number;
  /** The original's far-seeing glass. */
  farglass: boolean;
  blessing: boolean;
  /** The original's virgin companion: a small spirit of light (§3.9). */
  wisp: boolean;
  blind: boolean;
  /** The original's cloak: unseen and unbothered while it lasts, at a few mana a move. */
  cloaked?: boolean;
  /** Tax paid on coin gains since the realm last swept it into the pot (the original's 7 %). */
  taxPaid?: number;
}

/** The look as data, mirrored from `actors/adventurer/look.ts` so the engine stays render-free. */
export interface AdventurerLookData {
  classId: ClassId;
  cloak: number;
  lining: number;
  trim: number;
  skin: number;
  hair: number;
  hairStyle: string;
  face: string;
  garment: number;
  leather: number;
  metal: number;
  mark: string;
  seed: string;
}

/** Who decides an adventurer's moves: the person, or a rival's mind. The extension point for real players later. */
export interface Controller {
  readonly kind: 'human' | 'rival';
  /** For rivals: the next action, chosen by personality and memory. Humans answer through the UI. */
  decide?(state: Readonly<SagaState>, adventurer: Readonly<Adventurer>): Action | null;
}

/** The eight rings (§3.4). The engine keeps the original's circles; a ring is a span of circles. */
export type RingId =
  | 'heartland'
  | 'ember-wood'
  | 'stonefold'
  | 'saltreach'
  | 'frostwall'
  | 'cinder-barrens'
  | 'last-mile'
  | 'beyond';

/** A scene is one square cell of the original's coordinate plane. */
export interface Cell {
  cx: number;
  cy: number;
}

/** Where the hero stands: the cell and a point inside it, each axis 0–1 from the cell's south-west corner. */
export interface Place {
  cell: Cell;
  u: number;
  v: number;
}

/** Something drawn in a scene that the engine knows about. Positions are cell-local, 0–1. */
export interface SceneCreature {
  id: string;
  /** Index into the original's monster table (0–99). */
  monster: number;
  u: number;
  v: number;
  /** How close you may pass before it notices you, in cell widths. */
  notice: number;
}

export type LandmarkKind =
  'throne-hill' | 'trading-post' | 'waymarker' | 'hermit-hut' | 'boundary-stones' | 'cart';

export interface SceneLandmark {
  kind: LandmarkKind;
  u: number;
  v: number;
}

/** What the engine decides is in a scene. The renderer composes the land around it from the same seed. */
export interface SceneContents {
  cell: Cell;
  ring: RingId;
  circle: number;
  /** Seed for the renderer's biome composer; stable for a cell and a visit. */
  seed: string;
  creatures: SceneCreature[];
  landmarks: SceneLandmark[];
  /** Edges the hero may leave by in the current build (the slice closes the far side of the Ember Wood). */
  exits: { north: boolean; south: boolean; east: boolean; west: boolean };
}

/** The in-game clock. Day 1 starts at dawn. */
export interface Clock {
  day: number;
  /** 0–24, fractional. */
  hour: number;
}

export type CardId = 'strike' | 'feint' | 'slip' | 'spell' | 'graze' | 'wits';

/** The original's spells, renamed (§3.5). `cloak` and `teleport` are used outside fights. */
export type SpellId =
  'all-or-nothing' | 'bolt' | 'ward' | 'transform' | 'might' | 'unseen' | 'send-away' | 'hold';

/** What the Spell hand offers: the spells, and the ring, which is put on from the same hand. */
export type HandOption = SpellId | 'ring';

/** A foe in a fight: the original's monster record after sizing by circle. */
export interface Foe {
  monster: number;
  /** Our name, from `data/monster-names.ts`. */
  name: string;
  special: SpecialKind;
  strength: number;
  brains: number;
  speed: number;
  maxSpeed: number;
  energy: number;
  experience: number;
  flock: number;
  treasureType: number;
  originalStrength: number;
  originalSpeed: number;
  originalEnergy: number;
  melee: number;
  skirmish: number;
}

/** What the foe will do when it next acts, shown as an icon. */
export type Intent = 'attack' | 'special' | 'shriek' | 'regrow' | 'flee';

export interface Fight {
  foe: Foe;
  /** How many foes of this kind have flocked in so far (the original's flock count). */
  flockCount: number;
  /** The ward from the spell, absorbing hits before energy (the original's `Shield`). */
  ward: number;
  witsUsed: boolean;
  /** The blessing gives the first action. */
  heroFirst: boolean;
  /** Turn order, rolled ahead from the fight's own stream so the strip can show it honestly. */
  order: { rng: RngState; queue: [number, number][] };
  /** The foe's next special roll, rolled ahead for the intent icon. */
  nextSpecial: number;
  /** An open battle of wits, if the hero played that card. */
  wits: WitsPuzzle | null;
  /** Lines describing what just happened, newest last, for the caption strip. */
  lines: string[];
  /** How the fight ended, once it has. A foe that leaves on its own is `foe-left`. */
  ended: null | 'won' | 'slipped' | 'foe-left' | 'fell';
  /** Where the fight sends the hero when it ends: a short dash away (slipping off), or far off. */
  moveHero: null | 'near' | 'far';
  /** Rounds played so far. */
  round: number;
  /** The circle the foe was sized in: specials, the flock and the treasure all read it. */
  circle: number;
  /** A treasure question waiting for the person's answer after a win. */
  treasureOffer: TreasureOffer | null;
  /** Set when the foe is a rival adventurer (a duel): its id and personality, which shape its turns. */
  rival?: { id: string; personality: PersonalityId };
  /** Gentle start is off: no sure slip in the Heartland. */
  fullDanger?: true;
}

/**
 * A question the treasure asks before it does anything: whether to pick a pile up, inspect a find,
 * read a scroll. Plain data, so a pending offer can be saved. `context` holds what the answer needs.
 */
export interface TreasureOffer {
  id: 'pile' | 'inspect' | 'honor' | 'scroll' | 'ring' | 'transporter';
  text: string;
  options: { id: 'yes' | 'no'; label: string }[];
  context: {
    treasureType: number;
    circle: number;
    which: number;
    gold: number;
    gems: number;
    ringKind: RingKind;
    ringDuration: number;
  };
}

export type WitsKind = 'pattern' | 'rune' | 'sequence' | 'riddle';

/** A short puzzle: never luck, playable by keyboard, never by colour alone. */
export interface WitsPuzzle {
  kind: WitsKind;
  prompt: string;
  /** Glyph ids or words shown as the question. */
  shown: string[];
  options: string[];
  answer: number;
  /** Seconds allowed at the normal timer; the UI relaxes or removes it by setting. */
  seconds: number;
}

/** A dialog waiting for the person: a trading post, an event, a moral choice. */
export interface Pending {
  kind: 'trading-post' | 'event' | 'choice';
  id: string;
  /** The words that set the scene for the choice, in our own voice. */
  prompt?: string;
  /** Options the UI offers, each with an engine-checked availability and its plain cost. */
  options: { id: string; label: string; available: boolean; note?: string }[];
}

export interface LogEntry {
  day: number;
  text: string;
}

/** Counters the results card and the packages read. */
export interface SagaStats {
  fights: number;
  won: number;
  witsWon: number;
  helped: number;
  ringsVisited: RingId[];
  farthestCircle: number;
  goldFound: number;
}

export interface SagaState {
  /** Save format version (see `save.ts`). */
  version: number;
  mode: 'saga' | 'quest';
  seed: string;
  rng: RngState;
  clock: Clock;
  hero: Adventurer;
  place: Place;
  /** Cells the hero has seen, as "cx,cy", for the map's fog. */
  seen: string[];
  /** Visits per cell, which vary a scene's contents on return. */
  visits: Record<string, number>;
  /** Creatures driven off in the current visit of a cell, so they do not return at once. */
  cleared: string[];
  /** Creatures the hero slipped away from in this visit; they do not notice the hero again. */
  evaded: string[];
  /**
   * The creatures chosen for the current visit's slots when the gentle first day replaced the
   * original draw, keyed by cell and visit. Recorded on entry so a visit never changes.
   */
  gentle: Record<string, number[]>;
  fight: Fight | null;
  /** The scene creature the fight began with, if any, so a win clears it from the scene. */
  fightCreature: string | null;
  pending: Pending | null;
  /** The day each hermit's hut was last visited, by cell key: a hermit receives once a day. */
  hutDays: Record<string, number>;
  /** A transporter taken from a find: the next teleport is free and ignores range and the mist. */
  transporter?: boolean;
  /** The living realm: its rivals and minds, what the hero knows of them, and the realm's news. */
  realm: RealmState;
  /** How the hero is styled if they rule (default King). */
  rulerWord?: RulerWord;
  /**
   * The Gentle start setting: unset or true keeps the first steps kind (redrawn creatures, a sure
   * slip in the Heartland); false is the original's full danger from the first step.
   */
  gentleStart?: boolean;
  /** The day the hero first became the Lightbearer; the closing scene plays once. */
  lightbearerDay?: number;
  /** Quest mode only: the goal, its numbers and how far it has come. Absent in a Saga. */
  quest?: QuestState;
  log: LogEntry[];
  stats: SagaStats;
  /** Set when the hero has fallen: the cause in our words and the day. */
  ended: { cause: string; day: number } | null;
}

/** What the person (or a rival controller) can do. */
export type Action =
  | { kind: 'walk'; u: number; v: number }
  | { kind: 'cross'; edge: 'north' | 'south' | 'east' | 'west' }
  | { kind: 'journey'; to: Cell }
  | { kind: 'rest' }
  | { kind: 'seek-fight' }
  | { kind: 'engage'; creature: string }
  | { kind: 'card'; card: CardId; spell?: HandOption; mana?: number }
  | { kind: 'wits-answer'; option: number }
  | { kind: 'visit'; landmark: LandmarkKind }
  | { kind: 'choose'; option: string; amount?: number }
  | { kind: 'leave' }
  /** Raise or drop the cloak (outside a fight). It takes the original's mana and magic. */
  | { kind: 'cloak'; on: boolean }
  /** Teleport to a plane point (outside a fight). A transporter in the pack makes it free and forced. */
  | { kind: 'teleport'; x: number; y: number }
  /** Speak to a rival standing in the hero's cell. */
  | { kind: 'meet'; rival: string; choice: MeetChoice }
  /** After winning a duel: let the rival go, or take its purse. */
  | { kind: 'after-duel'; rival: string; choice: 'spare' | 'take-purse' }
  /** A title's power. Which are allowed depends on the title and the place; refused with a reason if not. */
  | {
      kind: 'power';
      power: PowerName;
      target?: string;
      at?: { x: number; y: number };
      amount?: number;
      monster?: number;
    }
  /** Touch the Grail; first asks, with the honest odds. */
  | { kind: 'touch-grail' }
  /** The person's pick of how a ruler hero is styled. */
  | { kind: 'ruler-word'; word: RulerWord }
  /** The person's Gentle start setting. */
  | { kind: 'gentle-start'; on: boolean };

export type PowerName =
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

export type MeetChoice = 'greet' | 'trade' | 'news' | 'challenge' | 'walk-on';

/** What an action caused, for the renderer to show: in order, each with our own words. */
export type Happening =
  | { kind: 'moved'; place: Place; hours: number }
  | { kind: 'entered'; scene: SceneContents }
  | { kind: 'fight-started'; foe: Foe; creature?: string }
  | { kind: 'hero-acted'; card: CardId; spell?: HandOption; damage: number; text: string }
  | { kind: 'foe-acted'; damage: number; special?: SpecialKind; text: string }
  | { kind: 'fight-won'; experience: number; text: string }
  | { kind: 'fled'; text: string }
  | { kind: 'foe-fled'; text: string }
  | { kind: 'flocked'; foe: Foe; text: string }
  | { kind: 'treasure'; text: string }
  | { kind: 'level-up'; level: number }
  | { kind: 'rested'; hours: number; text: string }
  | { kind: 'event'; id: string; text: string }
  | { kind: 'traded'; text: string }
  | { kind: 'refused'; reason: string }
  | { kind: 'rival-arrived'; rival: string; name: string }
  | { kind: 'rival-left'; rival: string; name: string }
  /** A rival speaks; `text` is the line with the name, for the log. */
  | { kind: 'rival-said'; rival: string; name: string; line: string; text: string }
  /** A rumour from a rival, as words and as a target for the map (null if it had none). */
  | { kind: 'rival-news'; rival: string; name: string; text: string; rumour: Rumour | null }
  | { kind: 'ambush'; rival: string; name: string; text: string }
  | { kind: 'duel-won'; rival: string; name: string; text: string }
  | { kind: 'duel-lost'; rival: string; name: string; text: string }
  /** A line for the "news of the realm" list: a rival levelled, fell, set out. Not in the hero's log. */
  | { kind: 'realm-news'; news: string }
  /** `who` is `'hero'` or a rival's id. `word` is King or Queen. */
  | { kind: 'crowned'; who: string; name: string; word: RulerWord; text: string }
  | { kind: 'throne-lost'; text: string }
  | { kind: 'decree'; by: string; target: string; power: string; text: string }
  | { kind: 'void-hit'; who: string; text: string }
  | { kind: 'taxes-collected'; amount: number; by: string; text: string }
  | { kind: 'joined-circle'; who: string; name: string; text: string }
  /** The Farglass's reading, in leagues and in words. */
  | { kind: 'grail-near'; leagues: number; text: string }
  | {
      kind: 'grail-touched';
      who: string;
      outcome: 'passed' | 'turned-away' | 'stirred';
      text: string;
    }
  /** Someone became the Lightbearer. For the hero this is the closing scene's trigger, once. */
  | { kind: 'lightbearer'; who: string; name: string; text: string }
  | { kind: 'banished'; rival: string; name: string; text: string }
  | { kind: 'fell'; cause: string }
  /** The ring in a fight: put on, worn down, a hex, a rescue or a drain. */
  | {
      kind: 'ring';
      what: 'put-on' | 'faded' | 'hexed' | 'saved' | 'crumbled';
      text: string;
    }
  /** The Wisp came to the hero, or went its way (a duel's toll, a fall, a unicorn's bow). */
  | { kind: 'wisp-joined'; text: string }
  | { kind: 'wisp-lost'; text: string }
  /** A far journey: legs, hours, and whether something on the road stopped it short. */
  | { kind: 'journeyed'; legs: number; hours: number; interrupted: boolean; text: string }
  /** A quest ended: its goal met, or its days or its hero lost. Said once. */
  | { kind: 'quest-won'; text: string }
  | { kind: 'quest-lost'; text: string }
  | { kind: 'cloak'; on: boolean; text: string }
  | { kind: 'teleported'; place: Place; mana: number; text: string };

export interface Outcome {
  state: SagaState;
  happenings: Happening[];
}

/**
 * The original's special monster kinds (`SM_*` in `phantdefs.h`), named by what they do, so no
 * name from the original's sources appears in the game.
 */
export type SpecialKind =
  | 'none'
  | 'unicorn'
  | 'shifting'
  | 'mimic'
  | 'dread'
  | 'strength-thief'
  | 'gem-turner'
  | 'sender'
  | 'experience-eater'
  | 'mana-drinker'
  | 'ring-hunter'
  | 'hoard-thief'
  | 'pickpocket'
  | 'venom-biter'
  | 'faerie'
  | 'nibbler'
  | 'shrieker'
  | 'fumer'
  | 'ring-snatcher'
  | 'piercer'
  | 'metal-eater'
  | 'deep-venom'
  | 'jabberwock'
  | 'bane'
  | 'regrower'
  | 'blinder';
