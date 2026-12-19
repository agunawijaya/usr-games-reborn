import type { Matrix4 } from 'three';
import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  DoubleSide,
} from 'three';
import { createRng } from '@usr-games/kit';
import { applySway } from './wind';

/** One planted thing in a field: where it stands and a stable random value for its tint. */
interface Plant {
  x: number;
  z: number;
  tint: number;
}

export interface FieldPlan {
  /** Seed label, so every field grows the same way each run. */
  seed: string;
  /** How many plants to try at full quality. */
  count: number;
  /** Half-size of the square they are scattered over. */
  extent: number;
  /** Chance in [0, 1] that a plant takes root at a point. */
  density(x: number, z: number): number;
  height(x: number, z: number): number;
  /** Paint for a plant at a point; `tint` is its own random value in [0, 1). */
  colour(x: number, z: number, tint: number, out: Color): void;
  /** Height range of a single plant. */
  size: [number, number];
  /** How dark a blade is at its root, where blades shade each other; 1 is no darker than the tip. */
  rootShade?: number;
}

/** A single blade: a curved, tapering strip whose normals all point up, so a field lights evenly. */
function bladeGeometry(segments = 4, rootShade = 0.42): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colours: number[] = [];
  const normals: number[] = [];
  for (let step = 0; step <= segments; step++) {
    const t = step / segments;
    const halfWidth = 0.045 * Math.pow(1 - t, 0.7) + 0.004;
    const lean = t * t * 0.16;
    for (const side of [-1, 1]) {
      positions.push(side * halfWidth, t, lean);
      uvs.push(side < 0 ? 0 : 1, t);
      // Darker at the root, where the blades shade each other.
      const shade = rootShade + (1 - rootShade) * Math.pow(t, 0.8);
      colours.push(shade, shade, shade);
      normals.push(0, 1, 0);
    }
  }
  const index: number[] = [];
  for (let step = 0; step < segments; step++) {
    const a = step * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

/** A flower: a short stem blade crowned by a five-petal head; the head sits at uv.y = 1. */
function flowerGeometry(): BufferGeometry {
  const stem = bladeGeometry(3);
  const positions = [...(stem.attributes.position!.array as Float32Array)];
  const uvs = [...(stem.attributes.uv!.array as Float32Array)];
  // A stem a shade darker than the grass round it, never a black spike under the head.
  const colours = [...(stem.attributes.color!.array as Float32Array)].map((c) => c * 0.75);
  const normals = [...(stem.attributes.normal!.array as Float32Array)];
  const index = [...(stem.index!.array as Uint16Array)];
  const centre = positions.length / 3;
  positions.push(0, 1.0, 0.17);
  uvs.push(0.5, 1);
  colours.push(1.25, 1.1, 0.6);
  normals.push(0, 1, 0);
  const petals = 10;
  for (let k = 0; k < petals; k++) {
    const angle = (k / petals) * Math.PI * 2;
    // Alternate long and short points so the rim reads as petals, not a disc.
    const reach = k % 2 === 0 ? 0.11 : 0.05;
    positions.push(
      Math.cos(angle) * reach,
      1.0 + Math.sin(angle) * reach * 0.8,
      0.16 + Math.sin(angle) * reach * 0.6,
    );
    uvs.push(0.5, 1);
    colours.push(1, 1, 1);
    normals.push(0, 1, 0);
  }
  for (let k = 0; k < petals; k++) {
    index.push(centre, centre + 1 + k, centre + 1 + ((k + 1) % petals));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

/** A fallen leaf lying flat: a pointed oval, gently cupped. */
function fallenLeafGeometry(): BufferGeometry {
  const positions: number[] = [0, 0.02, 0];
  const colours: number[] = [0.8, 0.8, 0.8];
  const outline = 9;
  for (let k = 0; k < outline; k++) {
    const angle = (k / outline) * Math.PI * 2;
    const point = Math.pow(Math.abs(Math.cos(angle)), 0.6);
    positions.push(Math.cos(angle) * 0.16, 0.005 + point * 0.02, Math.sin(angle) * 0.09);
    colours.push(1, 1, 1);
  }
  const index: number[] = [];
  for (let k = 0; k < outline; k++) index.push(0, 1 + ((k + 1) % outline), 1 + k);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.setAttribute(
    'normal',
    new Float32BufferAttribute(
      new Array(positions.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setAttribute(
    'uv',
    new Float32BufferAttribute(new Array((positions.length / 3) * 2).fill(0), 2),
  );
  geometry.setIndex(index);
  return geometry;
}

export type FieldKind = 'grass' | 'flowers' | 'litter';

/**
 * A field of instanced plants. The plan decides where they grow and how they are painted; the
 * field keeps each plant's spot and tint so it can be repainted for night without re-planting.
 */
export class Field {
  readonly mesh: InstancedMesh;
  private readonly plants: Plant[] = [];

  constructor(
    private plan: FieldPlan,
    kind: FieldKind,
    share: number,
  ) {
    const rng = createRng(plan.seed);
    const tries = Math.round(plan.count * share);
    const dummy = new Object3D();
    const matrices: Matrix4[] = [];
    for (let attempt = 0; attempt < tries; attempt++) {
      const x = rng.float(-plan.extent, plan.extent);
      const z = rng.float(-plan.extent, plan.extent);
      const tint = rng.next();
      const scale = rng.float(plan.size[0], plan.size[1]);
      const yaw = rng.float(0, Math.PI * 2);
      if (rng.next() > plan.density(x, z)) continue;
      dummy.position.set(x, plan.height(x, z) - (kind === 'litter' ? 0 : 0.03), z);
      if (kind === 'litter') {
        dummy.rotation.set(rng.float(-0.25, 0.25), yaw, rng.float(-0.25, 0.25));
        dummy.scale.setScalar(scale);
      } else {
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(scale * 0.9 + 0.1, scale, scale * 0.9 + 0.1);
      }
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
      this.plants.push({ x, z, tint });
    }

    const geometry =
      kind === 'grass'
        ? bladeGeometry(4, plan.rootShade)
        : kind === 'flowers'
          ? flowerGeometry()
          : fallenLeafGeometry();
    const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    if (kind !== 'litter') applySway(material, 'grass');
    this.mesh = new InstancedMesh(geometry, material, Math.max(1, matrices.length));
    this.mesh.count = matrices.length;
    matrices.forEach((matrix, i) => this.mesh.setMatrixAt(i, matrix));
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.receiveShadow = true;
    // Instances spread over the whole field; per-mesh culling would only ever hide all of them.
    this.mesh.frustumCulled = false;
    this.repaint(plan);
  }

  repaint(plan: FieldPlan): void {
    this.plan = plan;
    const colour = new Color();
    this.plants.forEach((plant, i) => {
      plan.colour(plant.x, plant.z, plant.tint, colour);
      this.mesh.setColorAt(i, colour);
    });
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  get size(): number {
    return this.plants.length;
  }
}
