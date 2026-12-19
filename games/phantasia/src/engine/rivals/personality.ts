import type { MemoryKind, PersonalityId } from './types';

/** The weights of one personality (ADR 0002, table). Each runs from 0 to 1. */
export interface Personality {
  id: PersonalityId;
  /** How far above its strength a rival will fight, and how far out it pushes. */
  risk: number;
  greed: number;
  /** How much it wants crowns and the throne. */
  ambition: number;
  gratitude: number;
  grudge: number;
  /** The chance a rumour it passes on is true when it bears no grudge. */
  truthful: number;
  /** Memory kinds that last longer for this personality. */
  feelsMost: readonly MemoryKind[];
  /** Kinds it lets go of twice as fast (wandering forgets everything quickly). */
  forgetsFast: readonly MemoryKind[] | 'all';
  /** A scheming rival never shows how it feels. */
  hidesFeelings: boolean;
}

const ALL_KINDS: readonly MemoryKind[] = [
  'helped',
  'gifted',
  'spared',
  'traded',
  'greeted',
  'taxed',
  'hexed',
  'sent-away',
  'fought',
  'robbed',
  'bested',
];

export const PERSONALITIES: Record<PersonalityId, Personality> = {
  proud: {
    id: 'proud',
    risk: 0.6,
    greed: 0.3,
    ambition: 0.9,
    gratitude: 0.4,
    grudge: 0.9,
    truthful: 0.8,
    feelsMost: ['hexed', 'robbed'],
    forgetsFast: [],
    hidesFeelings: false,
  },
  greedy: {
    id: 'greedy',
    risk: 0.5,
    greed: 1,
    ambition: 0.6,
    gratitude: 0.3,
    grudge: 0.6,
    truthful: 0.5,
    feelsMost: ['taxed', 'robbed', 'gifted'],
    forgetsFast: ['hexed'],
    hidesFeelings: false,
  },
  honourable: {
    id: 'honourable',
    risk: 0.5,
    greed: 0.3,
    ambition: 0.5,
    gratitude: 0.9,
    grudge: 0.5,
    truthful: 1,
    feelsMost: ['spared', 'helped'],
    forgetsFast: [],
    hidesFeelings: false,
  },
  cautious: {
    id: 'cautious',
    risk: 0.2,
    greed: 0.5,
    ambition: 0.3,
    gratitude: 0.6,
    grudge: 0.4,
    truthful: 0.9,
    feelsMost: ['sent-away'],
    forgetsFast: [],
    hidesFeelings: false,
  },
  reckless: {
    id: 'reckless',
    risk: 1,
    greed: 0.4,
    ambition: 0.7,
    gratitude: 0.3,
    grudge: 0.5,
    truthful: 0.7,
    feelsMost: ['fought'],
    forgetsFast: [],
    hidesFeelings: false,
  },
  scheming: {
    id: 'scheming',
    risk: 0.4,
    greed: 0.7,
    ambition: 0.8,
    gratitude: 0.2,
    grudge: 0.8,
    truthful: 0.3,
    feelsMost: ALL_KINDS,
    forgetsFast: [],
    hidesFeelings: true,
  },
  kindly: {
    id: 'kindly',
    risk: 0.4,
    greed: 0.2,
    ambition: 0.2,
    gratitude: 1,
    grudge: 0.2,
    truthful: 1,
    feelsMost: ['helped', 'gifted'],
    forgetsFast: [],
    hidesFeelings: false,
  },
  wandering: {
    id: 'wandering',
    risk: 0.6,
    greed: 0.3,
    ambition: 0.2,
    gratitude: 0.5,
    grudge: 0.3,
    truthful: 0.8,
    feelsMost: [],
    forgetsFast: 'all',
    hidesFeelings: false,
  },
};

export const PERSONALITY_IDS = Object.keys(PERSONALITIES) as PersonalityId[];

const DEFAULT_HALF_LIFE_DAYS = 6;
const FEELS_MOST_FACTOR = 3;
const FORGETS_FAST_FACTOR = 0.5;

/** In-game days for a memory of `kind` to fade to half its strength for this personality. */
export function halfLifeDays(personality: PersonalityId, kind: MemoryKind): number {
  const profile = PERSONALITIES[personality];
  let halfLife = DEFAULT_HALF_LIFE_DAYS;
  if (profile.feelsMost.includes(kind)) halfLife *= FEELS_MOST_FACTOR;
  if (profile.forgetsFast === 'all' || profile.forgetsFast.includes(kind))
    halfLife *= FORGETS_FAST_FACTOR;
  return halfLife;
}
