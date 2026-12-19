import { vocabulary } from '../data/vocabulary.ts';

/**
 * The one place that knows the original vocabulary. The 1977 program compares only the first five
 * letters of a word, and the data file already stores words cut that way, so everything here is
 * keyed by that five-letter stem.
 */
export const STEM_LENGTH = 5;

export const KIND_MOTION = 0;
export const KIND_OBJECT = 1;
export const KIND_ACTION = 2;
export const KIND_SPECIAL = 3;

export function stemOf(word: string): string {
  return word.toLowerCase().slice(0, STEM_LENGTH);
}

export function kindOf(code: number): number {
  return Math.floor(code / 1000);
}

export function idOf(code: number): number {
  return code % 1000;
}

const codesByStem = new Map<string, number[]>();
const firstWordByCode = new Map<number, string>();
for (const entry of vocabulary) {
  const codes = codesByStem.get(entry.word) ?? [];
  codes.push(entry.code);
  codesByStem.set(entry.word, codes);
  if (!firstWordByCode.has(entry.code)) firstWordByCode.set(entry.code, entry.word);
}

/**
 * The data file keeps stems, so words longer than five letters show up cut. This gives the
 * spelling a reader would recognise when we have to show a word back to them. Entries mapped to
 * an empty string are original oddities that should never be offered as a suggestion.
 */
const FULL_SPELLINGS: Readonly<Record<string, string>> = {
  acros: 'across',
  ascen: 'ascend',
  attac: 'attack',
  awkwa: 'awkward',
  barre: 'barrel',
  batte: 'batteries',
  bottl: 'bottle',
  build: 'building',
  canyo: 'canyon',
  captu: 'capture',
  carpe: 'carpet',
  caver: 'cavern',
  conti: 'continue',
  debri: 'debris',
  depre: 'depression',
  desce: 'descend',
  descr: 'describe',
  deton: 'detonate',
  devou: 'devour',
  diamo: 'diamonds',
  disca: 'discard',
  distu: 'disturb',
  downs: 'downstream',
  downw: 'downward',
  drago: 'dragon',
  drawi: 'drawings',
  emera: 'emerald',
  entra: 'entrance',
  exami: 'examine',
  excav: 'excavate',
  explo: 'explore',
  extin: 'extinguish',
  fissu: 'fissure',
  follo: 'follow',
  fores: 'forest',
  forwa: 'forward',
  geyse: 'geyser',
  headl: 'headlamp',
  insid: 'inside',
  inven: 'inventory',
  inwar: 'inward',
  lante: 'lantern',
  machi: 'machine',
  magaz: 'magazine',
  messa: 'message',
  mirro: 'mirror',
  mumbl: 'mumble',
  nothi: 'nothing',
  nugge: 'nugget',
  offic: 'office',
  onwar: 'onward',
  orien: 'orient',
  outdo: 'outdoors',
  outsi: 'outside',
  oyste: 'oyster',
  passa: 'passage',
  persi: 'persian',
  perus: 'peruse',
  pillo: 'pillow',
  pirat: 'pirate',
  placa: 'placate',
  plati: 'platinum',
  potte: 'pottery',
  proce: 'proceed',
  pyram: 'pyramid',
  ratio: 'rations',
  relea: 'release',
  reser: 'reservoir',
  retre: 'retreat',
  retur: 'return',
  secre: 'secret',
  shado: 'shadow',
  shatt: 'shatter',
  silve: 'silver',
  stala: 'stalactite',
  stair: 'stairs',
  strea: 'stream',
  strik: 'strike',
  surfa: 'surface',
  suspe: 'suspend',
  trave: 'travel',
  treas: 'treasure',
  tride: 'trident',
  tunne: 'tunnel',
  unloc: 'unlock',
  upstr: 'upstream',
  upwar: 'upward',
  valle: 'valley',
  velve: 'velvet',
  volca: 'volcano',
  // Stems with no clean full spelling, or joke words, never worth showing back.
  '"spel': '',
  abrac: '',
  bedqu: '',
  blowu: '',
  broke: '',
  cobbl: '',
  hocus: '',
  ignit: '',
  infor: '',
  knive: '',
  nowhe: '',
  opens: '',
  plove: '',
  pocus: '',
  sesam: '',
  shaza: '',
  slabr: '',
  spelu: '',
  vendi: '',
  dwarv: '',
  null: '',
};

/**
 * Words that give away a puzzle. They pass to the engine when typed, but are never suggested or
 * completed until the reader has used them once. Stems, as the original compares them.
 */
const SECRET_STEMS: ReadonlySet<string> = new Set([
  'xyzzy',
  'plugh',
  'plove',
  'fee',
  'fie',
  'foe',
  'foo',
  'fum',
  'y2',
  'sesam',
  'opens',
  'abra',
  'abrac',
  'shaza',
  'hocus',
  'pocus',
]);

export function fullSpelling(stem: string): string {
  return FULL_SPELLINGS[stem] ?? stem;
}

export function isSecretWord(word: string): boolean {
  return SECRET_STEMS.has(stemOf(word));
}

/** True when a secret word may be shown, because the reader has typed it before. */
export function isRevealed(word: string, usedMagicWords: ReadonlySet<string>): boolean {
  if (!isSecretWord(word)) return true;
  const stem = stemOf(word);
  for (const used of usedMagicWords) if (stemOf(used) === stem) return true;
  return false;
}

/** Original codes for a typed word. A trailing plural "s" is forgiven when the exact word is unknown. */
export function codesFor(word: string): readonly number[] {
  const lowered = word.toLowerCase();
  const exact = codesByStem.get(stemOf(lowered));
  if (exact) return exact;
  if (lowered.length > 2 && lowered.endsWith('s'))
    return codesByStem.get(stemOf(lowered.slice(0, -1))) ?? [];
  return [];
}

export function hasKind(word: string, kind: number): boolean {
  return codesFor(word).some((code) => kindOf(code) === kind);
}

export function objectNumberOf(word: string): number | undefined {
  const code = codesFor(word).find((candidate) => kindOf(candidate) === KIND_OBJECT);
  return code === undefined ? undefined : idOf(code);
}

/** The word to hand the engine for an object number: the first one the original lists for it. */
export function objectWordFor(objectNumber: number): string | undefined {
  const stem = firstWordByCode.get(KIND_OBJECT * 1000 + objectNumber);
  return stem === undefined ? undefined : fullSpelling(stem) || stem;
}

/** Every original word worth offering back to a reader, spelled in full, secrets removed. */
export function suggestableVocabulary(): readonly string[] {
  const spellings = new Set<string>();
  for (const stem of codesByStem.keys()) {
    if (isSecretWord(stem)) continue;
    const spelling = fullSpelling(stem);
    if (spelling.length >= 3 && /^[a-z]+$/.test(spelling)) spellings.add(spelling);
  }
  return [...spellings];
}
