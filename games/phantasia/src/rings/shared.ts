import type { Color } from 'three';
import { DoubleSide, Mesh, MeshLambertMaterial, MathUtils, type CatmullRomCurve3 } from 'three';
import type { ShapeBuilder } from '../world/builder';
import { applySway } from '../world/wind';

/** 0 below `from`, 1 above `to`, smooth in between. */
export const rise = (x: number, from: number, to: number): number =>
  MathUtils.smoothstep(x, from, to);

/** A curve sampled into points, for fast nearest-distance tests while shaping land. */
export class SampledCurve {
  private readonly xs: number[] = [];
  private readonly zs: number[] = [];

  constructor(curve: CatmullRomCurve3, samples = 90) {
    for (const point of curve.getSpacedPoints(samples)) {
      this.xs.push(point.x);
      this.zs.push(point.z);
    }
  }

  distance(x: number, z: number): number {
    let best = Infinity;
    for (let i = 0; i < this.xs.length; i++) {
      const dx = x - this.xs[i]!;
      const dz = z - this.zs[i]!;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }
}

/** Bark and leaves built by tree growers become two meshes: still wood and swaying foliage. */
export function treeMeshes(bark: ShapeBuilder, leaves: ShapeBuilder): Mesh[] {
  const meshes: Mesh[] = [];
  if (!bark.isEmpty) {
    const wood = new Mesh(
      bark.build(),
      applySway(new MeshLambertMaterial({ vertexColors: true }), 'foliage'),
    );
    wood.castShadow = true;
    wood.receiveShadow = true;
    meshes.push(wood);
  }
  if (!leaves.isEmpty) {
    const foliage = new Mesh(
      leaves.build(),
      applySway(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 'foliage'),
    );
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    meshes.push(foliage);
  }
  return meshes;
}

/** Mixes two colours by `t`, into a new colour. */
export const mixColour = (a: Color, b: Color, t: number): Color =>
  a.clone().lerp(b, MathUtils.clamp(t, 0, 1));
