import type { ClassId, SagaState } from '../engine/types';
import { HERO } from '../engine/rivals/types';
import { peekFeeling, shownFeelingWord } from '../engine/rivals';
import { circleOf, ringOf } from '../engine/world';
import { currentScene } from '../engine/saga';

/**
 * Which of Ringward's packages a saga has earned, read from the saga and from a little memory
 * kept across sagas (the classes begun, the boundary stones stood at, the day the mist was
 * crossed). Pure: the app installs what this returns and saves the memory it hands back.
 */
export interface PackageMemory {
  /** Every class a saga has been begun with, across sagas. */
  classesBegun: ClassId[];
  /** The saga (by seed) whose hero stood at the boundary stones, and the circle they stood in. */
  edge: { seed: string; circle: number } | null;
  /** The saga (by seed) whose hero crossed into Beyond the Mist, and the day they crossed. */
  beyond: { seed: string; day: number } | null;
}

export const EMPTY_PACKAGE_MEMORY: PackageMemory = { classesBegun: [], edge: null, beyond: null };

const CLASSES_IN_ALL = 6;
const DAYS_BEYOND = 10;
const KIND_WORDS = new Set(['warm', 'friendly', 'devoted']);

export interface PackageCheck {
  earned: string[];
  memory: PackageMemory;
}

export function checkPackages(state: Readonly<SagaState>, before: PackageMemory): PackageCheck {
  const memory = rememberSaga(state, before);
  const { hero, stats } = state;
  const earned: string[] = [];
  const add = (id: string, met: boolean) => met && earned.push(id);
  add('first-steps', stats.won >= 1);
  add('mapmaker', stats.ringsVisited.length >= 3);
  add(
    'crowned',
    hero.title === 'ruler' || state.realm.throneHistory.some((change) => change.to === HERO),
  );
  add('good-name', stats.helped >= 5);
  add('sharp-wits', stats.witsWon >= 3);
  add('circle-seat', hero.title === 'sage' || hero.title === 'lightbearer');
  add('grail-finder', hero.title === 'lightbearer');
  add('every-road', new Set(memory.classesBegun).size >= CLASSES_IN_ALL);
  add('generous-ruler', alliesByGift(state) >= 3);
  add('back-from-the-edge', turnedBack(state, memory));
  add(
    'beyond-the-mist',
    !state.ended &&
      memory.beyond?.seed === state.seed &&
      state.clock.day - memory.beyond.day >= DAYS_BEYOND,
  );
  return { earned, memory };
}

/** Rivals who were given a gift by the hero and now feel kindly toward them. */
export function alliesByGift(state: Readonly<SagaState>): number {
  return state.realm.rivals.filter((rival) => {
    const gifted = rival.mind.memories.some(
      (memory) => memory.kind === 'gifted' && memory.about === HERO,
    );
    if (!gifted) return false;
    const word = shownFeelingWord(rival.mind.personality, peekFeeling(rival, state.clock.day));
    return KIND_WORDS.has(word);
  }).length;
}

function rememberSaga(state: Readonly<SagaState>, before: PackageMemory): PackageMemory {
  const memory: PackageMemory = { ...before, classesBegun: [...before.classesBegun] };
  if (!memory.classesBegun.includes(state.hero.classId))
    memory.classesBegun.push(state.hero.classId);
  const here = currentScene(state as SagaState);
  if (
    here.landmarks.some((landmark) => landmark.kind === 'boundary-stones') &&
    memory.edge?.seed !== state.seed
  ) {
    memory.edge = { seed: state.seed, circle: circleOf(state.hero.x, state.hero.y) };
  }
  if (ringOf(state.hero.x, state.hero.y) === 'beyond' && memory.beyond?.seed !== state.seed) {
    memory.beyond = { seed: state.seed, day: state.clock.day };
  }
  return memory;
}

/** Stood at the boundary stones in this saga, and has since walked back at least a circle inward. */
function turnedBack(state: Readonly<SagaState>, memory: PackageMemory): boolean {
  if (memory.edge?.seed !== state.seed) return false;
  return (
    circleOf(state.hero.x, state.hero.y) < memory.edge.circle &&
    ringOf(state.hero.x, state.hero.y) !== 'beyond'
  );
}
