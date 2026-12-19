import { rollHero, newSaga, perform, heroCircle } from '../engine/saga';
import type { HeroSeed } from '../engine/adventurer';
import type { ClassId, SagaState } from '../engine/types';
import { createNewcomer } from './newcomer';
import { SECONDS, secondsFor } from './time-model';

/** A hero's look for the bot's sagas; the engine never reads it. */
const LOOK: HeroSeed['look'] = {
  classId: 'fighter',
  cloak: 0,
  lining: 0,
  trim: 0,
  skin: 0,
  hair: 0,
  hairStyle: 'short',
  face: 'plain',
  garment: 0,
  leather: 0,
  metal: 0,
  mark: 'none',
  seed: 'sim',
};

/** The five classes a person picks from; the wildcard starts far out and is not a first-time pick. */
const CLASSES: ClassId[] = ['fighter', 'mage', 'elf', 'dwarf', 'halfling'];

const STEP_LIMIT = 40_000;

export interface FirstSaga {
  minutes: number;
  /** True when the saga was still going at the cap. */
  capped: boolean;
  level: number;
  /** The creature and circle that ended the tale; null when it did not end. */
  fell: { creature: string; circle: number } | null;
}

/** Plays one new player's first saga until the hero falls or `capMinutes` of play have passed. */
export function playFirstSaga(index: number, capMinutes = 180): FirstSaga {
  const seed = `first-saga-${index}`;
  const classId = CLASSES[index % CLASSES.length]!;
  const hero = rollHero(
    seed,
    { id: 'hero', name: 'Newcomer', classId, look: { ...LOOK, classId } },
    0,
  );
  const newcomer = createNewcomer(seed);
  let state: SagaState = newSaga(seed, hero);
  let seconds: number = SECONDS.begin;
  let creature = '';

  for (let step = 0; step < STEP_LIMIT && !state.ended && seconds < capMinutes * 60; step++) {
    const action = newcomer.next(state);
    const outcome = perform(state, action);
    seconds += secondsFor(action, state, outcome);
    creature = state.fight?.foe.name ?? creature;
    state = outcome.state;
  }

  const capped = !state.ended;
  return {
    minutes: capped ? capMinutes : seconds / 60,
    capped,
    level: state.hero.level,
    fell: state.ended ? { creature, circle: heroCircle(state) } : null,
  };
}
