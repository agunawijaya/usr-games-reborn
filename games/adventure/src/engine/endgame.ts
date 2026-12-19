/**
 * Scoring, death and the closing of the cave. Ports done.c (score, done, die) and subr.c
 * closing() and caveclose().
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import { classMessages, hints, objects } from '../data/index.ts';
import {
  AXE,
  BEAR,
  BIRD,
  BOTTLE,
  CAGE,
  CHAIN,
  CHASM,
  CHEST,
  DWARF,
  FIRST_TREASURE,
  FISSUR,
  GRATE,
  LAMP,
  MAGZIN,
  MAXTRS,
  MIRROR,
  OIL,
  OYSTER,
  PILLOW,
  PLANT,
  ROD,
  ROD2,
  SNAKE,
  TROLL,
  TROLL2,
  WATER,
} from './constants.ts';
import type { DeathCause } from './events.ts';
import { yes } from './io.ts';
import type { Routine } from './io.ts';
import { GameOver } from './world.ts';
import type { World } from './world.ts';

export interface Score {
  readonly score: number;
  readonly max: number;
}

/** Ports done.c score(): the points so far and the most that could be had. */
export function computeScore(world: World): Score {
  let score = 0;
  let max = 0;
  for (let i = FIRST_TREASURE; i <= MAXTRS; i++) {
    if (objects[i] === undefined) continue;
    let value = 12;
    if (i === CHEST) value = 14;
    if (i > CHEST) value = 16;
    const prop = world.prop[i] ?? 0;
    if (prop >= 0) score += 2;
    if (world.place[i] === 3 && prop === 0) score += value - 2;
    max += value;
  }
  score += world.maxdie * 10 - world.numdie * world.rules.pointsPerDeath;
  max += world.maxdie * 10;
  if (!(world.scorng || world.gaveup)) score += 4;
  max += 4;
  if (world.dflag !== 0) score += 25;
  max += 25;
  if (world.closng) score += 25;
  max += 25;
  if (world.closed) {
    if (world.bonus === 0) score += 10;
    if (world.bonus === 135) score += 25;
    if (world.bonus === 134) score += 30;
    if (world.bonus === 133) score += 45;
  }
  max += 45;
  if (world.place[MAGZIN] === 108) score += 1;
  max += 1;
  score += 2;
  max += 2;
  if (world.rules.chargeForHints) {
    for (let i = 1; i <= world.hntmax; i++) {
      if (world.hinted[i]) score -= hints[i]?.pointCost ?? 0;
    }
  }
  return { score, max };
}

/**
 * Ports done.c done(): prints the final score and rank, then ends the game. `entry` is as in the
 * C code: 1 is a demonstration game running out, 2 an ordinary end, 3 an end by the dwarves.
 */
export function done(world: World, entry: 1 | 2 | 3): never {
  if (entry === 1) world.mspeak(1);
  if (entry === 3) world.rspeak(136);
  const { score, max } = computeScore(world);
  world.print(`\n\n\nYou scored ${score} out of a possible ${max} using ${world.turns} turns.\n`);
  world.ended = true;
  const lastRank = classMessages.length;
  for (const rank of classMessages) {
    if (rank.scoreLimit < score) continue;
    world.speakText(rank.text);
    if (rank.rank === lastRank) {
      world.print('To achieve the next higher rating would be a neat trick!\n\n');
      world.print('Congratulations!!\n');
    } else {
      const needed = rank.scoreLimit + 1 - score;
      world.print(
        `To achieve the next higher rating, you need ${needed} more point${needed === 1 ? '' : 's'}.\n`,
      );
    }
    world.emit({ type: 'game-over', score, rank: rank.rank });
    throw new GameOver();
  }
  world.print('You just went off my scale!!!\n');
  world.emit({ type: 'game-over', score, rank: lastRank + 1 });
  throw new GameOver();
}

/** Ends the game because of something the player did in the closed cave (done(3) in main.c). */
export function doneByDwarves(world: World): never {
  world.emit({ type: 'died', cause: 'cave-closed' });
  return done(world, 3);
}

/**
 * Ports done.c die(): the player has died. `entry` 99 skips the pit message (the caller already
 * said what happened). Asks whether to reincarnate; the original allows maxdie deaths in all.
 */
export function* die(world: World, entry: 90 | 99, cause: DeathCause): Routine<void> {
  if (entry !== 99) {
    world.rspeak(23);
    world.oldlc2 = world.loc;
  }
  world.emit({ type: 'died', cause });
  if (world.closng) {
    world.rspeak(131);
    world.numdie++;
    done(world, 2);
  }
  // Past the last obituary the storybook repeats the second pair, whose wording suits any retry.
  const lastPair = Math.max(world.maxdie - 2, 0);
  const pair = world.rules.unlimitedReincarnation ? Math.min(world.numdie, lastPair) : world.numdie;
  world.yea = yield* yes(world, 81 + pair * 2, 82 + pair * 2, 54);
  world.numdie++;
  const outOfLives = !world.rules.unlimitedReincarnation && world.numdie === world.maxdie;
  if (outOfLives || !world.yea) done(world, 2);
  world.place[WATER] = 0;
  world.place[OIL] = 0;
  if (world.toting(LAMP)) world.prop[LAMP] = 0;
  for (let i = 100; i >= 1; i--) {
    if (!world.toting(i)) continue;
    world.k = i === LAMP ? 1 : world.oldlc2;
    world.drop(i, world.k);
  }
  world.loc = 3;
  world.oldloc = world.loc;
  world.announcedLoc = world.loc;
  world.emit({ type: 'reincarnated', location: world.loc });
}

/** Ports subr.c closing(): the last treasure is in; the cave begins to close (label 10000). */
export function closing(world: World): void {
  world.prop[GRATE] = 0;
  world.prop[FISSUR] = 0;
  for (let i = 1; i <= 6; i++) {
    world.dseen[i] = false;
    world.dloc[i] = 0;
  }
  world.move(TROLL, 0);
  world.move(TROLL + 100, 0);
  world.move(TROLL2, world.plac[TROLL] ?? 0);
  world.move(TROLL2 + 100, world.fixd[TROLL] ?? 0);
  world.juggle(CHASM);
  if (world.prop[BEAR] !== 3) world.dstroy(BEAR);
  world.prop[CHAIN] = 0;
  world.fixed[CHAIN] = 0;
  world.prop[AXE] = 0;
  world.fixed[AXE] = 0;
  world.rspeak(129);
  world.clock1 = -1;
  world.closng = true;
  world.emit({ type: 'closing' });
}

/** Ports subr.c caveclose(): everything is put into the repository and the player with it (11000). */
export function caveclose(world: World): void {
  world.prop[BOTTLE] = world.put(BOTTLE, 115, 1);
  world.prop[PLANT] = world.put(PLANT, 115, 0);
  world.prop[OYSTER] = world.put(OYSTER, 115, 0);
  world.prop[LAMP] = world.put(LAMP, 115, 0);
  world.prop[ROD] = world.put(ROD, 115, 0);
  world.prop[DWARF] = world.put(DWARF, 115, 0);
  world.loc = 115;
  world.oldloc = 115;
  world.newloc = 115;
  world.put(GRATE, 116, 0);
  world.prop[SNAKE] = world.put(SNAKE, 116, 1);
  world.prop[BIRD] = world.put(BIRD, 116, 1);
  world.prop[CAGE] = world.put(CAGE, 116, 0);
  world.prop[ROD2] = world.put(ROD2, 116, 0);
  world.prop[PILLOW] = world.put(PILLOW, 116, 0);
  world.prop[MIRROR] = world.put(MIRROR, 115, 0);
  world.fixed[MIRROR] = 116;
  for (let i = 1; i <= 100; i++) if (world.toting(i)) world.dstroy(i);
  world.rspeak(132);
  world.closed = true;
  world.emit({ type: 'closed' });
}
