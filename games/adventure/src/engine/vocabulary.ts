/**
 * Word lookup. Ports vocab.c vocab(), which stores words in a 512-slot open-addressing hash
 * table and compares only the first five letters of what the player types.
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import { vocabulary } from '../data/index.ts';

/** hdr.h HTSIZE */
const HASH_TABLE_SIZE = 512;
/** Only this many letters of a word are significant (hdr.h comment, vocab.c loop bound). */
export const SIGNIFICANT_LETTERS = 5;

interface Slot {
  readonly word: string;
  readonly code: number;
}

/** Word kinds, the thousands digit of a vocabulary code. */
export const WordKind = { Motion: 0, Object: 1, Action: 2, Message: 3 } as const;

function hashOf(word: string): number {
  let sum = 0;
  for (let i = 0; i < SIGNIFICANT_LETTERS && i < word.length; i++) sum += word.charCodeAt(i);
  return ((sum * 3719) & 0o77777) % HASH_TABLE_SIZE;
}

function buildTable(): readonly (Slot | undefined)[] {
  const slots: (Slot | undefined)[] = new Array<Slot | undefined>(HASH_TABLE_SIZE).fill(undefined);
  for (const entry of vocabulary) {
    let address = hashOf(entry.word);
    while (slots[address] !== undefined) address = (address + 1) % HASH_TABLE_SIZE;
    slots[address] = { word: entry.word, code: entry.code };
  }
  return slots;
}

const table = buildTable();

/**
 * vocab(word, -1, 0): a word typed by the player. Returns the vocabulary code (kind * 1000 + id)
 * or -1 when the word is unknown. A stored word matches when the typed word agrees with it letter
 * for letter and either ends there or has already run past five letters.
 */
export function lookupUserWord(word: string): number {
  for (let step = 0, address = hashOf(word); step < HASH_TABLE_SIZE; step++) {
    const slot = table[address];
    if (slot === undefined) return -1;
    if (matchesUserWord(slot.word, word)) return slot.code;
    address = (address + 1) % HASH_TABLE_SIZE;
  }
  return -1;
}

function matchesUserWord(stored: string, typed: string): boolean {
  for (let i = 0; i < stored.length; i++) if (typed[i] !== stored[i]) return false;
  return !(typed.length > stored.length && stored.length < SIGNIFICANT_LETTERS);
}

/**
 * vocab(word, kind, 0): a canned lookup of a word of a given kind. Returns the id (code % 1000).
 * The C program aborts when the word is missing; here that is an exception.
 */
export function lookupKnownWord(word: string, kind: number): number {
  for (let step = 0, address = hashOf(word); step < HASH_TABLE_SIZE; step++) {
    const slot = table[address];
    if (slot === undefined) throw new Error(`Unable to find ${word} in vocab`);
    if (startsWith(word, slot.word) && Math.floor(slot.code / 1000) === kind) {
      return slot.code % 1000;
    }
    address = (address + 1) % HASH_TABLE_SIZE;
  }
  throw new Error(`Hash table overflow looking for ${word}`);
}

function startsWith(typed: string, stored: string): boolean {
  for (let i = 0; i < stored.length; i++) if (typed[i] !== stored[i]) return false;
  return true;
}
