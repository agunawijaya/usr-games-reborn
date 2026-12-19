/**
 * Creature names inside sentences. Most of our names are common nouns ("the thornback boar"); a
 * few are proper names and keep their capitals ("the Ghillie Dhu").
 */
const PROPER_NAMES = new Set([
  'Ghillie Dhu',
  'Fir Darrig',
  'Leanan-Sidhe',
  'Cerberus',
  'Argus',
  'Titan',
  'Cacus',
  'Chain Jack',
  'Mirrorwarden',
  'Hollowking',
  'Glitterwise',
  'Moorwalker',
]);

/** A creature's name as it reads mid-sentence: lower case unless it is a proper name. */
export function inSentence(name: string): string {
  return PROPER_NAMES.has(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}

/** "the sprite", "the Ghillie Dhu". */
export function theCreature(name: string): string {
  return `the ${inSentence(name)}`;
}

/** "an imp", "a bogle"; a proper name takes "the" ("the Ghillie Dhu"). */
export function aCreature(name: string): string {
  if (PROPER_NAMES.has(name)) return theCreature(name);
  const word = inSentence(name);
  return `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
}

export function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
