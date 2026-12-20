import { isLevitating } from './properties';
import { applyTool } from './apply';
import { engrave, reportEngravingHere, wipeHeroEngraving } from './engrave';
import { putOnRing, removeRing } from './rings';
import { scoreOf } from './score';
import { ceilingPiercerAt } from './world';
import { dropCeilingPiercer, heroIsSwallowed, swallower } from './specials';
import { zapWand } from './wands';
import { weightOverCapacity } from './abilities';
import { heroAttacks } from './combat';
import type { Ctx } from './context';
import { cloneFloor, currentFloor, emit } from './context';
import { diceFromState } from './dice';
import { extrasOf, freshExtras, type StateWithExtras } from './extras';
import { eatFood } from './food';
import { digest } from './hunger';
import {
  autoCollectGold,
  dropGold,
  dropItem,
  pickUpHere,
  refillLantern,
  reportItemsHere,
  takeOffItem,
  throwItem,
  wearItem,
  wieldItem,
} from './items';
import { refreshMemory } from './memory-map';
import { slipAway } from './monsters';
import { quaffPotion } from './potions';
import { readScroll } from './scrolls';
import { searchAround } from './search';
import { springTrapUnderHero, struggleInTrap, trapAt } from './places/traps';
import { payKeeperAction, updateRoomPresence } from './places/shops';
import { answerGuard } from './places/vault';
import { canAscend, canDescend, changeFloor } from './stairs';
import { finishAction } from './time';
import { objectData } from './tables';
import type { Action, GameEvent, GameState, Item, Monster, Point } from './types';
import {
  DIRECTIONS,
  boulderAt,
  diagonalDoorBlocked,
  dist2,
  indexOf,
  inBounds,
  isClosedDoor,
  itemsAt,
  monsterAt,
  passable,
  tileAt,
} from './world';

/** Copies what an action may change and shares the rest, so the caller's state is never touched. */
function beginAction(state: GameState): Ctx {
  const previous = state as StateWithExtras;
  const next: GameState & { extras: ReturnType<typeof freshExtras> } = {
    ...state,
    rng: [...state.rng],
    hero: structuredClone(state.hero),
    discoveries: { ...state.discoveries },
    floors: { ...state.floors },
    extras: structuredClone(previous.extras ?? freshExtras(null)),
  };
  next.floors[next.depth] = cloneFloor(state.floors[state.depth]!);
  return {
    state: next,
    dice: diceFromState(next.rng),
    events: [],
    ownedDepths: new Set([next.depth]),
    helpless: false,
    fainted: false,
    pendingFreeze: 0,
    actedThisRound: new Set(),
  };
}

/**
 * Applies one player action and returns the new state and what happened. Pure and deterministic:
 * the same state and action always give the same result, and the input is never changed.
 */
export function act(state: GameState, action: Action): { state: GameState; events: GameEvent[] } {
  if (state.status !== 'playing') return { state, events: [] };
  const ctx = beginAction(state);
  const guardIsWaiting = extrasOf(ctx.state).places.guardQuestionOpen;
  if (guardIsWaiting && action.type !== 'answerGuard') {
    emit(ctx, { type: 'nothingHappens', why: 'answerTheGuard' });
    return { state: ctx.state, events: ctx.events };
  }
  const tookTime = perform(ctx, action);
  updateRoomPresence(ctx);
  if (tookTime) finishAction(ctx);
  refreshMemory(ctx);
  ctx.state.rng = ctx.dice.state();
  return { state: ctx.state, events: ctx.events };
}

function perform(ctx: Ctx, action: Action): boolean {
  switch (action.type) {
    case 'move':
      return moveHero(ctx, action.dx, action.dy, action.attack === true);
    case 'pay':
      return payKeeperAction(ctx);
    case 'dropGold':
      return dropGold(ctx, action.amount);
    case 'answerGuard':
      return answerGuard(ctx, action.name);
    case 'wait':
      return true;
    case 'search':
      searchAround(ctx);
      return true;
    case 'pickUp':
      return pickUpHere(ctx);
    case 'drop':
      return dropItem(ctx, action.item);
    case 'descend':
      return takeStairs(ctx, 'down');
    case 'ascend':
      return takeStairs(ctx, 'up');
    case 'quaff':
      return useHeld(ctx, action.item, 'potion', quaffPotion);
    case 'read':
      return readHeld(ctx, action.item);
    case 'eat':
      return eatHeld(ctx, action.item);
    case 'wield':
      return wieldItem(ctx, action.item);
    case 'wear':
      return wearItem(ctx, action.item);
    case 'takeOff':
      return takeOffItem(ctx, action.item);
    case 'refill':
      return refillLantern(ctx, action.item);
    case 'throw':
      return throwItem(ctx, action.item, action.dx, action.dy);
    case 'zap':
      return zapWand(ctx, action.item, action.dx ?? 0, action.dy ?? 0, action.dz ?? 0, action.wish);
    case 'putOn':
      return putOnRing(ctx, action.item, action.hand);
    case 'remove':
      return removeRing(ctx, action.item);
    case 'apply':
      return applyTool(ctx, action.item, {
        dx: action.dx ?? 0,
        dy: action.dy ?? 0,
        dz: action.dz ?? 0,
        iceBox: action.iceBox,
      });
    case 'engrave':
      return engrave(ctx, action.item, action.text);
    case 'chooseTeleport':
      extrasOf(ctx.state).teleportChoice = { x: action.x, y: action.y };
      return false;
    case 'label':
      ctx.state.discoveries[action.objectType] = {
        known: ctx.state.discoveries[action.objectType]?.known ?? false,
        label: action.text,
      };
      return false;
  }
}

function useHeld(
  ctx: Ctx,
  id: number,
  objectClass: string,
  use: (ctx: Ctx, item: Item) => void,
): boolean {
  const item = ctx.state.hero.inventory.find((i) => i.id === id);
  if (!item || objectData(item.type)?.objectClass !== objectClass) {
    emit(ctx, { type: 'nothingHappens', why: item ? 'wrongKind' : 'noSuchItem' });
    return false;
  }
  use(ctx, item);
  return true;
}

function readHeld(ctx: Ctx, id: number): boolean {
  const item = ctx.state.hero.inventory.find((i) => i.id === id);
  if (!item || objectData(item.type)?.objectClass !== 'scroll') {
    emit(ctx, { type: 'nothingHappens', why: item ? 'wrongKind' : 'noSuchItem' });
    return false;
  }
  return readScroll(ctx, item);
}

/** Food from the bag, or failing that from the pile under the hero. */
function eatHeld(ctx: Ctx, id: number): boolean {
  const held = ctx.state.hero.inventory.find((i) => i.id === id);
  const lying = held
    ? null
    : (itemsAt(currentFloor(ctx), ctx.state.hero).find((e) => e.item.id === id) ?? null);
  const item = held ?? lying?.item;
  if (!item || objectData(item.type)?.objectClass !== 'food') {
    emit(ctx, { type: 'nothingHappens', why: item ? 'wrongKind' : 'noSuchItem' });
    return false;
  }
  eatFood(ctx, item, lying);
  return true;
}

function takeStairs(ctx: Ctx, direction: 'down' | 'up'): boolean {
  const { state } = ctx;
  const refuse = (why: string): boolean => {
    emit(ctx, { type: 'nothingHappens', why });
    return false;
  };
  const onStairs = direction === 'down' ? canDescend(state) : canAscend(state);
  if (!onStairs) return refuse('noStairs');
  const extras = extrasOf(state);
  if (extras.heldBy || heroIsSwallowed(ctx)) {
    emit(ctx, { type: 'nothingHappens', why: 'held' });
    return true;
  }
  if (isLevitating(state)) return refuse('levitating');
  if (direction === 'down') {
    changeFloor(ctx, 'down');
    return true;
  }
  if (weightOverCapacity(state.hero, false) + 5 > 0) {
    emit(ctx, { type: 'nothingHappens', why: 'tooHeavyToClimb' });
    return true;
  }
  if (state.depth === 1) {
    // `done("escaped")` (hack.do.c:200): the way out is always open; only the score differs.
    state.status = 'escaped';
    emit(ctx, { type: 'escaped', withAmulet: state.carriesAmulet, score: scoreOf(state) });
    return false;
  }
  changeFloor(ctx, 'up');
  return true;
}

/** `confdir`: a confused hero stumbles in a random direction (hack.c:152). */
function stumbleDirection(ctx: Ctx): [number, number] {
  const floor = currentFloor(ctx);
  const { hero } = ctx.state;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const [dx, dy] = DIRECTIONS[ctx.dice.rn2(DIRECTIONS.length)]!;
    const tile = tileAt(floor, hero.x + dx, hero.y + dy);
    if (inBounds(hero.x + dx, hero.y + dy) && tile !== 'rock' && tile !== 'wall') return [dx, dy];
  }
  return [0, 0];
}

/** `domove` (hack.c:143). Returns whether the move used up a turn. */
function moveHero(ctx: Ctx, wantedDx: number, wantedDy: number, attackPeaceful: boolean): boolean {
  const { hero } = ctx.state;
  const floor = currentFloor(ctx);
  wipeHeroEngraving(ctx, ctx.dice.rnd(5));
  if (weightOverCapacity(hero, isLevitating(ctx.state)) > 0) {
    emit(ctx, { type: 'nothingHappens', why: 'overloaded' });
    return true;
  }
  const inside = swallower(ctx);
  if (inside) {
    digest(ctx);
    heroAttacks(ctx, inside, (m) => slipAway(ctx, m));
    return true;
  }
  let [dx, dy] = [Math.sign(wantedDx), Math.sign(wantedDy)];
  if (hero.confused > 0) [dx, dy] = stumbleDirection(ctx);
  if (dx === 0 && dy === 0) return false;

  const target: Point = { x: hero.x + dx, y: hero.y + dy };
  if (!inBounds(target.x, target.y)) {
    emit(ctx, { type: 'bumped', at: target, what: 'rock' });
    return false;
  }
  if (isHeldAgainstMove(ctx, target)) return true;

  const occupant = monsterAt(floor, target.x, target.y);
  if (occupant) {
    const outcome = meetOccupant(ctx, occupant, target, attackPeaceful);
    if (outcome !== 'attack') return outcome === 'turn';
    digest(ctx);
    if (heroAttacks(ctx, occupant, (m) => slipAway(ctx, m), target)) return true;
    if (monsterAt(floor, target.x, target.y)) return true;
  }

  if (struggleInTrap(ctx, dx, dy)) return true;

  const tile = tileAt(floor, target.x, target.y);
  const floatsOverWater = tile === 'pool' && isLevitating(ctx.state);
  if (!passable(floor, target.x, target.y) && !floatsOverWater) {
    emit(ctx, {
      type: 'bumped',
      at: target,
      what: tile === 'pool' ? 'water' : tile === 'wall' || tile === 'hiddenDoor' ? 'wall' : 'rock',
    });
    return false;
  }
  if (diagonalDoorBlocked(floor, hero.x, hero.y, target.x, target.y)) {
    emit(ctx, { type: 'bumped', at: target, what: 'diagonalDoor' });
    return false;
  }
  if (isClosedDoor(floor, target.x, target.y)) {
    floor.closedDoors = floor.closedDoors.filter((i) => i !== indexOf(target.x, target.y));
    emit(ctx, { type: 'doorOpened', at: target });
    return true;
  }
  const boulder = boulderAt(floor, target.x, target.y);
  if (boulder && !pushBoulder(ctx, boulder.item, target, dx, dy)) {
    emit(ctx, { type: 'bumped', at: target, what: 'rock' });
    return false;
  }
  stepHero(ctx, target);
  return true;
}

/**
 * A hero held by a creature cannot step away from it (hack.c:182); if it has let go or been
 * thrown clear, the hold ends. Returns true when the step is refused (the try costs a turn).
 */
function isHeldAgainstMove(ctx: Ctx, target: Point): boolean {
  const extras = extrasOf(ctx.state);
  const holding = extras.heldBy
    ? currentFloor(ctx).monsters.find((m) => m.id === extras.heldBy)
    : undefined;
  if (!holding) {
    extras.heldBy = null;
    return false;
  }
  if (holding.x === target.x && holding.y === target.y) return false;
  if (dist2(holding.x, holding.y, ctx.state.hero.x, ctx.state.hero.y) > 2) {
    extras.heldBy = null;
    return false;
  }
  emit(ctx, { type: 'nothingHappens', why: 'held' });
  return true;
}

/** Pushing a boulder: it needs open ground behind it, with no monster, boulder or diagonal door. */
function pushBoulder(ctx: Ctx, boulder: Item, at: Point, dx: number, dy: number): boolean {
  const floor = currentFloor(ctx);
  const beyond = { x: at.x + dx, y: at.y + dy };
  if (!inBounds(beyond.x, beyond.y) || !passable(floor, beyond.x, beyond.y)) return false;
  if (
    isClosedDoor(floor, beyond.x, beyond.y) ||
    diagonalDoorBlocked(floor, at.x, at.y, beyond.x, beyond.y)
  )
    return false;
  if (monsterAt(floor, beyond.x, beyond.y) || boulderAt(floor, beyond.x, beyond.y)) return false;
  const entry = floor.items.find((e) => e.item === boulder)!;
  const trap = trapAt(floor, beyond.x, beyond.y);
  if (trap?.kind === 'pit' || trap?.kind === 'teleporter') {
    floor.items = floor.items.filter((e) => e !== entry);
    if (trap.kind === 'pit') floor.traps = floor.traps.filter((t) => t !== trap);
    emit(ctx, {
      type: 'boulderVanished',
      at: beyond,
      how: trap.kind === 'pit' ? 'filledPit' : 'teleported',
    });
    return true;
  }
  entry.x = beyond.x;
  entry.y = beyond.y;
  return true;
}

function stepHero(ctx: Ctx, to: Point): void {
  const { hero } = ctx.state;
  const from = { x: hero.x, y: hero.y };
  hero.x = to.x;
  hero.y = to.y;
  emit(ctx, { type: 'heroMoved', from, to: { x: to.x, y: to.y } });
  autoCollectGold(ctx);
  reportItemsHere(ctx);
  reportEngravingHere(ctx);
  const piercer = ceilingPiercerAt(currentFloor(ctx), to.x, to.y);
  if (piercer) dropCeilingPiercer(ctx, piercer);
  springTrapUnderHero(ctx);
}

/**
 * What stands on the square the hero moves into. A pet swaps places; a shopkeeper or guard is
 * left alone unless the hero means to strike; a mimic still pretending takes the turn to show
 * itself (hack.fight.c:363). Anything else is fought.
 */
function meetOccupant(
  ctx: Ctx,
  occupant: Monster,
  target: Point,
  attackPeaceful: boolean,
): 'attack' | 'turn' | 'free' {
  // Walking into a mimic is an attack on it: `heroAttacks` shows it up and sticks the hero to it.
  if (occupant.disguise) return 'attack';
  if (occupant.tame) return swapWithPet(ctx, occupant.id, target) ? 'turn' : 'free';
  if (!occupant.peaceful) return 'attack';
  if (occupant.shop || occupant.guard) {
    if (!attackPeaceful) {
      emit(ctx, { type: 'bumped', at: target, what: occupant.shop ? 'shopkeeper' : 'guard' });
      return 'free';
    }
    if (occupant.shop) emit(ctx, { type: 'shopkeeperAngry', keeper: occupant.id });
    return 'attack';
  }
  return swapWithPet(ctx, occupant.id, target) ? 'turn' : 'free';
}

/** The pet and the hero trade places (a convenience Deepwick adds; the original attacks instead). */
function swapWithPet(ctx: Ctx, monsterId: number, target: Point): boolean {
  const { hero } = ctx.state;
  const pet = currentFloor(ctx).monsters.find((m) => m.id === monsterId)!;
  pet.x = hero.x;
  pet.y = hero.y;
  emit(ctx, {
    type: 'monsterMoved',
    monster: pet.id,
    from: { x: target.x, y: target.y },
    to: { x: hero.x, y: hero.y },
  });
  stepHero(ctx, target);
  return true;
}
