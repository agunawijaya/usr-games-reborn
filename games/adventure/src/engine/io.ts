/**
 * Reading what the player types. Ports io.c getin(), yes() and yesm().
 *
 * The C program reads from stdin and blocks. Here every blocking read is a `yield`: the routine
 * stops, the caller gets a prompt kind, and the next line typed resumes it.
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import { MAXSTR } from './constants.ts';
import type { Awaiting, World } from './world.ts';

/** A piece of the game that may stop to wait for the player: yields what it waits for, gets a line. */
export type Routine<T> = Generator<Awaiting, T, string>;

/** hdr.h weq(): two words are equal when their first five letters are. */
export function weq(a: string, b: string): boolean {
  return a.slice(0, 5) === b.slice(0, 5);
}

/**
 * Ports io.c getin(): keeps up to two words from a line, folded to lower case. A third word is
 * dropped, and a word of twenty letters or more is refused with "Give me a break!!".
 */
export function getin(world: World, line: string): void {
  const words: [string, string] = ['', ''];
  let which = 0;
  let current = '';
  for (const ch of `${line}\n`) {
    if (ch === '\n') {
      words[which] = current;
      break;
    }
    if (ch === ' ') {
      if (current === '') continue;
      words[which] = current;
      current = '';
      if (which === 1) break;
      which = 1;
      continue;
    }
    const folded = ch >= 'A' && ch <= 'Z' ? ch.toLowerCase() : ch;
    if (current.length + 1 >= MAXSTR) {
      world.print('Give me a break!!\n');
      world.wd1 = '';
      world.wd2 = '';
      return;
    }
    current += folded;
  }
  world.wd1 = words[0];
  world.wd2 = words[1];
}

/**
 * Ports io.c yes() and yesm(): asks a question and insists on an answer starting with y or n.
 * `ask` says it (rspeak or mspeak); the same speaker is used for the reply.
 */
function* confirm(
  world: World,
  speak: (message: number) => void,
  x: number,
  y: number,
  z: number,
): Routine<boolean> {
  world.atCommandPrompt = false;
  for (;;) {
    speak(x);
    const answer: string = yield 'yes-no';
    const first = answer.charAt(0);
    if (first === '') {
      // getchar() read the newline itself, so FLUSHLINE then swallows the whole next line.
      yield 'yes-no';
    }
    if (first === 'y' || first === 'n') {
      const result = first === 'y';
      speak(result ? y : z);
      return result;
    }
    world.print('Please answer the question.\n');
  }
}

export function* yes(world: World, x: number, y: number, z: number): Routine<boolean> {
  return yield* confirm(world, (m) => world.rspeak(m), x, y, z);
}
