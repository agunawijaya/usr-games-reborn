import type { Ctx } from './context';
import { currentFloor, emit } from './context';
import { searchForTraps } from './places/traps';
import { heroIsSwallowed } from './specials';
import { tuningFor } from './tuning';
import { indexOf, inBounds, monsterAt } from './world';

/**
 * `dosearch` (hack.search.c:119): each hidden door or corridor square next to the hero shows
 * itself one search in seven. Any other neighbour may hold a mimic pretending to be something
 * (found at once, ending the search) or a hidden trap (found one search in eight). Squares are
 * tried left to right, top to bottom within each column pair as the original's loops do (x
 * outer, y inner).
 */
export function searchAround(ctx: Ctx, announceNothing = true): void {
  if (heroIsSwallowed(ctx)) {
    emit(ctx, { type: 'nothingHappens', why: 'swallowed' });
    return;
  }
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  const searchOneIn = tuningFor(ctx.state.mode).searchOneIn;
  let foundAny = false;
  for (let x = hero.x - 1; x <= hero.x + 1; x += 1) {
    for (let y = hero.y - 1; y <= hero.y + 1; y += 1) {
      if ((x === hero.x && y === hero.y) || !inBounds(x, y)) continue;
      const cell = indexOf(x, y);
      const tile = floor.tiles[cell];
      if (tile === 'hiddenDoor' || tile === 'hiddenCorridor') {
        if (ctx.dice.rn2(searchOneIn) !== 0) continue;
        floor.tiles[cell] = tile === 'hiddenDoor' ? 'door' : 'corridor';
        if (!floor.remembered.includes(cell)) floor.remembered.push(cell);
        emit(ctx, { type: 'found', what: tile, at: { x, y } });
        foundAny = true;
        continue;
      }
      const lurker = monsterAt(floor, x, y);
      if (lurker?.disguise) {
        delete lurker.disguise;
        emit(ctx, { type: 'disguiseRevealed', monster: lurker.id, how: 'found' });
        return;
      }
      const trapResult = searchForTraps(ctx, x, y);
      if (trapResult === 'piercer') return;
      if (trapResult === 'found') foundAny = true;
    }
  }
  if (!foundAny && announceNothing) emit(ctx, { type: 'searchedNothing' });
}
