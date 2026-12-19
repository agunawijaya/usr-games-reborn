import type { Rng } from '@usr-games/kit';
import { CLASS_TABLE, type ClassStats, type OriginalClass } from '../data/class-table';
import { ORIGINAL } from '../data/original-constants';
import { TITLES } from './pace';
import { roll } from './roll';
import type { Adventurer, AdventurerLookData, ClassId, Happening } from './types';

/** How many times the player may re-roll a new hero before the saga starts. */
export const MAX_REROLLS = 3;

/**
 * Days of life between each slight weakening. The original counts 500 of its own ticks; Ringward's
 * age is in days. Provisional: Phase B tunes it.
 */
export const AGE_DAYS = 40;

const RULER_FLOOR_LEVEL = 1000;
const OLD_AGE_LEVEL = 9999;
const SAGE_LIVES = 3;
const CROWN_VALUE_IN_GOLD = 5000;
const GOLD_FREE_TO_CARRY = 1000;
const SPOILED_RING_DRAIN = 0.1;
const MIN_WEAKNESS_FACTOR = 0.1;

/** The classes a wildcard borrows its level-up increments from: the original's mage to halfling. */
const BORROWABLE_CLASSES: readonly OriginalClass[] = [
  'mage',
  'fighter',
  'elf',
  'dwarf',
  'halfling',
];

export interface HeroSeed {
  id: string;
  name: string;
  classId: ClassId;
  look: AdventurerLookData;
}

/** The original's experience-to-level curve (`explevel`). */
export function experienceLevel(experience: number): number {
  if (experience < 1.1e7) return Math.floor(Math.pow(experience / 1000, 0.4875));
  return Math.floor(Math.pow(experience / 1250, 0.4865));
}

/** How far the hero may step in one move on the original's plane (`MAXMOVE`). */
export function maxMove(level: number): number {
  return level * 1.5 + 1;
}

function rollStat(rng: Rng, stat: { base: number; interval: number }): number {
  return roll(rng, stat.base, stat.interval);
}

/** The wildcard may begin anywhere within the original's experimento distance, each axis. */
function rollWildcardStart(rng: Rng): { x: number; y: number } {
  const reach = ORIGINAL.experimentoDistance;
  return { x: roll(rng, -reach, reach * 2 + 1), y: roll(rng, -reach, reach * 2 + 1) };
}

/** A freshly rolled adventurer: the original's `initplayer` followed by `genchar`. */
export function rollAdventurer(rng: Rng, seed: HeroSeed): Adventurer {
  const stats = CLASS_TABLE[seed.classId];
  const gold = roll(rng, 50, 75);
  let x = roll(rng, -125, 251);
  let y = roll(rng, -125, 251);
  const quickness = rollStat(rng, stats.quickness);
  const strength = rollStat(rng, stats.strength);
  const mana = rollStat(rng, stats.mana);
  const energy = rollStat(rng, stats.energy);
  const brains = rollStat(rng, stats.brains);
  const magicLevel = rollStat(rng, stats.magicLevel);
  // The halfling starts a little experienced: a head start the original gives no other class.
  const experience = seed.classId === 'halfling' ? roll(rng, 600, 200) : 0;
  if (seed.classId === 'wildcard') ({ x, y } = rollWildcardStart(rng));

  const hero: Adventurer = {
    id: seed.id,
    name: seed.name,
    classId: seed.classId,
    look: seed.look,
    experience,
    level: 0,
    strength,
    sword: 0,
    might: 0,
    energy,
    maxEnergy: energy,
    shield: 0,
    quickness,
    quicksilver: 0,
    speed: 0,
    magicLevel,
    mana,
    brains,
    venom: 0,
    gold,
    gems: 0,
    shadow: 0,
    x,
    y,
    ring: { kind: 'none', duration: 0, inUse: false },
    age: 0,
    degenerated: 1,
    title: 'none',
    lives: 0,
    crowns: 0,
    charms: 0,
    amulets: 0,
    springWater: 0,
    farglass: false,
    blessing: false,
    wisp: false,
    blind: false,
  };
  adjustStats(hero, rng);
  return hero;
}

/** The original's `movelevel`: raise the level and apply the class increments for each level gained. */
function gainLevels(hero: Adventurer, rng: Rng, happenings: Happening[]): void {
  const stats: ClassStats =
    hero.classId === 'wildcard'
      ? CLASS_TABLE[BORROWABLE_CLASSES[roll(rng, 0, BORROWABLE_CLASSES.length)]!]
      : CLASS_TABLE[hero.classId];
  const newLevel = experienceLevel(hero.experience);
  const gained = newLevel - hero.level;
  hero.level = newLevel;

  hero.strength += stats.strength.increase * gained;
  hero.mana += stats.mana.increase * gained;
  hero.brains += stats.brains.increase * gained;
  hero.magicLevel += stats.magicLevel.increase * gained;
  hero.maxEnergy += stats.energy.increase * gained;
  hero.energy = hero.maxEnergy + hero.shield;

  if (hero.crowns > 0 && hero.level >= RULER_FLOOR_LEVEL) {
    hero.gold += hero.crowns * CROWN_VALUE_IN_GOLD;
    hero.crowns = 0;
  }
  if (hero.level >= TITLES.circleLevel && (hero.title === 'none' || hero.title === 'ruler')) {
    hero.title = 'sage';
    hero.ring = { kind: 'none', duration: 0, inUse: false };
    hero.lives = SAGE_LIVES;
  }
  happenings.push({ kind: 'level-up', level: hero.level });
  if (hero.level > OLD_AGE_LEVEL && hero.title !== 'lightbearer') {
    happenings.push({ kind: 'fell', cause: 'Grew old after a very long life of deeds.' });
  }
}

function effectiveSpeed(hero: Adventurer): number {
  const load = hero.gold + hero.gems / 2 - GOLD_FREE_TO_CARRY;
  const slowdown = Math.max(0, load / CLASS_TABLE[hero.classId].goldTote - hero.level);
  return hero.quickness + hero.quicksilver - slowdown;
}

function effectiveMight(hero: Adventurer): number {
  const weakened =
    hero.venom > 0
      ? Math.max(MIN_WEAKNESS_FACTOR, 1 - (hero.venom * CLASS_TABLE[hero.classId].weakness) / 800)
      : 1;
  return weakened * hero.strength + hero.sword;
}

function clampToLimits(hero: Adventurer): void {
  const stats = CLASS_TABLE[hero.classId];
  hero.quicksilver = Math.min(99, hero.quicksilver);
  hero.mana = Math.min(hero.mana, hero.level * stats.maxManaPerLevel + 1000);
  hero.brains = Math.min(hero.brains, hero.level * stats.maxBrainsPerLevel + 200);
  hero.charms = Math.min(hero.charms, hero.level + 10);
  hero.gold = Math.floor(hero.gold);
  hero.gems = Math.floor(hero.gems);
  hero.mana = Math.floor(hero.mana);
}

/**
 * A spoiled ring does not end the hero as the original's did: it saps a tenth of their energy each
 * time stats are settled (never the last point), and crumbles away once its duration has run out.
 * Its duration counts settled actions, so the drain is a few dozen steps long, not forever.
 */
function drainSpoiledRing(hero: Adventurer): void {
  if (hero.ring.duration <= 0) {
    hero.ring = { kind: 'none', duration: 0, inUse: false };
    return;
  }
  hero.ring.duration -= 1;
  const drain = hero.maxEnergy * SPOILED_RING_DRAIN;
  hero.energy = Math.max(1, hero.energy - drain);
}

/**
 * The original's ring rules at settling time: any ring held keeps energy full; a fading ring ends
 * at zero; a bad ring turns spoiled at zero. A ring's duration only ticks while it is in use in a
 * fight (the original's quirk, kept), so this is also called from combat after each tick.
 */
export function settleRing(hero: Adventurer, rng: Rng): void {
  const { kind } = hero.ring;
  if (kind === 'none') return;
  if (kind === 'spoiled') {
    drainSpoiledRing(hero);
    return;
  }
  hero.energy = hero.maxEnergy + hero.shield;
  if (hero.ring.duration > 0 || kind === 'unfading') return;
  if (kind === 'bad') hero.ring = { kind: 'spoiled', duration: roll(rng, 10, 25), inUse: false };
  else hero.ring = { kind: 'none', duration: 0, inUse: false };
}

function degenerateWithAge(hero: Adventurer): void {
  while (hero.age / AGE_DAYS > hero.degenerated) {
    hero.degenerated += 1;
    if (hero.quickness > 23) hero.quickness *= 0.99;
    hero.strength *= 0.97;
    hero.brains *= 0.95;
    hero.magicLevel *= 0.97;
    hero.maxEnergy *= 0.95;
    hero.quicksilver *= 0.95;
    hero.sword *= 0.93;
    hero.shield *= 0.93;
  }
}

/**
 * Settle a hero after anything changed: level up, derive speed and might, apply limits, ring rules
 * and ageing. Mutates `hero` (the engine works on a clone) and returns what happened.
 */
export function adjustStats(hero: Adventurer, rng: Rng): Happening[] {
  const happenings: Happening[] = [];
  if (experienceLevel(hero.experience) > hero.level) gainLevels(hero, rng, happenings);
  hero.speed = effectiveSpeed(hero);
  hero.might = effectiveMight(hero);
  clampToLimits(hero);
  settleRing(hero, rng);
  degenerateWithAge(hero);
  return happenings;
}
