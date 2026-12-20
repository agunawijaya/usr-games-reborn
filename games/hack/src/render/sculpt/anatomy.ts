import type { BoneSpec } from './sculpted';
import type { Part, Vec3 } from './sdf';

/**
 * Anatomy helpers for sculpting: mirrored pairs and four-legged rigs, so a species file reads as
 * a description of the animal rather than a list of coordinates. Creatures face +z, left is +x.
 */

export const mirror = (v: Vec3): Vec3 => [-v[0], v[1], v[2]];

/** Returns the part for the left side and its mirror for the right, on `L`/`R` bones. */
export function pair(make: (side: 1 | -1, suffix: 'L' | 'R') => Part | Part[]): Part[] {
  return [make(1, 'L'), make(-1, 'R')].flat();
}

export interface LegSpec {
  /** Where the leg joins the body (shoulder or hip), left side. */
  top: Vec3;
  /** Elbow (front) or stifle (hind). */
  middle: Vec3;
  /** Wrist (front) or hock (hind). */
  low: Vec3;
  /** Where the paw rests. */
  paw: Vec3;
  radii: [number, number, number, number];
  pawSize: Vec3;
  colour: number;
  /** A thick upper muscle (the haunch on hind legs, the shoulder on front legs). */
  muscle?: { centre: Vec3; r: Vec3 };
  parent: string;
  name: string;
}

/** Bones and shapes for a pair of legs. Bone names: `<name><L|R>`, `<name>Mid…`, `<name>Low…`. */
export function legPair(leg: LegSpec): { bones: BoneSpec[]; parts: Part[] } {
  const bones: BoneSpec[] = [];
  const parts: Part[] = [];
  for (const [side, suffix] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    const s = (v: Vec3): Vec3 => [v[0] * side, v[1], v[2]];
    const top = `${leg.name}${suffix}`;
    const mid = `${leg.name}Mid${suffix}`;
    const low = `${leg.name}Low${suffix}`;
    bones.push(
      { name: top, parent: leg.parent, at: s(leg.top) },
      { name: mid, parent: top, at: s(leg.middle) },
      { name: low, parent: mid, at: s(leg.low) },
    );
    const [r0, r1, r2, r3] = leg.radii;
    parts.push(
      {
        shape: { kind: 'cone', a: s(leg.top), b: s(leg.middle), ra: r0, rb: r1 },
        bone: top,
        colour: leg.colour,
        blend: r0 * 1.2,
      },
      {
        shape: { kind: 'cone', a: s(leg.middle), b: s(leg.low), ra: r1, rb: r2 },
        bone: mid,
        colour: leg.colour,
        blend: r1 * 0.6,
      },
      {
        shape: {
          kind: 'cone',
          a: s(leg.low),
          b: s([leg.paw[0], leg.paw[1] + leg.pawSize[1] * 0.4, leg.paw[2] - leg.pawSize[2] * 0.3]),
          ra: r2,
          rb: r3,
        },
        bone: low,
        colour: leg.colour,
        blend: r2 * 0.5,
      },
      {
        shape: { kind: 'ellipsoid', c: s(leg.paw), r: leg.pawSize },
        bone: low,
        colour: leg.colour,
        blend: r3 * 0.8,
      },
    );
    if (leg.muscle)
      parts.push({
        shape: { kind: 'ellipsoid', c: s(leg.muscle.centre), r: leg.muscle.r },
        bone: top,
        colour: leg.colour,
        blend: r0,
      });
  }
  return { bones, parts };
}

/** A chain of tapering cones along points, each on its own bone, for tails and long necks. */
export function chain(
  name: string,
  parent: string,
  points: readonly Vec3[],
  radius: (t: number) => number,
  colour: number,
  blend = 0.01,
): { bones: BoneSpec[]; parts: Part[] } {
  const bones: BoneSpec[] = [];
  const parts: Part[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const bone = `${name}${i + 1}`;
    bones.push({ name: bone, parent: i === 0 ? parent : `${name}${i}`, at: points[i]! });
    const t0 = i / (points.length - 1);
    const t1 = (i + 1) / (points.length - 1);
    parts.push({
      shape: { kind: 'cone', a: points[i]!, b: points[i + 1]!, ra: radius(t0), rb: radius(t1) },
      bone,
      colour,
      blend: i === 0 ? radius(0) * 1.4 : blend,
    });
  }
  return { bones, parts };
}

/** A paint-only part: colour without volume. */
export function paint(c: Vec3, r: Vec3, colour: number, soft?: number, turn?: Vec3): Part {
  return {
    shape: { kind: 'ellipsoid', c, r, ...(turn ? { turn } : {}) },
    bone: '',
    colour,
    paint: true,
    ...(soft !== undefined ? { soft } : {}),
  };
}
