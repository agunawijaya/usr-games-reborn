import { createRng } from '@usr-games/kit';
import { createRealm } from './realm';
import type { Memory, PersonalityId, RivalState } from './types';

/** A rival of a chosen personality from a fixed realm, with its own stream reseeded by `label`. */
export function rivalWith(
  personality: PersonalityId,
  memories: Memory[] = [],
  label = 'fixture',
): RivalState {
  const rival = structuredClone(createRealm('fixture-realm', 8).rivals[0]!);
  rival.mind.personality = personality;
  rival.mind.memories = memories;
  rival.mind.rng = createRng(label).state();
  return rival;
}

export function memoryOf(
  kind: Memory['kind'],
  day: number,
  weight: number,
  about = 'hero',
): Memory {
  return { kind, weight, day, about };
}
