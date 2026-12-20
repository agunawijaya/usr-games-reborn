import { extrasOf, OIL_FLASK_KEY } from '../engine/extras';
import { visibleTiles } from '../engine/fov';
import { armourSlotOf } from '../engine/items';
import { isLevitating } from '../engine/properties';
import { canAscend, canDescend } from '../engine/stairs';
import { isRemains, MELEE_WEAPON_TYPES, objectData } from '../engine/tables';
import type { Action, GameState, Item } from '../engine/types';
import { boulderAt, dist2, indexOf, itemsAt } from '../engine/world';
import {
  chebyshev,
  findNearestFrontier,
  findSearchSpot,
  routeTo,
  visibleHostiles,
} from './navigation';
import type { Bot } from './types';

const MAX_SEARCHES_PER_SPOT = 10;
const BLOCK_DURATION_TURNS = 30;
const BOULDER_BLOCK_TURNS = 1_000;

/**
 * Reckless policy: charges and fights every visible monster, never rests, never flees, picks up
 * what is underfoot, equips weapons/armour it finds, eats/refills only when desperate, and takes
 * the down stairs as soon as they are seen.
 */
export function createRecklessBot(): Bot {
  const searchCounts = new Map<string, number>();
  const blockedUntil = new Map<number, Map<number, number>>();
  const triedItems = new Set<number>();
  const failedEquip = new Set<number>();
  let lastPosKey = '';
  let stuckTurns = 0;
  let lastStepTarget: number | null = null;
  let lastEquipItem: number | null = null;
  let searchPass = 1;

  const markBlocked = (
    depth: number,
    cell: number,
    turn: number,
    duration = BLOCK_DURATION_TURNS,
  ): void => {
    let map = blockedUntil.get(depth);
    if (!map) {
      map = new Map<number, number>();
      blockedUntil.set(depth, map);
    }
    map.set(cell, turn + duration);
  };

  const getBlocked = (depth: number, turn: number): Set<number> => {
    const result = new Set<number>();
    const map = blockedUntil.get(depth);
    if (!map) return result;
    for (const [cell, until] of map) {
      if (until > turn) result.add(cell);
      else map.delete(cell);
    }
    return result;
  };

  function decide(state: GameState): Action | null {
    if (state.status !== 'playing') return null;

    const { hero } = state;
    const floor = state.floors[state.depth]!;
    const extras = extrasOf(state);
    const posKey = `${state.depth}:${hero.x},${hero.y}`;
    if (posKey === lastPosKey) {
      stuckTurns += 1;
      if (stuckTurns >= 2 && lastStepTarget !== null) {
        markBlocked(state.depth, lastStepTarget, state.turn);
      }
    } else {
      stuckTurns = 0;
      lastPosKey = posKey;
      lastStepTarget = null;
    }

    if (extras.places.guardQuestionOpen) {
      return { type: 'answerGuard', name: hero.name || 'Brawler' };
    }
    if (extras.swallowedBy) return { type: 'move', dx: 1, dy: 0 };

    const blocked = getBlocked(state.depth, state.turn);
    const vis = visibleTiles(state);
    const hostiles = visibleHostiles(state, vis).sort(
      (a, b) => dist2(hero.x, hero.y, a.x, a.y) - dist2(hero.x, hero.y, b.x, b.y),
    );

    // 1. Charge and fight any visible hostile monster immediately.
    if (hostiles.length > 0) {
      const target = hostiles[0]!;
      if (chebyshev(hero, target) === 1) {
        return { type: 'move', dx: target.x - hero.x, dy: target.y - hero.y };
      }
      const chase = routeTo(state, target, { avoidTraps: false, blocked });
      if (chase.length > 0) {
        lastStepTarget = indexOf(chase[0]!.x, chase[0]!.y);
        return { type: 'move', dx: chase[0]!.x - hero.x, dy: chase[0]!.y - hero.y };
      }
    }

    // 2. Eat only when weak, refill only when flickering.
    if (hero.nutrition < 60) {
      const food = hero.inventory.find(
        (i) => objectData(i.type)?.objectClass === 'food' && !isRemains(i.type),
      );
      if (food) return { type: 'eat', item: food.id };
    }
    if (hero.oil < 80) {
      const flask = hero.inventory.find((i) => i.type === OIL_FLASK_KEY);
      if (flask) return { type: 'refill', item: flask.id };
    }

    // 3. Descend immediately if on down stairs (or climb out if carrying Amulet).
    const levitating = isLevitating(state);
    if (state.carriesAmulet) {
      if (canAscend(state) && !levitating) return { type: 'ascend' };
      if (floor.up) {
        const toUp = routeTo(state, floor.up, { avoidTraps: false, blocked });
        if (toUp.length > 0) {
          lastStepTarget = indexOf(toUp[0]!.x, toUp[0]!.y);
          return { type: 'move', dx: toUp[0]!.x - hero.x, dy: toUp[0]!.y - hero.y };
        }
      }
    } else if (canDescend(state) && !levitating) {
      return { type: 'descend' };
    }

    // 4. Pick up items underfoot (except boulders) and equip obvious weapons/armour.
    const underfoot = levitating
      ? []
      : itemsAt(floor, hero).filter((e) => e.item.type !== 'boulder' && !triedItems.has(e.item.id));
    if (underfoot.length > 0) {
      for (const e of underfoot) triedItems.add(e.item.id);
      return { type: 'pickUp' };
    }

    const equip = quickEquip(state, failedEquip);
    if (equip) {
      lastEquipItem = equip.item;
      return equip;
    }

    // 5. Head straight for down stairs (or the Amulet on floor 12) as soon as seen.
    const remembered = new Set(floor.remembered);
    if (state.depth === state.floorCount && !state.carriesAmulet) {
      const amulet = floor.items.find(
        (e) => e.item.type === 'amulet:amulet of Yendor' && remembered.has(indexOf(e.x, e.y)),
      );
      if (amulet) {
        const toAmulet = routeTo(state, amulet, { avoidTraps: false, blocked });
        if (toAmulet.length > 0) {
          lastStepTarget = indexOf(toAmulet[0]!.x, toAmulet[0]!.y);
          return { type: 'move', dx: toAmulet[0]!.x - hero.x, dy: toAmulet[0]!.y - hero.y };
        }
      }
    } else if (floor.down && remembered.has(indexOf(floor.down.x, floor.down.y))) {
      const toDown = routeTo(state, floor.down, { avoidTraps: false, blocked });
      if (toDown.length > 0) {
        lastStepTarget = indexOf(toDown[0]!.x, toDown[0]!.y);
        return { type: 'move', dx: toDown[0]!.x - hero.x, dy: toDown[0]!.y - hero.y };
      }
    }

    // 6. Explore frontier without avoiding traps.
    if (stuckTurns < 4) {
      const frontier = findNearestFrontier(state, blocked, false);
      if (frontier.length > 0) {
        lastStepTarget = indexOf(frontier[0]!.x, frontier[0]!.y);
        return { type: 'move', dx: frontier[0]!.x - hero.x, dy: frontier[0]!.y - hero.y };
      }
    }

    // 7. Search dead ends when blocked by hidden doors.
    const spot = findSearchSpot(
      state,
      searchCounts,
      MAX_SEARCHES_PER_SPOT * searchPass,
      blocked,
      false,
    );
    if (spot) {
      if (spot.path.length > 0) {
        lastStepTarget = indexOf(spot.path[0]!.x, spot.path[0]!.y);
        return { type: 'move', dx: spot.path[0]!.x - hero.x, dy: spot.path[0]!.y - hero.y };
      }
      const k = `${state.depth}:${hero.x},${hero.y}`;
      searchCounts.set(k, (searchCounts.get(k) ?? 0) + 1);
      return { type: 'search' };
    }
    if (searchPass < 4) {
      searchPass += 1;
      return { type: 'search' };
    }

    return { type: 'search' };
  }

  return {
    policy: 'reckless',
    decide,
    observe(nextState, events) {
      const floor = nextState.floors[nextState.depth]!;
      for (const e of events) {
        if (e.type === 'bumped') {
          const isBoulder = boulderAt(floor, e.at.x, e.at.y) !== undefined;
          markBlocked(
            nextState.depth,
            indexOf(e.at.x, e.at.y),
            nextState.turn,
            isBoulder ? BOULDER_BLOCK_TURNS : BLOCK_DURATION_TURNS,
          );
        } else if (e.type === 'changedFloor') {
          searchPass = 1;
        } else if (e.type === 'nothingHappens' && lastEquipItem !== null) {
          failedEquip.add(lastEquipItem);
        }
      }
      lastEquipItem = null;
    },
  };
}

function quickEquip(
  state: GameState,
  failed: ReadonlySet<number>,
): { type: 'wield' | 'wear'; item: number } | null {
  const { hero } = state;
  const wielded =
    hero.wielded === null ? undefined : hero.inventory.find((i) => i.id === hero.wielded);
  if (!wielded || !MELEE_WEAPON_TYPES.has(wielded.type)) {
    const melee = hero.inventory.find((i) => !failed.has(i.id) && MELEE_WEAPON_TYPES.has(i.type));
    if (melee && !wielded?.cursed) return { type: 'wield', item: melee.id };
  }
  const hasSlot = (slot: string): boolean =>
    hero.inventory.some((i) => hero.worn.includes(i.id) && armourSlotOf(i.type) === slot);
  const wearable: Item | undefined = hero.inventory.find((i) => {
    if (failed.has(i.id)) return false;
    const slot = armourSlotOf(i.type);
    if (!slot || hero.worn.includes(i.id) || hasSlot(slot)) return false;
    if (slot === 'shield' && wielded?.type === 'weapon:two handed sword') return false;
    return true;
  });
  if (wearable) return { type: 'wear', item: wearable.id };
  return null;
}
