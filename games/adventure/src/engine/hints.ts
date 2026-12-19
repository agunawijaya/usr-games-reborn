/**
 * Hints. Ports subr.c checkhints() (labels 2600 to 2602 of the Fortran).
 *
 * The original counts how many turns the player has spent at the places a hint concerns, and
 * when the count passes the hint's threshold and the player looks stuck, it offers the hint for
 * points. The storybook edition keeps the same stuck test but only announces the hint.
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import { hints } from '../data/index.ts';
import { BIRD, EMRALD, GRATE, KEYS, PYRAM, ROD, SNAKE } from './constants.ts';
import { yes } from './io.ts';
import type { Routine } from './io.ts';
import type { World } from './world.ts';

/** Does the player look stuck in the way hint `hint` is about? The `switch (hint)` of checkhints(). */
function playerLooksStuck(w: World, hint: number): boolean {
  switch (hint) {
    case 4:
      return w.prop[GRATE] === 0 && !w.here(KEYS);
    case 5:
      return w.here(BIRD) && w.toting(ROD) && w.obj === BIRD;
    case 6:
      return w.here(SNAKE) && !w.here(BIRD);
    case 7:
      return (
        w.atloc[w.loc] === 0 && w.atloc[w.oldloc] === 0 && w.atloc[w.oldlc2] === 0 && w.holdng > 1
      );
    case 8:
      return w.prop[EMRALD] !== -1 && w.prop[PYRAM] === -1;
    case 9:
      return true;
    default:
      throw new Error('fatal bug 27: unknown hint');
  }
}

/** Ports subr.c checkhints(): offers or announces hints the player has been stuck long enough for. */
export function* checkhints(w: World): Routine<void> {
  for (let hint = 4; hint <= w.hntmax; hint++) {
    const info = hints[hint];
    if (info === undefined || w.hinted[hint]) continue;
    if (!w.bitset(w.loc, hint)) w.hintlc[hint] = -1;
    w.hintlc[hint] = (w.hintlc[hint] ?? 0) + 1;
    if ((w.hintlc[hint] ?? 0) < info.turnsBeforeOffer) continue;
    // Hint 5 (the bird and the rod) leaves its counter running when the test fails; the rest reset it.
    if (!playerLooksStuck(w, hint)) {
      if (hint !== 5) w.hintlc[hint] = 0;
      continue;
    }
    w.hintlc[hint] = 0;
    if (w.rules.hints === 'announce-free') {
      w.hinted[hint] = true;
      w.emit({ type: 'hint-available', hint, text: w.messageText(info.hintMessage) });
      continue;
    }
    w.emit({ type: 'hint-offered', hint });
    if (!(yield* yes(w, info.questionMessage, 0, 54))) continue;
    w.print(`I am prepared to give you a hint, but it will cost you ${info.pointCost} points.\n`);
    w.hinted[hint] = yield* yes(w, 175, info.hintMessage, 54);
    w.hintlc[hint] = 0;
  }
}
