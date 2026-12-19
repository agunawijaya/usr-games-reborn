import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { createRng } from '@usr-games/kit';
import { PaperStock } from '../paper/materials';
import { Idles } from '../book/idles';
import { buildBear } from './bear';
import { buildBird } from './bird';
import { buildDragon } from './dragon';
import { buildDwarf } from './dwarf';
import { buildPirate } from './pirate';
import { buildTroll } from './troll';
import { Beat, idleOf, outAndBack, stillForever } from './idle';

const CREATURES = {
  bird: (stock: PaperStock) => buildBird(stock, createRng('idle-bird')).root,
  dragon: (stock: PaperStock) => buildDragon(stock, createRng('idle-dragon')).root,
  troll: (stock: PaperStock) => buildTroll(stock, createRng('idle-troll')).root,
  dwarf: (stock: PaperStock) => buildDwarf(stock, createRng('idle-dwarf')).root,
  pirate: (stock: PaperStock) => buildPirate(stock, createRng('idle-pirate')).root,
  bear: (stock: PaperStock) => buildBear(stock, createRng('idle-bear')).root,
};

/** Every rotation and position in a puppet, so two poses can be compared. */
function pose(root: Group): number[] {
  const values: number[] = [];
  root.traverse((part) => {
    values.push(...part.position.toArray(), ...part.rotation.toArray().slice(0, 3).map(Number));
    values.push(part.visible ? 1 : 0);
  });
  return values;
}

describe('a beat', () => {
  it('moves at moments that depend on the clock alone, however often it is asked', () => {
    const often = new Beat(createRng('beat'), [1, 3], 0.5);
    const seldom = new Beat(createRng('beat'), [1, 3], 0.5);
    const seen: number[] = [];
    for (let t = 0; t <= 40; t += 1 / 60) seen.push(often.at(t));
    // Asked only at whole seconds, the other beat agrees with the first at each of them.
    for (let t = 0; t <= 40; t += 1) {
      expect(seldom.at(t)).toBeCloseTo(seen[Math.round(t * 60)]!, 6);
    }
    expect(seen.filter((u) => u >= 0).length).toBeGreaterThan(0);
  });

  it('holds between its snap out and its settle back', () => {
    expect(outAndBack(-1)).toBe(0);
    expect(outAndBack(0.5)).toBe(1);
    expect(outAndBack(1)).toBeCloseTo(0, 6);
  });
});

describe('the breath of life', () => {
  for (const [name, build] of Object.entries(CREATURES)) {
    it(`gives the ${name} loops that move it and rest it back where it stood`, () => {
      const root = build(new PaperStock());
      const idle = idleOf(root);
      expect(idle).toBeDefined();
      const standing = pose(root);
      const cues: string[] = [];
      const poses = new Set<string>();
      for (let t = 0; t < 20; t += 0.1) {
        idle!.run({ now: t, since: t, cue: (cue) => cues.push(cue) });
        poses.add(
          pose(root)
            .map((x) => x.toFixed(3))
            .join(),
        );
      }
      expect(poses.size).toBeGreaterThan(5);
      idle!.rest();
      expect(pose(root)).toEqual(standing);
      if (name === 'bird') expect(cues).toContain('bird-song');
    });
  }

  it('keeps the slain dragon still', () => {
    const root = CREATURES.dragon(new PaperStock());
    stillForever(root);
    expect(idleOf(root)).toBeUndefined();
  });

  it('runs nothing with reduced motion', () => {
    const stock = new PaperStock();
    const room = new Group().add(CREATURES.troll(stock));
    const idles = new Idles(() => undefined);
    const standing = pose(room);
    for (let t = 0; t < 10; t += 0.1) idles.run(room, t, true);
    expect(pose(room)).toEqual(standing);
  });
});
