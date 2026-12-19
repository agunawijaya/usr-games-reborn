import { describe, expect, it } from 'vitest';
import { testHero } from './combat-fixtures';
import { gentleMarker, gentlePick, isGentlePeriod, pickWanderer } from './gentle';
import { pickMonster } from './encounters';
import { createRng } from '@usr-games/kit';
import { GENTLE_LAST_CIRCLE, GENTLE_MIN_WIN, GENTLE_REDRAWS, GENTLE_UNTIL } from './mercy';
import { currentScene, newSaga, perform } from './saga';
import { openCells } from './saga-fixtures';
import { sceneContents } from './scenes';
import { threatOf } from './threat';
import type { Adventurer, Cell, SagaState } from './types';
import { cellKey, pointIn } from './world';

const newcomer = (): Adventurer =>
  testHero({ level: 0, might: 12, energy: 40, maxEnergy: 40, shield: 2, speed: 12, brains: 10 });

/** A new hero standing in the cell west of `cell`, ready to cross east into it. */
function standingWestOf(seed: string, cell: Cell): SagaState {
  const from = { cx: cell.cx - 1, cy: cell.cy };
  const base = newSaga(seed, newcomer());
  const point = pointIn(from, 0.5, 0.5);
  return {
    ...base,
    hero: { ...base.hero, x: point.x, y: point.y },
    place: { cell: from, u: 0.5, v: 0.5 },
    seen: [cellKey(from)],
    visits: { [cellKey(from)]: 1 },
    gentle: {},
  };
}

/** A seed and cell where the first-day kindness replaces what the original draw put in the scene. */
function findRedrawnCell(): { seed: string; cell: Cell } {
  for (let n = 0; n < 200; n++) {
    const seed = `redraw-${n}`;
    for (const cell of openCells()) {
      if (sceneContents(seed, cell, 1).creatures.length === 0) continue;
      if (gentleMarker(standingWestOf(seed, cell), cell, 1)) return { seed, cell };
    }
  }
  throw new Error('no redrawn scene found');
}

describe('the gentle first day', () => {
  const { seed, cell } = findRedrawnCell();
  const enter = () => perform(standingWestOf(seed, cell), { kind: 'cross', edge: 'east' }).state;

  it('stands aside when the Gentle start setting is off: the original draw, no sure slip', () => {
    const switched = perform(standingWestOf(seed, cell), { kind: 'gentle-start', on: false }).state;
    expect(switched.gentleStart).toBe(false);
    const entered = perform(switched, { kind: 'cross', edge: 'east' }).state;
    expect(entered.gentle).toEqual({});
    const original = sceneContents(seed, cell, entered.visits[cellKey(cell)]!);
    expect(currentScene(entered).creatures).toEqual(original.creatures);
    expect(perform(switched, { kind: 'seek-fight' }).state.fight?.fullDanger).toBe(true);
    const back = perform(switched, { kind: 'gentle-start', on: true }).state;
    expect(perform(back, { kind: 'seek-fight' }).state.fight?.fullDanger).toBeUndefined();
  });

  it('swaps in a creature the new hero beats more often, and records the pick for the visit', () => {
    const entered = enter();
    const visit = entered.visits[cellKey(cell)]!;
    const original = sceneContents(seed, cell, visit);
    const scene = currentScene(entered);
    expect(Object.keys(entered.gentle)).toHaveLength(1);
    // The pick was made with the hero as they stood on entering, before the move settled their numbers.
    const arriving = standingWestOf(seed, cell).hero;
    const chance = (monster: number) => threatOf(arriving, monster, scene.circle).winChance;
    const before = original.creatures.map((c) => chance(c.monster));
    const after = scene.creatures.map((c) => chance(c.monster));
    expect(after.every((value, slot) => value >= before[slot]!)).toBe(true);
    expect(after.some((value, slot) => value > before[slot]!)).toBe(true);
  });

  it('leaves where the creatures stand and every landmark exactly as the plain draw has them', () => {
    const entered = enter();
    const original = sceneContents(seed, cell, entered.visits[cellKey(cell)]!);
    const scene = currentScene(entered);
    expect(scene.creatures.map((c) => [c.id, c.u, c.v])).toEqual(
      original.creatures.map((c) => [c.id, c.u, c.v]),
    );
    expect(scene.landmarks).toEqual(original.landmarks);
  });

  it('is the same every time it is played', () => {
    expect(currentScene(enter())).toEqual(currentScene(enter()));
  });

  it('never changes what a visit holds, however the hero acts inside it', () => {
    let state = enter();
    const key = cellKey(cell);
    const visit = state.visits[key];
    const scene = currentScene(state);
    // Resting past the first day and levelling up must not move the visit's creatures.
    state.clock = { day: GENTLE_UNTIL.lastDay + 3, hour: 7 };
    state.hero.level = GENTLE_UNTIL.level + 5;
    const actions = [
      { kind: 'walk', u: 0.1, v: 0.1 },
      { kind: 'rest' },
      { kind: 'walk', u: 0.9, v: 0.9 },
      { kind: 'rest' },
    ] as const;
    for (const action of actions) {
      state = perform(state, action).state;
      if (state.fight || state.pending || state.ended || cellKey(state.place.cell) !== key) break;
      expect(state.visits[key]).toBe(visit);
      expect(currentScene(state)).toEqual(scene);
    }
  });

  it('does not touch a visit entered after the gentle period', () => {
    const late = standingWestOf(seed, cell);
    late.clock = { day: GENTLE_UNTIL.lastDay + 1, hour: 8 };
    late.hero.level = GENTLE_UNTIL.level + 1;
    const entered = perform(late, { kind: 'cross', edge: 'east' }).state;
    expect(entered.gentle).toEqual({});
    expect(currentScene(entered)).toEqual(
      sceneContents(seed, cell, entered.visits[cellKey(cell)]!),
    );
  });
});

describe('the gentle period', () => {
  it("covers the first day in the open rings and the hero's first levels, and nothing beyond", () => {
    expect(isGentlePeriod({ level: 99 }, GENTLE_UNTIL.lastDay, 1)).toBe(true);
    expect(isGentlePeriod({ level: 99 }, GENTLE_UNTIL.lastDay + 1, 1)).toBe(false);
    expect(isGentlePeriod({ level: GENTLE_UNTIL.level - 1 }, 50, 1)).toBe(true);
    expect(isGentlePeriod({ level: GENTLE_UNTIL.level }, 50, 1)).toBe(false);
    expect(isGentlePeriod({ level: 0 }, 1, GENTLE_LAST_CIRCLE + 1)).toBe(false);
  });
});

describe('gentlePick', () => {
  it('keeps the first draw when the hero beats it often enough', () => {
    const hero = testHero();
    let draws = 0;
    expect(gentlePick(hero, 1, 14, () => ++draws)).toBe(14);
    expect(threatOf(hero, 14, 1).winChance).toBeGreaterThanOrEqual(GENTLE_MIN_WIN);
    expect(draws).toBe(0);
  });

  it('keeps the strongest of the draws when none clears the line', () => {
    const hero = newcomer();
    const strong = [60, 70, 80, 90];
    let draws = 0;
    const kept = gentlePick(hero, 2, strong[0]!, () => strong[++draws % strong.length]!);
    expect(draws).toBe(GENTLE_REDRAWS);
    const best = Math.max(...strong.map((monster) => threatOf(hero, monster, 2).winChance));
    expect(threatOf(hero, kept, 2).winChance).toBe(best);
  });
});

describe('wandering creatures', () => {
  const stateOn = (day: number, level: number): SagaState => {
    const base = newSaga('wander', { ...newcomer(), level });
    return { ...base, clock: { day, hour: 9 } };
  };
  const grown = GENTLE_UNTIL.level;

  it('are the original draw once the gentle period is over', () => {
    const later = stateOn(GENTLE_UNTIL.lastDay + 5, grown);
    for (let n = 0; n < 20; n++) {
      expect(pickWanderer(later, 2, createRng(`w${n}`))).toBe(
        pickMonster(2, false, createRng(`w${n}`)),
      );
    }
  });

  it('are drawn the same way every time inside it, and never worse for the hero', () => {
    const first = stateOn(1, 0);
    for (let n = 0; n < 20; n++) {
      const kept = pickWanderer(first, 2, createRng(`w${n}`));
      expect(pickWanderer(first, 2, createRng(`w${n}`))).toBe(kept);
      const drawn = pickMonster(2, false, createRng(`w${n}`));
      expect(threatOf(first.hero, kept, 2).winChance).toBeGreaterThanOrEqual(
        threatOf(first.hero, drawn, 2).winChance,
      );
    }
  });
});
