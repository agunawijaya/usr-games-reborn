import { armourBonus, itemWeight, weightOverCapacity } from '../engine/abilities';
import { extrasOf, OIL_FLASK_KEY, OIL_PER_FLASK } from '../engine/extras';
import { OIL_FULL } from '../engine/oil';
import { visibleTiles } from '../engine/fov';
import { armourSlotOf, type ArmourSlot } from '../engine/items';
import { isLevitating, isRingWorn } from '../engine/properties';
import { unitPrice } from '../engine/places/shops';
import { canAscend, canDescend } from '../engine/stairs';
import {
  isRemains,
  MELEE_WEAPON_TYPES,
  monsterData,
  objectData,
  remainsLetter,
} from '../engine/tables';
import type { Action, Floor, GameState, Item, Monster, Point } from '../engine/types';
import { boulderAt, dist2, indexOf, itemsAt, monsterAt, roomIndexAt } from '../engine/world';
import {
  chebyshev,
  findNearestFrontier,
  findSearchSpot,
  routeTo,
  stepAwayFrom,
  straightLineDir,
  visibleHostiles,
} from './navigation';
import type { Bot } from './types';

const POISONOUS_REMAINS = 'ADKSVabhks';
const SICKENING_REMAINS = 'ELNOPQRUuxz';
const RISKY_REMAINS = 'cM@dByI';

const BAD_POTIONS: ReadonlySet<string> = new Set([
  'potion:sickness',
  'potion:blindness',
  'potion:paralysis',
  'potion:confusion',
  'potion:booze',
]);

const BAD_SCROLLS: ReadonlySet<string> = new Set([
  'scroll:fire',
  'scroll:amnesia',
  'scroll:destroy armor',
  'scroll:damage weapon',
  'scroll:create monster',
  'scroll:blank paper',
  'scroll:genocide',
  'scroll:punishment',
]);

const ATTACK_WANDS: ReadonlySet<string> = new Set([
  'wand:death',
  'wand:magic missile',
  'wand:fire',
  'wand:cold',
  'wand:lightning',
  'wand:sleep',
  'wand:striking',
]);

const MAX_SEARCHES_PER_SPOT = 12;
const BLOCK_DURATION_TURNS = 30;
const BOULDER_BLOCK_TURNS = 1_000;
const ARMOUR_SLOTS: readonly ArmourSlot[] = ['body', 'cloak', 'helmet', 'shield', 'gloves'];

function isKnown(state: GameState, type: string): boolean {
  return state.discoveries[type]?.known === true;
}

function isPackagedFood(item: Item): boolean {
  const data = objectData(item.type);
  if (data?.objectClass !== 'food') return false;
  if (isRemains(item.type)) return false;
  return item.type !== 'food:tripe ration';
}

function isSafeFreshRemains(item: Item, turn: number): boolean {
  if (!isRemains(item.type)) return false;
  if (turn - item.enchantment > 40) return false;
  const letter = remainsLetter(item.type);
  if (!letter) return false;
  if (
    POISONOUS_REMAINS.includes(letter) ||
    SICKENING_REMAINS.includes(letter) ||
    RISKY_REMAINS.includes(letter)
  ) {
    return false;
  }
  return true;
}

function meleeWeaponScore(item: Item): number {
  if (!MELEE_WEAPON_TYPES.has(item.type)) return 0;
  const data = objectData(item.type);
  if (!data) return 0;
  const avgDie = ((data.damageSmall ?? 2) + (data.damageLarge ?? 2)) / 4 + 0.5;
  let score = avgDie;
  if (item.type === 'weapon:two handed sword') score += 2.5;
  else if (item.type === 'weapon:flail') score += 1.0;
  else if (item.type === 'weapon:dagger') score += 0.8;
  else if (item.type === 'weapon:crysknife') score += 2.0;
  else if (item.type === 'weapon:spear') score += 0.4;
  if (item.known) score += item.enchantment * 1.4;
  if (item.cursed && item.known) score -= 10;
  return score;
}

function armourScore(item: Item): number {
  const slot = armourSlotOf(item.type);
  if (!slot) return -99;
  const base = 10 - (objectData(item.type)?.armourClass ?? 10);
  const ench = item.known ? item.enchantment : 0;
  return base + ench - (item.cursed && item.known ? 10 : 0);
}

function wornInSlot(state: GameState, slot: ArmourSlot): Item | undefined {
  const { hero } = state;
  return hero.inventory.find((i) => hero.worn.includes(i.id) && armourSlotOf(i.type) === slot);
}

function currentMeleeWeapon(state: GameState): Item | undefined {
  const { hero } = state;
  if (hero.wielded === null) return undefined;
  return hero.inventory.find((i) => i.id === hero.wielded);
}

function currentShopKeeper(state: GameState): Monster | undefined {
  const room = extrasOf(state).places.shopRoom;
  if (room < 0) return undefined;
  const floor = state.floors[state.depth]!;
  return floor.monsters.find((m) => m.shop?.roomIndex === room && m.shop.depth === state.depth);
}

function shopBillTotal(keeper: Monster | undefined): number {
  if (!keeper?.shop) return 0;
  return keeper.shop.bill.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

function wantsItem(state: GameState, item: Item): boolean {
  if (item.type === 'amulet:amulet of Yendor') return true;
  if (item.type === 'boulder' || item.type === 'gold piece') return false;
  if (item.type === OIL_FLASK_KEY) return true;

  const { hero } = state;
  const data = objectData(item.type);
  if (!data) return false;
  const spare = -weightOverCapacity(hero, false);
  const weight = itemWeight(item);

  if (data.objectClass === 'food') {
    if (isPackagedFood(item)) return weight <= spare || hero.nutrition < 400;
    if (isSafeFreshRemains(item, state.turn) && hero.nutrition < 200) return weight <= spare;
    return false;
  }

  if (weight > spare - 4) return false;

  if (data.objectClass === 'potion') {
    if (isKnown(state, item.type) && BAD_POTIONS.has(item.type)) return false;
    const potionCount = hero.inventory.filter((i) => i.type.startsWith('potion:')).length;
    return potionCount < 6;
  }
  if (data.objectClass === 'scroll') {
    if (isKnown(state, item.type) && BAD_SCROLLS.has(item.type)) return false;
    const scrollCount = hero.inventory.filter((i) => i.type.startsWith('scroll:')).length;
    return scrollCount < 6;
  }
  if (data.objectClass === 'wand') {
    const wandCount = hero.inventory.filter((i) => i.type.startsWith('wand:')).length;
    return wandCount < 3;
  }
  if (data.objectClass === 'weapon') {
    const score = meleeWeaponScore(item);
    if (score <= 0) {
      // Pick up darts/arrows only if light and we already use them.
      if (item.type === 'weapon:dart' && hero.role === 'tourist') return true;
      if (item.type === 'weapon:arrow' && hero.inventory.some((i) => i.type === 'weapon:bow'))
        return true;
      return false;
    }
    const cur = currentMeleeWeapon(state);
    const curScore = cur ? meleeWeaponScore(cur) : 0;
    if (item.type === 'weapon:two handed sword' && wornInSlot(state, 'shield')) return false;
    return score > curScore + 0.5;
  }
  if (data.objectClass === 'armour') {
    const slot = armourSlotOf(item.type);
    if (!slot) return false;
    if (slot === 'shield' && currentMeleeWeapon(state)?.type === 'weapon:two handed sword') {
      return false;
    }
    const existing = wornInSlot(state, slot);
    if (!existing) return armourScore(item) >= 1;
    if (existing.cursed) return false;
    return armourScore(item) >= armourScore(existing) + 2;
  }
  return false;
}

/**
 * Careful human policy: explores for stairs, equips upgrades, avoids known traps, rests out of
 * sight below half HP, flees toward up stairs when critical, uses potions as a last resort, reads
 * unknown scrolls when safe, manages oil and food, pays in shops, and retrieves the Amulet on
 * floor 12.
 */
export function createCautiousBot(): Bot {
  const searchCounts = new Map<string, number>();
  const blockedUntil = new Map<number, Map<number, number>>();
  const triedItems = new Set<number>();
  const triedScrolls = new Set<number>();
  const triedWands = new Set<number>();
  let resting = false;
  let lastPosKey = '';
  let stuckTurns = 0;
  let lastStepTarget: number | null = null;
  let restStreak = 0;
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

  function stepToward(state: GameState, target: Point, avoidMonsters = false): Action | null {
    const blocked = getBlocked(state.depth, state.turn);
    let path = routeTo(state, target, {
      avoidTraps: true,
      avoidMonsters,
      avoidBoulders: true,
      blocked,
    });
    if (path.length === 0) {
      path = routeTo(state, target, {
        avoidTraps: true,
        avoidMonsters,
        avoidBoulders: false,
        blocked,
      });
    }
    if (path.length === 0 && !avoidMonsters) {
      // Cross a seen trap only when no trap-free route exists.
      path = routeTo(state, target, {
        avoidTraps: false,
        avoidMonsters: false,
        avoidBoulders: false,
        blocked,
      });
    }
    if (path.length === 0) return null;
    const next = path[0]!;
    lastStepTarget = indexOf(next.x, next.y);
    return { type: 'move', dx: next.x - state.hero.x, dy: next.y - state.hero.y };
  }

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

    // 1. Vault guard dialogue (free action required before anything else).
    if (extras.places.guardQuestionOpen) {
      return { type: 'answerGuard', name: hero.name || 'Wanderer' };
    }
    const activeGuard = floor.monsters.find((m) => m.guard && !m.guard.awaitingName);
    if (activeGuard) {
      const roomIdx = roomIndexAt(floor, hero.x, hero.y);
      if (roomIdx >= 0 && floor.rooms[roomIdx]?.kind === 'vault' && hero.gold > 0) {
        return { type: 'dropGold' };
      }
    }

    // 2. Swallowed or held by a creature: fight it to break free.
    if (extras.swallowedBy) {
      return { type: 'move', dx: 1, dy: 0 };
    }
    if (extras.heldBy) {
      const holder = floor.monsters.find((m) => m.id === extras.heldBy);
      if (holder && chebyshev(hero, holder) === 1) {
        return { type: 'move', dx: holder.x - hero.x, dy: holder.y - hero.y };
      }
    }

    // 3. Shop discipline: settle any unpaid bill before leaving (never steal).
    const keeper = currentShopKeeper(state);
    const bill = shopBillTotal(keeper);
    if (keeper && bill > 0) {
      if (hero.gold >= bill) return { type: 'pay' };
      const unpaid = hero.inventory.find(
        (i) =>
          i.unpaid && !hero.worn.includes(i.id) && !isRingWorn(hero, i.id) && i.id !== hero.wielded,
      );
      if (unpaid) return { type: 'drop', item: unpaid.id };
    }

    const vis = visibleTiles(state);
    const hostiles = visibleHostiles(state, vis).sort(
      (a, b) => dist2(hero.x, hero.y, a.x, a.y) - dist2(hero.x, hero.y, b.x, b.y),
    );
    const adjacentHostiles = hostiles.filter((m) => chebyshev(hero, m) === 1);
    const nearestHostile = hostiles[0] ?? null;
    const dangerNear = nearestHostile !== null && chebyshev(hero, nearestHostile) <= 4;

    // 4. Critical health emergency: heal, escape item, last-resort unknown potion, or flee.
    const criticalHp = hero.hp <= Math.max(4, Math.floor(hero.hpMax * 0.32));
    if (criticalHp && dangerNear) {
      resting = false;
      const emergency = emergencyAction(state, hostiles, adjacentHostiles);
      if (emergency) return emergency;
      const flee = fleeAction(state, nearestHostile!);
      if (flee) return flee;
    }

    // 5. Known healing potion when hurt (even if not critical yet, if fighting something tough).
    if (hero.hp <= Math.floor(hero.hpMax * 0.45) && adjacentHostiles.length > 0) {
      const healPotion = findKnownHealingPotion(state);
      if (healPotion) return { type: 'quaff', item: healPotion.id };
    }

    // 6. Combat with adjacent hostiles (avoiding meleeing floating eyes & barehand cockatrices).
    if (adjacentHostiles.length > 0) {
      resting = false;
      restStreak = 0;
      const fight = engageAdjacent(state, adjacentHostiles);
      if (fight) return fight;
    }

    // 7. Confused: wait it out safely instead of stumbling into traps or walls.
    if (hero.confused > 0) {
      const lizard = hero.inventory.find((i) => i.type === 'food:dead lizard' && !i.unpaid);
      if (lizard) return { type: 'eat', item: lizard.id };
      return { type: 'search' };
    }

    // 8. Ranged attack on visible non-adjacent hostiles (darts / wands / floating eye removal).
    if (hostiles.length > 0) {
      const ranged = rangedAttack(state, floor, hostiles);
      if (ranged) return ranged;
    }

    // 9. Lantern oil refill (pour once oil drops enough that a flask won't overflow).
    const flask = hero.inventory.find((i) => i.type === OIL_FLASK_KEY && !i.unpaid);
    const flaskOil = flask && flask.enchantment > 0 ? flask.enchantment : OIL_PER_FLASK;
    if (flask && hero.oil <= OIL_FULL - flaskOil) {
      return { type: 'refill', item: flask.id };
    }
    if (hero.oil <= 200) {
      const lightScroll = hero.inventory.find(
        (i) => i.type === 'scroll:light' && isKnown(state, i.type) && !i.unpaid,
      );
      if (lightScroll) return { type: 'read', item: lightScroll.id };
    }

    // 10. Hunger management: eat when hungry (< 150) or weak (< 50), safe food first.
    if (hero.nutrition < 150) {
      const eat = eatAction(state, hostiles.length === 0);
      if (eat) return eat;
    }

    // 11. Resting when below half HP and no hostile is in view (with hysteresis up to 75% HP).
    if (hostiles.length > 0) {
      resting = false;
      restStreak = 0;
    } else if (hero.hp < Math.ceil(hero.hpMax * 0.5)) {
      resting = true;
    } else if (hero.hp >= Math.floor(hero.hpMax * 0.78)) {
      resting = false;
      restStreak = 0;
    }
    if (resting && hero.nutrition > 180 && hero.oil > 120 && restStreak < 80) {
      restStreak += 1;
      return { type: 'search' };
    }
    resting = false;

    // 12. Pick up wanted items underfoot (respecting shop prices, levitation and weight).
    const levitating = isLevitating(state);
    const underfoot = levitating
      ? []
      : itemsAt(floor, hero).filter((e) => e.item.type !== 'boulder' && !triedItems.has(e.item.id));
    if (underfoot.length > 0) {
      const wantAny = underfoot.some((e) => wantsItem(state, e.item));
      if (wantAny && canAffordTile(state, keeper, bill, underfoot)) {
        for (const e of underfoot) triedItems.add(e.item.id);
        return { type: 'pickUp' };
      }
    }

    // 13. Equip better weapon / armour and drop junk when carrying gets tight.
    if (hostiles.length === 0) {
      const gear = equipAction(state);
      if (gear) return gear;
      const drop = dropJunkAction(state, keeper);
      if (drop) return drop;
    }

    // 14. Use safe known items & read unknown scrolls when safe.
    if (hostiles.length === 0 && hero.blinded === 0 && !keeper) {
      const safeUse = safeConsumableAction(state, floor, triedScrolls);
      if (safeUse) return safeUse;
    }

    // 15. Fight approaching visible hostiles that are close (distance 2-3) if healthy,
    //     or let floating eyes sit undisturbed.
    if (
      nearestHostile &&
      chebyshev(hero, nearestHostile) <= 3 &&
      !isAvoidableMonster(nearestHostile)
    ) {
      const approach = stepToward(state, nearestHostile, false);
      if (approach) return approach;
    }

    // 16. If carrying the Amulet, climb straight back to floor 1 and escape!
    if (state.carriesAmulet) {
      return climbOutAction(state, floor, hostiles.length === 0);
    }

    // 17. On the sanctum floor (final floor), seek the Amulet.
    if (state.depth === state.floorCount) {
      const amuletEntry = floor.items.find(
        (e) =>
          e.item.type === 'amulet:amulet of Yendor' && floor.remembered.includes(indexOf(e.x, e.y)),
      );
      if (amuletEntry) {
        if (amuletEntry.x === hero.x && amuletEntry.y === hero.y) {
          return levitating ? { type: 'search' } : { type: 'pickUp' };
        }
        const toAmulet = stepToward(state, amuletEntry, false);
        if (toAmulet) return toAmulet;
      }
    }

    // 18. Walk to nearby visible wanted items (oil flasks, food, upgrades) within 7 tiles.
    if (stuckTurns < 3) {
      const nearbyLoot = findNearbyWantedItem(state, floor, vis, bill, triedItems);
      if (nearbyLoot) {
        const toItem = stepToward(state, nearbyLoot, hostiles.length > 0);
        if (toItem) return toItem;
      }
    }

    // 19. Descend once the down stairs are found and hero is healthy enough.
    const remembered = new Set(floor.remembered);
    const downKnown = floor.down !== null && remembered.has(indexOf(floor.down.x, floor.down.y));
    const lowSupplies =
      (hero.oil > 250 && hero.oil < 500 && !hero.inventory.some((i) => i.type === OIL_FLASK_KEY)) ||
      (hero.nutrition > 250 &&
        hero.nutrition < 450 &&
        !hero.inventory.some((i) => isPackagedFood(i)));
    const needMoreExploring = lowSupplies && floorSeenFraction(floor) < 0.65;

    if (canDescend(state) && !needMoreExploring) {
      if (levitating) return { type: 'search' };
      // Rest briefly on the stairs if below 70% HP and safe.
      if (
        hostiles.length === 0 &&
        hero.hp < Math.floor(hero.hpMax * 0.72) &&
        hero.nutrition > 220 &&
        hero.oil > 150 &&
        restStreak < 40
      ) {
        restStreak += 1;
        return { type: 'search' };
      }
      restStreak = 0;
      return { type: 'descend' };
    }

    if (downKnown && floor.down && !needMoreExploring) {
      const toDown = stepToward(state, floor.down, false);
      if (toDown) return toDown;
    }

    // 20. Explore the nearest frontier of unseen tiles (preferring trap-free routes, crossing a
    //     choke-point trap only when no safe frontier remains).
    const blocked = getBlocked(state.depth, state.turn);
    if (stuckTurns < 4) {
      let frontierPath = findNearestFrontier(state, blocked, true);
      if (frontierPath.length === 0) {
        frontierPath = findNearestFrontier(state, blocked, false);
      }
      if (frontierPath.length > 0) {
        const next = frontierPath[0]!;
        lastStepTarget = indexOf(next.x, next.y);
        return { type: 'move', dx: next.x - hero.x, dy: next.y - hero.y };
      }
    }

    // 21. No open frontier left: if down stairs are known, go there now.
    if (downKnown && floor.down) {
      const toDown = stepToward(state, floor.down, false);
      if (toDown) return toDown;
    }

    // 22. Search walls/dead ends to uncover hidden doors and corridors.
    const searchesPerSpot = state.mode === 'classic' ? MAX_SEARCHES_PER_SPOT : 7;
    const maxSearches = searchesPerSpot * searchPass;
    const searchGoal = findSearchSpot(state, searchCounts, maxSearches, blocked, true);
    if (searchGoal) {
      if (searchGoal.path.length > 0) {
        const next = searchGoal.path[0]!;
        lastStepTarget = indexOf(next.x, next.y);
        return { type: 'move', dx: next.x - hero.x, dy: next.y - hero.y };
      }
      const k = `${state.depth}:${hero.x},${hero.y}`;
      searchCounts.set(k, (searchCounts.get(k) ?? 0) + 1);
      return { type: 'search' };
    }
    if (searchPass < 4) {
      searchPass += 1;
      return { type: 'search' };
    }

    // 23. Fallback: if boxed in by an avoidable monster (e.g. acid blob or floating eye in a
    //     choke point), clear it rather than starving in place; otherwise try stairs or search.
    if (adjacentHostiles.length > 0) {
      const blocker = adjacentHostiles[0]!;
      return { type: 'move', dx: blocker.x - hero.x, dy: blocker.y - hero.y };
    }
    if (nearestHostile && stuckTurns >= 4) {
      const toBlocker = stepToward(state, nearestHostile, false);
      if (toBlocker) return toBlocker;
    }
    if (downKnown && floor.down) {
      const forced = routeTo(state, floor.down, { avoidTraps: false, blocked });
      if (forced.length > 0) {
        lastStepTarget = indexOf(forced[0]!.x, forced[0]!.y);
        return { type: 'move', dx: forced[0]!.x - hero.x, dy: forced[0]!.y - hero.y };
      }
    }
    return { type: 'search' };
  }

  function emergencyAction(
    state: GameState,
    hostiles: readonly Monster[],
    adjacent: readonly Monster[],
  ): Action | null {
    const heal = findKnownHealingPotion(state);
    if (heal) return { type: 'quaff', item: heal.id };

    if (adjacent.length > 0) {
      const teleport = state.hero.inventory.find(
        (i) => i.type === 'scroll:teleportation' && isKnown(state, i.type) && !i.unpaid,
      );
      if (teleport && state.hero.blinded === 0) return { type: 'read', item: teleport.id };

      const scare = state.hero.inventory.find(
        (i) => i.type === 'scroll:scare monster' && isKnown(state, i.type) && !i.unpaid,
      );
      if (scare && state.hero.blinded === 0) return { type: 'read', item: scare.id };

      // Drink an unknown potion ONLY as a last resort when critically hurt with a monster adjacent.
      if (state.hero.hp <= Math.max(3, Math.floor(state.hero.hpMax * 0.25))) {
        const unknownPotion = state.hero.inventory.find(
          (i) => i.type.startsWith('potion:') && !isKnown(state, i.type) && !i.unpaid,
        );
        if (unknownPotion) return { type: 'quaff', item: unknownPotion.id };
      }
    }
    if (hostiles.length > 0) {
      const speed = state.hero.inventory.find(
        (i) => i.type === 'potion:speed' && isKnown(state, i.type) && !i.unpaid,
      );
      if (speed && state.hero.hasted === 0) return { type: 'quaff', item: speed.id };
    }
    return null;
  }

  function fleeAction(state: GameState, threat: Monster): Action | null {
    const floor = state.floors[state.depth]!;
    const { hero } = state;

    // Ascend to a safer floor if standing on up stairs above floor 1.
    if (
      state.depth > 1 &&
      canAscend(state) &&
      !isLevitating(state) &&
      weightOverCapacity(hero, false) + 5 <= 0
    ) {
      return { type: 'ascend' };
    }

    // Try routing toward up stairs while avoiding monsters and seen traps.
    if (floor.up && (floor.up.x !== hero.x || floor.up.y !== hero.y)) {
      const toUp = routeTo(state, floor.up, {
        avoidTraps: true,
        avoidMonsters: true,
        avoidBoulders: true,
        blocked: getBlocked(state.depth, state.turn),
      });
      if (toUp.length > 0 && toUp.length <= 18) {
        const next = toUp[0]!;
        if (
          dist2(next.x, next.y, threat.x, threat.y) >= dist2(hero.x, hero.y, threat.x, threat.y)
        ) {
          return { type: 'move', dx: next.x - hero.x, dy: next.y - hero.y };
        }
      }
    }

    // Otherwise step directly away from the nearest threat.
    const away = stepAwayFrom(state, threat, true);
    if (away) return { type: 'move', dx: away[0], dy: away[1] };
    return null;
  }

  function engageAdjacent(state: GameState, adjacent: readonly Monster[]): Action | null {
    const { hero } = state;
    const weapon = currentMeleeWeapon(state);
    const hasGloves = wornInSlot(state, 'gloves') !== undefined;

    for (const enemy of adjacent) {
      const data = monsterData(enemy.kind);
      // Never melee a floating eye while able to see; try stepping away instead.
      if (data.symbol === 'E' && hero.blinded === 0 && !enemy.cancelled) {
        const away = stepAwayFrom(state, enemy, true);
        if (away) return { type: 'move', dx: away[0], dy: away[1] };
        continue;
      }
      // Never melee a cockatrice bare-handed without gloves.
      if (data.symbol === 'c' && !weapon && !hasGloves) {
        const away = stepAwayFrom(state, enemy, true);
        if (away) return { type: 'move', dx: away[0], dy: away[1] };
        continue;
      }
      return { type: 'move', dx: enemy.x - hero.x, dy: enemy.y - hero.y };
    }
    return null;
  }

  function rangedAttack(
    state: GameState,
    floor: Floor,
    hostiles: readonly Monster[],
  ): Action | null {
    const { hero } = state;
    const target = hostiles[0]!;
    const dist = chebyshev(hero, target);
    if (dist < 2 || dist > 6) return null;
    const dir = straightLineDir(floor, hero, target, 6);
    if (!dir) return null;

    const targetData = monsterData(target.kind);
    const hasMeleeWeapon = (() => {
      const w = currentMeleeWeapon(state);
      return w !== undefined && MELEE_WEAPON_TYPES.has(w.type);
    })();
    // Known attack wand against strong monsters (level >= 4) or floating eye; test an unknown
    // wand when unarmed against a threat or facing a dangerous monster (e.g. Mage starting kit).
    if (
      targetData.level >= 4 ||
      targetData.symbol === 'E' ||
      (!hasMeleeWeapon && targetData.level >= 1)
    ) {
      const wand =
        hero.inventory.find(
          (i) =>
            i.type.startsWith('wand:') &&
            isKnown(state, i.type) &&
            ATTACK_WANDS.has(i.type) &&
            i.enchantment > 0 &&
            !i.unpaid &&
            !triedWands.has(i.id),
        ) ??
        hero.inventory.find(
          (i) =>
            i.type.startsWith('wand:') &&
            !isKnown(state, i.type) &&
            !i.unpaid &&
            !triedWands.has(i.id),
        );
      if (wand) {
        return { type: 'zap', item: wand.id, dx: dir[0], dy: dir[1] };
      }
    }

    // Throw darts (especially Tourist) or shoot arrows if bow is wielded.
    const darts = hero.inventory.find((i) => i.type === 'weapon:dart' && !i.unpaid);
    if (
      darts &&
      (hero.role === 'tourist' || targetData.symbol === 'E' || targetData.symbol === 'a')
    ) {
      return { type: 'throw', item: darts.id, dx: dir[0], dy: dir[1] };
    }
    const weapon = currentMeleeWeapon(state);
    if (weapon?.type === 'weapon:bow') {
      const arrows = hero.inventory.find((i) => i.type === 'weapon:arrow' && !i.unpaid);
      if (arrows) return { type: 'throw', item: arrows.id, dx: dir[0], dy: dir[1] };
    }
    return null;
  }

  function climbOutAction(state: GameState, floor: Floor, safe: boolean): Action {
    const { hero } = state;
    // Drop excess weight if too heavy to climb stairs.
    if (weightOverCapacity(hero, isLevitating(state)) + 5 > 0) {
      const drop = dropHeaviestDisposable(state);
      if (drop) return drop;
    }
    if (canAscend(state)) {
      return isLevitating(state) ? { type: 'search' } : { type: 'ascend' };
    }
    if (floor.up) {
      const toUp = stepToward(state, floor.up, false);
      if (toUp) return toUp;
      const forced = routeTo(state, floor.up, { avoidTraps: false });
      if (forced.length > 0) {
        return { type: 'move', dx: forced[0]!.x - hero.x, dy: forced[0]!.y - hero.y };
      }
    }
    const frontier = findNearestFrontier(state, getBlocked(state.depth, state.turn), true);
    if (frontier.length > 0) {
      return { type: 'move', dx: frontier[0]!.x - hero.x, dy: frontier[0]!.y - hero.y };
    }
    if (safe) return { type: 'search' };
    return { type: 'search' };
  }

  return {
    policy: 'cautious',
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
        } else if (e.type === 'nothingHappens' && e.why === 'noCharges') {
          const empty = nextState.hero.inventory.find(
            (i) => i.type.startsWith('wand:') && i.enchantment <= 0,
          );
          if (empty) triedWands.add(empty.id);
        }
      }
    },
  };
}

function isAvoidableMonster(m: Monster): boolean {
  const sym = monsterData(m.kind).symbol;
  return sym === 'E' || sym === 'a';
}

function findKnownHealingPotion(state: GameState): Item | undefined {
  return (
    state.hero.inventory.find(
      (i) => i.type === 'potion:extra healing' && isKnown(state, i.type) && !i.unpaid,
    ) ??
    state.hero.inventory.find(
      (i) => i.type === 'potion:healing' && isKnown(state, i.type) && !i.unpaid,
    )
  );
}

function eatAction(state: GameState, safe: boolean): Action | null {
  const { hero } = state;
  const floor = state.floors[state.depth]!;
  // Prefer packaged non-tin food first (fast delay, reliable nutrition).
  const packaged = hero.inventory.find(
    (i) => isPackagedFood(i) && i.type !== 'food:tin' && !i.unpaid,
  );
  if (packaged) return { type: 'eat', item: packaged.id };

  // Tins take multiple turns to open, so only open when safe or desperate.
  const tin = hero.inventory.find((i) => i.type === 'food:tin' && !i.unpaid);
  if (tin && (safe || hero.nutrition < 60)) return { type: 'eat', item: tin.id };

  // Fresh safe monster remains in bag or underfoot when no packaged food is left.
  if (safe || hero.nutrition < 60) {
    const bagRemains = hero.inventory.find((i) => isSafeFreshRemains(i, state.turn) && !i.unpaid);
    if (bagRemains) return { type: 'eat', item: bagRemains.id };

    const floorRemains = itemsAt(floor, hero).find((e) => isSafeFreshRemains(e.item, state.turn));
    if (floorRemains) return { type: 'eat', item: floorRemains.item.id };
  }

  // Last resort: known fruit juice or tripe ration if very hungry.
  if (hero.nutrition < 80) {
    const juice = hero.inventory.find(
      (i) => i.type === 'potion:fruit juice' && isKnown(state, i.type) && !i.unpaid,
    );
    if (juice) return { type: 'quaff', item: juice.id };
    const tripe = hero.inventory.find((i) => i.type === 'food:tripe ration' && !i.unpaid);
    if (tripe) return { type: 'eat', item: tripe.id };
  }
  return null;
}

function equipAction(state: GameState): Action | null {
  const { hero } = state;
  const currentWep = currentMeleeWeapon(state);
  const currentScore = currentWep ? meleeWeaponScore(currentWep) : 0;
  const shieldWorn = wornInSlot(state, 'shield') !== undefined;

  if (!currentWep?.cursed) {
    let bestWep: Item | null = null;
    let bestScore = currentScore;
    for (const item of hero.inventory) {
      if (item.unpaid || item.id === hero.wielded) continue;
      if (item.type === 'weapon:two handed sword' && shieldWorn) continue;
      const score = meleeWeaponScore(item);
      if (score > bestScore + 0.4) {
        bestScore = score;
        bestWep = item;
      }
    }
    if (bestWep) return { type: 'wield', item: bestWep.id };
  }

  for (const slot of ARMOUR_SLOTS) {
    if (slot === 'shield' && currentWep?.type === 'weapon:two handed sword') continue;
    if (slot === 'gloves' && currentWep?.cursed) continue;
    const existing = wornInSlot(state, slot);
    let bestCandidate: Item | null = null;
    let bestScore = -99;
    for (const item of hero.inventory) {
      if (item.unpaid || hero.worn.includes(item.id)) continue;
      if (armourSlotOf(item.type) !== slot) continue;
      const score = armourScore(item);
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = item;
      }
    }
    if (!bestCandidate || bestScore < 1) continue;
    if (!existing) return { type: 'wear', item: bestCandidate.id };
    if (!existing.cursed && bestScore >= armourScore(existing) + 2) {
      return { type: 'takeOff', item: existing.id };
    }
  }
  return null;
}

function safeConsumableAction(
  state: GameState,
  floor: Floor,
  triedScrolls: Set<number>,
): Action | null {
  const { hero } = state;

  // Known beneficial potions.
  for (const item of hero.inventory) {
    if (item.unpaid || !item.type.startsWith('potion:') || !isKnown(state, item.type)) continue;
    if (item.type === 'potion:gain level' || item.type === 'potion:gain strength') {
      return { type: 'quaff', item: item.id };
    }
    if (item.type === 'potion:restore strength' && hero.strength < hero.strengthMax) {
      return { type: 'quaff', item: item.id };
    }
  }

  // Known beneficial scrolls.
  for (const item of hero.inventory) {
    if (item.unpaid || !item.type.startsWith('scroll:') || !isKnown(state, item.type)) continue;
    if (triedScrolls.has(item.id)) continue;
    if (item.type === 'scroll:identify') {
      const hasUnknown = hero.inventory.some(
        (other) => other.id !== item.id && (!isKnown(state, other.type) || !other.known),
      );
      if (hasUnknown) return { type: 'read', item: item.id };
    }
    if (item.type === 'scroll:magic mapping' && floorSeenFraction(floor) < 0.7) {
      return { type: 'read', item: item.id };
    }
    if (item.type === 'scroll:enchant weapon') {
      const wep = currentMeleeWeapon(state);
      if (wep && MELEE_WEAPON_TYPES.has(wep.type) && wep.enchantment <= 3) {
        return { type: 'read', item: item.id };
      }
    }
    if (item.type === 'scroll:enchant armor') {
      const worn = hero.inventory.find((i) => hero.worn.includes(i.id));
      if (worn && worn.enchantment <= 2) return { type: 'read', item: item.id };
    }
    if (item.type === 'scroll:remove curse') {
      const hasCursed = hero.inventory.some(
        (i) => i.cursed && (i.id === hero.wielded || hero.worn.includes(i.id)),
      );
      if (hasCursed) return { type: 'read', item: item.id };
    }
    if (item.type === 'scroll:light' && hero.oil <= 450) {
      return { type: 'read', item: item.id };
    }
  }

  // Unknown scrolls: read when safe and healthy (>= 75% HP).
  if (hero.hp >= Math.floor(hero.hpMax * 0.75)) {
    const unknownScroll = hero.inventory.find(
      (i) =>
        i.type.startsWith('scroll:') &&
        !isKnown(state, i.type) &&
        !i.unpaid &&
        !triedScrolls.has(i.id),
    );
    if (unknownScroll) {
      triedScrolls.add(unknownScroll.id);
      return { type: 'read', item: unknownScroll.id };
    }
  }
  return null;
}

function dropJunkAction(state: GameState, keeper: Monster | undefined): Action | null {
  if (keeper) return null;
  const { hero } = state;
  // Drop known harmful items or replaced gear once spare carrying capacity drops below 12.
  if (weightOverCapacity(hero, false) < -12) return null;

  for (const item of hero.inventory) {
    if (
      item.unpaid ||
      item.id === hero.wielded ||
      hero.worn.includes(item.id) ||
      isRingWorn(hero, item.id)
    ) {
      continue;
    }
    if (item.type === 'amulet:amulet of Yendor' || item.type === OIL_FLASK_KEY) continue;
    if (isKnown(state, item.type) && (BAD_POTIONS.has(item.type) || BAD_SCROLLS.has(item.type))) {
      return { type: 'drop', item: item.id };
    }
    const data = objectData(item.type);
    if (data?.objectClass === 'armour') {
      const slot = armourSlotOf(item.type);
      const worn = slot ? wornInSlot(state, slot) : undefined;
      if (worn && armourBonus(worn) >= armourScore(item)) return { type: 'drop', item: item.id };
    }
    if (data?.objectClass === 'weapon' && MELEE_WEAPON_TYPES.has(item.type)) {
      const wep = currentMeleeWeapon(state);
      if (wep && meleeWeaponScore(wep) >= meleeWeaponScore(item)) {
        return { type: 'drop', item: item.id };
      }
    }
    if (data?.objectClass === 'gem') return { type: 'drop', item: item.id };
  }
  return null;
}

function dropHeaviestDisposable(state: GameState): Action | null {
  const { hero } = state;
  const candidates = hero.inventory
    .filter(
      (i) =>
        !i.unpaid &&
        i.id !== hero.wielded &&
        !hero.worn.includes(i.id) &&
        !isRingWorn(hero, i.id) &&
        i.type !== 'amulet:amulet of Yendor' &&
        i.type !== OIL_FLASK_KEY,
    )
    .sort((a, b) => itemWeight(b) - itemWeight(a));
  return candidates[0] ? { type: 'drop', item: candidates[0].id } : null;
}

function canAffordTile(
  state: GameState,
  keeper: Monster | undefined,
  currentBill: number,
  entries: ReadonlyArray<{ item: Item }>,
): boolean {
  if (!keeper) return true;
  let cost = currentBill;
  for (const e of entries) {
    if (e.item.type === 'gold piece') continue;
    cost += unitPrice(state, e.item) * e.item.quantity;
  }
  return state.hero.gold >= cost;
}

function shopKeeperForTile(floor: Floor, at: Point): Monster | undefined {
  const roomIdx = roomIndexAt(floor, at.x, at.y);
  if (roomIdx < 0 || floor.rooms[roomIdx]?.kind !== 'shop') return undefined;
  return floor.monsters.find((m) => m.shop?.roomIndex === roomIdx && m.shop.depth === floor.depth);
}

function findNearbyWantedItem(
  state: GameState,
  floor: Floor,
  vis: ReadonlySet<number>,
  bill: number,
  tried: ReadonlySet<number>,
): Point | null {
  const { hero } = state;
  let best: Point | null = null;
  let bestDist = Infinity;

  for (const entry of floor.items) {
    if (tried.has(entry.item.id)) continue;
    if (entry.x === hero.x && entry.y === hero.y) continue;
    if (!vis.has(indexOf(entry.x, entry.y))) continue;
    if (boulderAt(floor, entry.x, entry.y)) continue;
    if (monsterAt(floor, entry.x, entry.y)) continue;
    if (!wantsItem(state, entry.item)) continue;
    const d = chebyshev(hero, entry);
    if (d > 7 || d >= bestDist) continue;
    const tileItems = itemsAt(floor, entry).filter((e) => e.item.type !== 'boulder');
    const tileKeeper = shopKeeperForTile(floor, entry);
    if (!canAffordTile(state, tileKeeper, tileKeeper ? bill : 0, tileItems)) continue;
    best = { x: entry.x, y: entry.y };
    bestDist = d;
  }
  return best;
}

function floorSeenFraction(floor: Floor): number {
  let dug = 0;
  for (const tile of floor.tiles) {
    if (tile !== 'rock') dug += 1;
  }
  return dug > 0 ? floor.remembered.length / dug : 1;
}
