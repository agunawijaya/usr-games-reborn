import { describe, expect, it } from 'vitest';
import { isDropped } from '../data/monster-names';
import { sceneContents } from './scenes';
import { cellKey } from './world';

describe('sceneContents', () => {
  it('is deterministic and varies by visit', () => {
    const cell = { cx: 1, cy: 2 };
    expect(sceneContents('realm', cell, 0)).toEqual(sceneContents('realm', cell, 0));
    expect(sceneContents('realm', cell, 0).seed).toBe('realm:scene:1,2:0');
    expect(sceneContents('realm', cell, 1).seed).not.toBe(sceneContents('realm', cell, 0).seed);
  });

  it('puts the throne hill and no creatures at the centre', () => {
    const scene = sceneContents('realm', { cx: 0, cy: 0 }, 0);
    expect(scene.landmarks).toEqual([{ kind: 'throne-hill', u: 0.5, v: 0.5 }]);
    expect(scene.creatures).toEqual([]);
  });

  it('puts a trading post in post cells', () => {
    const scene = sceneContents('realm', { cx: 2, cy: 2 }, 0);
    expect(scene.landmarks.map((l) => l.kind)).toEqual(['trading-post']);
  });

  it('follows the ring rules across many cells', () => {
    let waymarkers = 0;
    let carts = 0;
    let heartlandCells = 0;
    let woodPairs = 0;
    let woodCells = 0;
    for (let cx = -14; cx <= 14; cx++) {
      for (let cy = -14; cy <= 14; cy++) {
        const cell = { cx, cy };
        if (cx === 0 && cy === 0) continue;
        const scene = sceneContents('rules', cell, 0);
        for (const creature of scene.creatures) {
          expect(isDropped(creature.monster)).toBe(false);
          expect(creature.id.startsWith(`${cellKey(cell)}:0:`)).toBe(true);
          expect(creature.u).toBeGreaterThanOrEqual(0.2);
          expect(creature.u).toBeLessThanOrEqual(0.8);
          for (const landmark of scene.landmarks) {
            expect(
              Math.hypot(creature.u - landmark.u, creature.v - landmark.v),
            ).toBeGreaterThanOrEqual(0.18);
          }
        }
        if (scene.ring === 'heartland') {
          heartlandCells++;
          expect(scene.creatures.length).toBeLessThanOrEqual(1);
          for (const creature of scene.creatures) {
            expect(creature.monster).toBeGreaterThanOrEqual(14);
            expect(creature.monster).toBeLessThanOrEqual(38);
            expect(creature.notice).toBe(0.12);
          }
          if (scene.landmarks.some((l) => l.kind === 'waymarker')) waymarkers++;
        }
        if (scene.ring === 'ember-wood') {
          woodCells++;
          expect(scene.creatures.length).toBeGreaterThanOrEqual(1);
          expect(scene.creatures.length).toBeLessThanOrEqual(2);
          if (scene.creatures.length === 2) woodPairs++;
        }
        if (scene.landmarks.some((l) => l.kind === 'cart')) {
          carts++;
          expect(scene.landmarks).toHaveLength(1);
        }
      }
    }
    expect(heartlandCells).toBeGreaterThan(5);
    expect(waymarkers).toBeGreaterThan(0);
    expect(carts).toBeGreaterThan(0);
    expect(woodPairs).toBeGreaterThan(woodCells * 0.2);
    expect(woodPairs).toBeLessThan(woodCells * 0.6);
  });
});
