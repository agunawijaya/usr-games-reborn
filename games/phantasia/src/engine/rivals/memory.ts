import type { Rng } from '@usr-games/kit';
import { PERSONALITIES, halfLifeDays } from './personality';
import { HERO, type FeelingWord, type Memory, type MemoryKind, type PersonalityId } from './types';

/** A memory weaker than this is forgotten. */
export const FORGET_BELOW = 0.08;
export const MAX_MEMORIES = 6;
/** Two memories of one kind on one day merge, up to this weight. */
export const MERGE_CAP = 3;
/** Even a faint memory is sometimes recalled; a strong one always is. */
const RECALL_FLOOR = 0.3;
/** Memories of other rivals weigh less than memories of the hero. */
const OTHER_RIVAL_SHARE = 0.5;
const GIFT_BASE = 0.8;
const GIFT_PER_HUNDRED_GOLD = 0.2;
const GIFT_CAP = 2;

const POSITIVE_KINDS: readonly MemoryKind[] = [
  'helped',
  'gifted',
  'spared',
  'traded',
  'greeted',
  'bested',
];

/** Starting weights from the ADR. A gift is weighed by its value, see `memoryWeight`. */
const BASE_WEIGHT: Record<MemoryKind, number> = {
  helped: 1,
  gifted: GIFT_BASE,
  spared: 1.2,
  traded: 0.3,
  greeted: 0.1,
  taxed: 0.8,
  hexed: 1.5,
  'sent-away': 1,
  fought: 0.6,
  robbed: 1.8,
  bested: 0.8,
};

export function isPositive(kind: MemoryKind): boolean {
  return POSITIVE_KINDS.includes(kind);
}

/** The weight a new memory starts with. `gold` only matters for gifts. */
export function memoryWeight(kind: MemoryKind, about: string, gold = 0): number {
  const weight =
    kind === 'gifted'
      ? Math.min(GIFT_CAP, GIFT_BASE + (gold / 100) * GIFT_PER_HUNDRED_GOLD)
      : BASE_WEIGHT[kind];
  return about === HERO ? weight : weight * OTHER_RIVAL_SHARE;
}

/** `weight × 0.5^(age / halfLife)`, with age in in-game days. */
export function strengthOf(memory: Memory, personality: PersonalityId, today: number): number {
  const age = Math.max(0, today - memory.day);
  return memory.weight * Math.pow(0.5, age / halfLifeDays(personality, memory.kind));
}

/** Drops the memories that have faded below the forgetting line. */
export function forgetFaded(
  memories: readonly Memory[],
  personality: PersonalityId,
  today: number,
): Memory[] {
  return memories.filter((memory) => strengthOf(memory, personality, today) >= FORGET_BELOW);
}

/**
 * Adds a memory. A second memory of the same kind about the same person on the same day merges
 * into the first (weights add, capped); a seventh memory pushes out the weakest.
 */
export function remember(
  memories: readonly Memory[],
  personality: PersonalityId,
  added: { kind: MemoryKind; about: string; day: number; gold?: number; scale?: number },
): Memory[] {
  const weight = memoryWeight(added.kind, added.about, added.gold) * (added.scale ?? 1);
  const kept = forgetFaded(memories, personality, added.day);
  const sameDay = kept.find(
    (memory) =>
      memory.kind === added.kind && memory.about === added.about && memory.day === added.day,
  );
  if (sameDay) {
    return kept.map((memory) =>
      memory === sameDay
        ? { ...memory, weight: Math.min(MERGE_CAP, memory.weight + weight) }
        : memory,
    );
  }
  const next = [...kept, { kind: added.kind, weight, day: added.day, about: added.about }];
  if (next.length <= MAX_MEMORIES) return next;
  return withoutWeakest(next, personality, added.day);
}

function withoutWeakest(memories: Memory[], personality: PersonalityId, today: number): Memory[] {
  let weakest = 0;
  for (let index = 1; index < memories.length; index++) {
    const weaker =
      strengthOf(memories[index]!, personality, today) <
      strengthOf(memories[weakest]!, personality, today);
    if (weaker) weakest = index;
  }
  return memories.filter((_, index) => index !== weakest);
}

export interface Recalled {
  memory: Memory;
  strength: number;
}

/**
 * What the rival manages to recall about someone right now. Each memory is recalled with chance
 * `min(1, strength + 0.3)`. One draw is spent per memory whether or not it is recalled, so the
 * rival's stream moves the same way however much it remembers.
 */
export function recall(
  memories: readonly Memory[],
  personality: PersonalityId,
  about: string,
  today: number,
  rng: Rng,
): Recalled[] {
  const recalled: Recalled[] = [];
  for (const memory of memories) {
    if (memory.about !== about) continue;
    const strength = strengthOf(memory, personality, today);
    const draw = rng.next();
    if (strength >= FORGET_BELOW && draw < Math.min(1, strength + RECALL_FLOOR)) {
      recalled.push({ memory, strength });
    }
  }
  return recalled;
}

/** The sum of signed strengths of what was recalled: positive is warm, negative is cold. */
export function feelingOf(recalled: readonly Recalled[]): number {
  let sum = 0;
  for (const { memory, strength } of recalled)
    sum += isPositive(memory.kind) ? strength : -strength;
  return sum;
}

/** Recalls and sums in one go. */
export function feelingAbout(
  memories: readonly Memory[],
  personality: PersonalityId,
  about: string,
  today: number,
  rng: Rng,
): number {
  return feelingOf(recall(memories, personality, about, today, rng));
}

/** The word bands from the ADR. The Rival panel shows the word, never the number. */
export function feelingWord(feeling: number): FeelingWord {
  if (feeling >= 2.5) return 'devoted';
  if (feeling >= 1.2) return 'friendly';
  if (feeling >= 0.4) return 'warm';
  if (feeling <= -2.5) return 'hostile';
  if (feeling <= -1.2) return 'resentful';
  if (feeling <= -0.4) return 'wary';
  return 'neutral';
}

/** The word a rival lets the panel show: a scheming rival always looks neutral. */
export function shownFeelingWord(personality: PersonalityId, feeling: number): FeelingWord {
  return PERSONALITIES[personality].hidesFeelings ? 'neutral' : feelingWord(feeling);
}

/** Feeling at or below this, in a rival with a grudge, leads to a challenge. */
export const GRUDGE_FEELING = -1.2;
/** Feeling at or above this leads to help, true rumours and gifts. */
export const GRATITUDE_FEELING = 1.2;
const GRUDGE_WEIGHT_NEEDED = 0.5;

export function holdsGrudge(personality: PersonalityId, feeling: number): boolean {
  return feeling <= GRUDGE_FEELING && PERSONALITIES[personality].grudge >= GRUDGE_WEIGHT_NEEDED;
}

export function feelsGrateful(feeling: number): boolean {
  return feeling >= GRATITUDE_FEELING;
}
