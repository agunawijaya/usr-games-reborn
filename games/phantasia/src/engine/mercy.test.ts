import { createRng } from '@usr-games/kit';
import { describe, expect, it } from 'vitest';
import { MONSTER_STATS } from '../data/monster-stats';
import { cardInfo, playCard, startFight, type CombatFight } from './combat';
import { testHero } from './combat-fixtures';
import { SURE_SLIP_LAST_CIRCLE } from './mercy';
import { perform } from './saga';
import { findScene, sagaAt } from './saga-fixtures';
import { walkPlan } from './travel';
import type { Adventurer } from './types';

const mimic = MONSTER_STATS.findIndex((stats) => stats.special === 'mimic');
const PLAIN = 2;

/** A hero far too slow and dull to ever win the contest, so only a sure escape can save them. */
const sluggish = (): Adventurer =>
  testHero({ speed: 1, brains: 1, energy: 1e6, maxEnergy: 1e6, shield: 0 });

function openFight(monster: number, hero: Adventurer, circle: number): CombatFight {
  for (let seed = 0; ; seed++) {
    const { fight } = startFight(hero, monster, circle, createRng(`mercy${monster}:${seed}`));
    if (!fight.ended) return fight;
  }
}

describe('slip away in the Heartland', () => {
  it.each([1, SURE_SLIP_LAST_CIRCLE])(
    'always works in circle %i, even against a mimic',
    (circle) => {
      for (const monster of [PLAIN, mimic]) {
        const hero = sluggish();
        const fight = openFight(monster, hero, circle);
        const slip = cardInfo(fight, hero).find((card) => card.card === 'slip')!;
        expect(slip.chance).toBe(1);
        playCard(fight, hero, 'slip');
        expect(fight.ended).toBe('slipped');
      }
    },
  );

  it('keeps the original rule past the Heartland: a mimic cannot be escaped', () => {
    const circle = SURE_SLIP_LAST_CIRCLE + 1;
    const hero = sluggish();
    const fight = openFight(mimic, hero, circle);
    expect(cardInfo(fight, hero).find((card) => card.card === 'slip')!.chance).toBe(0);
    playCard(fight, hero, 'slip');
    expect(fight.ended).toBeNull();

    const plain = openFight(PLAIN, sluggish(), circle);
    const chance = cardInfo(plain, sluggish()).find((card) => card.card === 'slip')!.chance!;
    expect(chance).toBeLessThan(1);
  });
});

describe('a creature that was slipped away from', () => {
  const heartland = findScene((scene) => scene.ring === 'heartland' && scene.creatures.length > 0);
  const creature = heartland.scene.creatures[0]!;

  function slipFromIt() {
    // Strong enough for the gentle first day to leave the creature in the scene as drawn.
    const state = sagaAt(heartland.seed, heartland.cell, 0.5, 0.5, { energy: 1e6, maxEnergy: 1e6 });
    const fighting = perform(state, { kind: 'engage', creature: creature.id }).state;
    expect(fighting.fight).not.toBeNull();
    return perform(fighting, { kind: 'card', card: 'slip' }).state;
  }

  it('is remembered, and does not notice the hero again in the same visit', () => {
    const after = slipFromIt();
    expect(after.fight).toBeNull();
    expect(after.evaded).toContain(creature.id);
    const plan = (ignored: string[]) =>
      walkPlan(
        after.place,
        { u: creature.u, v: creature.v },
        after.hero.level,
        [creature],
        ignored,
      );
    expect(plan([]).noticedBy).not.toBeNull();
    expect(plan([...after.cleared, ...after.evaded]).noticedBy).toBeNull();
    const walked = perform(after, { kind: 'walk', u: creature.u, v: creature.v }).state;
    expect(walked.fightCreature).toBeNull();
  });

  it('may still be engaged on purpose', () => {
    const again = perform(slipFromIt(), { kind: 'engage', creature: creature.id });
    expect(again.state.fight).not.toBeNull();
  });

  it('is forgotten on the next visit to the cell', () => {
    const away = perform(slipFromIt(), { kind: 'cross', edge: 'east' }).state;
    expect(away.evaded).toEqual([]);
  });
});
