import { MONSTER_NAMES } from '../data/names';

/** What ended a run, as words: "a giant rat", "an arrow from the floor", "hunger". */
const OTHER_CAUSES: Readonly<Record<string, string>> = {
  hunger: 'hunger',
  poison: 'poison',
  'trap:arrow': 'an arrow from a hidden slit',
  'trap:dart': 'a poisoned dart',
  'trap:pit': 'a fall into a pit',
  'trap:rock': 'a falling rock',
  'trap:water': 'deep water',
  piercer: 'something that dropped from the ceiling',
  other: 'the dark',
};

const article = (name: string) => (/^[aeiou]/i.test(name) ? `an ${name}` : `a ${name}`);

export function causeOfDeath(by: string): string {
  const monster = MONSTER_NAMES[by];
  if (monster)
    return by === 'wizard of Yendor' || by === 'ghost'
      ? `the ${monster.name}`
      : article(monster.name);
  return OTHER_CAUSES[by] ?? OTHER_CAUSES.other!;
}
