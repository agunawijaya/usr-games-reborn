import type { MonsterData } from '../data/types';
import type { Ctx } from './context';
import { currentFloor } from './context';
import { diceFromState, type Dice } from './dice';
import { rememberHero } from './memory';
import { visibleTiles } from './fov';
import { COMMON_MONSTERS, monsterData } from './tables';
import { effectiveMonsterDepth, floorMonsterCap, tuningFor } from './tuning';
import { extrasOf } from './extras';
import type { Mode, Monster, Point } from './types';
import { nearestFreeSquare, randomFreeSquare } from './world';

/** One new monster in 70 turns on average (hack.main.c:377: `if (!rn2(70)) makemon(0, 0, 0)`). */
export const SPAWN_ONE_IN = 70;

/**
 * `makemon`'s pick for a floor depth (hack.makemon.c:103): a roll that leans on the first, weaker
 * entries of the table and creeps toward the later ones as the floors go down. `kinds` narrows the
 * table, which is how the vertical slice stays inside the creatures it has models for.
 */
export function randomMonsterKind(
  dice: Dice,
  depth: number,
  kinds: readonly string[] | null,
  mode: Mode = 'classic',
): MonsterData {
  let pool = kinds ? COMMON_MONSTERS.filter((m) => kinds.includes(m.key)) : COMMON_MONSTERS;
  const cap = kinds ? null : floorMonsterCap(mode, depth);
  if (cap) {
    const capped = pool.filter(
      (m) =>
        m.level <= cap.maxLevel &&
        m.damageSides <= cap.maxDamageSides &&
        m.armourClass >= cap.minArmourClass,
    );
    if (capped.length > 0) pool = capped;
  }
  const scaledDepth = effectiveMonsterDepth(mode, depth);
  const count = pool.length;
  const spread = Math.floor((count * scaledDepth) / 24);
  let pick = dice.rn2(spread + 7);
  if (pick < scaledDepth - 4) pick = dice.rn2(spread + 12);
  if (pick >= count) pick = dice.rn1(count - Math.floor(count / 2), Math.floor(count / 2));
  return pool[pick]!;
}

/** Hit points as `makemon` rolls them: 80 for the dragon, 1d4 at level 0, else level d8. */
export function rollMonsterHp(dice: Dice, data: MonsterData): number {
  if (data.symbol === 'D') return 80;
  if (data.level === 0) return dice.rnd(4);
  return dice.d(data.level, 8);
}

/** A monster with no id or place yet. Nymphs and leprechauns are always found asleep. */
export function makeMonster(dice: Dice, data: MonsterData, asleep: boolean): Monster {
  const hp = rollMonsterHp(dice, data);
  return {
    id: 0,
    kind: data.key,
    x: 0,
    y: 0,
    hp,
    hpMax: hp,
    asleep: asleep || data.symbol === 'L' || data.symbol === 'N',
    peaceful: false,
    tame: false,
    fleeing: 0,
    confused: 0,
    blinded: 0,
    movement: 0,
    memory: { lastSeen: null, forgetIn: 0 },
    inventory: [],
    // What `makemon` gives particular kinds (hack.makemon.c:132): a mimic starts in disguise, a
    // chameleon can change shape, and stalkers and eels cannot be seen.
    ...(data.symbol === 'M' ? { disguise: 'strange' as const } : {}),
    ...(data.symbol === ':' ? { shapeChanger: true } : {}),
    ...('I;'.includes(data.symbol) ? { invisible: true } : {}),
  };
}

/** The generator's monster hook: rooms hold sleepers, woken by being seen (see `monsters.ts`). */
export function levelMonsterMaker(kinds: readonly string[] | null, mode: Mode = 'classic') {
  if (mode === 'classic') {
    return (dice: Dice, depth: number): Monster =>
      makeMonster(dice, randomMonsterKind(dice, depth, kinds, 'classic'), true);
  }
  return (dice: Dice, depth: number): Monster => {
    // Preserve the floor's shared RNG sequence for rooms, vaults and shops while rolling the
    // Expedition-tuned monster from a deterministic fork of the same dice state.
    const subDice = diceFromState(dice.state());
    makeMonster(dice, randomMonsterKind(dice, depth, kinds, 'classic'), true);
    return makeMonster(subDice, randomMonsterKind(subDice, depth, kinds, mode), true);
  };
}

export function placeMonster(ctx: Ctx, monster: Monster, at: Point): Monster {
  monster.id = ctx.state.nextId++;
  monster.x = at.x;
  monster.y = at.y;
  currentFloor(ctx).monsters.push(monster);
  return monster;
}

/** Orcs and killer bees come in swarms when made at random (hack.makemon.c:168). */
function makeSwarm(ctx: Ctx, data: MonsterData, first: Point): void {
  const maxSwarm = ctx.state.relaxed ? 3 : tuningFor(ctx.state.mode).swarmMaxSize;
  const size = ctx.dice.rnd(maxSwarm);
  let from = first;
  for (let n = 0; n < size; n += 1) {
    const spot = nearestFreeSquare(ctx, from.x, from.y);
    if (!spot) return;
    placeMonster(ctx, makeMonster(ctx.dice, data, false), spot);
    from = spot;
  }
}

/**
 * A random newcomer somewhere on the floor (`makemon(0, 0, 0)` after `rloc`). Deepwick keeps it out
 * of the hero's sight when it can, and tells it where the hero is, since the original's monsters
 * always know and ours otherwise could not find anyone in the dark.
 */
export function spawnRandomMonster(ctx: Ctx): Monster | null {
  const data = randomMonsterKind(
    ctx.dice,
    ctx.state.depth,
    extrasOf(ctx.state).monsterKinds,
    ctx.state.mode,
  );
  const spot = randomFreeSquare(ctx, visibleTiles(ctx.state));
  if (!spot) return null;
  const monster = placeMonster(ctx, makeMonster(ctx.dice, data, false), spot);
  if (!monster.asleep) rememberHero(monster, ctx.state.hero);
  if (data.symbol === 'O' || data.symbol === 'k') makeSwarm(ctx, data, spot);
  return monster;
}

/** A monster put next to the hero, from the scroll of summoning. */
export function summonMonster(ctx: Ctx, kind: string | null): Monster | null {
  const { hero } = ctx.state;
  const data = kind
    ? monsterData(kind)
    : randomMonsterKind(
        ctx.dice,
        ctx.state.depth,
        extrasOf(ctx.state).monsterKinds,
        ctx.state.mode,
      );
  const spot = nearestFreeSquare(ctx, hero.x, hero.y);
  if (!spot) return null;
  const monster = placeMonster(ctx, makeMonster(ctx.dice, data, false), spot);
  if (!monster.asleep) rememberHero(monster, hero);
  return monster;
}
