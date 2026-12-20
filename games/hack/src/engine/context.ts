import type { Dice } from './dice';
import type { Floor, GameEvent, GameState } from './types';

/**
 * The working copy one `act` call mutates. The caller's state is never touched: `beginAction`
 * copies what the action can change (the hero, the current floor, the small lookup tables) and
 * shares the rest, so a call stays cheap even with a dozen floors in the save.
 */
export interface Ctx {
  state: GameState;
  dice: Dice;
  events: GameEvent[];
  /** Depths whose floor this call has already copied and may change freely. */
  ownedDepths: Set<number>;
  /** True while the hero is paralysed, asleep or fainted: monsters hit more easily (`multi < 0`). */
  helpless: boolean;
  /** Set while a faint is being played out, so hunger does not trigger a second one (`FAINTED`). */
  fainted: boolean;
  /** Turns the hero must still sit out (eating, paralysis, fainting) before acting again. */
  pendingFreeze: number;
  /** Monsters that have already acted in the current round (`mlstmv`). */
  actedThisRound: Set<number>;
}

/** The original's `nomul(-n)`: the world goes on for n more turns without the hero. */
export function freezeHero(ctx: Ctx, turns: number): void {
  if (turns > 0) ctx.pendingFreeze += turns;
}

/** The original ignores a new paralysis while one is running (`nomul` returns when `multi < 0`). */
export function canBeFrozen(ctx: Ctx): boolean {
  return !ctx.helpless && ctx.pendingFreeze === 0;
}

export function emit(ctx: Ctx, event: GameEvent): void {
  ctx.events.push(event);
}

export function currentFloor(ctx: Ctx): Floor {
  return ctx.state.floors[ctx.state.depth]!;
}

export function cloneFloor(floor: Floor): Floor {
  return {
    ...floor,
    tiles: floor.tiles.slice(),
    closedDoors: floor.closedDoors.slice(),
    remembered: floor.remembered.slice(),
    monsters: structuredClone(floor.monsters),
    items: structuredClone(floor.items),
    // Rooms change when a zoo wakes or a shop loses its keeper, so each copy gets its own.
    rooms: floor.rooms.map((room) => ({ ...room })),
    traps: floor.traps.map((t) => ({ ...t })),
    ...(floor.guardLeft ? { guardLeft: structuredClone(floor.guardLeft) } : {}),
    ...(floor.engravings ? { engravings: floor.engravings.map((e) => ({ ...e })) } : {}),
  };
}

/** A floor this call may change; the first request for a depth copies it. */
export function writableFloor(ctx: Ctx, depth: number): Floor {
  if (!ctx.ownedDepths.has(depth)) {
    ctx.state.floors[depth] = cloneFloor(ctx.state.floors[depth]!);
    ctx.ownedDepths.add(depth);
  }
  return ctx.state.floors[depth]!;
}

export function heroIsAlive(ctx: Ctx): boolean {
  return ctx.state.status === 'playing';
}
