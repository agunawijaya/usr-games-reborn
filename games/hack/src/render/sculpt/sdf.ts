/**
 * Signed distance shapes for sculpting creatures. A body is a list of shapes blended with a
 * smooth union, so a neck flows into its chest and a thigh into its haunch with no seam.
 * Distances are in model units; negative is inside.
 */
export type Vec3 = readonly [number, number, number];

export type Shape =
  /** A capsule whose radius changes from `ra` at `a` to `rb` at `b`: limbs, necks, tails, snouts. */
  | { kind: 'cone'; a: Vec3; b: Vec3; ra: number; rb: number }
  /** An ellipsoid with radii `r`, optionally turned about x, y, z (radians, applied in that order). */
  | { kind: 'ellipsoid'; c: Vec3; r: Vec3; turn?: Vec3 }
  /** A cone with flat ends (skirts, robes, tunics, hems), slightly rounded by `round`. */
  | { kind: 'frustum'; a: Vec3; b: Vec3; ra: number; rb: number; round?: number }
  /** A box with rounded edges, half sizes `h`. */
  | { kind: 'box'; c: Vec3; h: Vec3; round: number; turn?: Vec3 };

export interface Part {
  shape: Shape;
  /** The bone this part moves with. */
  bone: string;
  /** sRGB colour as 0xrrggbb. */
  colour: number;
  /** Blend radius with the body so far; 0 for a hard join. */
  blend?: number;
  /** Carves the shape out of the body instead (eye sockets, a mouth). */
  carve?: boolean;
  /** Paint only: colours whatever surface falls inside, without adding volume. */
  paint?: boolean;
  /** For paint: how far the colour fades past the shape's edge. */
  soft?: number;
  /** Bare skin: no fur grows here (ears, noses, paw pads, naked tails). */
  bare?: boolean;
}

const length3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

function rotateInto(p: [number, number, number], turn: Vec3 | undefined): void {
  if (!turn) return;
  // Inverse rotation: undo z, then y, then x, so the shape is turned x→y→z in the world.
  let [x, y, z] = p;
  const [ax, ay, az] = turn;
  if (az) {
    const c = Math.cos(-az);
    const s = Math.sin(-az);
    [x, y] = [x * c - y * s, x * s + y * c];
  }
  if (ay) {
    const c = Math.cos(-ay);
    const s = Math.sin(-ay);
    [x, z] = [x * c + z * s, -x * s + z * c];
  }
  if (ax) {
    const c = Math.cos(-ax);
    const s = Math.sin(-ax);
    [y, z] = [y * c - z * s, y * s + z * c];
  }
  p[0] = x;
  p[1] = y;
  p[2] = z;
}

const local: [number, number, number] = [0, 0, 0];

export function shapeDistance(shape: Shape, x: number, y: number, z: number): number {
  switch (shape.kind) {
    case 'cone': {
      // Inigo Quilez's round cone, generalised to any two end points.
      const [ax, ay, az] = shape.a;
      const bax = shape.b[0] - ax;
      const bay = shape.b[1] - ay;
      const baz = shape.b[2] - az;
      const pax = x - ax;
      const pay = y - ay;
      const paz = z - az;
      const l2 = bax * bax + bay * bay + baz * baz;
      const rr = shape.ra - shape.rb;
      const a2 = l2 - rr * rr;
      const il2 = 1 / l2;
      const dot = pax * bax + pay * bay + paz * baz;
      const yy = dot;
      const zz = yy - l2;
      const cx = pax * l2 - bax * yy;
      const cy = pay * l2 - bay * yy;
      const cz = paz * l2 - baz * yy;
      const x2 = cx * cx + cy * cy + cz * cz;
      const y2 = yy * yy * l2;
      const z2 = zz * zz * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - shape.rb;
      if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - shape.ra;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - shape.ra;
    }
    case 'frustum': {
      // Inigo Quilez's capped cone between two points.
      const round = shape.round ?? 0;
      const ra = shape.ra - round;
      const rb = shape.rb - round;
      const [ax, ay, az] = shape.a;
      const bax = shape.b[0] - ax;
      const bay = shape.b[1] - ay;
      const baz = shape.b[2] - az;
      const pax = x - ax;
      const pay = y - ay;
      const paz = z - az;
      const rba = rb - ra;
      const baba = bax * bax + bay * bay + baz * baz;
      const papa = pax * pax + pay * pay + paz * paz;
      const paba = (pax * bax + pay * bay + paz * baz) / baba;
      const radial = Math.sqrt(Math.max(0, papa - paba * paba * baba));
      const cax = Math.max(0, radial - (paba < 0.5 ? ra : rb));
      const cay = Math.abs(paba - 0.5) - 0.5;
      const k = rba * rba + baba;
      const f = Math.max(0, Math.min(1, (rba * (radial - ra) + paba * baba) / k));
      const cbx = radial - ra - f * rba;
      const cby = paba - f;
      const sign = cbx < 0 && cay < 0 ? -1 : 1;
      return (
        sign * Math.sqrt(Math.min(cax * cax + cay * cay * baba, cbx * cbx + cby * cby * baba)) -
        round
      );
    }
    case 'ellipsoid': {
      local[0] = x - shape.c[0];
      local[1] = y - shape.c[1];
      local[2] = z - shape.c[2];
      rotateInto(local, shape.turn);
      const [rx, ry, rz] = shape.r;
      const k0 = length3(local[0] / rx, local[1] / ry, local[2] / rz);
      const k1 = length3(local[0] / (rx * rx), local[1] / (ry * ry), local[2] / (rz * rz));
      return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    }
    case 'box': {
      local[0] = x - shape.c[0];
      local[1] = y - shape.c[1];
      local[2] = z - shape.c[2];
      rotateInto(local, shape.turn);
      const qx = Math.abs(local[0]) - shape.h[0] + shape.round;
      const qy = Math.abs(local[1]) - shape.h[1] + shape.round;
      const qz = Math.abs(local[2]) - shape.h[2] + shape.round;
      const outside = length3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
      return outside + Math.min(Math.max(qx, qy, qz), 0) - shape.round;
    }
  }
}

/** Polynomial smooth minimum: blends two distances within `k`. */
export function smin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

/** The body's distance at a point: every solid part unioned, then carvings removed. */
export function bodyDistance(parts: readonly Part[], x: number, y: number, z: number): number {
  let d = Infinity;
  for (const part of parts) {
    if (part.paint) continue;
    const di = shapeDistance(part.shape, x, y, z);
    if (part.carve) d = smax(d, -di, part.blend ?? 0);
    else d = d === Infinity ? di : smin(d, di, part.blend ?? 0);
  }
  return d;
}

/** A loose bounding box of a shape, for sizing the sculpting grid. */
export function shapeBounds(shape: Shape): { min: Vec3; max: Vec3 } {
  switch (shape.kind) {
    case 'cone': {
      const r = Math.max(shape.ra, shape.rb);
      return {
        min: [
          Math.min(shape.a[0], shape.b[0]) - r,
          Math.min(shape.a[1], shape.b[1]) - r,
          Math.min(shape.a[2], shape.b[2]) - r,
        ],
        max: [
          Math.max(shape.a[0], shape.b[0]) + r,
          Math.max(shape.a[1], shape.b[1]) + r,
          Math.max(shape.a[2], shape.b[2]) + r,
        ],
      };
    }
    case 'frustum': {
      const r = Math.max(shape.ra, shape.rb);
      return {
        min: [
          Math.min(shape.a[0], shape.b[0]) - r,
          Math.min(shape.a[1], shape.b[1]) - r,
          Math.min(shape.a[2], shape.b[2]) - r,
        ],
        max: [
          Math.max(shape.a[0], shape.b[0]) + r,
          Math.max(shape.a[1], shape.b[1]) + r,
          Math.max(shape.a[2], shape.b[2]) + r,
        ],
      };
    }
    case 'ellipsoid': {
      const r = Math.max(...shape.r);
      return {
        min: [shape.c[0] - r, shape.c[1] - r, shape.c[2] - r],
        max: [shape.c[0] + r, shape.c[1] + r, shape.c[2] + r],
      };
    }
    case 'box': {
      const r = length3(...shape.h);
      return {
        min: [shape.c[0] - r, shape.c[1] - r, shape.c[2] - r],
        max: [shape.c[0] + r, shape.c[1] + r, shape.c[2] + r],
      };
    }
  }
}
