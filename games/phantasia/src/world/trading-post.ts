import {
  BoxGeometry,
  Color,
  CylinderGeometry,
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
import { blob, surface, sweep } from '../actors/rig/sculpt';
import type { Painter, PaintInfo } from '../actors/rig/skin-builder';
import { FieldNoise } from './noise';

/**
 * Timber, canvas and goods for the places where people trade and travel: the trading post's stall
 * and the overturned cart of the moral-choice event. Everything is built from planks, posts and
 * turned shapes, each painted with grain, wear and weather, so they read as made things.
 */

export interface TimberPaint {
  wood: Color;
  woodDark: Color;
  /** Weathered, sun-greyed boards: roofs and the tops of things. */
  weathered: Color;
  canvas: Color;
  stripe: Color;
  metal: Color;
  moss: Color;
  stone: Color;
  /** Colours of the goods: jars, cloth, fruit, sacks. */
  goods: Color[];
}

export const TIMBER_DAY: TimberPaint = {
  wood: new Color(0x8a5f3a),
  woodDark: new Color(0x4a3122),
  weathered: new Color(0x8f877a),
  canvas: new Color(0xe8dcc0),
  stripe: new Color(0xa8432a),
  metal: new Color(0x8c8a84),
  moss: new Color(0x5e7a30),
  stone: new Color(0x9c968a),
  goods: [
    new Color(0x3e6f8f),
    new Color(0xc9a23a),
    new Color(0x7b3b5a),
    new Color(0xd06a2c),
    new Color(0xb7a27a),
    new Color(0x5b7d3a),
  ],
};

const grain = new FieldNoise('timber-grain');

/** Wood with its grain along `axis`, darker in the grooves, a little lighter on worn edges. */
function woodPainter(
  paint: TimberPaint,
  axis: 'x' | 'y' | 'z',
  base = paint.wood,
  wear = 0,
): Painter {
  return (info, out) => {
    const p = info.position;
    const along = axis === 'x' ? p.x : axis === 'y' ? p.y : p.z;
    const across =
      axis === 'x' ? p.y + p.z * 0.7 : axis === 'y' ? p.x + p.z * 0.7 : p.x + p.y * 0.7;
    const streak = Math.pow(
      Math.abs(Math.sin(across * 46 + grain.at(along * 1.4, across * 3) * 5)),
      6,
    );
    out
      .copy(base)
      .lerp(paint.woodDark, streak * 0.45 + grain.at(along * 0.6 + 9, across * 2) * 0.2);
    out.lerp(paint.weathered, Math.max(0, info.normal.y) * wear);
    out.multiplyScalar(0.92 + Math.max(0, info.normal.y) * 0.1);
  };
}

/** A plank as a box from its centre, size and turn; slightly crooked, as hand-cut boards are. */
function plank(
  builder: MeshBuilder,
  centre: Vector3,
  size: Vector3,
  paint: Painter,
  turn = new Quaternion(),
): void {
  const geometry: BufferGeometry = new BoxGeometry(size.x, size.y, size.z, 1, 1, 1);
  builder.add(geometry, paint, new Matrix4().compose(centre, turn, new Vector3(1, 1, 1)));
  geometry.dispose();
}

const tilt = (x: number, y: number, z: number) =>
  new Quaternion().setFromAxisAngle(new Vector3(x, y, z).normalize(), Math.hypot(x, y, z));

/** A post: a slightly tapering timber with a squared-off feel (eight sides). */
function post(
  builder: MeshBuilder,
  from: Vector3,
  to: Vector3,
  radius: number,
  paint: TimberPaint,
): void {
  builder.add(
    sweep([from, from.clone().lerp(to, 0.5), to], {
      sides: 8,
      radius: (t) => radius * (1 - t * 0.12),
      capStart: true,
      capEnd: true,
    }),
    woodPainter(paint, 'y', paint.wood, 0.2),
  );
}

/** A barrel: bellied staves with three iron hoops. */
function barrel(builder: MeshBuilder, at: Vector3, height: number, paint: TimberPaint): void {
  const r = height * 0.36;
  const path = [0, 0.25, 0.5, 0.75, 1].map((t) => at.clone().add(new Vector3(0, t * height, 0)));
  builder.add(
    sweep(path, {
      sides: 18,
      radius: (t, angle) =>
        r * (0.86 + Math.sin(t * Math.PI) * 0.14) * (1 + Math.abs(Math.sin(angle * 9)) * 0.02),
      capStart: true,
      capEnd: true,
    }),
    (info, out) => {
      woodPainter(paint, 'y')(info, out);
      // The staves' joints.
      const stave = Math.pow(Math.abs(Math.cos(info.around * Math.PI * 18)), 40);
      out.multiplyScalar(1 - stave * 0.35);
      if (info.normal.y > 0.9) out.copy(paint.woodDark).lerp(paint.wood, 0.4);
    },
  );
  for (const t of [0.12, 0.5, 0.88]) {
    const y = at.y + t * height;
    const ring = Array.from({ length: 2 }, (_, k) => new Vector3(at.x, y + (k - 0.5) * 0.04, at.z));
    builder.add(
      sweep(ring, { sides: 18, radius: () => r * (0.88 + Math.sin(t * Math.PI) * 0.14) + 0.012 }),
      (info, out) => out.copy(paint.metal).multiplyScalar(0.55 + Math.max(0, info.normal.y) * 0.3),
    );
  }
}

/** A crate: a box of boards with darker edge battens. */
function crate(
  builder: MeshBuilder,
  centre: Vector3,
  size: number,
  turn: number,
  paint: TimberPaint,
): void {
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn);
  plank(
    builder,
    centre,
    new Vector3(size, size * 0.8, size * 0.9),
    (info, out) => {
      woodPainter(paint, 'x', paint.wood.clone().lerp(paint.weathered, 0.35))(info, out);
      // Board lines across each face.
      const local = info.position.clone().sub(centre);
      const lines = Math.pow(Math.abs(Math.sin((local.y / (size * 0.8)) * Math.PI * 4)), 30);
      out.multiplyScalar(1 - lines * 0.4);
    },
    q,
  );
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const edge = new Vector3(sx * size * 0.47, sy * size * 0.37, 0)
        .applyQuaternion(q)
        .add(centre);
      plank(
        builder,
        edge,
        new Vector3(0.05, 0.05, size * 0.92),
        woodPainter(paint, 'z', paint.woodDark),
        q,
      );
    }
  }
}

/** A sack: a soft, slumped bag tied at the neck. */
function sack(builder: MeshBuilder, at: Vector3, size: number, colour: Color, rng: Rng): void {
  const lean = rng.float(-0.2, 0.2);
  builder.add(
    blob(
      at.clone().add(new Vector3(0, size * 0.5, 0)),
      new Vector3(size * 0.55, size * 0.55, size * 0.45),
      [16, 12],
      (d, out) => {
        // Slumped: wide at the bottom, gathered at the top.
        out.multiplyScalar(1 + Math.max(0, -d.y) * 0.25 - Math.max(0, d.y) * 0.2);
        out.x += d.y * size * lean * 0.3;
      },
    ),
    (info, out) => {
      out.copy(colour).multiplyScalar(0.85 + Math.max(0, info.normal.y) * 0.2);
      out.multiplyScalar(
        1 - Math.pow(Math.abs(Math.sin(info.position.y * 60 + info.position.x * 30)), 20) * 0.15,
      );
    },
  );
  builder.add(
    sweep(
      [
        at.clone().add(new Vector3(0, size * 0.92, 0)),
        at.clone().add(new Vector3(0, size * 1.08, 0)),
      ],
      {
        sides: 8,
        radius: (t) => size * (0.14 + t * 0.06),
        capEnd: true,
      },
    ),
    colour.clone().multiplyScalar(0.8),
  );
}

/** A turned jar with a lip and a stopper. */
function jar(builder: MeshBuilder, at: Vector3, height: number, colour: Color): void {
  const path = [0, 0.3, 0.6, 0.85, 1].map((t) => at.clone().add(new Vector3(0, t * height, 0)));
  builder.add(
    sweep(path, {
      sides: 14,
      radius: (t) =>
        height *
        (0.24 +
          Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.12 -
          Math.max(0, t - 0.82) * 0.6 +
          (t > 0.94 ? 0.05 : 0)),
      capStart: true,
      capEnd: true,
    }),
    (info, out) =>
      out
        .copy(colour)
        .multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.25 + Math.max(0, info.normal.x) * 0.1),
  );
}

function stoneFooting(
  builder: MeshBuilder,
  width: number,
  depth: number,
  paint: TimberPaint,
  rng: Rng,
): void {
  for (let k = 0; k < 18; k++) {
    const onFront = k < 9;
    const x = onFront ? (k / 8 - 0.5) * width : rng.float(-width / 2, width / 2);
    const z = onFront ? depth / 2 : rng.chance(0.5) ? -depth / 2 : rng.float(-depth / 2, depth / 2);
    const size = rng.float(0.16, 0.26);
    builder.add(
      blob(new Vector3(x, size * 0.4, z), new Vector3(size, size * 0.6, size * 0.9), [8, 6]),
      (info, out) =>
        out
          .copy(paint.stone)
          .lerp(paint.moss, Math.max(0, info.normal.y - 0.5) * 0.6)
          .multiplyScalar(0.8 + rng.float(0, 0.15)),
    );
  }
}

interface RoofSpan {
  /** Width along the ridge. */
  width: number;
  /** The middle of the top edge and of the eave, in the stall's space. */
  top: Vector3;
  bottom: Vector3;
  paint: TimberPaint;
}

const SHINGLE_WIDTH = 0.36;
const SHINGLE_LENGTH = 0.5;
const SHINGLE_LIFT = 0.05;

/** Stable small variation per shingle, so no two neighbours are quite the same and none shout. */
const shingleTone = (row: number, column: number) =>
  ((Math.imul(row + 31, 2654435761) ^ Math.imul(column + 7, 40503)) >>> 0) / 4294967296;

/**
 * A carved shingle roof: rows of round-butted shingles laid from the eave up, each row lifted at
 * its butt so it throws a clean line of shadow on the row below. The tone is one weathered grey
 * with only a breath of difference between shingles, so the roof reads as a roof, not as noise.
 */
function shingleRoof(builder: MeshBuilder, span: RoofSpan): void {
  const { width, top, bottom, paint } = span;
  const down = bottom.clone().sub(top);
  const slopeLength = down.length();
  down.normalize();
  const across = new Vector3(1, 0, 0);
  const up = new Vector3().crossVectors(down, across).normalize();
  if (up.y < 0) up.negate();
  const frame = new Matrix4().makeBasis(across, up, down).setPosition(top);

  const rows = Math.ceil(slopeLength / 0.3);
  const spacing = slopeLength / rows;
  const columns = Math.ceil(width / SHINGLE_WIDTH);
  const radius = SHINGLE_WIDTH * 0.42;
  for (let row = 0; row < rows; row++) {
    const butt = (row + 1) * spacing;
    const start = Math.max(0, butt - SHINGLE_LENGTH);
    // Every other row is set over by half a shingle, so the joints never line up.
    const offset = (row % 2) * SHINGLE_WIDTH * 0.5;
    const end = (u: number) => {
      const s = u * width + offset;
      const f = (s / SHINGLE_WIDTH) % 1;
      return butt - radius + radius * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
    };
    const paintShingle = (face: 'top' | 'butt') => (info: PaintInfo, out: Color) => {
      const s = info.around * width + offset;
      const column = Math.floor(s / SHINGLE_WIDTH);
      const f = (s / SHINGLE_WIDTH) % 1;
      const tone = shingleTone(row, column);
      out.copy(paint.weathered).lerp(paint.wood, 0.18 + tone * 0.14);
      // Carved grain runs down each shingle; the joint between two is a dark cut.
      const groove = Math.pow(Math.abs(Math.sin(s * 70 + grain.at(s * 3, row) * 4)), 8);
      out.lerp(paint.woodDark, groove * 0.25);
      const joint = Math.min(f, 1 - f) < 0.035 ? 0.55 : 0;
      out.lerp(paint.woodDark, joint);
      // Towards its butt a shingle catches more weather and a little moss on the lowest rows.
      if (face === 'top') {
        out.multiplyScalar(0.9 + info.along * 0.14);
        if (row >= rows - 2) out.lerp(paint.moss, info.along * 0.18 * (tone > 0.6 ? 1 : 0));
      } else out.multiplyScalar(0.55);
    };
    const segments = columns * 8;
    builder.add(
      surface(segments, 3, (u, v, out) => {
        const z = start + (end(u) - start) * v;
        out.set((u - 0.5) * width, SHINGLE_LIFT * ((z - start) / SHINGLE_LENGTH), z);
      }),
      paintShingle('top'),
      frame,
    );
    builder.add(
      surface(segments, 1, (u, v, out) => {
        const z = end(u);
        const lift = SHINGLE_LIFT * ((z - start) / SHINGLE_LENGTH);
        out.set((u - 0.5) * width, lift * (1 - v) + 0.004 * v, z);
      }),
      paintShingle('butt'),
      frame,
    );
  }

  // The ridge board along the top edge, finished with a carved curl at each end.
  const ridge = new Vector3(0, SHINGLE_LIFT + 0.05, 0.02).applyMatrix4(frame);
  plank(
    builder,
    ridge,
    new Vector3(width + 0.08, 0.12, 0.14),
    woodPainter(paint, 'x', paint.woodDark, 0.2),
  );
  for (const side of [-1, 1]) {
    builder.add(
      sweep(
        [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const angle = t * Math.PI * 1.4;
          return new Vector3(
            side * (width / 2 + 0.04 + Math.sin(angle) * 0.13),
            0.12 + (1 - Math.cos(angle)) * 0.13,
            0.02,
          ).applyMatrix4(frame);
        }),
        { sides: 6, radius: (t) => 0.045 * (1 - t * 0.45), capStart: true, capEnd: true },
      ),
      woodPainter(paint, 'y', paint.woodDark, 0.1),
    );
  }

  // Bargeboards down both verges, their lower edge cut in a run of scallops.
  for (const side of [-1, 1]) {
    builder.add(
      surface(
        30,
        1,
        (u, v, out) => {
          const along = u * slopeLength;
          const scallop = Math.abs(Math.sin(u * Math.PI * 9)) * 0.06;
          out.set(side * (width / 2 + 0.02), SHINGLE_LIFT + 0.03 - v * (0.16 + scallop), along);
          out.applyMatrix4(frame);
        },
        side > 0,
      ),
      woodPainter(paint, 'z', paint.wood, 0.15),
    );
  }
}

/**
 * The trading post: a lean-to stall of posts and boards under a shingled roof, a striped awning
 * over the counter, goods laid out, barrels and crates beside it, and a carved sign on a post.
 * Faces +z (the counter side); about 4.4 m wide. The trader stands behind the counter at
 * `TRADER_SPOT`, which the play controller fills.
 */
// At the counter, not at the back wall: the keeper's face must show under the awning's edge.
export const TRADER_SPOT = new Vector3(0.2, 0, 0.42);

export function buildTradingPost(paint: TimberPaint, rng: Rng): Group {
  const wood = new MeshBuilder();
  const cloth = new MeshBuilder();
  const goods = new MeshBuilder();
  const width = 4.4;
  const depth = 2.6;
  const frontHeight = 2.68;
  const backHeight = 3.25;

  stoneFooting(goods, width, depth, paint, rng);
  for (const [x, z, h] of [
    [-width / 2, depth / 2, frontHeight],
    [width / 2, depth / 2, frontHeight],
    [-width / 2, -depth / 2, backHeight],
    [width / 2, -depth / 2, backHeight],
  ] as const) {
    post(wood, new Vector3(x, 0, z), new Vector3(x + rng.float(-0.03, 0.03), h, z), 0.11, paint);
  }
  // Beams under the roof, front and back.
  for (const [z, h] of [
    [depth / 2, frontHeight],
    [-depth / 2, backHeight],
  ] as const) {
    plank(
      wood,
      new Vector3(0, h - 0.06, z),
      new Vector3(width + 0.5, 0.16, 0.16),
      woodPainter(paint, 'x', paint.woodDark, 0.3),
    );
  }
  shingleRoof(wood, {
    width: width + 0.6,
    top: new Vector3(0, backHeight + 0.1, -depth / 2 - 0.25),
    bottom: new Vector3(0, frontHeight, depth / 2 + 0.5),
    paint,
  });
  // The back wall and the low side walls: upright boards.
  for (let k = 0; k < 14; k++) {
    const x = (k / 13 - 0.5) * (width - 0.1);
    plank(
      wood,
      new Vector3(x, backHeight / 2 - 0.05, -depth / 2 - 0.02),
      new Vector3(0.3, backHeight - 0.15, 0.05),
      woodPainter(paint, 'y', paint.wood.clone().lerp(paint.woodDark, rng.float(0, 0.35))),
      tilt(0, 0, rng.float(-0.01, 0.01)),
    );
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const z = (k / 5 - 0.5) * (depth - 0.2);
      plank(
        wood,
        new Vector3(side * (width / 2 + 0.02), 0.6, z),
        new Vector3(0.05, 1.2, 0.42),
        woodPainter(paint, 'y', paint.wood.clone().lerp(paint.weathered, rng.float(0, 0.4))),
      );
    }
  }
  // The counter: a thick top on a boarded front.
  plank(
    wood,
    new Vector3(0, 1.02, depth / 2 - 0.25),
    new Vector3(width - 0.4, 0.09, 0.62),
    woodPainter(paint, 'x', paint.wood, 0.25),
  );
  for (let k = 0; k < 12; k++) {
    const x = (k / 11 - 0.5) * (width - 0.5);
    plank(
      wood,
      new Vector3(x, 0.5, depth / 2 + 0.02),
      new Vector3(0.34, 0.96, 0.05),
      woodPainter(paint, 'y', paint.wood.clone().lerp(paint.woodDark, rng.float(0.1, 0.4))),
    );
  }
  // The awning: striped canvas sagging between the front beam and two poles.
  const awningDepth = 1.5;
  for (const side of [-1, 1]) {
    post(
      wood,
      new Vector3(side * (width / 2 + 0.1), 0, depth / 2 + awningDepth),
      new Vector3(side * (width / 2 + 0.1), frontHeight - 0.35, depth / 2 + awningDepth),
      0.05,
      paint,
    );
  }
  cloth.add(
    surface(28, 8, (u, v, out) => {
      const x = (u - 0.5) * (width + 0.3);
      const sag = Math.sin(u * Math.PI) * 0.08 + Math.sin(v * Math.PI) * 0.07;
      out.set(x, frontHeight - 0.02 - v * 0.24 - sag, depth / 2 + v * awningDepth);
    }),
    (info, out) => {
      const band = Math.floor(info.around * 9) % 2 === 0;
      out.copy(band ? paint.canvas : paint.stripe).multiplyScalar(0.94 + info.along * 0.06);
    },
  );
  // A scalloped valance along the awning's front edge.
  cloth.add(
    surface(36, 2, (u, v, out) => {
      const x = (u - 0.5) * (width + 0.3);
      const scallop = Math.abs(Math.sin(u * Math.PI * 9)) * 0.1;
      out.set(
        x,
        frontHeight - 0.26 - Math.sin(u * Math.PI) * 0.08 - v * (0.14 + scallop),
        depth / 2 + awningDepth + 0.005,
      );
    }),
    (info, out) =>
      out
        .copy(Math.floor(info.around * 9) % 2 === 0 ? paint.canvas : paint.stripe)
        .multiplyScalar(0.88),
  );

  // Goods on the counter.
  const top = 1.07;
  const counterZ = depth / 2 - 0.25;
  for (let k = 0; k < 4; k++)
    jar(
      goods,
      new Vector3(-1.6 + k * 0.28, top, counterZ - 0.1 + (k % 2) * 0.12),
      rng.float(0.22, 0.3),
      paint.goods[k % paint.goods.length]!,
    );
  for (let k = 0; k < 3; k++) {
    const colour = paint.goods[(k + 2) % paint.goods.length]!;
    const geometry = new CylinderGeometry(0.09, 0.09, 0.62, 14, 1);
    goods.add(
      geometry,
      (info, out) => out.copy(colour).multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.25),
      new Matrix4().compose(
        new Vector3(0.1 + k * 0.2, top + 0.09, counterZ),
        new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2),
        new Vector3(1, 1, 1),
      ),
    );
    geometry.dispose();
  }
  // Scales: a post, a beam and two pans.
  const scalesAt = new Vector3(1.25, top, counterZ);
  goods.add(
    sweep([scalesAt, scalesAt.clone().add(new Vector3(0, 0.42, 0))], {
      sides: 6,
      radius: () => 0.015,
      capEnd: true,
    }),
    paint.metal,
  );
  goods.add(
    sweep(
      [
        scalesAt.clone().add(new Vector3(-0.22, 0.42, 0)),
        scalesAt.clone().add(new Vector3(0.22, 0.4, 0)),
      ],
      { sides: 6, radius: () => 0.012, capStart: true, capEnd: true },
    ),
    paint.metal,
  );
  for (const side of [-1, 1]) {
    goods.add(
      blob(
        scalesAt.clone().add(new Vector3(side * 0.22, 0.2, 0)),
        new Vector3(0.1, 0.025, 0.1),
        [12, 6],
      ),
      paint.metal.clone().lerp(paint.goods[1]!, 0.5),
    );
  }
  // A basket of fruit.
  const basket = new Vector3(1.75, top, counterZ - 0.05);
  goods.add(
    blob(
      basket.clone().add(new Vector3(0, 0.08, 0)),
      new Vector3(0.2, 0.1, 0.16),
      [14, 8],
      (d, out) => {
        if (d.y > 0) out.y *= 0.2;
      },
    ),
    woodPainter(paint, 'x', paint.goods[4]!),
  );
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    goods.add(
      blob(
        basket
          .clone()
          .add(new Vector3(Math.cos(a) * 0.1, 0.2 + (k % 3) * 0.02, Math.sin(a) * 0.07)),
        new Vector3(0.055, 0.055, 0.055),
        [8, 6],
      ),
      paint.goods[k % 2 === 0 ? 3 : 5]!,
    );
  }

  // Beside the stall: barrels, crates and sacks.
  barrel(goods, new Vector3(width / 2 + 0.55, 0, 0.6), 0.9, paint);
  barrel(goods, new Vector3(width / 2 + 0.5, 0, -0.35), 0.8, paint);
  crate(goods, new Vector3(-width / 2 - 0.55, 0.3, 0.7), 0.6, 0.3, paint);
  crate(goods, new Vector3(-width / 2 - 0.5, 0.86, 0.66), 0.5, -0.2, paint);
  crate(goods, new Vector3(-width / 2 - 0.7, 0.26, -0.2), 0.52, 0.8, paint);
  for (let k = 0; k < 3; k++)
    sack(
      goods,
      new Vector3(width / 2 + 0.2 + k * 0.35, 0, 1.35 + (k % 2) * 0.2),
      0.42,
      paint.goods[4]!.clone().lerp(paint.canvas, 0.3),
      rng,
    );

  // The sign: a post, an arm, and a hanging board carved with a coin inside a ring of studs.
  const signAt = new Vector3(-width / 2 - 1.2, 0, depth / 2 + 1.2);
  post(wood, signAt, signAt.clone().add(new Vector3(0, 2.6, 0)), 0.07, paint);
  plank(
    wood,
    signAt.clone().add(new Vector3(0.45, 2.45, 0)),
    new Vector3(1.0, 0.08, 0.08),
    woodPainter(paint, 'x', paint.woodDark),
  );
  const boardAt = signAt.clone().add(new Vector3(0.6, 1.95, 0));
  for (const side of [-1, 1])
    goods.add(
      sweep(
        [
          boardAt.clone().add(new Vector3(side * 0.22, 0.27, 0)),
          boardAt.clone().add(new Vector3(side * 0.22, 0.47, 0)),
        ],
        { sides: 5, radius: () => 0.01 },
      ),
      paint.metal,
    );
  plank(wood, boardAt, new Vector3(0.62, 0.5, 0.05), (info, out) => {
    woodPainter(paint, 'x', paint.wood.clone().lerp(paint.weathered, 0.25), 0.2)(info, out);
    const local = info.position.clone().sub(boardAt);
    const r = Math.hypot(local.x, local.y);
    if (Math.abs(info.normal.z) > 0.9) {
      // The emblem: a coin with a square hole, inside a ring of studs, picked out in paint.
      const coin = r < 0.13 && !(Math.abs(local.x) < 0.03 && Math.abs(local.y) < 0.03);
      const ring = Math.abs(r - 0.19) < 0.012;
      const studs =
        Math.abs(r - 0.19) < 0.03 && Math.abs(Math.sin(Math.atan2(local.y, local.x) * 6)) < 0.18;
      if (coin) out.copy(paint.goods[1]!);
      else if (ring || studs) out.copy(paint.stripe);
    }
  });

  const group = new Group();
  const timber = new Mesh(wood.build(), new MeshLambertMaterial({ vertexColors: true }));
  const canvas = new Mesh(cloth.build(), new MeshLambertMaterial({ vertexColors: true, side: 2 }));
  const wares = new Mesh(goods.build(), new MeshLambertMaterial({ vertexColors: true }));
  for (const mesh of [timber, canvas, wares]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** A spoked wheel: a rim, a hub and spokes, in the plane facing `axis`. */
function wheel(
  builder: MeshBuilder,
  centre: Vector3,
  radius: number,
  axis: Vector3,
  paint: TimberPaint,
): void {
  const a = axis.clone().normalize();
  const u = new Vector3(0, 1, 0).cross(a).normalize();
  if (u.lengthSq() < 0.1) u.set(1, 0, 0);
  const v = a.clone().cross(u).normalize();
  const rim = Array.from({ length: 33 }, (_, k) => {
    const t = (k / 32) * Math.PI * 2;
    return centre
      .clone()
      .addScaledVector(u, Math.cos(t) * radius)
      .addScaledVector(v, Math.sin(t) * radius);
  });
  builder.add(
    sweep(rim, { sides: 6, radius: () => radius * 0.07 }),
    woodPainter(paint, 'y', paint.woodDark),
  );
  builder.add(sweep(rim, { sides: 6, radius: () => radius * 0.075 + 0.006 }), (info, out) =>
    out.copy(paint.metal).multiplyScalar(0.55),
  );
  builder.add(
    sweep([centre.clone().addScaledVector(a, -0.1), centre.clone().addScaledVector(a, 0.1)], {
      sides: 10,
      radius: () => radius * 0.16,
      capStart: true,
      capEnd: true,
    }),
    woodPainter(paint, 'y', paint.woodDark),
  );
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * Math.PI * 2;
    const dir = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
    builder.add(
      sweep(
        [
          centre.clone().addScaledVector(dir, radius * 0.15),
          centre.clone().addScaledVector(dir, radius * 0.95),
        ],
        { sides: 6, radius: (s) => radius * (0.045 - s * 0.015) },
      ),
      woodPainter(paint, 'y'),
    );
  }
}

/**
 * A merchant's cart tipped on its side at the roadside: one wheel in the air, its shafts up, and
 * the load spilled across the grass. Its owner sits beside it (the play controller places them at
 * `CART_OWNER_SPOT`).
 */
export const CART_OWNER_SPOT = new Vector3(1.6, 0, 1.3);

export function buildOverturnedCart(paint: TimberPaint, rng: Rng): Group {
  const wood = new MeshBuilder();
  const load = new MeshBuilder();
  // The bed lies on its side: its floor faces +z, the open top faces -x.
  const lean = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2 - 0.25);
  const bedCentre = new Vector3(0, 0.62, 0);
  const local = (x: number, y: number, z: number) =>
    new Vector3(x, y, z).applyQuaternion(lean).add(bedCentre);
  for (let k = 0; k < 7; k++) {
    // The floor boards.
    plank(
      wood,
      local((k / 6 - 0.5) * 1.1, -0.3, 0),
      new Vector3(0.17, 0.05, 2.2),
      woodPainter(paint, 'z', paint.wood.clone().lerp(paint.weathered, rng.float(0.1, 0.5)), 0.3),
      lean,
    );
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      plank(
        wood,
        local(side * 0.58, -0.15 + k * 0.17, 0),
        new Vector3(0.05, 0.15, 2.2),
        woodPainter(paint, 'z', paint.wood, 0.2),
        lean,
      );
    }
  }
  for (const end of [-1, 1]) {
    for (let k = 0; k < 3; k++)
      plank(
        wood,
        local(0, -0.15 + k * 0.17, end * 1.1),
        new Vector3(1.2, 0.15, 0.05),
        woodPainter(paint, 'x', paint.wood),
        lean,
      );
  }
  // Wheels: the low one half under the bed, the high one in the air.
  const axle = new Vector3(1, 0, 0).applyQuaternion(lean);
  wheel(wood, local(-0.8, -0.35, 0.55), 0.55, axle, paint);
  wheel(wood, local(0.8, -0.35, 0.55), 0.55, axle, paint);
  // The shafts, pointing up out of the grass.
  for (const side of [-1, 1]) {
    post(
      wood,
      local(side * 0.4, -0.3, 1.1),
      local(side * 0.4, -0.3, 1.1).add(new Vector3(0.2 * side, 1.1, 1.6)),
      0.045,
      paint,
    );
  }
  // The spilled load.
  for (let k = 0; k < 4; k++) {
    crate(
      load,
      new Vector3(-1.2 - k * 0.45 + rng.float(-0.2, 0.2), 0.24, rng.float(-0.8, 0.9)),
      rng.float(0.4, 0.52),
      rng.float(0, Math.PI),
      paint,
    );
  }
  for (let k = 0; k < 4; k++)
    sack(
      load,
      new Vector3(-0.7 + rng.float(-0.6, 0.6), 0, 1.1 + rng.float(-0.3, 0.4)),
      rng.float(0.36, 0.46),
      paint.goods[4]!.clone().lerp(paint.canvas, 0.35),
      rng,
    );
  barrel(load, new Vector3(-2.3, 0, -0.5), 0.72, paint);
  // Apples and cabbages rolled into the grass.
  for (let k = 0; k < 16; k++) {
    const at = new Vector3(rng.float(-3.2, 0.6), 0, rng.float(-1.4, 2.4));
    const cabbage = k % 4 === 0;
    const size = cabbage ? 0.13 : 0.06;
    load.add(blob(at.setY(size * 0.8), new Vector3(size, size * 0.9, size), [10, 8]), (info, out) =>
      out
        .copy(cabbage ? paint.goods[5]! : paint.goods[3]!)
        .multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.3),
    );
  }
  const group = new Group();
  const timber = new Mesh(wood.build(), new MeshLambertMaterial({ vertexColors: true }));
  const spilled = new Mesh(load.build(), new MeshLambertMaterial({ vertexColors: true }));
  for (const mesh of [timber, spilled]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
