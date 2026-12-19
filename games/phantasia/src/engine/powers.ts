import type { Rng } from '@usr-games/kit';
import { SLICE_LAST_CIRCLE } from './pace';
import { HERO } from './rivals/types';
import {
  CIRCLE_MANA_COST,
  FARGLASS_READING_MANA,
  MAX_VOIDS,
  THRONE_CELL,
  banishRival,
  blessActor,
  cellOfActor,
  collectTaxes,
  hasPendingDecree,
  healActor,
  isCircle,
  issueDecree,
  nameOf,
  rivalOf,
  seekGrail,
  setVoid,
  type Court,
  type PowerId,
} from './titles';
import type { Happening, PowerName } from './types';
import { circleOf, cellOf } from './world';

/**
 * The hero's powers, one function for the rules and one for the character sheet. Ruler powers
 * need the Throne Hill and cost no mana; the Circle's cost 1000 mana each (a Farglass reading 100),
 * wherever you stand;
 * the Lightbearer's go further. Whether a power may be used is always answered with a plain reason.
 */

type Tier = 'ruler' | 'circle' | 'lightbearer';

export interface PowerSpec {
  id: PowerId;
  label: string;
  tier: Tier;
  /** What it costs in mana: 0 for a ruler. */
  mana: number;
  /** One line for the sheet. */
  note: string;
}

export const POWERS: readonly PowerSpec[] = [
  {
    id: 'send-away',
    label: 'Send away',
    tier: 'ruler',
    mana: 0,
    note: 'Send someone far off; a charm turns it aside.',
  },
  {
    id: 'hex',
    label: 'Hex',
    tier: 'ruler',
    mana: 0,
    note: 'Weary and unwell them; a blessing turns it aside.',
  },
  {
    id: 'void',
    label: 'Lay a void',
    tier: 'ruler',
    mana: 0,
    note: `A trap on a cell, up to ${MAX_VOIDS} at once.`,
  },
  { id: 'gift', label: 'Give gold', tier: 'ruler', mana: 0, note: 'Give some of your own gold.' },
  {
    id: 'collect-taxes',
    label: 'Collect taxes',
    tier: 'ruler',
    mana: 0,
    note: "Take the realm's whole tax pot.",
  },
  {
    id: 'heal',
    label: 'Heal',
    tier: 'circle',
    mana: CIRCLE_MANA_COST,
    note: 'Full energy and a little less venom.',
  },
  {
    id: 'seek-grail',
    label: 'Seek the Grail',
    tier: 'circle',
    mana: FARGLASS_READING_MANA,
    note: 'The Farglass tells how far it lies.',
  },
  {
    id: 'bless',
    label: 'Bless',
    tier: 'lightbearer',
    mana: CIRCLE_MANA_COST,
    note: 'More energy, mana and a little of everything.',
  },
  {
    id: 'relocate',
    label: 'Move outward',
    tier: 'lightbearer',
    mana: CIRCLE_MANA_COST,
    note: 'Move a rival to a farther circle, never nearer.',
  },
  {
    id: 'send-creature',
    label: 'Send a creature',
    tier: 'lightbearer',
    mana: CIRCLE_MANA_COST,
    note: 'Set a creature of your choice on a rival.',
  },
  {
    id: 'banish',
    label: 'Banish',
    tier: 'lightbearer',
    mana: CIRCLE_MANA_COST,
    note: 'Send a rival to the Hall of Heroes, safe and sound.',
  },
];

const SPEC = new Map(POWERS.map((spec) => [spec.id, spec]));
const LAST_CREATURE = 99;

export interface PowerUse {
  power: PowerName;
  target?: string;
  at?: { x: number; y: number };
  amount?: number;
  monster?: number;
}

/** Why a power cannot be used right now, in plain words, or null if it can. `use` may be partial for the sheet. */
export function powerRefusal(
  court: Court,
  power: PowerId,
  use: Partial<PowerUse> = {},
): string | null {
  const spec = SPEC.get(power)!;
  const { hero } = court;
  const tierRefusal = refusalForTier(court, spec);
  if (tierRefusal) return tierRefusal;
  if (spec.mana > 0 && hero.mana < spec.mana) return `Not enough mana: it costs ${spec.mana}.`;
  if (power === 'seek-grail')
    return hero.farglass ? null : 'You need a Farglass to seek the Grail.';
  if (power === 'collect-taxes') return court.realm.taxPot >= 1 ? null : 'The tax pot is empty.';
  if (power === 'void') return voidRefusal(court, use.at);
  return targetRefusal(court, power, use);
}

function refusalForTier(court: Court, spec: PowerSpec): string | null {
  const { hero } = court;
  if (spec.tier === 'ruler') {
    if (hero.title !== 'ruler') return 'Only a ruler may do that.';
    const here = cellOfActor(hero);
    return here.cx === THRONE_CELL.cx && here.cy === THRONE_CELL.cy
      ? null
      : 'A ruler uses this power only on the Throne Hill.';
  }
  if (spec.tier === 'circle')
    return isCircle(hero) ? null : 'Only the Circle of Sages may do that.';
  return hero.title === 'lightbearer' ? null : 'Only the Lightbearer may do that.';
}

function voidRefusal(court: Court, at: PowerUse['at']): string | null {
  if (!at) return 'Choose a place on the map.';
  const cell = cellOf(at.x, at.y);
  if (circleOf(cell.cx * 50, cell.cy * 50) > SLICE_LAST_CIRCLE)
    return 'That place lies beyond the open rings.';
  if (court.realm.voids.length >= MAX_VOIDS) return `There are already ${MAX_VOIDS} voids laid.`;
  if (cell.cx === 0 && cell.cy === 0) return 'Not on the Throne Hill itself.';
  return null;
}

function targetRefusal(court: Court, power: PowerId, use: Partial<PowerUse>): string | null {
  const { target } = use;
  const selfAllowed = power === 'heal' || power === 'bless';
  if (!target) return selfAllowed ? null : 'Choose someone.';
  if (target === HERO) return selfAllowed ? null : 'A decree cannot be laid on yourself.';
  if (!rivalOf(court.realm, target)) return 'There is no one of that name to reach.';
  if (hasPendingDecree(court.realm, target)) return 'A decree is already waiting on them.';
  if (power === 'gift') {
    const gold = Math.floor(use.amount ?? 0);
    if (gold < 1) return 'Say how much to give.';
    if (gold > court.hero.gold) return 'You do not have that much gold to give.';
  }
  if (power === 'send-creature') {
    const { monster } = use;
    if (
      monster === undefined ||
      !Number.isInteger(monster) ||
      monster < 0 ||
      monster > LAST_CREATURE
    ) {
      return `Choose a creature from 0 to ${LAST_CREATURE}.`;
    }
  }
  return null;
}

export interface PowerOutcome {
  refused: string | null;
  happenings: Happening[];
}

const refusedWith = (reason: string): PowerOutcome => ({ refused: reason, happenings: [] });

function laid(court: Court, target: string, power: PowerId, text: string): Happening {
  return {
    kind: 'decree',
    by: HERO,
    target,
    power,
    text: text.replace('{who}', nameOf(court, target)),
  };
}

/** Uses one of the hero's powers. Mana is spent only when the power works. */
export function useHeroPower(court: Court, use: PowerUse, rng: Rng): PowerOutcome {
  const power = use.power as PowerId;
  const reason = powerRefusal(court, power, use);
  if (reason) return refusedWith(reason);
  const { hero } = court;
  const spec = SPEC.get(power)!;
  const happenings = carryOutPower(court, power, use, rng);
  if (happenings === null) return refusedWith('That cannot be done now.');
  hero.mana -= spec.mana;
  return { refused: null, happenings };
}

function carryOutPower(court: Court, power: PowerId, use: PowerUse, rng: Rng): Happening[] | null {
  const { hero } = court;
  const target = use.target;
  switch (power) {
    case 'collect-taxes':
      return collectTaxes(court, HERO).happenings;
    case 'void': {
      const cell = cellOf(use.at!.x, use.at!.y);
      if (setVoid(court, HERO, cell) !== null) return null;
      return [laid(court, HERO, power, `You lay a void on cell ${cell.cx}, ${cell.cy}.`)];
    }
    case 'seek-grail':
      return [seekGrail(court, hero, rng)];
    case 'banish':
      return banishRival(court, target!);
    case 'heal':
    case 'bless':
      if (!target || target === HERO) {
        if (power === 'heal') healActor(hero);
        else blessActor(hero);
        return [
          laid(court, HERO, power, power === 'heal' ? 'You heal yourself.' : 'You bless yourself.'),
        ];
      }
      return decree(court, power, target, use);
    default:
      return decree(court, power, target!, use);
  }
}

function decree(court: Court, power: PowerId, target: string, use: PowerUse): Happening[] | null {
  const extra = { amount: use.amount, monster: use.monster };
  if (issueDecree(court, HERO, target, power as 'hex', extra) !== null) return null;
  return [
    laid(court, target, power, 'Your decree is laid on {who}; it takes hold when they next stir.'),
  ];
}

// ---------------------------------------------------------------------------------------------
// The character sheet
// ---------------------------------------------------------------------------------------------

export interface PowerView {
  id: PowerId;
  label: string;
  tier: Tier;
  mana: number;
  note: string;
  available: boolean;
  /** Why not, in plain words; null when available. */
  reason: string | null;
}

export interface TitlesView {
  title: 'none' | 'ruler' | 'sage' | 'lightbearer' | 'former-lightbearer';
  /** How the hero is addressed: King, Queen, Sage, Lightbearer, or empty. */
  word: string;
  lives: number;
  powers: PowerView[];
  throne: {
    ruler: string | null;
    rulerName: string | null;
    word: string;
    since: number;
    youRule: boolean;
    rulerOnTheHill: boolean;
  };
  taxPot: number;
  /** The voids the hero set, by cell. */
  voids: { cx: number; cy: number; day: number }[];
  grail: { farglass: boolean; lastReading: { day: number; leagues: number; text: string } | null };
  lightbearer: string | null;
}

export function titlesViewOf(court: Court, rulerWord: string): TitlesView {
  const { hero, realm } = court;
  const wordOf: Record<string, string> = {
    ruler: rulerWord,
    sage: 'Sage',
    lightbearer: 'Lightbearer',
  };
  const ruler = realm.throne.ruler;
  const sitting = ruler ? (ruler === HERO ? hero : rivalOf(realm, ruler)?.adventurer) : undefined;
  const onHill = sitting ? cellOfActor(sitting).cx === 0 && cellOfActor(sitting).cy === 0 : false;
  return {
    title: hero.title,
    word: wordOf[hero.title] ?? '',
    lives: hero.lives,
    powers: POWERS.map((spec) => {
      const reason = powerRefusal(court, spec.id);
      return {
        id: spec.id,
        label: spec.label,
        tier: spec.tier,
        mana: spec.mana,
        note: spec.note,
        available: reason === null || needsMoreInput(reason),
        reason,
      };
    }),
    throne: {
      ruler,
      rulerName: ruler ? nameOf(court, ruler) : null,
      word: realm.throne.word,
      since: realm.throne.since,
      youRule: ruler === HERO,
      rulerOnTheHill: onHill,
    },
    taxPot: Math.floor(realm.taxPot),
    voids: realm.voids
      .filter((trap) => trap.by === HERO)
      .map((trap) => ({ cx: trap.cell.cx, cy: trap.cell.cy, day: trap.day })),
    grail: { farglass: hero.farglass, lastReading: realm.lastReading },
    lightbearer: realm.lightbearer ? nameOf(court, realm.lightbearer) : null,
  };
}

/** A power that is allowed and only waits to be told where, or to whom, is still available. */
function needsMoreInput(reason: string): boolean {
  return (
    reason === 'Choose someone.' ||
    reason === 'Choose a place on the map.' ||
    reason === 'Say how much to give.' ||
    reason.startsWith('Choose a creature')
  );
}
