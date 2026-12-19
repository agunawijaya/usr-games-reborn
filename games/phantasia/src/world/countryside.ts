import {
  BufferAttribute,
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '@usr-games/kit';
import { ShapeBuilder, limbPath } from './builder';
import { Farmstead } from './farmstead';
import { FieldNoise } from './noise';
import { applySway } from './wind';

/**
 * The farmed country beyond a Heartland meadow: rolling hills quilted into fields, bound by
 * hedgerows, with hedgerow oaks and copses on the crests. It gives the meadow a middle distance,
 * so the land reads as a country people live in, not a lawn in front of a backdrop.
 */

const hex = (value: number) => new Color(value);

/** A crop as a painter sees it from a hill away: its colour, and drill rows where it has them. */
interface Crop {
  colour: Color;
  rows?: { colour: Color; spacing: number };
  /** How often this crop turns up, against the others. */
  weight: number;
}

const SPRING_CROPS: Crop[] = [
  { colour: hex(0x6f9a3c), weight: 3 },
  { colour: hex(0x5d8a37), weight: 2 },
  { colour: hex(0x86ab48), weight: 2 },
  { colour: hex(0xa9b25c), weight: 2 },
  { colour: hex(0x8dbb4d), rows: { colour: hex(0x6a9638), spacing: 1.7 }, weight: 2 },
  { colour: hex(0x8f6d4b), rows: { colour: hex(0x6c5037), spacing: 1.2 }, weight: 1 },
  { colour: hex(0xd5c246), weight: 0.6 },
];
const HEDGE_GROUND = hex(0x3d5a29);
const HEADLAND = hex(0x9cb05a);

/** Integer hash to [0, 1): the same field always grows the same crop. */
function hash(i: number, j: number, salt: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function saltOf(seed: string): number {
  let h = 2166136261;
  for (let k = 0; k < seed.length; k++) h = Math.imul(h ^ seed.charCodeAt(k), 16777619);
  return h >>> 0;
}

export interface FieldSample {
  /** Which field: stable for the whole field. */
  id: number;
  /** Distance to the nearest field edge, where the hedge grows. */
  edge: number;
  /** Position along the field's own rows. */
  across: number;
}

/**
 * Fields as a jittered quilt of irregular shapes (the cells of scattered field corners), turned to
 * a seeded angle so the boundaries never line up with the scene's axes.
 */
export class Quilt {
  private readonly salt: number;
  private readonly cos: number;
  private readonly sin: number;
  private readonly noise: FieldNoise;
  private readonly totalWeight = SPRING_CROPS.reduce((sum, crop) => sum + crop.weight, 0);

  constructor(
    seed: string,
    /** Typical width of a field. */
    private readonly spacing = 27,
  ) {
    this.salt = saltOf(seed);
    const angle = hash(1, 2, this.salt) * Math.PI;
    this.cos = Math.cos(angle);
    this.sin = Math.sin(angle);
    this.noise = new FieldNoise(`${seed}-quilt`);
  }

  sample(x: number, z: number): FieldSample {
    // A little wobble, so hedges wander as old field boundaries do.
    const wx = x + (this.noise.at(x * 0.03, z * 0.03) - 0.5) * 7;
    const wz = z + (this.noise.at(x * 0.03 + 17, z * 0.03) - 0.5) * 7;
    const u = (wx * this.cos - wz * this.sin) / this.spacing;
    const v = (wx * this.sin + wz * this.cos) / this.spacing;
    const ci = Math.floor(u);
    const cj = Math.floor(v);
    let best = Infinity;
    let second = Infinity;
    let id = 0;
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const i = ci + di;
        const j = cj + dj;
        const su = i + 0.15 + 0.7 * hash(i, j, this.salt);
        const sv = j + 0.15 + 0.7 * hash(j, i, this.salt + 7);
        const d = Math.hypot(u - su, v - sv);
        if (d < best) {
          second = best;
          best = d;
          id = (i * 73856093) ^ (j * 19349663);
        } else if (d < second) second = d;
      }
    }
    const turn = hash(id, 5, this.salt) * Math.PI;
    return {
      id,
      edge: ((second - best) / 2) * this.spacing,
      across: wx * Math.cos(turn) + wz * Math.sin(turn),
    };
  }

  cropOf(id: number): Crop {
    let pick = hash(id, 11, this.salt) * this.totalWeight;
    for (const crop of SPRING_CROPS) {
      pick -= crop.weight;
      if (pick <= 0) return crop;
    }
    return SPRING_CROPS[0]!;
  }

  /** The ground's paint over farmland: crop, drill rows, a pale headland, then the hedge's foot. */
  paint(x: number, z: number, out: Color): void {
    const field = this.sample(x, z);
    const crop = this.cropOf(field.id);
    out.copy(crop.colour);
    if (crop.rows) {
      const row = 0.5 + 0.5 * Math.sin((field.across / crop.rows.spacing) * Math.PI * 2);
      out.lerp(crop.rows.colour, row * 0.55);
    }
    const mottle = this.noise.fbm(x * 0.09, z * 0.09, 3);
    out.multiplyScalar(0.9 + mottle * 0.2);
    if (field.edge < 3) out.lerp(HEADLAND, (1 - field.edge / 3) * 0.35);
    if (field.edge < 1.4) out.lerp(HEDGE_GROUND, 1 - field.edge / 1.4);
  }
}

export interface CountrysidePlan {
  seed: string;
  /** The land's height, the meadow's included: the hills rise out of it, so no seam shows. */
  height(x: number, z: number): number;
  quilt: Quilt;
  /** Hedges and trees grow from here outwards; nearer is the meadow. */
  from: number;
  /** The farmland ends here, under the far blue hills. */
  to: number;
  /** Where the ground mesh begins: just inside the meadow's own square, hidden beneath it. */
  groundFrom: number;
  /** Bushes and trees scale with the quality setting. */
  share: number;
}

const LEAVES = [hex(0x3f6a28), hex(0x527d2c), hex(0x5f8a31), hex(0x46722b)];
const LEAF_SHADE = hex(0x1f3519);
const BARK = hex(0x6b5d4c);
const BARK_DARK = hex(0x3a3127);

/** A bush in a hedgerow: a lumpy mound, light on top and shaded beneath; its hue comes per bush. */
function bushGeometry(): BufferGeometry {
  const raw = new IcosahedronGeometry(1, 1);
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const shape = mergeVertices(raw);
  raw.dispose();
  const positions = shape.attributes.position as BufferAttribute;
  const colours = new Float32Array(positions.count * 3);
  const sway = new Float32Array(positions.count);
  const lumps = new FieldNoise('hedge-bush');
  const point = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.set(positions.getX(i), positions.getY(i), positions.getZ(i)).normalize();
    // Lumpy and flat-topped, wider than tall: a hedge is cut, not grown into balls.
    const lump = 0.72 + 0.5 * lumps.at(point.x * 2.1 + 4, point.z * 2.1 + point.y * 1.7);
    const top = Math.min(point.y, 0.55 + 0.25 * lumps.at(point.x * 3 + 9, point.z * 3));
    positions.setXYZ(
      i,
      point.x * lump * 1.25,
      Math.max(-0.35, top) * lump * 0.75 + 0.3,
      point.z * lump,
    );
    // The shade underneath is painted in, so a far hedge keeps its weight without shadows.
    const light = 0.45 + 0.55 * Math.max(0, point.y * 0.6 + 0.45);
    colours.set([light, light, light], i * 3);
    sway[i] = Math.max(0, point.y) * 0.15;
  }
  shape.setAttribute('color', new BufferAttribute(colours, 3));
  shape.setAttribute('sway', new BufferAttribute(sway, 1));
  shape.computeVertexNormals();
  return shape;
}

/** An oak seen from a field away: a leaning trunk and a crown of a few heavy, shaded masses. */
function growFarOak(
  bark: ShapeBuilder,
  leaves: ShapeBuilder,
  base: Vector3,
  rng: Rng,
  scale: number,
): void {
  const trunkHeight = rng.float(2.6, 3.6) * scale;
  const trunk = limbPath(
    base,
    new Vector3(rng.float(-0.15, 0.15), 1, rng.float(-0.15, 0.15)),
    trunkHeight,
    3,
    rng,
    0.08,
  );
  bark.tube(
    trunk,
    trunk.map((_, k) => (0.32 - k * 0.05) * scale),
    (info, out) => out.copy(BARK).lerp(BARK_DARK, info.groove * 0.6 + 0.2),
    { sides: 6 },
  );
  const crown = trunk[trunk.length - 1]!.clone().setY(trunk[trunk.length - 1]!.y + 1.4 * scale);
  const tone = LEAVES[rng.int(0, LEAVES.length - 1)]!;
  const masses = rng.int(5, 7);
  for (let k = 0; k < masses; k++) {
    const angle = (k / masses) * Math.PI * 2 + rng.float(-0.3, 0.3);
    const reach = k === 0 ? 0 : rng.float(1.0, 1.9) * scale;
    const centre = crown
      .clone()
      .add(
        new Vector3(Math.cos(angle) * reach, rng.float(-0.6, 0.9) * scale, Math.sin(angle) * reach),
      );
    leaves.clump(
      centre,
      rng.float(1.3, 1.9) * scale,
      0.82,
      rng,
      (info, out) => {
        const up = info.outward.y * 0.5 + 0.5;
        out.copy(LEAF_SHADE).lerp(tone, 0.35 + up * 0.75);
      },
      0.35,
      1,
    );
  }
}

/** The ground of the farmland: a ring of land from just inside the meadow's edge out to the hills. */
function farmGround(plan: CountrysidePlan): Mesh {
  const radial = 200;
  const steps = 34;
  const geometry = new PlaneGeometry(1, 1, radial, steps);
  const positions = geometry.attributes.position as BufferAttribute;
  const colours = new Float32Array(positions.count * 3);
  const colour = new Color();
  for (let i = 0; i < positions.count; i++) {
    const angle = (positions.getX(i) + 0.5) * Math.PI * 2;
    // Rings bunch up near the meadow, where the eye sees the most.
    const t = Math.pow(positions.getY(i) + 0.5, 1.6);
    const r = plan.groundFrom + (plan.to - plan.groundFrom) * t;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    // A hand's breadth below the meadow, so where the two overlap the meadow is the one seen.
    positions.setXYZ(i, x, plan.height(x, z) - 0.35, z);
    plan.quilt.paint(x, z, colour);
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  geometry.deleteAttribute('uv');
  geometry.computeVertexNormals();
  // The plane's triangles face up once laid out this way round; flip if they would face down.
  const normals = geometry.attributes.normal as BufferAttribute;
  if (normals.getY(Math.floor(normals.count / 2)) < 0) {
    const index = geometry.index!;
    for (let k = 0; k < index.count; k += 3) {
      const a = index.getX(k + 1);
      index.setX(k + 1, index.getX(k + 2));
      index.setX(k + 2, a);
    }
    geometry.computeVertexNormals();
  }
  const material = new MeshLambertMaterial({ vertexColors: true });
  applySway(material, 'ground');
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** A yard needs this much room clear of hedges. */
const YARD_ROOM = 17;

/** The farmland group: ground, hedgerows, hedgerow oaks, copses and a farmstead or two. */
export class Countryside {
  readonly group = new Group();
  private readonly farms: Farmstead[] = [];
  private readonly yards: { x: number; z: number }[] = [];

  constructor(plan: CountrysidePlan) {
    const rng = createRng(`${plan.seed}-country`);
    this.group.add(farmGround(plan));
    this.placeFarmsteads(plan, rng);
    this.group.add(this.hedgerows(plan, rng));
    const bark = new ShapeBuilder();
    const leaves = new ShapeBuilder();
    this.hedgerowOaks(plan, rng, bark, leaves);
    this.copses(plan, rng, bark, leaves);
    for (const mesh of farTreeMeshes(bark, leaves)) this.group.add(mesh);
  }

  /** Bushes along every field edge between `from` and `to`, a bush every couple of metres. */
  private hedgerows(plan: CountrysidePlan, rng: Rng): InstancedMesh {
    const step = 1.5;
    const spots: [number, number, number][] = [];
    const gaps = new FieldNoise(`${plan.seed}-hedge-gaps`);
    for (let x = -plan.to; x <= plan.to; x += step) {
      for (let z = -plan.to; z <= plan.to; z += step) {
        const r = Math.hypot(x, z);
        if (r < plan.from || r > plan.to - 6) continue;
        const px = x + rng.float(-0.5, 0.5);
        const pz = z + rng.float(-0.5, 0.5);
        if (plan.quilt.sample(px, pz).edge > 0.6) continue;
        if (this.yards.some((yard) => Math.hypot(px - yard.x, pz - yard.z) < YARD_ROOM)) continue;
        if (rng.next() > plan.share * 0.5 + 0.5) continue;
        // Old hedges grow gappy in places, where cattle pushed through or a gate once stood.
        if (gaps.at(px * 0.05, pz * 0.05) < 0.22) continue;
        spots.push([px, pz, r]);
        // Here and there the hedge is thick: a second bush beside the first.
        if (rng.chance(0.3)) spots.push([px + rng.float(-1.2, 1.2), pz + rng.float(-1.2, 1.2), r]);
      }
    }
    const material = new MeshLambertMaterial({ vertexColors: true });
    applySway(material, 'foliage');
    const mesh = new InstancedMesh(bushGeometry(), material, Math.max(1, spots.length));
    const dummy = new Object3D();
    const tint = new Color();
    spots.forEach(([x, z, r], k) => {
      // Hedges further off are kept a little fuller, so the field pattern still reads up the hills.
      const grow = 1 + 0.6 * ((r - plan.from) / (plan.to - plan.from));
      const size = rng.next() < 0.12 ? rng.float(1.6, 2.2) : rng.float(0.75, 1.35);
      dummy.position.set(x, plan.height(x, z) - rng.float(0.15, 0.5), z);
      dummy.rotation.set(rng.float(-0.12, 0.12), rng.float(0, Math.PI * 2), rng.float(-0.12, 0.12));
      dummy.scale.set(
        size * rng.float(1.0, 1.6) * grow,
        size * rng.float(0.8, 1.3) * grow,
        size * rng.float(0.9, 1.3) * grow,
      );
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
      mesh.setColorAt(
        k,
        tint.copy(LEAVES[rng.int(0, LEAVES.length - 1)]!).multiplyScalar(rng.float(0.85, 1.1)),
      );
    });
    mesh.count = spots.length;
    mesh.frustumCulled = false;
    return mesh;
  }

  /** By night the farm windows hold a warm light. */
  setNight(night: boolean): void {
    for (const farm of this.farms) farm.setNight(night);
  }

  /**
   * One or two farmsteads on gentle ground, out where the camera usually looks (north, over the
   * meadow), each turned to face the meadow down its lane.
   */
  private placeFarmsteads(plan: CountrysidePlan, rng: Rng): void {
    const wanted = rng.chance(0.55) ? 2 : 1;
    for (let attempt = 0; attempt < 80 && this.farms.length < wanted; attempt++) {
      const bearing = rng.float(-1.1, 1.1);
      const r = rng.float(66, 100);
      const x = Math.sin(bearing) * r;
      const z = -Math.cos(bearing) * r;
      const ground = plan.height(x, z);
      const slope = Math.max(
        Math.abs(plan.height(x + 7, z) - ground),
        Math.abs(plan.height(x, z + 7) - ground),
      );
      if (slope > 2.4) continue;
      if (this.yards.some((yard) => Math.hypot(x - yard.x, z - yard.z) < 45)) continue;
      const farm = new Farmstead(rng);
      farm.group.position.set(x, ground - 0.15, z);
      farm.group.rotation.y = Math.atan2(-x, -z);
      this.group.add(farm.group);
      this.farms.push(farm);
      this.yards.push({ x, z });
    }
  }

  /** Here and there an oak stands in the hedge, as they do where nobody cut them. */
  private hedgerowOaks(
    plan: CountrysidePlan,
    rng: Rng,
    bark: ShapeBuilder,
    leaves: ShapeBuilder,
  ): void {
    let wanted = Math.round(70 * (0.5 + plan.share * 0.5));
    for (let attempt = 0; attempt < 2400 && wanted > 0; attempt++) {
      const angle = rng.float(0, Math.PI * 2);
      const r = rng.float(plan.from + 4, plan.to - 12);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      if (plan.quilt.sample(x, z).edge > 0.5) continue;
      growFarOak(
        bark,
        leaves,
        new Vector3(x, plan.height(x, z) - 0.2, z),
        rng,
        rng.float(0.9, 1.3),
      );
      wanted -= 1;
    }
  }

  /** A few copses on the higher ground: woods left standing where the plough never reached. */
  private copses(plan: CountrysidePlan, rng: Rng, bark: ShapeBuilder, leaves: ShapeBuilder): void {
    for (let copse = 0; copse < 5; copse++) {
      const angle = rng.float(0, Math.PI * 2);
      const r = rng.float(plan.from + 30, plan.to - 18);
      const cx = Math.cos(angle) * r;
      const cz = Math.sin(angle) * r;
      const trees = rng.int(5, 9);
      for (let k = 0; k < trees; k++) {
        const x = cx + rng.float(-9, 9);
        const z = cz + rng.float(-9, 9);
        growFarOak(
          bark,
          leaves,
          new Vector3(x, plan.height(x, z) - 0.2, z),
          rng,
          rng.float(1.0, 1.5),
        );
      }
    }
  }
}

/** Far trees: still bark and swaying crowns, without the near trees' shadow cost. */
function farTreeMeshes(bark: ShapeBuilder, leaves: ShapeBuilder): Mesh[] {
  const meshes: Mesh[] = [];
  if (!bark.isEmpty)
    meshes.push(
      new Mesh(bark.build(), applySway(new MeshLambertMaterial({ vertexColors: true }), 'foliage')),
    );
  if (!leaves.isEmpty)
    meshes.push(
      new Mesh(
        leaves.build(),
        applySway(new MeshLambertMaterial({ vertexColors: true }), 'foliage'),
      ),
    );
  return meshes;
}
