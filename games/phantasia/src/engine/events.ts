import type { Rng } from '@usr-games/kit';
import { CLASS_TABLE } from '../data/class-table';
import { roll } from './roll';
import type { Adventurer, Happening, Pending, SagaStats } from './types';

/**
 * Chance table of the original's `neatstuff` (`main.c`, about lines 788 to 890), called once per
 * exploring action. It rolls `ROLL(0, 100)`, so each slot is a one-in-a-hundred chance:
 *
 *   0 and 11-99  the ache of venom, if you carry any (the original's poison drain)
 *   1, 2         a healer who will cure venom
 *   3            the slot the original gave to an event we do not ship; here, a moral choice
 *   4            a few gold coins on the road
 *   5            a Dawn Stone, if your Shadow is above 1
 *   6            a fever, if you are not already poisoned
 *   7            spring water
 *   8            a hermit
 *   9            an amulet
 *   10           your sight returns, if you are blind
 */
const SLOT = {
  healerLow: 1,
  healerHigh: 2,
  moralChoice: 3,
  foundGold: 4,
  dawnStone: 5,
  fever: 6,
  springWater: 7,
  hermit: 8,
  amulet: 9,
  sight: 10,
} as const;

export interface EventContext {
  /** The circle the hero stands in; scales what the road gives and what a stolen purse holds. */
  circle: number;
  /** The original never calls `neatstuff` on the Throne Hill; neither do we. */
  onThrone: boolean;
  day: number;
}

/** Either something that simply happens to the hero, or a question for the person. */
export type EventRoll =
  | { kind: 'effect'; hero: Adventurer; happening: Happening; goldFound?: number }
  | { kind: 'pending'; pending: Pending; prompt: string };

function happened(hero: Adventurer, id: string, text: string, goldFound?: number): EventRoll {
  const roll: EventRoll = { kind: 'effect', hero, happening: { kind: 'event', id, text } };
  if (goldFound) roll.goldFound = goldFound;
  return roll;
}

/**
 * Rolls the road for one exploring action. Returns null when nothing happens, which is most of
 * the time, and also when the slot's condition is not met (no venom to cure, no sight to regain).
 */
export function rollEvent(hero: Adventurer, context: EventContext, rng: Rng): EventRoll | null {
  if (context.onThrone) return null;
  const slot = roll(rng, 0, 100);

  switch (slot) {
    case SLOT.healerLow:
    case SLOT.healerHigh:
      return hero.venom > 0 ? healerEvent(hero) : null;
    case SLOT.moralChoice:
      return moralChoiceEvent(hero, context.circle, rng);
    case SLOT.foundGold: {
      const gold = roll(rng, 10, 75);
      return happened(
        { ...hero, gold: hero.gold + gold },
        'found-gold',
        `A few coins glint in the dust: ${gold} gold, yours.`,
        gold,
      );
    }
    case SLOT.dawnStone:
      if (hero.shadow <= 1) return null;
      return happened(
        { ...hero, shadow: hero.shadow - 0.25 },
        'dawn-stone',
        'You find a Dawn Stone in the grass. It warms in your palm and a little Shadow slips away.',
      );
    case SLOT.fever:
      if (hero.venom >= 1) return null;
      return happened(
        { ...hero, venom: hero.venom + 1 },
        'fever',
        'A fever creeps in from the damp. You feel hot, then achy.',
      );
    case SLOT.springWater:
      return happened(
        { ...hero, springWater: hero.springWater + 1 },
        'spring-water',
        'You fill a flask at a clear spring. Faeries dislike it, so it may come in handy.',
      );
    case SLOT.hermit:
      return hermitEvent(hero, rng);
    case SLOT.amulet:
      return happened(
        { ...hero, amulets: hero.amulets + 1 },
        'amulet',
        'A carved amulet lies half-buried in the moss. You pocket it.',
      );
    case SLOT.sight:
      if (!hero.blind) return null;
      return happened(
        { ...hero, blind: false },
        'sight',
        'The haze lifts and the world comes back into focus.',
      );
    default:
      return venomAche(hero);
  }
}

/** The original's per-action drain while poisoned; it never takes the last bit of energy. */
function venomAche(hero: Adventurer): EventRoll | null {
  if (hero.venom <= 0) return null;
  const drain = (hero.venom * CLASS_TABLE[hero.classId].weakness * hero.maxEnergy) / 600;
  if (hero.energy <= hero.maxEnergy / 10 || drain + 5 >= hero.energy) return null;
  return happened(
    { ...hero, energy: hero.energy - drain },
    'venom-ache',
    'The venom aches in your veins as you walk on.',
  );
}

function hermitEvent(hero: Adventurer, rng: Rng): EventRoll {
  const turnedAway = rng.next() * hero.shadow > 1;
  if (turnedAway) {
    return happened(
      hero,
      'hermit',
      'A hermit peers at your Shadow, sighs, and closes his door. Perhaps another day.',
    );
  }
  if (hero.venom > 0) {
    return happened(
      { ...hero, venom: 0 },
      'hermit',
      'A hermit sees you limping, brews something bitter and sends you off cured.',
    );
  }
  return happened(
    { ...hero, mana: hero.mana + 50, shield: hero.shield + 2 },
    'hermit',
    'A hermit shares his fire and his wisdom. You leave with 50 mana and a sturdier shield.',
  );
}

/** What a healer asks: a quarter of your gold, named up front and never more than that. */
export function healerPrice(hero: Adventurer): number {
  return Math.floor(hero.gold / 4);
}

function healerEvent(hero: Adventurer): EventRoll {
  const price = healerPrice(hero);
  const pending: Pending = {
    kind: 'event',
    id: 'healer',
    options: [
      {
        id: 'accept',
        label: price > 0 ? `Pay ${price} gold` : 'Accept the cure',
        available: true,
        note: 'Cures one measure of venom',
      },
      { id: 'decline', label: 'No, thank you', available: true },
    ],
  };
  const fee = price > 0 ? `${price} gold` : 'nothing, since your purse is empty';
  return {
    kind: 'pending',
    pending,
    prompt: `A travelling healer spots you swaying. "I can draw out some of that venom for ${fee}."`,
  };
}

interface ChoiceOption {
  label: string;
  note: string;
}

interface Choice {
  id: string;
  prompt: string;
  help: ChoiceOption & { hours: number; gold?: number; text: string; thanks: string };
  take: ChoiceOption & {
    shadow: number;
    text: string;
    /** An item the taking brings along with the coins, instead of coins alone. */
    item?: 'amulet' | 'spring-water';
  };
  walkOn: string;
}

/**
 * The moral choices. Helping costs time or a little gold and earns a good name (`stats.helped`);
 * taking pays in gold or an item and adds to Shadow. None asks you to hurt anyone, and walking on
 * is always free and blameless. They fill the slot the original gave to an event we do not ship.
 */
const CHOICES: readonly Choice[] = [
  {
    id: 'cart',
    prompt:
      "A merchant's cart lies on its side across the road, apples rolling in every direction.",
    help: {
      label: 'Help right the cart',
      note: 'Takes a couple of hours',
      hours: 2,
      text: 'You heave the cart upright and chase down the apples. The merchant presses an apple into your hand and tells everyone in the next village about you.',
      thanks: 'He presses a few coins on you as well.',
    },
    take: {
      label: 'Take the goods and go',
      note: 'Pays gold, adds to your Shadow',
      shadow: 0.5,
      text: 'You fill your pack with what you can carry and walk on quickly. The apples are sweet; the thought stays sour.',
    },
    walkOn: 'You step around the cart and carry on.',
  },
  {
    id: 'dropped-purse',
    prompt:
      'A small purse lies in the dust where a traveller must have dropped it. Far ahead, someone in a green hood is still walking away.',
    help: {
      label: 'Run after them with the purse',
      note: 'Takes an hour',
      hours: 1,
      text: 'You jog after the green hood and press the purse into surprised hands. "Honest as daylight," says the traveller, and tells you which inn serves the best soup.',
      thanks: 'A coin for your trouble, pressed on you with a smile.',
    },
    take: {
      label: 'Pocket the purse',
      note: 'Pays gold, adds to your Shadow',
      shadow: 0.5,
      text: 'The purse slips into your pocket and the green hood never looks back. It is heavier than you expected, in more ways than one.',
    },
    walkOn: 'You set the purse on a milestone where it can be seen, and go on.',
  },
  {
    id: 'lost-lamb',
    prompt:
      'A lamb stands bleating by the verge, a little silver bell on its collar. A farm chimney smokes somewhere over the hill.',
    help: {
      label: 'Carry the lamb home',
      note: 'Takes a couple of hours',
      hours: 2,
      text: 'You carry the lamb over the hill, warm and wriggling, to a farm where a girl runs out and hugs it. By evening half the farm knows your name.',
      thanks: 'The farmer sends you off with a small coin and a heel of bread.',
    },
    take: {
      label: 'Unclip the silver bell and go',
      note: 'Pays gold, adds to your Shadow',
      shadow: 0.25,
      text: 'The bell comes away in your hand. The lamb bleats after you for a long while.',
    },
    walkOn: 'You tell the lamb to follow the smoke, and it seems to understand.',
  },
  {
    id: 'shrine-bowl',
    prompt:
      'A wayside shrine stands under a hawthorn, its offering bowl half full of small coins and wilting flowers.',
    help: {
      label: 'Leave a coin and tidy the shrine',
      note: 'Costs 10 gold and an hour',
      hours: 1,
      gold: 10,
      text: 'You leave a coin, sweep the leaves from the step and set the flowers straight. The hawthorn seems to lean in, pleased.',
      thanks: 'A pilgrim passing by shares her honey cake with you.',
    },
    take: {
      label: 'Scoop the coins into your pocket',
      note: 'Pays gold, adds to your Shadow',
      shadow: 0.5,
      text: 'The coins clink into your hand, and the hawthorn goes quiet. A small bird watches you leave.',
    },
    walkOn: 'You bow your head to the shrine and walk on.',
  },
  {
    id: 'broken-bridge',
    prompt:
      'A bridge has lost half its planks. A toll box is nailed to the post, with a note: "Coins mend the bridge. Please."',
    help: {
      label: 'Fetch planks and help mend it',
      note: 'Takes a few hours',
      hours: 3,
      text: 'You haul planks from the old barn, hammer them down and test every one. The bridge holds, and so does the grin on the ferry boy who comes to watch.',
      thanks: 'The ferry boy slips you a coin from the box: "You earned it."',
    },
    take: {
      label: 'Empty the toll box and wade across',
      note: 'Pays gold, adds to your Shadow',
      shadow: 0.5,
      text: 'The box is lighter than your conscience. You wade the stream with wet boots and the note flapping on its nail.',
    },
    walkOn: 'You find a shallow place upstream and splash across.',
  },
  {
    id: 'sleeping-pedlar',
    prompt:
      'A pedlar snores under a tree beside his open pack, spoons and ribbons and little carved charms spilling out.',
    help: {
      label: 'Mind the pack until he wakes',
      note: 'Takes a couple of hours',
      hours: 2,
      text: 'You sit by the pack and shoo off a very interested jay. The pedlar wakes, counts his spoons, and laughs. "Well, now. Not many would."',
      thanks: 'He presses a coin and a pocketful of thanks on you.',
    },
    take: {
      label: 'Slip something small from the pack',
      note: 'Pays an item, adds to your Shadow',
      shadow: 0.5,
      item: 'amulet',
      text: 'A carved charm finds its way into your pocket. The pedlar sleeps on, and the jay looks at you with great disappointment.',
    },
    walkOn: 'You tiptoe past and leave him to his dreams.',
  },
];

/**
 * The Wisp's jar: a lantern-seller has a small spirit of light in a glass jar. Freeing it costs
 * the seller's price in gold; walking on leaves it. Only offered when the hero has no Wisp.
 */
const WISP_JAR = {
  id: 'wisp-jar',
  prompt:
    'A lantern-seller has a jar on his cart with a small spirit of light trapped inside, bobbing against the glass. "A fine lamp, that. Cheap to a good home."',
} as const;

/** What the lantern-seller asks, growing a little with how far from home the road runs. */
export function wispPrice(circle: number): number {
  return 60 + circle * 5;
}

function findChoice(id: string): Choice | undefined {
  return CHOICES.find((choice) => choice.id === id);
}

function pendingFor(choice: Choice, hero?: Adventurer): Pending {
  const cost = choice.help.gold ?? 0;
  const affordable = !hero || hero.gold >= cost;
  return {
    kind: 'choice',
    id: choice.id,
    options: [
      {
        id: 'help',
        label: choice.help.label,
        available: affordable,
        note: affordable ? choice.help.note : `${choice.help.note}; you need ${cost} gold`,
      },
      { id: 'take', label: choice.take.label, available: true, note: choice.take.note },
      { id: 'walk-on', label: 'Walk on', available: true },
    ],
  };
}

function jarPending(circle: number, hero?: Adventurer): Pending {
  const price = wispPrice(circle);
  const affordable = !hero || hero.gold >= price;
  return {
    kind: 'choice',
    id: WISP_JAR.id,
    options: [
      {
        id: 'free',
        label: `Buy the jar and set the spirit free`,
        available: affordable,
        note: affordable ? `Costs ${price} gold` : `Costs ${price} gold; your purse is too light`,
      },
      { id: 'walk-on', label: 'Walk on', available: true },
    ],
  };
}

function moralChoiceEvent(hero: Adventurer, circle: number, rng: Rng): EventRoll {
  let index = roll(rng, 0, CHOICES.length + 1);
  // The jar is only for a hero who has no Wisp; anyone else draws again among the plain choices.
  if (index === CHOICES.length && hero.wisp) index = roll(rng, 0, CHOICES.length);
  if (index === CHOICES.length) {
    return { kind: 'pending', pending: jarPending(circle, hero), prompt: WISP_JAR.prompt };
  }
  const choice = CHOICES[index]!;
  return { kind: 'pending', pending: pendingFor(choice, hero), prompt: choice.prompt };
}

/** The overturned cart, for when the hero visits a cart landmark in a scene. */
export function cartChoice(hero?: Adventurer): Pending {
  return pendingFor(CHOICES[0]!, hero);
}

/** True for the ids of the moral choices, so the saga can tell them from other dialogs. */
export function isMoralChoice(pendingId: string): boolean {
  return pendingId === WISP_JAR.id || findChoice(pendingId) !== undefined;
}

/** The line that introduces a pending event or choice; undefined for ids that are not ours. */
export function eventPrompt(pendingId: string, hero?: Adventurer): string | undefined {
  if (pendingId === 'healer' && hero) {
    const price = healerPrice(hero);
    return `A travelling healer offers to draw out some of your venom for ${price > 0 ? `${price} gold` : 'nothing'}.`;
  }
  if (pendingId === WISP_JAR.id) return WISP_JAR.prompt;
  return findChoice(pendingId)?.prompt;
}

export interface ChoiceInputs {
  hero: Adventurer;
  stats: SagaStats;
  circle: number;
}

export interface ChoiceResult {
  hero: Adventurer;
  stats: SagaStats;
  happenings: Happening[];
  /** Hours the choice took; the caller advances the clock. */
  hours: number;
}

function refusedResult(inputs: ChoiceInputs, reason: string): ChoiceResult {
  return {
    hero: inputs.hero,
    stats: inputs.stats,
    happenings: [{ kind: 'refused', reason }],
    hours: 0,
  };
}

/** Gold a moral choice offers; it grows with the circle so the temptation stays worth noticing. */
function lootFor(circle: number, rng: Rng): number {
  return roll(rng, 20 + circle * 5, 40);
}

/** Applies an option of a pending event or choice and says what happened, in our words. */
export function resolveChoice(
  inputs: ChoiceInputs,
  pendingId: string,
  optionId: string,
  rng: Rng,
): ChoiceResult {
  if (pendingId === 'healer') return resolveHealer(inputs, optionId);
  if (pendingId === WISP_JAR.id) return resolveJar(inputs, optionId);

  const choice = findChoice(pendingId);
  if (!choice) return refusedResult(inputs, 'That choice has passed.');

  const { hero, stats, circle } = inputs;
  switch (optionId) {
    case 'help': {
      const cost = choice.help.gold ?? 0;
      if (hero.gold < cost) return refusedResult(inputs, `You need ${cost} gold for that.`);
      const thanked = rng.next() < 0.25;
      const thanks = thanked ? roll(rng, 5, 16) : 0;
      const text = thanked ? `${choice.help.text} ${choice.help.thanks}` : choice.help.text;
      return {
        hero: { ...hero, gold: hero.gold - cost + thanks },
        stats: { ...stats, helped: stats.helped + 1 },
        happenings: [{ kind: 'event', id: `${choice.id}-help`, text }],
        hours: choice.help.hours,
      };
    }
    case 'take': {
      const { item } = choice.take;
      const gold = item ? 0 : lootFor(circle, rng);
      const taken = { ...hero, gold: hero.gold + gold, shadow: hero.shadow + choice.take.shadow };
      if (item === 'amulet') taken.amulets += 1;
      if (item === 'spring-water') taken.springWater += 1;
      const prize =
        item === 'amulet' ? 'an amulet' : item ? 'a flask of spring water' : `${gold} gold`;
      return {
        hero: taken,
        stats,
        happenings: [
          {
            kind: 'event',
            id: `${choice.id}-take`,
            text: `${choice.take.text} (${prize}; your Shadow deepens.)`,
          },
        ],
        hours: 0,
      };
    }
    case 'walk-on':
      return {
        hero,
        stats,
        happenings: [{ kind: 'event', id: `${choice.id}-walk-on`, text: choice.walkOn }],
        hours: 0,
      };
    default:
      return refusedResult(inputs, 'That is not one of the choices.');
  }
}

function resolveJar(inputs: ChoiceInputs, optionId: string): ChoiceResult {
  const { hero, stats, circle } = inputs;
  if (optionId === 'walk-on') {
    return {
      hero,
      stats,
      happenings: [
        {
          kind: 'event',
          id: 'wisp-jar-walk-on',
          text: 'You walk on. The little light presses against the glass, watching you go.',
        },
      ],
      hours: 0,
    };
  }
  if (optionId !== 'free') return refusedResult(inputs, 'That is not one of the choices.');
  const price = wispPrice(circle);
  if (hero.gold < price) return refusedResult(inputs, `The seller wants ${price} gold.`);
  return {
    hero: { ...hero, gold: hero.gold - price, wisp: true },
    stats: { ...stats, helped: stats.helped + 1 },
    happenings: [
      {
        kind: 'wisp-joined',
        text: 'You pay, and unscrew the lid. A small spirit of light spills out, spins once around your head and settles at your shoulder. It will stay as long as it can.',
      },
    ],
    hours: 0,
  };
}

function resolveHealer(inputs: ChoiceInputs, optionId: string): ChoiceResult {
  const { hero, stats } = inputs;
  if (optionId === 'decline') {
    return {
      hero,
      stats,
      happenings: [
        { kind: 'event', id: 'healer', text: 'The healer shrugs kindly and wanders on.' },
      ],
      hours: 0,
    };
  }
  if (optionId !== 'accept') return refusedResult(inputs, 'That is not one of the choices.');
  const price = healerPrice(hero);
  if (price > hero.gold)
    return refusedResult(inputs, 'You do not have enough gold for the healer.');
  return {
    hero: { ...hero, gold: hero.gold - price, venom: Math.max(0, hero.venom - 1) },
    stats,
    happenings: [
      {
        kind: 'event',
        id: 'healer',
        text: 'The healer works a bitter poultice into the wound. The worst of the venom drains away.',
      },
    ],
    hours: 0,
  };
}
