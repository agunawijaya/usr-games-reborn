import type { Rng } from '@usr-games/kit';

import { CLASS_TABLE } from '../data/class-table';
import { ORIGINAL } from '../data/original-constants';
import { PACE, TITLES } from './pace';
import { drandom, roll } from './roll';
import type { Adventurer, Happening, TreasureOffer } from './types';

export type { TreasureOffer };

/** What the caller must do after an accepted offer that reaches beyond the hero's own numbers. */
export type TreasureFollowUp =
  | {
      /** A scroll that starts the next fight at once: `ward` is a ready force field for it. */
      kind: 'next-foe';
      pick: 'random' | 'chosen';
      ward: number;
    }
  | {
      /** The transporter: the caller asks where to and moves the hero. */
      kind: 'transporter';
    };

export interface TreasureResult {
  happenings: Happening[];
  offer: TreasureOffer | null;
}

export interface AcceptedTreasure extends TreasureResult {
  followUp: TreasureFollowUp | null;
}

const PILE_CHANCE = 0.35;
const CURSE_CHANCE_OF_FIND = 0.08;
const SCROLL_TYPE = 4;
const GEM_TYPE_FLOOR = 7;
const BOOTS_TYPE = 10;
const FARGLASS_TYPE = 11;
const FADING_RING_TYPE = 12;
const FIRST_LUCKY_TYPE = 10;
const LAST_LUCKY_TYPE = 13;
const LUCKY_CHANCE = 0.33;
export const CROWN_MIN_LEVEL = 10;
const CROWN_MAX_LEVEL = 1000;
const CROWN_LIMIT = 3;
const GOOD_RING_CHANCE = 0.8;
const FADING_RING_DURATION = 35;
const BAD_RING_BASE_DURATION = 15;
const QUICKSILVER_CAP = 99;

const YES_NO: TreasureOffer['options'] = [
  { id: 'yes', label: 'Yes' },
  { id: 'no', label: 'No' },
];

function plainContext(
  treasureType: number,
  circle: number,
  which: number,
): TreasureOffer['context'] {
  return { treasureType, circle, which, gold: 0, gems: 0, ringKind: 'none', ringDuration: 0 };
}

function treasure(text: string): Happening {
  return { kind: 'treasure', text };
}

/**
 * The spoils of a foe, the original's `awardtreasure`: a pile of gold or gems on roughly one find
 * in three, anything else a find to inspect. Nothing happens until the offer is answered.
 */
export function awardTreasure(
  hero: Adventurer,
  treasureType: number,
  circle: number,
  rng: Rng,
): TreasureResult {
  const which = roll(rng, 1, 3);
  const context = plainContext(treasureType, circle, which);

  // The crown's roll comes after the offer is built so the offer's own dice are not shifted by it.
  if (drandom(rng) > 1 - PILE_CHANCE) {
    const offer = pileOffer(context, rng);
    return { happenings: crownFound(hero, rng), offer };
  }
  const offer: TreasureOffer = {
    id: 'inspect',
    text: "Among the foe's things lies something worth a look. Will you inspect it?",
    options: YES_NO,
    context,
  };
  return { happenings: crownFound(hero, rng), offer };
}

/** Whether the one roll a haul makes for a crown comes up, and the crown is taken if so. */
function crownFound(hero: Adventurer, rng: Rng): Happening[] {
  const lucky = drandom(rng) < TITLES.crownChance;
  if (!lucky || !crownFits(hero)) return [];
  hero.crowns += 1;
  return [treasure('You have found a golden crown!')];
}

function crownFits(hero: Adventurer): boolean {
  return (
    hero.level <= CROWN_MAX_LEVEL && hero.crowns <= CROWN_LIMIT && hero.level >= CROWN_MIN_LEVEL
  );
}

function pileOffer(context: TreasureOffer['context'], rng: Rng): TreasureOffer {
  const { treasureType, circle } = context;
  let text: string;
  if (treasureType > GEM_TYPE_FLOOR) {
    const spread = ((treasureType - GEM_TYPE_FLOOR) ** 2 * (circle - 1)) / 4;
    context.gems = roll(rng, 1, spread);
    text = `A small heap of ${context.gems} gems glitters here. Pick them up?`;
  } else {
    context.gold = roll(rng, treasureType * 10, treasureType * treasureType * 10 * (circle - 1));
    text = `A purse of ${context.gold} gold pieces lies in the grass. Pick it up?`;
  }
  return { id: 'pile', text, options: YES_NO, context };
}

/** Applies the answer to an offer: the hero's numbers change, and any follow-up question comes back. */
export function acceptTreasureOffer(
  hero: Adventurer,
  offer: TreasureOffer,
  optionId: string,
  rng: Rng,
): AcceptedTreasure {
  const yes = optionId === 'yes';
  const out: Happening[] = [];
  const result: AcceptedTreasure = { happenings: out, offer: null, followUp: null };

  switch (offer.id) {
    case 'pile':
      if (yes) takePile(hero, offer.context, rng, out);
      else out.push(treasure('You leave it where it lies. Someone will be pleased tomorrow.'));
      break;
    case 'inspect':
      if (yes) inspectFind(hero, offer.context, rng, out, result);
      else out.push(treasure('You nod politely at it and walk on.'));
      break;
    case 'honor':
      resolveHonor(hero, offer.context.circle, yes, out);
      break;
    case 'scroll':
      if (yes) readScroll(hero, offer.context, rng, out, result);
      else out.push(treasure('The scroll goes back into the grass, still sealed.'));
      break;
    case 'ring':
      if (yes) {
        hero.ring = {
          kind: offer.context.ringKind,
          duration: offer.context.ringDuration,
          inUse: false,
        };
        out.push(treasure('The ring slips onto your finger as if it had been waiting.'));
      } else {
        out.push(treasure('You leave the ring on its bed of moss.'));
      }
      break;
    case 'transporter':
      if (yes) result.followUp = { kind: 'transporter' };
      else out.push(treasure('The transporter hums a little sadly as you walk away.'));
      break;
  }
  return result;
}

function takePile(
  hero: Adventurer,
  context: TreasureOffer['context'],
  rng: Rng,
  out: Happening[],
): void {
  const curseChance = context.treasureType / 35 + 0.04;
  if (drandom(rng) < curseChance) {
    out.push(treasure('The pile was hexed!'));
    applyHex(hero, out);
    return;
  }
  collectWithLevy(hero, context.gold, context.gems);
  out.push(
    treasure(
      context.gems > 0
        ? `You pocket ${context.gems} gems.`
        : `You pocket ${context.gold} gold pieces.`,
    ),
  );
}

/**
 * The original taxes every haul for the realm's coffers. Ringward keeps that cut: gems are sold for
 * gold when the purse cannot cover it. The levy is noted on the adventurer and swept into the realm's tax pot.
 */
function collectWithLevy(hero: Adventurer, gold: number, gems: number): void {
  hero.gold += gold;
  hero.gems += gems;
  let taxes = (ORIGINAL.taxPercent / 100) * (ORIGINAL.gemValue * gems + gold);
  if (hero.gold < taxes) {
    const gemsToSell = Math.floor(taxes / ORIGINAL.gemValue + 1);
    if (hero.gems >= gemsToSell) {
      hero.gems -= gemsToSell;
      hero.gold += gemsToSell * ORIGINAL.gemValue;
    } else {
      hero.gold += hero.gems * ORIGINAL.gemValue;
      hero.gems = 0;
      taxes = hero.gold;
    }
  }
  hero.gold -= taxes;
  // The realm collects it: whoever rules may take the pot, so the saga reads this tally.
  hero.taxPaid = (hero.taxPaid ?? 0) + taxes;
}

/** The original's `cursedtreasure`: a charm or an amulet turns the hex aside, otherwise you are left weary. */
function applyHex(hero: Adventurer, out: Happening[]): void {
  if (hero.charms > 0) {
    hero.charms -= 1;
    out.push(treasure('Your charm glows once and soaks up the hex.'));
  } else if (hero.amulets > 0) {
    hero.amulets -= 1;
    out.push(treasure('Your amulet takes the hex for you and crumbles to dust.'));
  } else {
    hero.energy = (hero.maxEnergy + hero.shield) / 10;
    hero.venom += 0.25;
    out.push(treasure('The hex leaves you drained, as if you had run all night.'));
  }
}

function inspectFind(
  hero: Adventurer,
  context: TreasureOffer['context'],
  rng: Rng,
  out: Happening[],
  result: AcceptedTreasure,
): void {
  if (drandom(rng) < CURSE_CHANCE_OF_FIND && context.treasureType !== SCROLL_TYPE) {
    out.push(treasure('It was hexed!'));
    applyHex(hero, out);
    return;
  }
  const { treasureType: type, circle, which } = context;

  if (type === SCROLL_TYPE) {
    result.offer = {
      id: 'scroll',
      text: 'A scroll, tied with a ribbon. Will you read it?',
      options: YES_NO,
      context,
    };
    return;
  }
  if (type >= FIRST_LUCKY_TYPE && type <= LAST_LUCKY_TYPE && drandom(rng) < LUCKY_CHANCE) {
    if (rareFind(hero, context, rng, out, result)) return;
  }
  if (type === 8 && which === 2) {
    result.offer = {
      id: 'transporter',
      text: 'You have found a transporter. Do you wish to go somewhere?',
      options: YES_NO,
      context,
    };
    return;
  }
  if (type === 3 && which === 2) {
    result.offer = {
      id: 'honor',
      text: 'You have freed a lost companion from a snare. Will you take the honourable road?',
      options: [
        { id: 'yes', label: 'Yes, honourably' },
        { id: 'no', label: 'No, not today' },
      ],
      context,
    };
    return;
  }
  ordinaryFind(hero, type, circle, which, rng, out);
}

/** The original's treasure types 10 to 13 try a rare find first and fall through to type 9 when none applies. */
function rareFind(
  hero: Adventurer,
  context: TreasureOffer['context'],
  rng: Rng,
  out: Happening[],
  result: AcceptedTreasure,
): boolean {
  const type = context.treasureType;
  if (type === BOOTS_TYPE) {
    out.push(treasure('A pair of swift boots, your size, almost.'));
    hero.quickness += 2;
    return true;
  }
  if (type === FARGLASS_TYPE && !hero.farglass) {
    out.push(treasure('You have acquired a farglass: a lens that shows distant places.'));
    hero.farglass = true;
    return true;
  }
  const mayWearRing =
    hero.ring.kind === 'none' && (hero.title === 'none' || hero.title === 'ruler');
  if (mayWearRing && (type === FADING_RING_TYPE || type === LAST_LUCKY_TYPE)) {
    if (drandom(rng) < GOOD_RING_CHANCE) {
      context.ringKind = type === FADING_RING_TYPE ? 'fading' : 'unfading';
      context.ringDuration = type === FADING_RING_TYPE ? FADING_RING_DURATION : 0;
    } else {
      context.ringKind = 'bad';
      context.ringDuration =
        BAD_RING_BASE_DURATION + CLASS_TABLE[hero.classId].ringDuration + roll(rng, 0, 5);
    }
    result.offer = {
      id: 'ring',
      text: 'You have found a ring. Will you pick it up?',
      options: YES_NO,
      context,
    };
    return true;
  }
  return false;
}

function betterOrKeep(current: number, found: number): { value: number; replaced: boolean } {
  return found >= current ? { value: found, replaced: true } : { value: current, replaced: false };
}

function equipShield(hero: Adventurer, found: number, label: string, out: Happening[]): void {
  const result = betterOrKeep(hero.shield, found);
  hero.shield = result.value;
  out.push(
    treasure(
      result.replaced
        ? `You have found a +${found} ${label}!`
        : `A +${found} ${label}, but yours is better.`,
    ),
  );
}

function equipSword(hero: Adventurer, found: number, label: string, out: Happening[]): void {
  const result = betterOrKeep(hero.sword, found);
  hero.sword = result.value;
  out.push(
    treasure(
      result.replaced
        ? `You have found a +${found} ${label}!`
        : `A +${found} ${label}, but yours is better.`,
    ),
  );
}

function gainExperience(hero: Adventurer, amount: number): void {
  hero.experience += Math.floor(amount * PACE.experience);
}

/** The original's table of finds by treasure type (1 to 9), picked by the earlier three-way roll. */
function ordinaryFind(
  hero: Adventurer,
  type: number,
  circle: number,
  which: number,
  rng: Rng,
  out: Happening[],
): void {
  switch (type) {
    case 1:
      if (which === 1) {
        hero.mana += roll(rng, circle * 4, circle * 30);
        out.push(treasure('A power booster hums in your hands and your mana swells.'));
      } else if (which === 2) {
        gainExperience(hero, roll(rng, 0, 2000 + circle * 400));
        out.push(treasure('A druid shares a few hard-won lessons over tea.'));
      } else {
        hero.shadow = Math.max(0, hero.shadow - 0.25);
        out.push(treasure('A holy orb lightens your conscience.'));
      }
      return;
    case 2:
      if (which === 1) {
        hero.amulets += 1;
        out.push(treasure('You have found an amulet.'));
      } else if (which === 2) {
        hero.springWater += 1;
        out.push(treasure('You have found a flask of spring water.'));
      } else {
        hero.shadow *= 0.75;
        hero.mana += 12 * circle;
        out.push(treasure('A hermit shares his fire, and his calm.'));
      }
      return;
    case 3:
      if (which === 1) equipShield(hero, roll(rng, 7, 30 + circle / 10), 'shield', out);
      else {
        hero.venom -= 1;
        out.push(treasure('You have found fresh healing herbs, and your fever eases.'));
      }
      return;
    case 5:
      if (which === 1) equipSword(hero, roll(rng, circle / 4 + 5, circle / 2 + 9), 'dagger', out);
      else if (which === 2)
        equipShield(hero, roll(rng, 7.5 + circle * 3, circle * 2 + 160), 'suit of armour', out);
      else {
        hero.brains += 4.5 * circle;
        out.push(treasure('You have found a tablet covered in clever notes.'));
      }
      return;
    case 6:
      if (which === 1) {
        hero.energy = hero.maxEnergy + hero.shield;
        hero.shadow /= 2;
        hero.mana += 24 * circle;
        hero.brains += circle;
        out.push(treasure('A travelling priest mends you up and sends you on your way.'));
      } else if (which === 2) {
        hero.shield += circle * 2;
        hero.strength += circle / 2.5 + 1;
        out.push(treasure('A famous archer teaches you a few tricks with a bow and a buckler.'));
      } else {
        equipSword(hero, roll(rng, 2 + circle / 4, circle / 1.2 + 10), 'axe', out);
      }
      return;
    case 7:
      if (which === 1) {
        hero.charms += 1;
        out.push(treasure('You have discovered a charm!'));
      } else if (which === 2) {
        hero.brains += circle + 5;
        hero.magicLevel += circle / 3 + 5;
        hero.mana += circle * 10;
        out.push(treasure('An old wizard lets you sit in on a lesson.'));
      } else {
        equipSword(hero, roll(rng, 5 + circle / 3, circle / 1.5 + 20), 'war hammer', out);
      }
      return;
    case 8:
      if (which === 1) {
        hero.venom = Math.min(-2, hero.venom - 2);
        out.push(treasure('A healing potion, tasting faintly of mint.'));
      } else {
        equipSword(hero, roll(rng, 10 + circle / 1.2, circle * 3 + 30), 'sword', out);
      }
      return;
    default:
      luckyFind(hero, which, circle, rng, out);
  }
}

/** Treasure type 9, and where the rare types land when their own find does not apply. */
function luckyFind(
  hero: Adventurer,
  which: number,
  circle: number,
  rng: Rng,
  out: Happening[],
): void {
  if (which === 1 && crownFits(hero)) {
    hero.crowns += 1;
    out.push(treasure('You have found a golden crown!'));
  } else if (which <= 2) {
    hero.blessing = true;
    hero.shadow /= 3;
    hero.energy = hero.maxEnergy + hero.shield;
    hero.mana += 100 * circle;
    out.push(treasure('A warm light settles on you. You have been blessed!'));
  } else {
    const found = Math.min(roll(rng, 1, circle / 5 + 5), QUICKSILVER_CAP);
    const result = betterOrKeep(hero.quicksilver, found);
    hero.quicksilver = result.value;
    out.push(
      treasure(
        result.replaced
          ? `You have found a vial of +${found} quicksilver!`
          : `A vial of +${found} quicksilver, but yours is better.`,
      ),
    );
  }
}

function resolveHonor(
  hero: Adventurer,
  circle: number,
  honourable: boolean,
  out: Happening[],
): void {
  if (honourable) {
    hero.wisp = true;
    out.push({
      kind: 'wisp-joined',
      text: 'A small spirit of light settles beside you, glad of the company.',
    });
  } else {
    gainExperience(hero, 2000 * circle);
    hero.shadow += 1;
    out.push(
      treasure('You take the reward and leave without a word. The shadow on your name grows.'),
    );
  }
}

function readScroll(
  hero: Adventurer,
  context: TreasureOffer['context'],
  rng: Rng,
  out: Happening[],
  result: AcceptedTreasure,
): void {
  const circle = context.circle;
  switch (roll(rng, 1, 6)) {
    case 1:
      out.push(treasure('The scroll throws up a shimmering ward for your next foe.'));
      // The original adds the hero's current energy here, not the shield; ported as written.
      result.followUp = {
        kind: 'next-foe',
        pick: 'random',
        ward: (hero.maxEnergy + hero.energy) * 5.5 + circle * 50,
      };
      return;
    case 2:
      out.push(treasure('The scroll makes you nearly unseen for your next foe.'));
      hero.speed = 1e6;
      result.followUp = { kind: 'next-foe', pick: 'random', ward: 0 };
      return;
    case 3:
      out.push(
        treasure('The scroll fills your arms with ten times their strength for your next foe.'),
      );
      hero.might *= 10;
      result.followUp = { kind: 'next-foe', pick: 'random', ward: 0 };
      return;
    case 4:
      out.push(treasure('It is a scroll of general knowledge, and you read all of it.'));
      hero.brains += roll(rng, 2, circle);
      hero.magicLevel += roll(rng, 1, circle / 2);
      return;
    case 5:
      out.push(treasure('The scroll names a creature of your choosing for your next fight.'));
      result.followUp = { kind: 'next-foe', pick: 'chosen', ward: 0 };
      return;
    default:
      out.push(treasure('The scroll was hexed!'));
      applyHex(hero, out);
  }
}
