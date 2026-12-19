import { Color, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { blob, line, ramp, sweep } from '../actors/rig/sculpt';
import type { PaintInfo } from '../actors/rig/skin-builder';
import { FieldNoise } from './noise';
import type { StonePaint } from './props';

const SHAFT_BOTTOM = 0.4;
const SHAFT_TOP = 1.86;
const HALF_WIDTH = 0.27;
const wear = new FieldNoise('waymarker-wear');

/** Radius of a square with softened, chamfered corners, at `angle` round its centre. */
function squareRadius(half: number, angle: number, chamfer: number): number {
  const c = Math.abs(Math.cos(angle));
  const s = Math.abs(Math.sin(angle));
  const square = half / Math.max(c, s);
  const cut = (half * (1 - chamfer) * Math.SQRT2) / (c + s);
  return Math.min(square, cut + half * chamfer * 0.6);
}

/** Which face a point is on (0 front +z, 1 +x, 2 back, 3 -x) and its sideways place on it. */
function faceOf(x: number, z: number): { face: number; across: number } {
  if (Math.abs(z) >= Math.abs(x)) return z > 0 ? { face: 0, across: x } : { face: 2, across: -x };
  return x > 0 ? { face: 1, across: -z } : { face: 3, across: z };
}

/** Distance to a segment in 2D, for drawing grooves. */
function segment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

/** The compass rose on the front: an eight-point star inside a ring, cut as grooves. */
function roseGroove(x: number, y: number): number {
  const r = Math.hypot(x, y);
  const ring = Math.abs(r - 0.17) < 0.011 || Math.abs(r - 0.2) < 0.007 ? 1 : 0;
  let star = 0;
  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * Math.PI * 2 + Math.PI / 2;
    const reach = k % 2 === 0 ? 0.16 : 0.1;
    const tipX = Math.cos(angle) * reach;
    const tipY = Math.sin(angle) * reach;
    const side = 0.03;
    const lx = Math.cos(angle + Math.PI / 2) * side;
    const ly = Math.sin(angle + Math.PI / 2) * side;
    const edge = Math.min(segment(x, y, lx, ly, tipX, tipY), segment(x, y, -lx, -ly, tipX, tipY));
    if (edge < 0.007) star = 1;
  }
  const hub = r < 0.022 ? 1 : 0;
  return Math.max(ring, star, hub);
}

/** A chevron pointing up the face, and under it a line of our own small glyphs. */
function wayGroove(face: number, x: number, y: number): number {
  const chevron =
    Math.min(segment(x, y, -0.1, 0.08, 0, 0.2), segment(x, y, 0.1, 0.08, 0, 0.2)) < 0.012 ? 1 : 0;
  const stem = segment(x, y, 0, 0.18, 0, -0.06) < 0.009 ? 1 : 0;
  let glyphs = 0;
  for (let k = 0; k < 3; k++) {
    const gx = (k - 1) * 0.09;
    const gy = -0.2;
    const shape = (face * 3 + k) % 4;
    const strokes =
      shape === 0
        ? segment(x, y, gx, gy - 0.04, gx, gy + 0.04)
        : shape === 1
          ? Math.min(
              segment(x, y, gx - 0.03, gy - 0.04, gx + 0.03, gy + 0.04),
              segment(x, y, gx + 0.03, gy - 0.04, gx - 0.03, gy + 0.04),
            )
          : shape === 2
            ? Math.abs(Math.hypot(x - gx, y - gy) - 0.03)
            : Math.min(
                segment(x, y, gx, gy - 0.04, gx, gy + 0.04),
                segment(x, y, gx - 0.03, gy, gx + 0.03, gy),
              );
    if (strokes < 0.006) glyphs = 1;
  }
  return Math.max(chevron, stem, glyphs);
}

/** How deep the carving is at a point on the shaft: 0 uncut, 1 the bottom of a groove. */
function carving(x: number, y: number, z: number): number {
  const { face, across } = faceOf(x, z);
  const band = y > 1.64 && y < 1.76;
  if (band) {
    // A running knot band round all four faces: two zigzags crossing.
    const u = across + face * 0.6;
    const h = (y - 1.7) / 0.06;
    const zig = Math.abs(((((u * 9) % 2) + 2) % 2) - 1) * 2 - 1;
    if (Math.abs(h - zig * 0.8) < 0.22 || Math.abs(h + zig * 0.8) < 0.22) return 1;
    if (Math.abs(h) > 0.92) return 0.7;
  }
  if (Math.abs(y - 0.62) < 0.008) return 0.8;
  if (face === 0) return roseGroove(across, y - 1.28);
  return wayGroove(face, across, y - 1.2);
}

/**
 * The waymarker at the centre of the world. Old dressed stone, weathered but still sharp where
 * it was cut deepest: a compass rose on the face towards the throne, a chevron and a line of
 * glyphs on each other face, a knot band below the capstone, and a stone orb on top.
 */
export function buildWaymarker(paint: StonePaint): Group {
  const stone = new MeshBuilder();
  const dark = paint.stoneDark.clone().multiplyScalar(0.55);
  const shade = (info: PaintInfo, out: Color, groove: number) => {
    const p = info.position;
    out
      .copy(paint.stone)
      .lerp(paint.stoneDark, wear.at(p.x * 6 + p.y * 2, p.z * 6 + p.y * 3) * 0.45);
    // Rain runs down from under the capstone and leaves dark streaks.
    const streak =
      Math.pow(Math.abs(Math.sin((p.x + p.z) * 37 + wear.at(p.y * 2, 3) * 4)), 8) *
      ramp(p.y, 0.6, 1.7);
    out.lerp(paint.stoneDark, streak * 0.4);
    const blotch = wear.fbm(p.x * 4.5 + p.y * 3, p.z * 4.5 - p.y * 2, 3);
    if (blotch > 0.6) out.lerp(paint.lichen, Math.min(1, (blotch - 0.6) * 4) * 0.75);
    if (wear.at(p.x * 11 + 40, p.y * 9 + p.z * 11) > 0.82) out.lerp(new Color(0xd08a3a), 0.45);
    const mossy =
      ramp(0.7 - p.y, 0, 0.3) *
      Math.max(0, wear.fbm(p.x * 5 + 9, p.z * 5 + p.y * 4, 3) - 0.35) *
      2.2;
    out.lerp(paint.moss, Math.min(0.85, mossy));
    if (info.normal.y > 0.6) out.lerp(paint.moss, 0.55);
    out.lerp(dark, groove * 0.75);
  };

  const block = (from: number, to: number, half: number, chamfer: number, sides = 48) =>
    sweep(line(new Vector3(0, from, 0), new Vector3(0, to, 0), 4), {
      sides,
      radius: (t, angle) =>
        squareRadius(half * (1 + (wear.at(angle * 3, t * 4) - 0.5) * 0.05), angle, chamfer),
      capStart: true,
      capEnd: true,
    });
  stone.add(block(-0.1, 0.2, 0.66, 0.2), (info, out) => shade(info, out, 0));
  stone.add(block(0.2, SHAFT_BOTTOM, 0.48, 0.25), (info, out) => shade(info, out, 0));

  // The uncut surface at a height share `t` and an angle round the shaft.
  const uncut = (t: number, angle: number) => {
    const y = SHAFT_BOTTOM + t * (SHAFT_TOP - SHAFT_BOTTOM);
    const r = squareRadius(HALF_WIDTH * (1 - t * 0.12), angle, 0.16);
    return { x: Math.sin(angle) * r, y, z: Math.cos(angle) * r, r };
  };
  const shaft = sweep(line(new Vector3(0, SHAFT_BOTTOM, 0), new Vector3(0, SHAFT_TOP, 0), 140), {
    sides: 176,
    radius: (t, angle) => {
      const { x, y, z, r } = uncut(t, angle);
      // Chipped corners: the weather takes the arrises first.
      const corner = Math.abs(Math.sin(angle * 2));
      const chip = Math.pow(corner, 6) * wear.fbm(angle * 8, y * 9, 3) * 0.03;
      return r - chip - carving(x, y, z) * 0.016;
    },
  });
  stone.add(shaft, (info, out) => {
    const { x, y, z } = uncut(info.along, info.around * Math.PI * 2);
    shade(info, out, carving(x, y, z));
  });
  // The capstone with a moulded lip, and the orb.
  stone.add(block(SHAFT_TOP - 0.02, SHAFT_TOP + 0.1, 0.36, 0.3), (info, out) =>
    shade(info, out, 0),
  );
  stone.add(block(SHAFT_TOP + 0.1, SHAFT_TOP + 0.16, 0.3, 0.35), (info, out) =>
    shade(info, out, 0),
  );
  stone.add(
    blob(new Vector3(0, SHAFT_TOP + 0.31, 0), new Vector3(0.15, 0.15, 0.15), [24, 16]),
    (info, out) => shade(info, out, 0),
  );

  const mesh = new Mesh(stone.build(), new MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new Group();
  group.add(mesh);
  return group;
}
