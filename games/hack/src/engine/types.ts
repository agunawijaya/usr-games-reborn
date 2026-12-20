/**
 * Deepwick's rules engine: plain data, no DOM, no rendering. Everything a run needs to continue
 * (the seed's random stream included) lives in `GameState`, which serialises to JSON for saves
 * and replays. The engine never produces English: it reports what happened as `GameEvent`s and
 * the interface words them (`src/ui/messages.ts`).
 *
 * Coordinates follow the original: x across (0 to WIDTH - 1), y down (0 to HEIGHT - 1). The
 * renderer maps x to world x and y to world z.
 */

/** The original's map size (`config.h`: COLNO 80, ROWNO 22; row 21 is never dug). */
export const WIDTH = 80;
export const HEIGHT = 21;

export type Tile =
  | 'rock'
  | 'wall'
  | 'floor'
  | 'corridor'
  /** A doorway with a door in it: entered and left only straight, never diagonally. */
  | 'door'
  /** An empty doorway (no door), same movement rule as a door. */
  | 'doorway'
  /** A door hidden in a wall, found by searching. */
  | 'hiddenDoor'
  /** A corridor square hidden in rock, found by searching. */
  | 'hiddenCorridor'
  | 'stairsDown'
  | 'stairsUp'
  /** Swamp water: never walked into (the original drowns the hero; Deepwick refuses the step). */
  | 'pool';

export interface Point {
  x: number;
  y: number;
}

export interface Room {
  /** Inclusive floor bounds (walls are one outside). */
  lx: number;
  ly: number;
  hx: number;
  hy: number;
  /** What the room is; absent means an ordinary room (see `engine/places`). */
  kind?: RoomKind;
  /** The kind of goods when `kind` is 'shop'. */
  shopKind?: ShopKind;
  /** Whether the room was generated lit (`rlit`); shops are always lit rooms. */
  lit?: boolean;
  /** Doors made for this room's walls, in creation order (the original's `doors[fdoor...]`). */
  doors?: Point[];
}

export type Biome = 'oldCellar' | 'boilerWorks' | 'catacomb' | 'deepHollows';

/** One floor of the dungeon, as generated and then as changed by play. */
export interface Floor {
  depth: number;
  biome: Biome;
  /** Row-major, WIDTH × HEIGHT. */
  tiles: Tile[];
  /** Doors that stand shut until walked into (our addition; see CHANGES-FROM-ORIGINAL). */
  closedDoors: number[];
  rooms: Room[];
  /** Tiles the hero has seen at least once (row-major indices). */
  remembered: number[];
  monsters: Monster[];
  items: FloorItem[];
  up: Point | null;
  down: Point | null;
  /** Hidden and found traps (`ftrap`). */
  traps: Trap[];
  /** Integer 0 to 9 the renderer uses to vary colour and decay, so floor 33 does not look like floor 3. */
  variant: number;
  /** Room-and-corridor floor, maze, or the Wizard's sanctum with the Amulet. */
  layout: FloorLayout;
  /** What the floor's special rooms announce on entry; absent on most floors. */
  feeling?: LevelFeeling;
  /** The ledger of a vault guard who has left: squares he dug that are not yet restored. */
  guardLeft?: GuardState;
  /** Words written or cut into the floor (hack.engrave.c); absent on floors without any. */
  engravings?: Engraving[];
}

/** What an engraving was made with: dust smudges; the others last (`engr_type`). */
export type EngravingKind = 'dust' | 'engraved' | 'burned';

/**
 * Text on a floor square. The engine keeps the typed text and never words it. The ward word
 * (`WARD_WORD`) keeps monsters off the square it is written on.
 */
export interface Engraving {
  x: number;
  y: number;
  text: string;
  kind: EngravingKind;
  /** The turn the writing is finished: unfinished text is not read by anyone (`engr_time`). */
  finishedAt: number;
}

/** What a mimic pretends to be until it is touched, found or hurt (`mappearance`). */
export type Disguise =
  | 'gold'
  | 'door'
  | 'stairsUp'
  | 'stairsDown'
  | 'amulet'
  | 'ring'
  | 'wand'
  | 'weapon'
  | 'food'
  | 'scroll'
  | 'potion'
  | 'armour'
  /** The "strange object" a mimic in a shop shows (`]`). */
  | 'strange';

export type FloorLayout = 'rooms' | 'maze' | 'sanctum';
export type LevelFeeling = 'zoo' | 'swamp' | 'morgue';
export type RoomKind = 'vault' | 'zoo' | 'beehive' | 'morgue' | 'swamp' | 'shop';
/** Shop kinds, mapped from the original's eight (ring, wand, weapon, food, scroll, potion, armour, general). */
export type ShopKind =
  'rings' | 'wands' | 'weapons' | 'food' | 'books' | 'potions' | 'armour' | 'general';
/** The original's trap types except `MIMIC`, which is a monster here (hack.trap.c:75). */
export type TrapKind =
  | 'bearTrap'
  | 'arrowTrap'
  | 'dartTrap'
  | 'trapDoor'
  | 'teleporter'
  | 'pit'
  | 'sleepingGas'
  | 'piercer';

export interface Trap {
  kind: TrapKind;
  x: number;
  y: number;
  /** The hero has found or sprung it (`tseen`). */
  seen: boolean;
  /** A teleporter that works once, then vanishes (the vault's private way out, `once`). */
  once?: boolean;
}

export interface BillLine {
  /** The unpaid item's id (`bo_id`). */
  itemId: number;
  quantity: number;
  /** Price per unit. */
  price: number;
  /** The item was used up while on the bill, so the hero owes for it but no longer has it. */
  usedUp: boolean;
}

/** A shopkeeper's books (`struct eshk`). Names come from a writing file by `nameIndex`. */
export interface ShopkeeperState {
  /** The floor his shop is on (`shoplevel`); he may follow the hero to another one. */
  depth: number;
  roomIndex: number;
  kind: ShopKind;
  /** Index into the kind's name list (the original takes the floor number). */
  nameIndex: number;
  /** The square just inside the door where the keeper stands guard. */
  post: Point;
  /** The shop door. */
  door: Point;
  bill: BillLine[];
  /** Gold the keeper holds (`mgold`). */
  cash: number;
  /** Amount stolen by the most recent customer. */
  robbed: number;
  /** Following the hero because he owes something. */
  following: boolean;
  visits: number;
}

export interface GuardState {
  /** The corridor square the guard leads the hero to. */
  goal: Point;
  /** The hero has not yet answered the question "who are you?". */
  awaitingName: boolean;
  /** The guard has found a place to leave the hero and is about to vanish. */
  done: boolean;
  /** Squares the guard dug through on the way, restored behind the hero (`fakecorr`). */
  dug: Array<{ x: number; y: number; tile: Tile }>;
}

export type MonsterId = string;

export interface MonsterMemory {
  /** Where the hero was last seen, chased until forgotten. */
  lastSeen: Point | null;
  /** Turns left before the last-seen spot is forgotten. */
  forgetIn: number;
}

export interface Monster {
  id: number;
  /** Key into the monster table (the original's name, e.g. "jackal"). */
  kind: MonsterId;
  x: number;
  y: number;
  hp: number;
  hpMax: number;
  asleep: boolean;
  peaceful: boolean;
  tame: boolean;
  /** Turns left fleeing; 0 when not fleeing. */
  fleeing: number;
  /** Turns left confused or blinded. */
  confused: number;
  blinded: number;
  /** Speed accumulator: a monster acts when its share of the turn comes round. */
  movement: number;
  memory: MonsterMemory;
  /** The pet's own state; absent for everything else. */
  pet?: PetState;
  inventory: Item[];
  // Creature specials (the original's mspeed, mcan, minvis, mfroz, mimic, mhide, cham, wormno).
  // Every field is absent until it applies, so older saves and plain monsters stay unchanged.
  /** Slowed by a wand or sped up by one (`mspeed`). */
  speedMod?: 'slow' | 'fast';
  /** Cancelled: its special attacks no longer work (`mcan`). */
  cancelled?: boolean;
  /** Cannot be seen without see invisible (`minvis`). */
  invisible?: boolean;
  /** Held still by a sleep ray (`mfroz`). */
  frozen?: boolean;
  /** A mimic that is still pretending; removed when it is revealed (`mimic`, `mappearance`). */
  disguise?: Disguise;
  /** Out of sight: a piercer on the ceiling, or a snake or scorpion under an object (`mundetected`). */
  hidden?: boolean;
  /** A chameleon: `kind` is the shape it wears now (`cham`). */
  shapeChanger?: boolean;
  /** A long worm's body from the tail end to the head square, which is the monster's own (`wseg`). */
  tail?: Point[];
  /** The turn the worm next grows a segment; 0 until its first move (`wgrowtime`). */
  growAt?: number;
  /** The hero a ghost was made from, for the tombstone words (`mextra`). */
  ghostOf?: string;
  /** Gold it has taken or picked up (`mgold`). */
  gold?: number;
  /** The other creature this one passes for, as the Wizard's double does (`mappearance`). */
  appearsAs?: MonsterId;
  // Places (engine/places). Absent until they apply.
  /** Held by a bear trap or pit (`mtrapped`). */
  trapped?: boolean;
  /** Bit mask of the trap kinds it has been caught by (`mtrapseen`); it avoids them later. */
  trapsSeen?: number;
  /** Set on a shopkeeper (`isshk`). */
  shop?: ShopkeeperState;
  /** Set on the vault guard (`isgd`). */
  guard?: GuardState;
}

export interface PetState {
  name: string;
  species: 'dog' | 'cat';
  /** 0 to 20, as in the original's tameness; at 0 the pet goes wild. */
  tameness: number;
  /** Turn by which it must have eaten before it starts to go hungry. */
  hungryAt: number;
  /** True while the pet is on another floor, waiting at the stairs it was left by. */
  leftBehind: boolean;
  /** The turn the hero last blew a whistle; the pet comes for five turns after (`whistletime`). */
  whistledAt?: number;
  /** How much it likes to fetch and carry (`apport`); 10 at the start when absent. */
  apport?: number;
  /** How far from the hero and when it last put something down, to reward it later. */
  dropDistance?: number;
  dropTurn?: number;
}

export type ObjectId = string;
export type ObjectClass =
  | 'weapon'
  | 'armour'
  | 'potion'
  | 'scroll'
  | 'wand'
  | 'ring'
  | 'food'
  | 'tool'
  | 'gem'
  | 'amulet'
  | 'gold'
  | 'rock';

export interface Item {
  id: number;
  /** Key into the object table (the original's name, e.g. "food ration"). */
  type: ObjectId;
  quantity: number;
  /** Enchantment, or charges for wands and the lantern-oil count for flasks. */
  enchantment: number;
  cursed: boolean;
  /** This item's exact nature (enchantment, curse) is known. */
  known: boolean;
  /** What an ice box holds; remains inside keep their age instead of their birth turn. */
  contents?: Item[];
  /** Made invisible by a wand: only a hero who can see invisible things sees it (`oinvis`). */
  invisible?: boolean;
  /** Places: picked up in a shop and on the bill (`unpaid`). Unpaid items never stack. */
  unpaid?: boolean;
}

export interface FloorItem {
  item: Item;
  x: number;
  y: number;
}

export type Role = 'tourist' | 'caver' | 'brawler' | 'knight' | 'hunter' | 'mage';

export interface Hero {
  name: string;
  role: Role;
  x: number;
  y: number;
  hp: number;
  hpMax: number;
  strength: number;
  strengthMax: number;
  level: number;
  experience: number;
  armourClass: number;
  gold: number;
  /** The original's hunger counter: starts at 900, hungry under 150, weak under 50. */
  nutrition: number;
  /** Turns of lantern oil left (our addition). */
  oil: number;
  inventory: Item[];
  wielded: number | null;
  worn: number[];
  fast: boolean;
  stealth: boolean;
  /** Turns left of timed conditions. */
  confused: number;
  blinded: number;
  hasted: number;
  /** Turns left of sensing every creature on the floor (Potion of Far Sensing). */
  sensing: number;
  /** Turn count of the last regeneration tick. */
  lastHeal: number;
  /** The two ring hands, as item ids (`uleft`, `uright`); absent means both empty. */
  rings?: { left: number | null; right: number | null };
}

export type Mode = 'expedition' | 'daily' | 'classic';

export interface Discovery {
  /** The object type's true name is known. */
  known: boolean;
  /** The player's own label for an unknown type. */
  label?: string;
}

export interface GameState {
  version: 1;
  seed: string;
  rng: [number, number, number, number];
  mode: Mode;
  relaxed: boolean;
  /** Floors in this mode: 12 for Expedition and Daily, 40 for Classic. */
  floorCount: number;
  turn: number;
  depth: number;
  floors: Record<number, Floor>;
  hero: Hero;
  /** This run's shuffled looks: object type → appearance key, for potions, scrolls, wands, rings. */
  appearances: Record<ObjectId, string>;
  discoveries: Record<ObjectId, Discovery>;
  status: 'playing' | 'dead' | 'escaped';
  /** What ended the run, for the tombstone. */
  death: { by: MonsterId | 'hunger' | 'poison' | 'other'; depth: number } | null;
  carriesAmulet: boolean;
  nextId: number;
}

/** Everything the player can do. Free actions (labelling) take no game time. */
export type Action =
  | { type: 'move'; dx: number; dy: number; attack?: boolean }
  | { type: 'wait' }
  | { type: 'search' }
  | { type: 'pickUp' }
  | { type: 'drop'; item: number }
  | { type: 'descend' }
  | { type: 'ascend' }
  | { type: 'quaff'; item: number }
  | { type: 'read'; item: number }
  | { type: 'eat'; item: number }
  | { type: 'wield'; item: number }
  | { type: 'wear'; item: number }
  | { type: 'takeOff'; item: number }
  | { type: 'refill'; item: number }
  | { type: 'throw'; item: number; dx: number; dy: number }
  | { type: 'label'; objectType: ObjectId; text: string }
  // Things and creatures: wands, rings, tools, engraving (hack.zap.c, hack.do_wear.c,
  // hack.apply.c, hack.engrave.c).
  /** Zap a wand. `dz` is 1 for down and -1 for up; `wish` is read only when a wand of wishing is zapped. */
  | { type: 'zap'; item: number; dx?: number; dy?: number; dz?: -1 | 0 | 1; wish?: ObjectId }
  | { type: 'putOn'; item: number; hand?: 'left' | 'right' }
  | { type: 'remove'; item: number }
  /** Use a tool. Direction is read by the camera and the pick-axe; `iceBox` lists what to move. */
  | {
      type: 'apply';
      item: number;
      dx?: number;
      dy?: number;
      dz?: -1 | 0 | 1;
      iceBox?: { put?: number[]; take?: number[] };
    }
  /** Write on the floor with a finger (`item` null), a weapon, or a wand. */
  | { type: 'engrave'; item: number | null; text: string }
  /** Free action: where a hero with teleport control wants the next teleport to land. */
  | { type: 'chooseTeleport'; x: number; y: number }
  // Places (engine/places).
  /** Pays the shopkeeper next to the hero what the bill, a robbery or his anger asks. */
  | { type: 'pay' }
  /** Puts gold from the purse on the floor (all of it when `amount` is left out). */
  | { type: 'dropGold'; amount?: number }
  /** The reply to the vault guard's question; free, and the only action allowed until given. */
  | { type: 'answerGuard'; name: string };

/**
 * What happened during one action, in order. The interface turns these into words, sounds and
 * animation; the engine never formats text.
 */
export type GameEvent =
  | { type: 'heroMoved'; from: Point; to: Point }
  | {
      type: 'bumped';
      at: Point;
      what: 'wall' | 'rock' | 'diagonalDoor' | 'nothing' | 'water' | 'shopkeeper' | 'guard';
    }
  | { type: 'doorOpened'; at: Point }
  | { type: 'monsterMoved'; monster: number; from: Point; to: Point }
  | { type: 'monsterNoticed'; monster: number }
  | {
      type: 'attack';
      attacker: 'hero' | number;
      target: 'hero' | number;
      hit: boolean;
      damage: number;
    }
  | { type: 'killed'; monster: number; kind: MonsterId; by: 'hero' | number; experience: number }
  | { type: 'heroDied'; by: MonsterId | 'hunger' | 'poison' | 'other' }
  | { type: 'levelUp'; level: number }
  | { type: 'pickedUp'; item: Item }
  | { type: 'gold'; amount: number }
  | { type: 'dropped'; item: Item }
  | { type: 'itemsHere'; items: Item[] }
  | { type: 'quaffed'; item: Item; effect: string; identified: boolean }
  | { type: 'read'; item: Item; effect: string; identified: boolean }
  | { type: 'ate'; item: Item; nutrition: number }
  | { type: 'hunger'; state: HungerState }
  | { type: 'oil'; state: OilState }
  | { type: 'refilled'; oil: number }
  | { type: 'wielded'; item: Item | null }
  | { type: 'wore'; item: Item }
  | { type: 'tookOff'; item: Item }
  | { type: 'found'; what: 'hiddenDoor' | 'hiddenCorridor'; at: Point }
  | { type: 'searchedNothing' }
  | { type: 'changedFloor'; depth: number; direction: 'down' | 'up' }
  | { type: 'petFollowed'; pet: number }
  | { type: 'petLeftBehind'; pet: number }
  | { type: 'petAte'; pet: number; item: Item }
  | { type: 'petWild'; pet: number }
  | { type: 'regenerated'; hp: number }
  | { type: 'escaped'; withAmulet: boolean; score: number }
  | { type: 'nothingHappens'; why: string }
  // Things and creatures. Words for all of these belong to the interface.
  | { type: 'zapped'; item: Item; effect: string; identified: boolean }
  | {
      type: 'rayPath';
      ray: RayKind;
      from: Point;
      points: Point[];
      bounces: number;
      by: 'hero' | number;
    }
  | { type: 'rayHit'; ray: RayKind; target: 'hero' | number; damage: number }
  | { type: 'rayMissed'; ray: RayKind; target: 'hero' | number }
  | { type: 'monsterAffected'; monster: number; effect: MonsterEffect }
  | {
      type: 'objectAffected';
      at: Point;
      effect: 'polymorphed' | 'broken' | 'teleported' | 'revived' | 'cancelled' | 'invisible';
    }
  | { type: 'wallDug'; at: Point }
  | { type: 'holeDug'; at: Point; fell: boolean }
  | { type: 'digging'; at: Point; down: boolean; effort: number }
  | { type: 'wish'; item: Item }
  | { type: 'wandWrested'; item: Item }
  | { type: 'ringPutOn'; item: Item; hand: 'left' | 'right' }
  | { type: 'ringRemoved'; item: Item }
  | { type: 'ringsSlipped' }
  | { type: 'levitationChanged'; floating: boolean }
  | { type: 'heroTeleported'; from: Point; to: Point }
  | { type: 'ringGlow'; level: number }
  | { type: 'flash'; target: number | null }
  | { type: 'iceBox'; stored: number; taken: number }
  | { type: 'whistled'; magic: boolean }
  | { type: 'engraved'; kind: EngravingKind; at: Point; length: number }
  | { type: 'engravingSmudged'; at: Point }
  | { type: 'engravingRead'; at: Point; text: string; kind: EngravingKind }
  | {
      type: 'stolen';
      monster: number;
      what: 'gold' | 'item' | 'amulet';
      item?: Item;
      amount?: number;
    }
  | { type: 'monsterTeleported'; monster: number; from: Point; to: Point }
  | { type: 'swallowed'; monster: number }
  | { type: 'released'; monster: number }
  | { type: 'held'; monster: number }
  | { type: 'heldBreak'; monster: number }
  | { type: 'disguiseRevealed'; monster: number; how: 'touched' | 'found' | 'hurt' | 'zapped' }
  | { type: 'hiddenRevealed'; monster: number; how: 'dropped' | 'found' | 'attacked' | 'moved' }
  | { type: 'monsterAppeared'; monster: number; by: 'summoned' | 'cloned' | 'drop' }
  | { type: 'shapeChanged'; monster: number; from: MonsterId; to: MonsterId }
  | { type: 'wormCut'; monster: number; kind: 'tail' | 'half'; at: Point }
  | { type: 'breath'; monster: number; ray: RayKind }
  | { type: 'wizardActed'; monster: number; act: WizardAct }
  | { type: 'monsterVanished'; monster: number; why: 'wizardLeft' | 'died' | 'healedAway' }
  | { type: 'nurseHealed'; monster: number; amount: number }
  | { type: 'gazed'; monster: number; effect: 'confused' | 'frozen' | 'blinded' }
  | { type: 'amuletTaken'; item: Item; fromFloor: boolean }
  | { type: 'amuletLost'; monster: number }
  | { type: 'fortune'; index: number }
  | { type: 'ghostRisen'; monster: number }
  // Places (engine/places). Words for all of these belong to the interface.
  | { type: 'trapRevealed'; trap: TrapKind; at: Point; by: 'search' | 'sprung' }
  | { type: 'trapEscaped'; trap: TrapKind; at: Point }
  | { type: 'trapSprung'; trap: TrapKind; at: Point }
  | { type: 'trapEffect'; trap: TrapKind; effect: TrapEffect }
  | { type: 'heldByTrap'; trap: 'pit' | 'bearTrap'; turnsLeft: number }
  | { type: 'freedFromTrap'; trap: 'pit' | 'bearTrap' }
  | { type: 'fellThroughTrapDoor'; to: number }
  | { type: 'monsterTrapped'; monster: number; trap: TrapKind; at: Point; seen: boolean }
  | { type: 'monsterTrapHit'; monster: number; trap: TrapKind; damage: number }
  | { type: 'monsterFellAway'; monster: number }
  | { type: 'enteredRoom'; kind: 'zoo' | 'swamp' | 'morgue' }
  | { type: 'shopEntered'; kind: ShopKind; nameIndex: number; again: boolean; keeper: number }
  | { type: 'shopRefusesTools'; items: 'pickAxe' | 'iceBox' | 'both' }
  | { type: 'shopLeft'; keeper: number }
  | { type: 'billed'; item: Item; price: number; keeper: number }
  | { type: 'billCleared'; item: Item }
  | { type: 'bought'; item: Item; price: number; keeper: number }
  | { type: 'cannotAfford'; item: Item; price: number }
  | { type: 'sold'; item: Item; price: number; keeper: number }
  | { type: 'shopNotInterested'; item: Item; keeper: number }
  | { type: 'shopRestocked'; item: Item; amount: number }
  | { type: 'billPaid'; keeper: number }
  | { type: 'billReminder'; keeper: number }
  | { type: 'owesNothing'; keeper: number }
  | { type: 'repaidRobbery'; amount: number; partial: boolean }
  | { type: 'appeased'; keeper: number; calmed: boolean }
  | { type: 'theft'; keeper: number; amount: number; escaped: boolean }
  | { type: 'shopkeeperAngry'; keeper: number }
  | { type: 'shopkeeperFollows'; keeper: number }
  | { type: 'shopkeeperGrabsPack'; keeper: number }
  | { type: 'guardAppeared'; guard: number }
  | { type: 'guardAsks'; guard: number }
  | { type: 'guardLeaves'; guard: number; reason: 'croesus' | 'unseen' | 'done' }
  | { type: 'guardOrders'; guard: number; dropGold: boolean }
  | { type: 'goldDropped'; amount: number }
  | { type: 'boulderVanished'; at: Point; how: 'filledPit' | 'teleported' };

export type TrapEffect =
  | 'fellAsleep'
  | 'caught'
  | 'floatedOver'
  | 'arrowHit'
  | 'arrowMissed'
  | 'dartHit'
  | 'dartMissed'
  | 'poisoned'
  | 'pitFall'
  | 'pitNoFall'
  | 'rockFell'
  | 'rockBlockedByHelmet'
  | 'trapDoorHeld'
  | 'piercerHit'
  | 'piercerGlanced'
  | 'piercerMissed';

export type RayKind = 'magicMissile' | 'fire' | 'sleep' | 'cold' | 'death' | 'dragonFire';
export type MonsterEffect =
  | 'slowed'
  | 'sped'
  | 'cancelled'
  | 'invisible'
  | 'teleported'
  | 'polymorphed'
  | 'turnedUndead'
  | 'struck'
  | 'asleep'
  | 'woken'
  | 'blinded';
export type WizardAct =
  | 'noticed'
  | 'cursed'
  | 'hypnotized'
  | 'chanted'
  | 'summoned'
  | 'aggravated'
  | 'cloned'
  | 'sped'
  | 'vanished'
  | 'thundered'
  | 'tookAmulet'
  | 'fetchedAmulet';

export type HungerState = 'satiated' | 'fed' | 'hungry' | 'weak' | 'fainting';
export type OilState = 'full' | 'low' | 'flickering' | 'out';
