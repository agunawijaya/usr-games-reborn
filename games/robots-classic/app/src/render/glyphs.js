// Type, made from a web font at load: each glyph is rendered to a canvas,
// traced with marching squares into outlines (with holes), simplified, and
// extruded into real relief geometry with a bevel. Raking light then throws
// real shadows off the raised face, and a toppled sort shows its glyph in
// silhouette. No image files: the font is the only input (port ADR 002).

import * as THREE from 'three';

const RES = 192;

// Render a glyph and return its alpha field (with a zero border).
function rasterize(ch, font) {
  const c = document.createElement('canvas');
  c.width = c.height = RES;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, RES, RES);
  ctx.fillStyle = '#fff';
  ctx.font = `${Math.round(RES * 0.78)}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(ch);
  const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
  const left = m.actualBoundingBoxLeft, right = m.actualBoundingBoxRight;
  // centre the ink box on the canvas
  const x = RES / 2 + (left - right) / 2;
  const y = RES / 2 + (asc - desc) / 2;
  ctx.fillText(ch, x, y);
  const d = ctx.getImageData(0, 0, RES, RES).data;
  const a = new Float32Array(RES * RES);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
  for (let i = 0; i < RES; i++) { a[i] = a[(RES - 1) * RES + i] = a[i * RES] = a[i * RES + RES - 1] = 0; }
  return a;
}

// Marching squares -> closed loops of points (pixel units).
function trace(a, W, H, iso = 0.5) {
  const pts = new Map(); // edge id -> [x, y]
  const adj = new Map(); // edge id -> linked edge ids
  const point = (id, x0, y0, x1, y1, v0, v1) => {
    if (!pts.has(id)) {
      const t = (iso - v0) / (v1 - v0 || 1e-6);
      pts.set(id, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
    return id;
  };
  const link = (p, q) => {
    if (!adj.has(p)) adj.set(p, []);
    if (!adj.has(q)) adj.set(q, []);
    adj.get(p).push(q);
    adj.get(q).push(p);
  };
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const tl = a[y * W + x], tr = a[y * W + x + 1], br = a[(y + 1) * W + x + 1], bl = a[(y + 1) * W + x];
      const k = (tl > iso ? 8 : 0) | (tr > iso ? 4 : 0) | (br > iso ? 2 : 0) | (bl > iso ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const T = () => point(((y * W + x) << 1), x, y, x + 1, y, tl, tr);
      const B = () => point((((y + 1) * W + x) << 1), x, y + 1, x + 1, y + 1, bl, br);
      const L = () => point(((y * W + x) << 1) | 1, x, y, x, y + 1, tl, bl);
      const R = () => point(((y * W + x + 1) << 1) | 1, x + 1, y, x + 1, y + 1, tr, br);
      const center = (tl + tr + br + bl) / 4 > iso;
      switch (k) {
        case 1: case 14: link(L(), B()); break;
        case 2: case 13: link(B(), R()); break;
        case 3: case 12: link(L(), R()); break;
        case 4: case 11: link(T(), R()); break;
        case 6: case 9: link(T(), B()); break;
        case 7: case 8: link(L(), T()); break;
        case 5: if (center) { link(L(), T()); link(B(), R()); } else { link(L(), B()); link(T(), R()); } break;
        case 10: if (center) { link(T(), R()); link(L(), B()); } else { link(L(), T()); link(B(), R()); } break;
      }
    }
  }
  const loops = [];
  const seen = new Set();
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let prev = -1, cur = start;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      loop.push(pts.get(cur));
      const nb = adj.get(cur);
      const nxt = nb[0] !== prev ? nb[0] : nb[1];
      prev = cur;
      cur = nxt;
    }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}

// Ramer–Douglas–Peucker on a closed loop.
function simplify(loop, eps) {
  const rdp = (pts, s, e, out) => {
    let dmax = 0, idx = -1;
    const [x1, y1] = pts[s], [x2, y2] = pts[e];
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1e-9;
    for (let i = s + 1; i < e; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax > eps) { rdp(pts, s, idx, out); rdp(pts, idx, e, out); } else out.push(pts[s]);
  };
  const half = Math.floor(loop.length / 2);
  const out = [];
  rdp(loop, 0, half, out);
  rdp([...loop.slice(half), loop[0]], 0, loop.length - half, out);
  return out;
}

const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; s += x1 * y2 - x2 * y1; } return s / 2; };
function inside([x, y], poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// Outlines of a glyph as THREE.Shapes in a unit box centred on 0 (y up),
// scaled so the ink box's larger side is `fill`.
export function glyphShapes(ch, font, fill = 0.8) {
  const a = rasterize(ch, font);
  const loops = trace(a, RES, RES).map((l) => simplify(l, 0.45)).filter((l) => l.length >= 3 && Math.abs(area(l)) > 4);
  if (!loops.length) return [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of loops) for (const [x, y] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = fill / Math.max(x1 - x0, y1 - y0);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const tp = (l) => l.map(([x, y]) => new THREE.Vector2((x - cx) * s, -(y - cy) * s));
  // nesting depth decides outer vs hole
  const depth = loops.map((l, i) => loops.reduce((d, m, j) => (i !== j && inside(l[0], m) ? d + 1 : d), 0));
  const shapes = [];
  loops.forEach((l, i) => {
    if (depth[i] % 2) return;
    const shape = new THREE.Shape(tp(l));
    loops.forEach((h, j) => {
      if (depth[j] === depth[i] + 1 && inside(h[0], l)) shape.holes.push(new THREE.Path(tp(h)));
    });
    shapes.push(shape);
  });
  return shapes;
}

// Extruded relief lying on the XZ plane, face up (+Y), glyph "up" = -Z.
// Groups: 0 = the inked face (and back), 1 = the relief walls.
export function glyphRelief(ch, font, { fill = 0.8, depth = 0.05, bevel = 0.012 } = {}) {
  const shapes = glyphShapes(ch, font, fill);
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 4,
  });
  g.rotateX(-Math.PI / 2); // shape XY -> XZ, extrusion +Z -> +Y
  g.computeVertexNormals();
  return g;
}

// A box with rounded edges and clean per-face UVs (BoxGeometry groups:
// +x -x +y -y +z -z), after three.js' RoundedBoxGeometry idea.
export function roundedBox(w, h, d, r = 0.04, seg = 3) {
  const N = seg * 2 + 1;
  const g = new THREE.BoxGeometry(1, 1, 1, N, N, N);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  // grid lines: seg of them inside each rounded edge, one flat span between
  const remap = (t, size) => {
    const k = Math.round((t + 0.5) * N);
    return k <= seg ? -size / 2 + r * (k / seg) : size / 2 - r + r * ((k - seg - 1) / seg);
  };
  const half = [w / 2 - r, h / 2 - r, d / 2 - r];
  const cl = (v, m) => Math.max(-m, Math.min(m, v));
  for (let i = 0; i < p.count; i++) {
    const x = remap(p.getX(i), w), y = remap(p.getY(i), h), z = remap(p.getZ(i), d);
    const fx = n.getX(i), fy = n.getY(i), fz = n.getZ(i); // the face this vertex belongs to
    const cx = cl(x, half[0]), cy = cl(y, half[1]), cz = cl(z, half[2]);
    let dx = x - cx, dy = y - cy, dz = z - cz;
    let len = Math.hypot(dx, dy, dz);
    if (len < 1e-9) { dx = fx; dy = fy; dz = fz; len = 1; }
    dx /= len; dy /= len; dz /= len;
    p.setXYZ(i, cx + dx * r, cy + dy * r, cz + dz * r);
    n.setXYZ(i, dx, dy, dz);
    // UVs from position so the flat faces get the whole texture; v = 1 at the top on the sides
    let u, v;
    if (fx > 0.5) { u = -z / d + 0.5; v = y / h + 0.5; }
    else if (fx < -0.5) { u = z / d + 0.5; v = y / h + 0.5; }
    else if (fy > 0.5) { u = x / w + 0.5; v = -z / d + 0.5; }
    else if (fy < -0.5) { u = x / w + 0.5; v = z / d + 0.5; }
    else if (fz > 0.5) { u = x / w + 0.5; v = y / h + 0.5; }
    else { u = -x / w + 0.5; v = y / h + 0.5; }
    uv.setXY(i, u, v);
  }
  p.needsUpdate = n.needsUpdate = uv.needsUpdate = true;
  return g;
}
