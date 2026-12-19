import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PointLight,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import { createRng, type Rng } from '@usr-games/kit';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { blob, line, surface, sweep } from '../actors/rig/sculpt';
import type { Painter } from '../actors/rig/skin-builder';
import { ShapeBuilder } from './builder';
import { FieldNoise } from './noise';
import { stoneMesh, stonePainter, type StonePaint } from './props';

/**
 * A hermit's hut: a round hut of dry-laid fieldstone, corbelled in a little as it rises, under a
 * cone of turf held down by ropes weighted with stones at the eave. A plank door stands ajar on a
 * firelit inside; a bench by the door, a woodpile and a chopping block, a herb bed in a wattle
 * fence. Each ring dresses it in its own ground: heather, salt grass, snow, ash.
 */
export interface HutPaint {
  stone: StonePaint;
  turf: Color;
  turfDark: Color;
  /** The roof's flowers, if any: heather on the moor, thrift by the sea. */
  bloom: Color | null;
  soil: Color;
  wood: Color;
  woodDark: Color;
  /** What settles on the roof's top faces (snow, ash) and how much of it. */
  dust: { colour: Color; amount: number };
}

const hex = (value: number) => new Color(value);
const STONE: StonePaint = {
  stone: hex(0x958e80),
  stoneDark: hex(0x5a554c),
  lichen: hex(0xc4bd92),
  moss: hex(0x5b6a32),
};
const BASE: HutPaint = {
  stone: STONE,
  turf: hex(0x627c36),
  turfDark: hex(0x3c5022),
  bloom: hex(0xd8c25a),
  soil: hex(0x4a3626),
  wood: hex(0x7a5a3c),
  woodDark: hex(0x3e2c1e),
  dust: { colour: hex(0xffffff), amount: 0 },
};

/** The hut as each ring would build it. */
export function hutPaintFor(ring: string): HutPaint {
  switch (ring) {
    case 'stonefold':
      return { ...BASE, turf: hex(0x6a7140), turfDark: hex(0x434a28), bloom: hex(0x8a5c86) };
    case 'saltreach':
      return {
        ...BASE,
        stone: { ...STONE, stone: hex(0xa8a294), lichen: hex(0xd6cf9a) },
        turf: hex(0x7c7f4c),
        turfDark: hex(0x52552f),
        bloom: hex(0xd9a0b4),
      };
    case 'frostwall':
      return { ...BASE, turf: hex(0x55663a), bloom: null, dust: { colour: hex(0xf2f5f8), amount: 1 } };
    case 'cinder-barrens':
      return {
        ...BASE,
        stone: { stone: hex(0x5a5658), stoneDark: hex(0x2e2b2c), lichen: hex(0x8a8478), moss: hex(0x4e4a3a) },
        turf: hex(0x56523e),
        turfDark: hex(0x34322a),
        bloom: null,
        dust: { colour: hex(0x8e8882), amount: 0.6 },
      };
    case 'last-mile':
      return {
        ...BASE,
        stone: { ...STONE, stone: hex(0x8e8c88), lichen: hex(0xb8b8a8) },
        turf: hex(0x5c6450),
        turfDark: hex(0x3a4034),
        bloom: null,
      };
    default:
      return BASE;
  }
}

const RADIUS = 1.8;
const WALL_HEIGHT = 1.5;
const COURSES = 7;
/** The doorway faces +z, the way the camera looks from; half its width as an angle round the wall. */
const DOOR_HALF = 0.25;
const DOOR_ANGLE = 0;
/** Where the hermit sits, on the bench to the left of the door (hut-local). */
export const HERMIT_SEAT = new Vector3(-1.35, 0.46, 1.95);
export const HERMIT_SEAT_TURN = 0.55;

const turfNoise = new FieldNoise('hut-turf');
const tilt = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle);
const UP = new Vector3(0, 1, 0);

function add(builder: MeshBuilder, geometry: BufferGeometry, paint: Painter | Color, at: Vector3, turn = new Quaternion()): void {
  builder.add(geometry, paint, new Matrix4().compose(at, turn, new Vector3(1, 1, 1)));
  geometry.dispose();
}

/** A point on the wall's face at an angle round the hut (0 is the door, at +z). */
function round(angle: number, radius: number, y: number): Vector3 {
  return new Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
}

export class HermitHut {
  readonly group = new Group();
  private readonly fire: PointLight;
  private readonly inside: MeshLambertMaterial;

  constructor(paint: HutPaint, seed: string) {
    const rng = createRng(`hut:${seed}`);
    const stones = new ShapeBuilder();
    const wood = new MeshBuilder();
    const turf = new MeshBuilder();
    // Tufts and herbs keep their own vertex colours, in a mesh of their own.
    const foliage = new ShapeBuilder();
    this.walls(stones, paint, rng);
    this.roof(turf, stones, foliage, paint, rng);
    this.door(wood, stones, paint);
    this.bench(wood, stones, paint);
    this.woodpile(wood, paint, rng);
    this.herbBed(wood, turf, foliage, paint, rng);

    // The packing behind the stones, and the dark inside seen through the doorway; at night the
    // fire within warms it.
    this.inside = new MeshLambertMaterial({ color: 0x3a3028, side: DoubleSide, emissive: 0x000000 });
    const core = new Mesh(
      new CylinderGeometry(RADIUS - 0.2, RADIUS - 0.14, WALL_HEIGHT, 24, 1, true, DOOR_ANGLE + DOOR_HALF + 0.05, Math.PI * 2 - (DOOR_HALF + 0.05) * 2),
      this.inside,
    );
    core.position.y = WALL_HEIGHT / 2;
    const floor = new Mesh(new CylinderGeometry(RADIUS - 0.18, RADIUS - 0.18, 0.04, 24), this.inside);
    floor.position.y = 0.02;
    this.group.add(core, floor);

    this.group.add(stoneMesh(stones));
    const leaves = new Mesh(foliage.build(), new MeshLambertMaterial({ vertexColors: true }));
    leaves.castShadow = true;
    leaves.receiveShadow = true;
    this.group.add(leaves);
    for (const builder of [wood, turf]) {
      const mesh = new Mesh(builder.build(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    this.fire = new PointLight(0xffa04a, 0, 7, 1.8);
    this.fire.position.set(0, 0.6, 0.6);
    this.fire.layers.enableAll();
    this.group.add(this.fire);
  }

  setNight(night: boolean): void {
    this.fire.intensity = night ? 9 : 0.6;
    this.inside.emissive.set(night ? 0x4a2410 : 0x000000);
  }

  /** Seven courses of fieldstone laid round, each a little in from the one below. */
  private walls(stones: ShapeBuilder, paint: HutPaint, rng: Rng): void {
    const painter = stonePainter(paint.stone, 0.35);
    const courseHeight = WALL_HEIGHT / COURSES;
    for (let course = 0; course < COURSES; course++) {
      const radius = RADIUS - course * 0.025;
      const y = courseHeight * (course + 0.5);
      let angle = DOOR_HALF + (course % 2) * 0.09;
      while (angle < Math.PI * 2 - DOOR_HALF) {
        const length = rng.float(0.17, 0.27) * (course === 0 ? 1.25 : 1);
        const step = (length * 2) / radius;
        const centre = angle + step / 2;
        if (centre > Math.PI * 2 - DOOR_HALF) break;
        const at = round(centre, radius, y + rng.float(-0.015, 0.015));
        const turn = centre;
        stones.stone(
          at,
          new Vector3(length, courseHeight * rng.float(0.5, 0.62), rng.float(0.15, 0.2)),
          `hut-wall-${course}-${angle.toFixed(2)}`,
          painter,
          // Laid along the wall: the long side follows the curve.
          (_outward, point) => point.applyAxisAngle(UP, turn + Math.PI / 2),
          course < 2 ? 1 : 0,
        );
        angle += step * rng.float(0.94, 1.0);
      }
    }
  }

  /** A cone of turf, lumpy and patched, with ropes over it weighted by stones at the eave. */
  private roof(turf: MeshBuilder, stones: ShapeBuilder, foliage: ShapeBuilder, paint: HutPaint, rng: Rng): void {
    const eave = { y: WALL_HEIGHT + 0.04, r: RADIUS + 0.2 };
    const apex = { y: WALL_HEIGHT + 1.55, r: 0.16 };
    const shapeAt = (u: number, v: number, out: Vector3, lift = 0) => {
      const angle = u * Math.PI * 2;
      // v 0 at the smoke hole, 1 at the eave; the cone sags a little between them.
      const r = apex.r + (eave.r - apex.r) * v;
      const sag = Math.sin(v * Math.PI) * 0.12;
      const lump = (turfNoise.fbm(Math.sin(angle) * 2.2 + v * 3, Math.cos(angle) * 2.2 - v * 2, 3) - 0.5) * 0.16;
      const y = apex.y + (eave.y - apex.y) * v - sag + lump * 0.6 + lift;
      out.set(Math.sin(angle) * (r + lump + lift), y, Math.cos(angle) * (r + lump + lift));
    };
    const turfPaint: Painter = (info, out) => {
      const p = info.position;
      const patch = turfNoise.fbm(p.x * 2.4 + 7, p.z * 2.4 + p.y, 3);
      out.copy(paint.turf).lerp(paint.turfDark, patch * 0.8);
      if (paint.bloom && turfNoise.at(p.x * 9, p.z * 9 + p.y * 4) > 0.78) out.lerp(paint.bloom, 0.75);
      const top = Math.max(0, info.normal.y);
      if (paint.dust.amount > 0 && top > 0.55)
        out.lerp(paint.dust.colour, Math.min(1, (top - 0.55) * 3 + patch * 0.3) * paint.dust.amount);
    };
    turf.add(surface(48, 14, (u, v, out) => shapeAt(u, v, out)), turfPaint);
    // The cut edge at the eave shows the turf's thickness: earth and roots under the grass.
    turf.add(
      surface(48, 2, (u, v, out) => {
        const angle = u * Math.PI * 2;
        const r = eave.r + 0.02 - v * 0.12;
        out.set(Math.sin(angle) * r, eave.y + 0.02 - v * 0.16, Math.cos(angle) * r);
      }),
      (info, out) => out.copy(paint.soil).lerp(paint.turfDark, Math.max(0, 0.5 - info.along) * 0.6),
    );
    // Tufts where the turf has grown long.
    for (let k = 0; k < 30; k++) {
      const point = new Vector3();
      shapeAt(rng.next(), rng.float(0.2, 0.95), point, 0.04);
      foliage.clump(point, rng.float(0.07, 0.13), 1.5, rng, (info, out) => {
        out.copy(paint.turf).lerp(paint.turfDark, 0.3 - info.outward.y * 0.3);
        if (paint.dust.amount > 0.5) out.lerp(paint.dust.colour, 0.5);
      }, 0);
    }
    // The smoke hole, ringed by a few flat stones.
    for (let k = 0; k < 6; k++) {
      const angle = (k / 6) * Math.PI * 2;
      stones.stone(
        round(angle, apex.r + 0.08, apex.y + 0.04),
        new Vector3(0.11, 0.05, 0.08),
        `hut-smoke-${k}`,
        stonePainter(paint.stone, 0),
        (_o, point) => point.applyAxisAngle(UP, angle + Math.PI / 2),
        0,
      );
    }
    // Four ropes over the cone, each with a hanging stone at the eave.
    const rope = paint.woodDark.clone().lerp(hex(0x8a7a5a), 0.45);
    for (let k = 0; k < 8; k++) {
      const u = (k + 0.5) / 8;
      const path: Vector3[] = [];
      for (let s = 0; s <= 10; s++) {
        const point = new Vector3();
        shapeAt(u, 0.05 + (s / 10) * 0.95, point, 0.035);
        path.push(point);
      }
      const end = path.at(-1)!.clone();
      const hang = end.clone().add(new Vector3(Math.sin(u * Math.PI * 2) * 0.05, -0.34, Math.cos(u * Math.PI * 2) * 0.05));
      path.push(end.clone().lerp(hang, 0.5), hang);
      turf.add(sweep(path, { sides: 5, radius: () => 0.014 }), rope);
      stones.stone(hang.clone().add(new Vector3(0, -0.1, 0)), new Vector3(0.09, 0.11, 0.08), `hut-weight-${k}`, stonePainter(paint.stone, 0), undefined, 1);
    }
  }

  /** A lintel stone and two jambs frame a plank door standing open into the firelight. */
  private door(wood: MeshBuilder, stones: ShapeBuilder, paint: HutPaint): void {
    const painter = stonePainter(paint.stone, 0.2);
    const width = Math.sin(DOOR_HALF) * RADIUS * 2;
    const front = Math.cos(DOOR_HALF) * RADIUS;
    stones.stone(new Vector3(0, 1.32, front), new Vector3(width / 2 + 0.28, 0.1, 0.2), 'hut-lintel', painter, undefined, 1);
    for (const side of [-1, 1]) {
      stones.stone(
        new Vector3(side * (width / 2 + 0.08), 0.62, front),
        new Vector3(0.13, 0.62, 0.17),
        `hut-jamb-${side}`,
        painter,
        undefined,
        1,
      );
    }
    // The door hangs from the left jamb and stands half open, into the hut.
    const hinge = new Vector3(-width / 2 + 0.02, 0, front - 0.05);
    const turn = tilt(UP, -1.05);
    const doorWidth = width - 0.06;
    const planks = 4;
    for (let k = 0; k < planks; k++) {
      const x = (k + 0.5) * (doorWidth / planks);
      const local = new Vector3(x, 0.6, 0).applyQuaternion(turn).add(hinge);
      add(wood, new BoxGeometry(doorWidth / planks - 0.008, 1.18 - (k % 2) * 0.02, 0.035), (info, out) => {
        const streak = Math.abs(Math.sin(info.position.y * 40 + k * 3));
        out.copy(paint.wood).lerp(paint.woodDark, Math.pow(streak, 6) * 0.5 + 0.1);
      }, local, turn);
    }
    for (const y of [0.25, 0.95]) {
      const local = new Vector3(doorWidth / 2, y, 0.03).applyQuaternion(turn).add(hinge);
      add(wood, new BoxGeometry(doorWidth - 0.04, 0.09, 0.03), paint.woodDark, local, turn);
    }
    // A worn threshold stone.
    stones.stone(new Vector3(0, 0.03, front + 0.12), new Vector3(width / 2 + 0.05, 0.05, 0.2), 'hut-step', painter, undefined, 1);
  }

  /** A split log on two stones, to the left of the door, where the hermit sits in the evening. */
  private bench(wood: MeshBuilder, stones: ShapeBuilder, paint: HutPaint): void {
    const centre = HERMIT_SEAT.clone();
    const turn = tilt(UP, HERMIT_SEAT_TURN);
    for (const side of [-0.48, 0.48]) {
      const at = new Vector3(side, 0.2, 0).applyQuaternion(turn).add(new Vector3(centre.x, 0, centre.z));
      stones.stone(at, new Vector3(0.14, 0.2, 0.17), `hut-bench-${side}`, stonePainter(paint.stone, 0.4), undefined, 1);
    }
    // Half a log, flat side up, bark below.
    add(
      wood,
      new CylinderGeometry(0.16, 0.16, 1.3, 12, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2),
      (info, out) => {
        const flat = info.normal.y > 0.8;
        out.copy(flat ? paint.wood.clone().lerp(hex(0xc2a27a), 0.35) : paint.woodDark);
        if (flat) out.lerp(paint.woodDark, Math.pow(Math.abs(Math.sin(info.position.x * 30)), 8) * 0.4);
      },
      new Vector3(centre.x, 0.42, centre.z),
      turn,
    );
  }

  /** Split logs stacked against the wall to the right, a chopping block with an axe in it. */
  private woodpile(wood: MeshBuilder, paint: HutPaint, rng: Rng): void {
    const along = 0.95;
    const base = round(along, RADIUS + 0.32, 0);
    const turn = tilt(UP, along);
    const end = paint.wood.clone().lerp(hex(0xd8b88a), 0.5);
    for (let row = 0; row < 4; row++) {
      const count = 5 - row;
      for (let k = 0; k < count; k++) {
        const x = (k - (count - 1) / 2) * 0.23 + (row % 2) * 0.05;
        const at = new Vector3(x, 0.11 + row * 0.19, 0).applyQuaternion(turn).add(base);
        const radius = rng.float(0.08, 0.11);
        add(
          wood,
          new CylinderGeometry(radius, radius, 0.62, 7).rotateX(Math.PI / 2),
          (info, out) => {
            const cut = Math.abs(info.normal.z) > 0.8 || Math.abs(info.normal.x) > 0.95;
            out.copy(cut ? end : paint.woodDark).lerp(paint.wood, cut ? 0 : 0.25);
          },
          at,
          turn.clone().multiply(tilt(UP, rng.float(-0.08, 0.08))),
        );
      }
    }
    // The chopping block, and a hatchet left in it.
    const block = round(0.62, RADIUS + 1.25, 0.22);
    add(wood, new CylinderGeometry(0.26, 0.29, 0.44, 12), (info, out) => {
      if (info.normal.y > 0.8) {
        const r = Math.hypot(info.position.x - block.x, info.position.z - block.z);
        out.copy(end).lerp(paint.wood, Math.abs(Math.sin(r * 60)) * 0.35);
      } else out.copy(paint.woodDark);
    }, block);
    const handleFrom = block.clone().add(new Vector3(0.02, 0.24, 0.0));
    // The sweep is built in place, so it goes in through the builder directly.
    wood.add(sweep(line(handleFrom, handleFrom.clone().add(new Vector3(0.32, 0.22, 0.08)), 4), { sides: 6, radius: (t) => 0.018 + t * 0.004, capEnd: true }), paint.wood);
    add(wood, new BoxGeometry(0.03, 0.08, 0.12), hex(0x6e6c68), handleFrom.clone().add(new Vector3(-0.01, -0.02, 0)), tilt(new Vector3(0, 0, 1), 0.6));
  }

  /** A small bed of herbs to the front right, fenced with woven hazel against the goats. */
  private herbBed(wood: MeshBuilder, turf: MeshBuilder, foliage: ShapeBuilder, paint: HutPaint, rng: Rng): void {
    const centre = new Vector3(2.3, 0, 2.2);
    const half = { x: 0.75, z: 0.55 };
    const stake = paint.woodDark.clone().lerp(paint.wood, 0.4);
    const corners = [
      new Vector3(-half.x, 0, -half.z),
      new Vector3(half.x, 0, -half.z),
      new Vector3(half.x, 0, half.z),
      new Vector3(-half.x, 0, half.z),
    ].map((c) => c.add(centre));
    for (let side = 0; side < 4; side++) {
      const a = corners[side]!;
      const b = corners[(side + 1) % 4]!;
      const stakes = 5;
      for (let k = 0; k < stakes; k++) {
        const at = a.clone().lerp(b, k / stakes);
        add(wood, new CylinderGeometry(0.018, 0.022, 0.5, 5), stake, at.clone().setY(0.22));
      }
      // Three woven rods, in and out of the stakes.
      for (let rod = 0; rod < 3; rod++) {
        const path = Array.from({ length: stakes * 2 + 1 }, (_, s) => {
          const t = s / (stakes * 2);
          const out = new Vector3().subVectors(b, a).cross(UP).normalize().multiplyScalar(Math.sin(s * Math.PI + rod) * 0.025);
          return a.clone().lerp(b, t).add(out).setY(0.1 + rod * 0.11);
        });
        wood.add(sweep(path, { sides: 4, radius: () => 0.012 }), stake.clone().lerp(hex(0x8a7a5a), 0.3));
      }
    }
    // Soil, and the herbs in rows: grey-green sage, dark thyme, a few in flower.
    turf.add(blob(centre.clone().setY(0.02), new Vector3(half.x - 0.05, 0.05, half.z - 0.05), [12, 4]), paint.soil);
    const greens = [hex(0x7a8a6a), hex(0x3e5a2a), hex(0x5e7a3a)];
    const flowers = [hex(0x9a7ac0), hex(0xe0d070), hex(0xf0f0e8)];
    for (let k = 0; k < 14; k++) {
      const at = centre.clone().add(new Vector3(rng.float(-half.x + 0.15, half.x - 0.15), 0.1, rng.float(-half.z + 0.12, half.z - 0.12)));
      const green = greens[k % 3]!;
      const flower = rng.chance(0.4) ? flowers[rng.int(0, 2)]! : null;
      foliage.clump(at, rng.float(0.1, 0.16), 0.9, rng, (info, out) => {
        out.copy(green).multiplyScalar(0.75 + Math.max(0, info.outward.y) * 0.35);
        if (flower && info.outward.y > 0.6 && turfNoise.at(info.position.x * 30, info.position.z * 30) > 0.6) out.copy(flower);
      }, 0);
    }
  }
}
