import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { Rng } from '@usr-games/kit';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { surface } from '../actors/rig/sculpt';
import type { Painter } from '../actors/rig/skin-builder';
import { FieldNoise } from './noise';

/**
 * A farmstead seen across the fields: a limewashed house under a deep thatch with a chimney at
 * the gable, a timber barn under clay tiles, a haystack and a low yard wall. Built to be read
 * from a hundred metres: strong roof shapes, dark windows by day that glow warm at night.
 */

const hex = (value: number) => new Color(value);
const LIMEWASH = hex(0xe6dcc4);
const PLINTH = hex(0x9a9283);
// Thatch weathers from gold to a warm grey-brown within a few years; only the ridge stays bright.
const STRAW = hex(0x86704c);
const STRAW_OLD = hex(0x5a4b36);
const STRAW_DARK = hex(0x3e3224);
const STONE = hex(0x8f897d);
const TIMBER = hex(0x5e4330);
const TIMBER_DARK = hex(0x3b2a1e);
const TILE = hex(0xa0573a);
const TILE_DARK = hex(0x6e3826);
const WINDOW_DAY = hex(0x2c2a2a);
const DOOR = hex(0x5a3a24);

const straw = new FieldNoise('farm-straw');

function box(
  builder: MeshBuilder,
  centre: Vector3,
  size: Vector3,
  paint: Painter | Color,
  turn = new Quaternion(),
): void {
  const geometry: BufferGeometry = new BoxGeometry(size.x, size.y, size.z);
  builder.add(geometry, paint, new Matrix4().compose(centre, turn, new Vector3(1, 1, 1)));
  geometry.dispose();
}

/**
 * A roof slope's own space: x along the ridge, y out of the roof, z down the slope to the eave.
 * Built so x × y = z on either side of the ridge; a mirrored frame would turn the faces inside out.
 */
function slopeFrame(ridge: Vector3, eave: Vector3): { frame: Matrix4; run: number } {
  const down = eave.clone().sub(ridge);
  const run = down.length();
  down.normalize();
  const up = new Vector3(0, 1, 0).addScaledVector(down, -down.y).normalize();
  const across = new Vector3().crossVectors(up, down).normalize();
  return { frame: new Matrix4().makeBasis(across, up, down).setPosition(ridge), run };
}

/** Adds parts to another builder through a placement, so a whole building can be turned as one. */
class Placed extends MeshBuilder {
  constructor(
    private readonly target: MeshBuilder,
    private readonly placement: Matrix4,
  ) {
    super();
  }

  override add(geometry: BufferGeometry, paint: Painter | Color, matrix = new Matrix4()): this {
    this.target.add(geometry, paint, this.placement.clone().multiply(matrix));
    return this;
  }
}

/** A gable end: the triangle of wall under the roof, as a thin prism. */
function gable(
  builder: MeshBuilder,
  x: number,
  eave: number,
  ridge: number,
  depth: number,
  paint: Color,
): void {
  const half = depth / 2;
  for (const side of [-1, 1]) {
    builder.add(
      surface(
        6,
        1,
        (u, v, out) => {
          const z = (u - 0.5) * depth;
          const top = eave + (ridge - eave) * (1 - Math.abs(z) / half);
          out.set(x + side * 0.08, eave + (top - eave) * (1 - v), z);
        },
        side > 0,
      ),
      paint,
    );
  }
}

/**
 * One slope of thatch, `width` along the ridge: thick and rounded at the eave where it is cut
 * clean, combed into streaks down the slope, older and greyer low down, fresh at the ridge.
 */
function thatchSlope(
  builder: MeshBuilder,
  width: number,
  ridge: Vector3,
  eave: Vector3,
  thickness: number,
): void {
  const { frame, run } = slopeFrame(ridge, eave);
  const paint: Painter = (info, out) => {
    const s = info.around * width;
    out
      .copy(STRAW)
      .lerp(STRAW_OLD, info.along * 0.7 + straw.fbm(s * 0.4, info.along * 2, 2) * 0.25);
  };
  // The top of the thatch, swelling a little between ridge and eave.
  builder.add(
    surface(16, 6, (u, v, out) => {
      const swell = Math.sin(v * Math.PI) * 0.12;
      out.set((u - 0.5) * (width + 0.5), thickness * (0.55 + 0.45 * v) + swell, v * run);
    }),
    paint,
    frame,
  );
  // The cut eave: a deep, darker face of straw ends.
  builder.add(
    surface(16, 2, (u, v, out) => {
      out.set(
        (u - 0.5) * (width + 0.5),
        thickness * (1 - v) - 0.08 * v,
        run + 0.02 * Math.sin(u * 40),
      );
    }),
    (info, out) => {
      out
        .copy(STRAW_OLD)
        .lerp(STRAW_DARK, 0.45 + straw.at(info.around * 60, info.along * 4) * 0.35);
    },
    frame,
  );
}

/** The ridge of the thatch: a fat rounded roll along the top. */
function ridgeRoll(builder: MeshBuilder, from: Vector3, to: Vector3, radius: number): void {
  builder.add(
    surface(20, 8, (u, v, out) => {
      const angle = Math.PI * (v - 0.5) * 1.1;
      out.set(
        from.x + (to.x - from.x) * u,
        from.y + Math.cos(angle) * radius,
        from.z + Math.sin(angle) * radius * 1.4,
      );
    }),
    // Ridges are re-laid more often than slopes, so the roll stays golden above the greying thatch.
    (info, out) => out.copy(STRAW).multiplyScalar(1.1 - Math.abs(info.along - 0.5) * 0.2),
  );
}

/** Courses of clay tiles: each a strip lifted at its lower edge, every other one a shade deeper. */
function tiledSlope(builder: MeshBuilder, width: number, ridge: Vector3, eave: Vector3): void {
  const { frame, run } = slopeFrame(ridge, eave);
  const courses = Math.ceil(run / 0.45);
  for (let course = 0; course < courses; course++) {
    const from = (course / courses) * run;
    const to = ((course + 1) / courses) * run;
    builder.add(
      surface(12, 1, (u, v, out) => {
        out.set((u - 0.5) * (width + 0.3), 0.05 * v, from + (to - from) * v);
      }),
      (info, out) => out.copy(TILE).lerp(TILE_DARK, (course % 2) * 0.18 + (1 - info.along) * 0.3),
      frame,
    );
  }
}

/** Where the windows sit on a wall: little dark panes by day, warm light by night. */
interface Lit {
  windows: MeshBuilder;
}

function window(lit: Lit, builder: MeshBuilder, centre: Vector3, facing: 1 | -1): void {
  box(
    builder,
    centre.clone().setZ(centre.z + facing * 0.03),
    new Vector3(0.8, 0.95, 0.06),
    LIMEWASH.clone().multiplyScalar(1.05),
  );
  box(
    lit.windows,
    centre.clone().setZ(centre.z + facing * 0.06),
    new Vector3(0.6, 0.75, 0.04),
    WINDOW_DAY,
  );
}

function farmhouse(builder: MeshBuilder, lit: Lit, rng: Rng): void {
  const length = 7.6;
  const depth = 4.6;
  const eave = 2.7;
  const ridge = 6.1;
  box(builder, new Vector3(0, eave / 2, 0), new Vector3(length, eave, depth), LIMEWASH);
  box(builder, new Vector3(0, 0.22, 0), new Vector3(length + 0.1, 0.45, depth + 0.1), PLINTH);
  for (const side of [-1, 1])
    gable(builder, side * (length / 2 - 0.08), eave, ridge - 0.5, depth, LIMEWASH);
  for (const side of [-1, 1]) {
    thatchSlope(
      builder,
      length,
      new Vector3(0, ridge - 0.35, 0),
      new Vector3(0, eave - 0.25, side * (depth / 2 + 0.55)),
      0.45,
    );
  }
  ridgeRoll(
    builder,
    new Vector3(-length / 2 - 0.25, ridge, 0),
    new Vector3(length / 2 + 0.25, ridge, 0),
    0.32,
  );
  // The chimney rises through the thatch at the gable end, stone with a slate cap.
  const chimneyX = length / 2 - 0.5;
  box(builder, new Vector3(chimneyX, ridge + 0.2, 0), new Vector3(0.8, 2.6, 0.8), STONE);
  box(
    builder,
    new Vector3(chimneyX, ridge + 1.55, 0),
    new Vector3(0.98, 0.12, 0.98),
    STONE.clone().multiplyScalar(0.7),
  );
  for (const x of [-2.4, -0.9, 1.6]) window(lit, builder, new Vector3(x, 1.55, depth / 2), 1);
  window(lit, builder, new Vector3(-1.6, 1.55, -depth / 2), -1);
  box(builder, new Vector3(0.35, 1.05, depth / 2 + 0.04), new Vector3(0.95, 2.0, 0.08), DOOR);
  // A water butt by the door: a small thing that says someone lives here.
  const butt = new CylinderGeometry(0.32, 0.36, 0.9, 10);
  builder.add(
    butt,
    TIMBER,
    new Matrix4().makeTranslation(1.15 + rng.float(0, 0.2), 0.45, depth / 2 + 0.45),
  );
  butt.dispose();
}

function barn(builder: MeshBuilder, x: number, z: number, turn: number): void {
  const length = 9;
  const depth = 5.4;
  const eave = 3.2;
  const ridge = 6.4;
  const local = new Placed(builder, new Matrix4().makeRotationY(turn).setPosition(x, 0, z));
  box(local, new Vector3(0, eave / 2, 0), new Vector3(length, eave, depth), TIMBER);
  box(local, new Vector3(0, 0.2, 0), new Vector3(length + 0.08, 0.4, depth + 0.08), STONE);
  for (const side of [-1, 1]) gable(local, side * (length / 2 - 0.08), eave, ridge, depth, TIMBER);
  for (const side of [-1, 1])
    tiledSlope(
      local,
      length,
      new Vector3(0, ridge + 0.05, 0),
      new Vector3(0, eave - 0.1, side * (depth / 2 + 0.35)),
    );
  box(local, new Vector3(0, 1.45, depth / 2 + 0.05), new Vector3(2.6, 2.9, 0.1), TIMBER_DARK);
}

/** A haystack: a squat drum of hay under a pointed cap, raked into ridges. */
function haystack(builder: MeshBuilder, at: Vector3): void {
  const drum = new CylinderGeometry(1.5, 1.7, 2.0, 14);
  builder.add(drum, STRAW_OLD, new Matrix4().makeTranslation(at.x, 1.0, at.z));
  drum.dispose();
  const cap = new CylinderGeometry(0.1, 1.75, 1.6, 14);
  builder.add(cap, STRAW, new Matrix4().makeTranslation(at.x, 2.8, at.z));
  cap.dispose();
}

/** A low wall of fieldstone round the yard, with a gap for the cart. */
function yardWall(builder: MeshBuilder, rng: Rng): void {
  for (let k = 0; k < 26; k++) {
    if (k > 10 && k < 13) continue;
    const t = k / 26;
    const angle = t * Math.PI * 2;
    box(
      builder,
      new Vector3(Math.cos(angle) * 11 + 2, 0.4, Math.sin(angle) * 8 + 3),
      new Vector3(2.4, 0.8 + rng.float(-0.1, 0.1), 0.55),
      STONE.clone().multiplyScalar(rng.float(0.85, 1.05)),
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -angle + Math.PI / 2),
    );
  }
}

/** One farmstead. The group's origin is the yard, on the ground; +z faces the lane. */
export class Farmstead {
  readonly group = new Group();
  private readonly glass: MeshLambertMaterial;

  constructor(rng: Rng) {
    const walls = new MeshBuilder();
    const lit: Lit = { windows: new MeshBuilder() };
    farmhouse(walls, lit, rng);
    barn(walls, rng.float(-9, -7), rng.float(-6, -4), rng.float(-0.3, 0.3) + Math.PI / 2);
    haystack(walls, new Vector3(rng.float(5, 7), 0, rng.float(-5, -3)));
    yardWall(walls, rng);
    const building = new Mesh(
      walls.build(),
      new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
    );
    building.castShadow = true;
    building.receiveShadow = true;
    this.glass = new MeshLambertMaterial({
      vertexColors: true,
      emissive: hex(0xffb35c),
      emissiveIntensity: 0,
    });
    this.group.add(building, new Mesh(lit.windows.build(), this.glass));
  }

  /** By night the windows hold a warm light: somebody is home. */
  setNight(night: boolean): void {
    this.glass.emissiveIntensity = night ? 1.6 : 0;
  }
}
