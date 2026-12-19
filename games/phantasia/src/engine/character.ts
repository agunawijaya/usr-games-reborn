import { CLASS_TABLE } from '../data/class-table';
import { ORIGINAL } from '../data/original-constants';
import type { Adventurer, RingKind, SagaState } from './types';

/**
 * What the character sheet shows beyond the plain numbers: the bag, the Wisp, Shadow as a word and
 * a share, venom and sight, and what the cloak and teleport need. Read-only: it never changes a
 * saga, so the sheet can call it on every redraw.
 */

export type BagItemId =
  | 'ring'
  | 'amulet'
  | 'charm'
  | 'crown'
  | 'gem'
  | 'spring-water'
  | 'farglass'
  | 'blessing'
  | 'transporter';

export interface BagItem {
  id: BagItemId;
  label: string;
  count: number;
  /** A short line for the item's slot: a ring's state, what a charm guards against. */
  detail: string;
}

export type ShadowWord = 'clear' | 'faint' | 'shaded' | 'dark' | 'heavy';

export interface ShadowView {
  value: number;
  word: ShadowWord;
  /** How full the bar is, 0 to 1. */
  share: number;
  /** The chance a hermit turns the hero away, from the hermit's own rule. */
  hermitTurnsAway: number;
  /** The chance the Grail turns away a member of the Circle, from the Grail's own rule. */
  grailTurnsAway: number;
}

export type VenomWord = 'none' | 'faint' | 'fever' | 'strong' | 'deep';

export interface RingView {
  kind: RingKind;
  label: string;
  /** Uses left for a fading ring, or the steps a spoiled ring has left to drain; null if it has no count. */
  duration: number | null;
  inUse: boolean;
}

export interface CharacterView {
  bag: BagItem[];
  ring: RingView | null;
  wisp: boolean;
  shadow: ShadowView;
  venom: { value: number; word: VenomWord; weakens: number };
  blind: boolean;
  cloaked: boolean;
  /** Whether the hero may raise the cloak or teleport now, and what is missing if not. */
  cloak: { known: boolean; need: string | null };
  teleport: { known: boolean; need: string | null; reach: number };
}

/** The Shadow at which the bar is full; a hero rarely sees more. */
const SHADOW_FULL = 3;

const SHADOW_WORDS: readonly { below: number; word: ShadowWord }[] = [
  { below: 0.25, word: 'clear' },
  { below: 1, word: 'faint' },
  { below: 2, word: 'shaded' },
  { below: 3, word: 'dark' },
];

const RING_LABELS: Record<RingKind, string> = {
  none: 'No ring',
  fading: 'Fading ring',
  unfading: 'Unfading ring',
  bad: 'Ring with a bad feeling',
  spoiled: 'Spoiled ring',
};

export function shadowView(shadow: number): ShadowView {
  const word = SHADOW_WORDS.find((entry) => shadow < entry.below)?.word ?? 'heavy';
  return {
    value: shadow,
    word,
    share: Math.min(1, Math.max(0, shadow / SHADOW_FULL)),
    hermitTurnsAway: shadow > 1 ? 1 - 1 / shadow : 0,
    grailTurnsAway: Math.min(1, shadow * 2),
  };
}

function venomWord(venom: number): VenomWord {
  if (venom <= 0) return 'none';
  if (venom < 1) return 'faint';
  if (venom < 2) return 'fever';
  if (venom < 5) return 'strong';
  return 'deep';
}

function ringView(ring: Adventurer['ring']): RingView | null {
  if (ring.kind === 'none') return null;
  return {
    kind: ring.kind,
    label: RING_LABELS[ring.kind],
    duration: ring.kind === 'unfading' ? null : Math.max(0, ring.duration),
    inUse: ring.inUse,
  };
}

function ringDetail(ring: RingView): string {
  if (ring.kind === 'unfading')
    return 'Never fades. Put it on in a fight to add your might to every strike.';
  if (ring.kind === 'spoiled') return 'It saps your energy until it crumbles.';
  const uses = `${ring.duration} ${ring.duration === 1 ? 'use' : 'uses'} left`;
  return ring.kind === 'bad' ? `${uses}, then it turns on you.` : `${uses}.`;
}

function bagOf(hero: Adventurer, ring: RingView | null, transporter: boolean): BagItem[] {
  const bag: BagItem[] = [];
  const add = (id: BagItemId, label: string, count: number, detail: string) => {
    if (count > 0) bag.push({ id, label, count, detail });
  };
  if (ring) add('ring', ring.label, 1, ringDetail(ring));
  add('amulet', 'Amulets', hero.amulets, 'Each turns away one nasty trick.');
  add('charm', 'Charms', hero.charms, 'Each carries you through one bad fall.');
  add('crown', 'Crowns', hero.crowns, 'Carry one to the Throne Hill.');
  add('gem', 'Gems', hero.gems, `Worth ${ORIGINAL.gemValue} gold each at a trading post.`);
  add('spring-water', 'Spring water', hero.springWater, 'Faeries will not come near it.');
  add('farglass', 'Farglass', hero.farglass ? 1 : 0, 'Tells you how far away the Grail lies.');
  add('blessing', 'Blessing', hero.blessing ? 1 : 0, 'You strike first in your next fight.');
  add('transporter', 'Transporter', transporter ? 1 : 0, 'One free teleport, anywhere.');
  return bag;
}

function cloakNeed(hero: Adventurer): string | null {
  const need = ORIGINAL.cloak;
  if (hero.level < need.experienceLevel) return `Needs level ${need.experienceLevel}.`;
  if (hero.magicLevel < need.level) return `Needs magic ${need.level}.`;
  return null;
}

function teleportNeed(hero: Adventurer): string | null {
  const need = ORIGINAL.teleport;
  if (hero.level < need.experienceLevel) return `Needs level ${need.experienceLevel}.`;
  if (hero.magicLevel < need.level) return `Needs magic ${need.level}.`;
  return null;
}

/** The character sheet's extras, for the hero of a saga. */
export function characterView(state: Readonly<SagaState>): CharacterView {
  const { hero } = state;
  const ring = ringView(hero.ring);
  const weakness = CLASS_TABLE[hero.classId].weakness;
  return {
    bag: bagOf(hero, ring, state.transporter === true),
    ring,
    wisp: hero.wisp,
    shadow: shadowView(hero.shadow),
    venom: {
      value: hero.venom,
      word: venomWord(hero.venom),
      weakens: hero.venom > 0 ? Math.min(0.9, (hero.venom * weakness) / 800) : 0,
    },
    blind: hero.blind,
    cloaked: hero.cloaked === true,
    cloak: { known: cloakNeed(hero) === null, need: cloakNeed(hero) },
    teleport: {
      known: teleportNeed(hero) === null,
      need: teleportNeed(hero),
      reach: (hero.level + hero.magicLevel) * 20,
    },
  };
}
