import { MONSTER_NAMES } from '../data/names';
import { FORTUNES, GHOST_LINES, SHOP_NAMES, SHOPKEEPER_NAMES } from '../data/writing';
import type {
  EngravingKind,
  GameEvent,
  HungerState,
  Item,
  MonsterEffect,
  MonsterId,
  OilState,
  RayKind,
  ShopKind,
  TrapEffect,
  TrapKind,
  WizardAct,
} from '../engine/types';

/**
 * Deepwick's voice: what happened, in short lines for the message log. Spooky, curious, a little
 * dry, never cruel. Every line is our own; the engine only reports events. Where an event
 * happens often, a few variants rotate so the log does not read like a machine.
 */
export interface Wording {
  /** The display name of a monster on the floor by id, or of the pet. */
  monsterName(id: number): string | null;
  /** True when that monster is the hero's pet. */
  isPet(id: number): boolean;
  petName: string;
  itemName(item: Item): string;
}

/** Why an action did nothing, in a line that tells the player what to do instead. */
const NOTHING: Record<string, string> = {
  tooHeavy: 'Too heavy to lift with everything else you carry.',
  bagFull: 'Your bag cannot hold one more kind of thing.',
  overloaded: 'You sag under your load. Put something down to move.',
  nothingHere: 'There is nothing here to pick up.',
  levitating: 'You float just out of reach of the floor.',
  lanternFull: 'The lantern is already full.',
  notOil: 'That will not burn in a lantern.',
  welded: 'Your hand will not let go of it. A curse, perhaps.',
  cursed: 'It will not come off. A curse, perhaps.',
  worn: 'You are wearing that. Take it off first.',
  notWorn: 'You are not wearing that.',
  slotTaken: 'You are already wearing something there.',
  twoHandedWithShield: 'You need both hands for that, and one holds a shield.',
  alreadyWielded: 'You are already holding that.',
  alreadyEmptyHanded: 'Your hands are already empty.',
  blind: 'You cannot read with your eyes full of dark.',
  notInThisFloor: 'The words go quiet. Not here, it seems.',
  noAmulet: 'The way out is up there. But you came for something.',
  noSuchItem: 'You have no such thing with you.',
  wrongKind: 'That is not the sort of thing that works that way.',
  answerTheGuard: 'The guard is still waiting for your answer.',
  answerWithName: 'Say your name first. The guard is patient, but not very.',
  noGuard: 'Nobody here is asking you anything.',
  againstDoor: 'A door is in the way. Try a straight line, not a slant.',
  clash: 'Those two will not work together here.',
  thinAir: 'You swing at thin air.',
  cannotReachCeiling: 'The ceiling is too high to reach from here.',
  cannotReachFloor: 'The floor is too far below to reach from up here.',
  cannotApply: 'You cannot use that in that way.',
  cannotWriteWith: 'That will not write. Try a blade, a wand or a finger.',
  eatToOpenTin: 'That tin wants eating, not opening. Try eating it.',
  noTinToOpen: 'You have no tin to open.',
  floorTooHard: 'The floor is too hard to dig here.',
  wallTooHard: 'The wall is too hard to dig through with what you have.',
  fortuneUnread: 'Open the cookie before you try to read it.',
  noFreeFinger: 'Both of your ring fingers are already busy.',
  notRing: 'That is not a ring.',
  notWearable: 'You cannot wear that.',
  alreadyWorn: 'You are already wearing that.',
  wandEmpty: 'The wand is empty. It gives a tired little click.',
  needsWish: 'This wand wants a wish, and you have not made one yet.',
  noDirection: 'Point it somewhere first.',
  noGold: 'Your purse is empty.',
  nobodyToPay: 'There is no shopkeeper beside you to pay.',
  bottleEmpty: 'The bottle is empty. Only the smell is left.',
  noStairs: 'There are no stairs under your feet.',
  held: 'Something has hold of you. Struggle first.',
  swallowed: 'Searching from inside a creature shows you only the creature.',
  tooHeavyToClimb: 'That load is too much for the climb. Drop something first.',
};

const pick = (variants: readonly string[], seed: number) =>
  variants[Math.abs(seed) % variants.length]!;

function kindName(kind: MonsterId): string {
  return MONSTER_NAMES[kind]?.name ?? kind;
}

const HUNGER: Record<HungerState, string> = {
  satiated: 'You are too full to think about food.',
  fed: 'Your stomach settles.',
  hungry: 'Your stomach growls. You are hungry.',
  weak: 'Your knees wobble. You need to eat, soon.',
  fainting: 'The floor tilts. You are fainting from hunger.',
};

const OIL: Record<OilState, string> = {
  full: 'The lantern burns steady and bright.',
  low: 'The lantern’s flame shrinks. The oil is running low.',
  flickering: 'The flame gutters. The dark leans in closer.',
  out: 'The lantern goes out. Only your hands remember the way.',
};

/** What drinking feels like, by the engine's effect name. Our own words, never the original's. */
const POTION_LINES: Record<string, string> = {
  healing: 'Warmth spreads through you. Your cuts close.',
  extraHealing: 'A deep warmth. You feel much better.',
  fruitJuice: 'Sweet and cold. Like summer, a long way up.',
  booze: 'Bubbles fizz up your nose. The room tilts a little.',
  restoreStrength: 'Your arms feel like your own again.',
  gainStrength: 'Your grip tightens. You feel stronger.',
  gainLevel: 'Something in you grows, quietly.',
  speed: 'Your feet itch to move. Everything else slows down.',
  blindness: 'Darkness, even with your eyes wide open.',
  confusion: 'Which way was up? The floor is not saying.',
  sickness: 'Ugh. That was not meant for drinking.',
  paralysis: 'Your legs stop listening. You stand very still.',
  invisibility: 'You look down and cannot find your own hands.',
  levitation: 'Your boots leave the floor. You bob gently upward.',
  monsterDetection: 'For a moment you sense every creature on this floor.',
  objectDetection: 'For a moment you sense every object on this floor.',
  strangeFeeling: 'A strange feeling passes, then nothing.',
  nothing: 'You feel the same as before.',
};

const SCROLL_LINES: Record<string, string> = {
  light: 'The page flares, and the room fills with light.',
  identify: 'The words settle on something in your bag. Now you know it.',
  magicMapping: 'A map of the floor unfolds in your mind.',
  teleportation: 'The cellar lurches. You are somewhere else.',
  enchantWeapon: 'Your weapon glows for a moment.',
  enchantArmor: 'Your armour glows for a moment.',
  removeCurse: 'You feel as if someone is watching over you.',
  goldDetection: 'You sense the glint of gold through the walls.',
  foodDetection: 'You smell food somewhere on this floor.',
  fire: 'The scroll bursts into flame in your hands.',
  amnesia: 'Wait. Where were you going?',
  createMonster: 'Something answers the words, and it is close.',
  scareMonster: 'A rough voice in your head says: run.',
  confuseMonster: 'Your hands begin to glow a puzzled purple.',
  blankPaper: 'This scroll is blank.',
  strangeFeeling: 'A strange feeling passes, then nothing.',
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const keeperNamed = (nameIndex: number) =>
  SHOPKEEPER_NAMES[Math.abs(nameIndex) % SHOPKEEPER_NAMES.length]!;

const shopNamed = (kind: ShopKind) => SHOP_NAMES[kind] ?? 'the shop';

const TRAP_LABELS: Record<TrapKind, string> = {
  bearTrap: 'a bear trap',
  arrowTrap: 'an arrow trap',
  dartTrap: 'a dart trap',
  trapDoor: 'a trap door',
  teleporter: 'a humming teleporter',
  pit: 'a pit',
  sleepingGas: 'a sleeping-gas vent',
  piercer: 'a ceiling piercer',
};

const TRAP_EFFECT_LINES: Record<TrapEffect, string> = {
  fellAsleep: 'A cloud of sleepy gas rolls over you. Your eyelids droop.',
  caught: 'Iron jaws snap shut on your leg. You are caught.',
  floatedOver: 'You drift over it without a bump.',
  arrowHit: 'An arrow thunks into your shoulder.',
  arrowMissed: 'An arrow whizzes past your ear.',
  dartHit: 'A dart pricks your arm.',
  dartMissed: 'A dart clatters off the wall beside you.',
  poisoned: 'The dart stings with something bitter. You feel weaker.',
  pitFall: 'You fall into the pit and land with a thump.',
  pitNoFall: 'The pit yawns, but you catch yourself at the lip.',
  rockFell: 'A rock drops from the ceiling onto your head.',
  rockBlockedByHelmet: 'A rock bounces off your helmet with a loud clonk.',
  trapDoorHeld: 'The trap door creaks, then holds. You stay put.',
  piercerHit: 'A stone spike drops from the ceiling and jabs you.',
  piercerGlanced: 'A stone spike scrapes past and sparks on the floor.',
  piercerMissed: 'A stone spike drops and misses you by a whisker.',
};

const RAY_NAMES: Record<RayKind, string> = {
  magicMissile: 'force bolt',
  fire: 'fire',
  sleep: 'sleep beam',
  cold: 'frost',
  death: 'death beam',
  dragonFire: 'dragon fire',
};

const ZAP_LINES: Record<string, string> = {
  light: 'The wand blazes, and the whole room lights up.',
  digging: 'Stone crumbles in a line ahead of the beam.',
  'create monster': 'Something stirs into being, right beside you.',
  striking: 'A thump, as if the air itself has hit something.',
  'make invisible': 'Whatever the beam touched has simply stopped being there.',
  'slow monster': 'The target moves as if through treacle.',
  'speed monster': 'The target suddenly fidgets with energy.',
  'undead turning': 'Undead things feel an urgent wish to be elsewhere.',
  polymorph: 'The thing shivers and changes its shape.',
  cancellation: 'A shimmer. Whatever it touched has lost its tricks.',
  teleportation: 'The target blinks out and reappears somewhere else.',
  'secret door detection': 'The walls shiver and something hidden shows itself.',
  sleep: 'A sleepy blue beam. Whatever it hits nods off.',
  cold: 'A bitter white beam frosts everything it touches.',
  fire: 'A roaring streak of flame.',
  death: 'A black beam. Whatever it hits goes very, very still.',
  'magic missile': 'Sparks of force fly out and rap whatever is ahead.',
  wishing: 'The wand glows warm. A wish could be made here.',
};

const OBJECT_LINES: Record<string, string> = {
  polymorphed: 'Something on the floor shivers and turns into something else.',
  broken: 'Something on the floor breaks with a small, sad tinkle.',
  teleported: 'The thing on the floor blinks away.',
  revived: 'A heap of bones on the floor gets up and wanders off.',
  cancelled: 'The object glows, then looks perfectly ordinary.',
  invisible: 'The object on the floor fades from sight.',
};

const MONSTER_EFFECT_LINES: Record<MonsterEffect, (who: string) => string> = {
  slowed: (who) => `${capital(who)} slows to a crawl.`,
  sped: (who) => `${capital(who)} looks keen to move, all of a sudden.`,
  cancelled: (who) => `${capital(who)} goes quiet. Its tricks no longer work.`,
  invisible: (who) => `${capital(who)} fades from view.`,
  teleported: (who) => `${capital(who)} blinks away.`,
  polymorphed: (who) => `${capital(who)} changes shape with a wobble.`,
  turnedUndead: (who) => `${capital(who)} shudders and backs away.`,
  struck: (who) => `${capital(who)} reels from the blow.`,
  asleep: (who) => `${capital(who)} nods off where it stands.`,
  woken: (who) => `${capital(who)} snaps awake.`,
  blinded: (who) => `${capital(who)} blinks, and cannot see a thing.`,
};

const DISGUISE_LINES: Record<'touched' | 'found' | 'hurt' | 'zapped', (who: string) => string> = {
  touched: (who) => `${capital(who)} drops its act the moment you touch it.`,
  found: (who) => `You find ${who} pretending to be something else.`,
  hurt: (who) => `${capital(who)} drops its act when it is hurt.`,
  zapped: (who) => `The beam shows ${who} for what it is.`,
};

const HIDDEN_LINES: Record<'dropped' | 'found' | 'attacked' | 'moved', (who: string) => string> = {
  dropped: (who) => `${capital(who)} drops down from the ceiling!`,
  found: (who) => `You find ${who} hiding under something.`,
  attacked: (who) => `${capital(who)} comes out fighting.`,
  moved: (who) => `${capital(who)} slides out of hiding.`,
};

const APPEARED_LINES: Record<'summoned' | 'cloned' | 'drop', (who: string) => string> = {
  summoned: (who) => `${capital(who)} appears in a puff of smoke.`,
  cloned: (who) => `${capital(who)} splits off, looking very like the first.`,
  drop: (who) => `${capital(who)} creeps out from behind a pile of things.`,
};

const WIZARD_LINES: Record<WizardAct, (who: string) => string> = {
  noticed: (who) => `${capital(who)} takes notice of you.`,
  cursed: (who) => `${capital(who)} mutters a curse under its breath.`,
  hypnotized: (who) => `${capital(who)} stares, and your thoughts go a little foggy.`,
  chanted: (who) => `${capital(who)} chants something long and wordy.`,
  summoned: (who) => `${capital(who)} calls up help out of the dark.`,
  aggravated: (who) => `${capital(who)} stamps once, and every sleeper wakes.`,
  cloned: (who) => `${capital(who)} makes a copy of itself. The copy looks pleased.`,
  sped: (who) => `${capital(who)} quickens its step.`,
  vanished: (who) => `${capital(who)} vanishes with a pop.`,
  thundered: (who) => `Thunder rolls through the cellar, courtesy of ${who}.`,
  tookAmulet: (who) => `${capital(who)} snatches the Amulet and grins.`,
  fetchedAmulet: (who) => `${capital(who)} fetches the Amulet from the floor.`,
};

const VANISHED_LINES: Record<'wizardLeft' | 'died' | 'healedAway', (who: string) => string> = {
  wizardLeft: (who) => `${capital(who)} vanishes, muttering about another day.`,
  died: (who) => `${capital(who)} fades away.`,
  healedAway: (who) => `${capital(who)} slips off to recover somewhere quieter.`,
};

const GAZE_LINES: Record<'confused' | 'frozen' | 'blinded', (who: string) => string> = {
  confused: (who) => `${capital(who)}’s stare sets your thoughts swirling.`,
  frozen: (who) => `${capital(who)}’s stare freezes you where you stand.`,
  blinded: (who) => `${capital(who)}’s glare fills your eyes with dazzle.`,
};

const ENGRAVING_VERBS: Record<EngravingKind, string> = {
  dust: 'You scribble in the dust with a finger.',
  engraved: 'You carve letters into the floor, one stroke at a time.',
  burned: 'Smoke curls up as you burn letters into the floor.',
};

const ENGRAVING_PLACE: Record<EngravingKind, string> = {
  dust: 'In the dust',
  engraved: 'Carved into the floor',
  burned: 'Burned into the floor',
};

const ROOM_LINES: Record<'zoo' | 'swamp' | 'morgue', string> = {
  zoo: 'A room full of sleepy animals. Tread softly.',
  swamp: 'Warm mud squelches underfoot. Something bubbles in the water.',
  morgue: 'Stone shelves line the walls, and the room is very quiet.',
};

const SHOP_TOOLS_REFUSED: Record<'pickAxe' | 'iceBox' | 'both', string> = {
  pickAxe: 'The keeper points at your pick and asks it to wait outside.',
  iceBox: 'The keeper frowns at the ice box and asks it to wait outside.',
  both: 'The keeper points at your digging tools and ice box. Outside, please.',
};

const GUARD_LEAVES: Record<'croesus' | 'unseen' | 'done', string> = {
  croesus: 'The guard squints at you, mutters “Not that rich,” and vanishes.',
  unseen: 'The guard gives up looking for you and fades away.',
  done: 'The guard points at a gap in the wall, then fades into it.',
};

/** A ring that warns of creatures close by; the warmer it gets, the nearer they are. */
function ringWarning(level: number): string {
  if (level >= 4) return 'The ring is hot against your finger. Something is very close.';
  if (level >= 2) return 'The ring glows warmer. Something is getting close.';
  return 'The ring gives a faint glow. Something is out there.';
}

export function wordEvent(event: GameEvent, words: Wording, turn: number): string | null {
  const name = (id: number) =>
    words.isPet(id) ? words.petName : `the ${words.monsterName(id) ?? 'something'}`;
  const Name = (id: number) => {
    const n = name(id);
    return n.charAt(0).toUpperCase() + n.slice(1);
  };
  switch (event.type) {
    case 'heroMoved':
    case 'monsterMoved':
    case 'regenerated':
      return null;
    case 'bumped':
      return event.what === 'diagonalDoor'
        ? 'You cannot squeeze through a doorway sideways.'
        : event.what === 'wall'
          ? pick(['Cold, damp brick.', 'The wall does not move.', 'Brick, and more brick.'], turn)
          : null;
    case 'doorOpened':
      return pick(
        [
          'The door creaks open.',
          'You shoulder the door. It gives.',
          'Old hinges complain. The door swings in.',
        ],
        turn,
      );
    case 'monsterNoticed':
      return words.isPet(event.monster) ? null : `${Name(event.monster)} has seen you.`;
    case 'attack': {
      if (event.attacker === 'hero') {
        const target = typeof event.target === 'number' ? name(event.target) : 'it';
        return event.hit
          ? pick(
              [`You hit ${target}.`, `You strike ${target}.`, `A solid blow on ${target}.`],
              turn,
            )
          : pick(
              [
                `You miss ${target}.`,
                `${target.charAt(0).toUpperCase() + target.slice(1)} dodges.`,
              ],
              turn,
            );
      }
      if (event.target === 'hero') {
        const attacker = Name(event.attacker);
        return event.hit
          ? pick(
              [`${attacker} bites you.`, `${attacker} catches you.`, `${attacker} gets you.`],
              turn,
            )
          : pick([`${attacker} misses.`, `${attacker} snaps at the air.`], turn);
      }
      if (
        typeof event.attacker === 'number' &&
        words.isPet(event.attacker) &&
        typeof event.target === 'number'
      ) {
        return event.hit
          ? `${words.petName} bites ${name(event.target)}.`
          : `${words.petName} lunges at ${name(event.target)}.`;
      }
      return null;
    }
    case 'killed': {
      const what = kindName(event.kind);
      if (event.by === 'hero')
        return pick(
          [
            `The ${what} folds into the dark.`,
            `The ${what} crumbles into dust.`,
            `You beat the ${what}.`,
          ],
          turn,
        );
      if (typeof event.by === 'number' && words.isPet(event.by))
        return `${words.petName} sees off the ${what}.`;
      return `The ${what} is gone.`;
    }
    case 'heroDied':
      return 'Everything goes quiet.';
    case 'levelUp':
      return `You feel more sure of yourself. Level ${event.level}.`;
    case 'pickedUp':
      return `You pick up ${words.itemName(event.item)}.`;
    case 'gold':
      return `${event.amount} gold ${event.amount === 1 ? 'piece' : 'pieces'}, into the bag.`;
    case 'dropped':
      return `You put down ${words.itemName(event.item)}.`;
    case 'itemsHere':
      return event.items.length === 1
        ? `There is ${words.itemName(event.items[0]!)} here.`
        : `There are ${event.items.length} things here.`;
    case 'quaffed': {
      const felt = POTION_LINES[event.effect] ?? 'You drink it. Nothing you can name happens.';
      return event.identified ? `${felt} It was ${words.itemName(event.item)}.` : felt;
    }
    case 'read': {
      const felt = SCROLL_LINES[event.effect] ?? 'The words fade from the page as you read them.';
      return event.identified ? `${felt} It was ${words.itemName(event.item)}.` : felt;
    }
    case 'ate':
      return pick(
        ['That helps.', 'You eat. The dark feels a little smaller.', 'Not bad, for a cellar.'],
        turn,
      );
    case 'hunger':
      return HUNGER[event.state];
    case 'oil':
      return OIL[event.state];
    case 'refilled':
      return 'You top up the lantern. The light swells back out.';
    case 'wielded':
      return event.item ? `You hold ${words.itemName(event.item)} ready.` : 'Your hands are empty.';
    case 'wore':
      return `You put on ${words.itemName(event.item)}.`;
    case 'tookOff':
      return `You take off ${words.itemName(event.item)}.`;
    case 'found':
      return event.what === 'hiddenDoor'
        ? 'Your fingers find the edge of a hidden door.'
        : 'Loose bricks: there is a passage behind them.';
    case 'searchedNothing':
      return null;
    case 'changedFloor':
      return event.direction === 'down'
        ? pick(
            [
              'The steps go down further than they should.',
              'Down. The air gets colder.',
              'Down again. The cellar keeps going.',
            ],
            event.depth,
          )
        : 'You climb back up.';
    case 'petFollowed':
      return `${words.petName} pads down after you.`;
    case 'petLeftBehind':
      return `${words.petName} stays behind on the stairs.`;
    case 'petAte':
      return `${words.petName} gobbles something up.`;
    case 'petWild':
      return `${words.petName} looks at you like a stranger and slinks off.`;
    case 'escaped':
      return event.withAmulet
        ? 'Daylight, and the Amulet in your fist. You did it.'
        : 'Daylight. You made it out. The Amulet stays down there, in the dark.';
    case 'nothingHappens':
      return NOTHING[event.why] ?? 'Nothing happens.';
    case 'zapped': {
      const felt = ZAP_LINES[event.effect] ?? 'The wand hums and does something you cannot see.';
      return event.identified ? `${felt} It was ${words.itemName(event.item)}.` : felt;
    }
    case 'rayPath':
      return null;
    case 'rayHit': {
      const ray = RAY_NAMES[event.ray];
      return event.target === 'hero'
        ? `The ${ray} hits you for ${event.damage}.`
        : `The ${ray} hits ${name(event.target)} for ${event.damage}.`;
    }
    case 'rayMissed': {
      const ray = RAY_NAMES[event.ray];
      return event.target === 'hero'
        ? `The ${ray} whizzes past you.`
        : `The ${ray} misses ${name(event.target)}.`;
    }
    case 'monsterAffected':
      return MONSTER_EFFECT_LINES[event.effect](name(event.monster));
    case 'objectAffected':
      return OBJECT_LINES[event.effect] ?? null;
    case 'wallDug':
      return 'Stone crumbles and leaves a gap.';
    case 'holeDug':
      return event.fell
        ? 'The floor gives way. Down you go.'
        : 'You dig a hole. Not quite deep enough to fall through.';
    case 'digging':
      return null;
    case 'wish':
      return `Your wish is granted. ${capital(words.itemName(event.item))} is in your hands.`;
    case 'wandWrested':
      return `${capital(words.itemName(event.item))} gives one last spark. That was its final charge.`;
    case 'ringPutOn':
      return `You slide ${words.itemName(event.item)} onto your ${event.hand} hand.`;
    case 'ringRemoved':
      return `You slip ${words.itemName(event.item)} off.`;
    case 'ringsSlipped':
      return 'Your rings are too loose now. They slip off your fingers.';
    case 'levitationChanged':
      return event.floating
        ? 'Your boots lift you off the flagstones.'
        : 'Your feet find the floor again.';
    case 'heroTeleported':
      return 'The dark folds in on itself. You are somewhere else.';
    case 'ringGlow':
      return ringWarning(event.level);
    case 'flash':
      return event.target === null
        ? 'A sudden flash lights up the cellar.'
        : `A flash of light catches ${name(event.target)}.`;
    case 'iceBox':
      return `The ice box takes ${event.stored} and gives back ${event.taken}.`;
    case 'whistled':
      return event.magic
        ? `The magic whistle sings. ${words.petName} comes running.`
        : `You blow the whistle. ${words.petName} pricks up its ears.`;
    case 'engraved':
      return ENGRAVING_VERBS[event.kind];
    case 'engravingSmudged':
      return 'Your boots smudge the writing on the floor.';
    case 'engravingRead':
      return `${ENGRAVING_PLACE[event.kind]}: “${event.text}”`;
    case 'stolen': {
      const thing =
        event.what === 'gold'
          ? `${event.amount ?? 'some'} gold`
          : event.what === 'amulet'
            ? 'the Amulet'
            : event.item
              ? words.itemName(event.item)
              : 'something';
      return `${Name(event.monster)} grabs ${thing} and runs.`;
    }
    case 'monsterTeleported':
      return `${Name(event.monster)} blinks out of sight.`;
    case 'swallowed':
      return `${Name(event.monster)} swallows you whole. It is dark in here.`;
    case 'released':
      return `${Name(event.monster)} spits you out. You are free.`;
    case 'held':
      return `${Name(event.monster)} has you in its grip.`;
    case 'heldBreak':
      return 'You wriggle out of the grip.';
    case 'disguiseRevealed':
      return DISGUISE_LINES[event.how](name(event.monster));
    case 'hiddenRevealed':
      return HIDDEN_LINES[event.how](name(event.monster));
    case 'monsterAppeared':
      return APPEARED_LINES[event.by](name(event.monster));
    case 'shapeChanged':
      return `The ${kindName(event.from)} shimmers and changes into the ${kindName(event.to)}.`;
    case 'wormCut':
      return event.kind === 'tail'
        ? 'The loose tail end wriggles off on its own.'
        : 'The worm splits in two. Now there are two of them.';
    case 'breath':
      return `${Name(event.monster)} breathes out ${RAY_NAMES[event.ray]}.`;
    case 'wizardActed':
      return WIZARD_LINES[event.act](name(event.monster));
    case 'monsterVanished':
      return VANISHED_LINES[event.why](name(event.monster));
    case 'nurseHealed':
      return `${Name(event.monster)} fusses over you and gives back ${event.amount} health.`;
    case 'gazed':
      return GAZE_LINES[event.effect](name(event.monster));
    case 'amuletTaken':
      return 'The sanctum light dies as you lift the Amulet. Only your lantern is left.';
    case 'amuletLost':
      return `${Name(event.monster)} drops the Amulet. It rolls away across the floor.`;
    case 'fortune':
      return `Inside the cookie: “${FORTUNES[event.index % FORTUNES.length]}”`;
    case 'ghostRisen':
      return pick(GHOST_LINES, turn);
    case 'trapRevealed':
      return event.by === 'search'
        ? `You spot ${TRAP_LABELS[event.trap]}.`
        : `It was ${TRAP_LABELS[event.trap]}. Now you know where it is.`;
    case 'trapEscaped':
      return `You step back from ${TRAP_LABELS[event.trap]} before it goes off.`;
    case 'trapSprung':
      return `Click. You set off ${TRAP_LABELS[event.trap]}.`;
    case 'trapEffect':
      return TRAP_EFFECT_LINES[event.effect];
    case 'heldByTrap':
      return event.trap === 'pit'
        ? `Still in the pit. ${event.turnsLeft} more tries to climb out.`
        : `The jaws hold tight. ${event.turnsLeft} more tries to wriggle free.`;
    case 'freedFromTrap':
      return event.trap === 'pit'
        ? 'You scramble up over the lip of the pit.'
        : 'The jaws loosen, and your leg slips free.';
    case 'fellThroughTrapDoor':
      return `The floor gives way. You tumble down to floor ${event.to}.`;
    case 'monsterTrapped':
      return `${Name(event.monster)} ${event.seen ? 'steps carefully into' : 'blunders into'} ${TRAP_LABELS[event.trap]}.`;
    case 'monsterTrapHit':
      return `${Name(event.monster)} takes a knock from ${TRAP_LABELS[event.trap]}.`;
    case 'monsterFellAway':
      return `${Name(event.monster)} falls through a hole in the floor and is gone.`;
    case 'enteredRoom':
      return ROOM_LINES[event.kind];
    case 'shopEntered':
      return event.again
        ? `Back at ${shopNamed(event.kind)}. ${keeperNamed(event.nameIndex)} is still counting.`
        : `Welcome to ${shopNamed(event.kind)}. ${keeperNamed(event.nameIndex)} looks up.`;
    case 'shopRefusesTools':
      return SHOP_TOOLS_REFUSED[event.items];
    case 'shopLeft':
      return `${Name(event.keeper)} waves goodbye.`;
    case 'billed':
      return `${capital(words.itemName(event.item))} goes on the bill: ${event.price} gold.`;
    case 'billCleared':
      return `${capital(words.itemName(event.item))} is off the bill.`;
    case 'bought':
      return `You hand over ${event.price} gold for ${words.itemName(event.item)}.`;
    case 'cannotAfford':
      return `${capital(words.itemName(event.item))} costs ${event.price} gold. Your purse is not that heavy.`;
    case 'sold':
      return `The keeper hands over ${event.price} gold for ${words.itemName(event.item)}.`;
    case 'shopNotInterested':
      return `The keeper sniffs at ${words.itemName(event.item)} and hands it back.`;
    case 'shopRestocked':
      return `The shelves refill. ${capital(words.itemName(event.item))}, ${event.amount} more.`;
    case 'billPaid':
      return 'All square. The shopkeeper counts the coins and nods.';
    case 'billReminder':
      return 'Still on the bill. The shopkeeper taps it, politely.';
    case 'owesNothing':
      return 'Nothing owed here. The shopkeeper smiles.';
    case 'repaidRobbery':
      return event.partial
        ? `You give back ${event.amount} gold. Not all of it, but a start.`
        : `You give back the ${event.amount} gold you took.`;
    case 'appeased':
      return event.calmed
        ? 'The shopkeeper calms down and goes back to the counter.'
        : 'The shopkeeper grumbles, but keeps an eye on you.';
    case 'theft':
      return event.escaped
        ? `${event.amount} gold slips into your pocket, unseen. Not a habit to start.`
        : 'The shopkeeper spots the gold in your hand. That was not for sale.';
    case 'shopkeeperAngry':
      return 'The shopkeeper stops smiling. The shutters begin to rattle.';
    case 'shopkeeperFollows':
      return 'The shopkeeper comes out from behind the counter, bill in hand.';
    case 'shopkeeperGrabsPack':
      return 'The shopkeeper takes what is owed straight out of your pack.';
    case 'guardAppeared':
      return 'A vault guard steps out of the wall, clipboard first.';
    case 'guardAsks':
      return `${Name(event.guard)} asks who you are.`;
    case 'guardLeaves':
      return GUARD_LEAVES[event.reason];
    case 'guardOrders':
      return event.dropGold
        ? 'The guard asks you to put your gold on the floor. Politely.'
        : 'The guard tells you to follow. No arguments.';
    case 'goldDropped':
      return `${event.amount} gold on the floor, for now.`;
    case 'boulderVanished':
      return event.how === 'filledPit'
        ? 'The boulder rolls into the pit and fills it with a thud.'
        : 'The boulder shimmers and is gone.';
    default:
      // Events the interface has no line for yet stay silent rather than show engine names.
      return null;
  }
}
