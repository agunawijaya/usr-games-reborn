// Procedural textures for the print shop, painted into canvases at load
// (port ADR 002: no image files). Everything is seeded, so the forme looks
// the same on every visit.
//
//   maple end grain / side grain   your sort: rings, pores, streaks, ink creep
//   type metal                     the robots: casting marks, the nick, ink creep
//   make-up sheet                  the floor: laid paper, non-photo-blue grid
//   imposing stone                 dark speckled slab
//   iron, brass                    small noise maps for roughness
//   paper                          the proof

import * as THREE from 'three';
import { fbm, vnoise, hash2, mulberry, clamp, mix, sstep } from './noise.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function tex(c, srgb, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

// Height field -> tangent-space normal map canvas.
function normalFromHeight(h, w, hh, strength) {
  const c = canvas(w, hh);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, hh);
  const d = img.data;
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const l = h[y * w + Math.max(0, x - 1)], r = h[y * w + Math.min(w - 1, x + 1)];
      const u = h[Math.max(0, y - 1) * w + x], dn = h[Math.min(hh - 1, y + 1) * w + x];
      let nx = (l - r) * strength, ny = (dn - u) * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------ maple

export function mapleEndGrain(size = 512, seed = 3) {
  const col = canvas(size, size), rough = canvas(size, size);
  const cc = col.getContext('2d'), rc = rough.getContext('2d');
  const ci = cc.createImageData(size, size), ri = rc.createImageData(size, size);
  const h = new Float32Array(size * size);
  const light = [232, 204, 160], dark = [196, 158, 108];
  const cx = -0.9, cy = 1.35; // pith far outside the face: rings are gentle arcs
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const warp = fbm(u * 3, v * 3, 3, seed) * 0.12;
      const r = Math.hypot(u - cx, v - cy) + warp;
      const ring = (r * 26) % 1;
      const late = sstep(0.72, 0.9, ring) * (1 - sstep(0.94, 1, ring));
      const pores = hash2(x, y, seed) > 0.985 ? 0.5 : 0;
      const tone = fbm(u * 8, v * 8, 2, seed + 5) * 0.25;
      const t = clamp(late * 0.8 + tone + pores * 0.6);
      const i = (y * size + x) * 4;
      ci.data[i] = mix(light[0], dark[0], t);
      ci.data[i + 1] = mix(light[1], dark[1], t);
      ci.data[i + 2] = mix(light[2], dark[2], t);
      ci.data[i + 3] = 255;
      const rr = 0.62 + late * 0.12 + pores * 0.2;
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rr * 255;
      ri.data[i + 3] = 255;
      h[y * size + x] = -late * 0.5 - pores;
    }
  }
  cc.putImageData(ci, 0, 0);
  rc.putImageData(ri, 0, 0);
  return { map: tex(col, true), roughnessMap: tex(rough, false), normalMap: tex(normalFromHeight(h, size, size, 1.6), false) };
}

// Side grain; `ink` is the colour that has crept over the top edge
// (red for robots, black for you), strongest at v = 1 (the top).
export function mapleSideGrain(size = 256, seed = 9, ink = null) {
  const col = canvas(size, size), rough = canvas(size, size);
  const cc = col.getContext('2d'), rc = rough.getContext('2d');
  const ci = cc.createImageData(size, size), ri = rc.createImageData(size, size);
  const h = new Float32Array(size * size);
  const light = [236, 212, 172], dark = [205, 170, 120];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = 1 - y / size; // canvas top = texture v 1 = the top of the sort
      const streak = fbm(u * 38, v * 2.2, 4, seed);
      const fine = vnoise(u * 180, v * 6, seed + 3);
      let t = clamp((streak - 0.35) * 1.8) * 0.75 + fine * 0.18;
      let c = [mix(light[0], dark[0], t), mix(light[1], dark[1], t), mix(light[2], dark[2], t)];
      let rr = 0.66 + fine * 0.1;
      // handling grime near the bottom, ink creeping down from the top edge
      const grime = sstep(0.25, 0, v) * 0.25 * fbm(u * 12, v * 12, 2, seed + 7);
      c = c.map((k) => k * (1 - grime));
      if (ink) {
        const reach = 0.06 + 0.1 * fbm(u * 9, 0.5, 3, seed + 11);
        const a = sstep(1 - reach - 0.03, 1 - reach + 0.03, v) * 0.9;
        c = [mix(c[0], ink[0], a), mix(c[1], ink[1], a), mix(c[2], ink[2], a)];
        rr = mix(rr, 0.32, a);
      }
      const i = (y * size + x) * 4;
      ci.data[i] = c[0]; ci.data[i + 1] = c[1]; ci.data[i + 2] = c[2]; ci.data[i + 3] = 255;
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rr * 255; ri.data[i + 3] = 255;
      h[y * size + x] = -streak * 0.6 - fine * 0.2;
    }
  }
  cc.putImageData(ci, 0, 0);
  rc.putImageData(ri, 0, 0);
  return { map: tex(col, true), roughnessMap: tex(rough, false), normalMap: tex(normalFromHeight(h, size, size, 2.2), false) };
}

// ------------------------------------------------------------ the make-up sheet

// The compositor's ruled layout sheet the type stands on: cream laid paper
// with a grid printed in non-photo blue (the blue a process camera cannot
// see), one square per field square, a heavier rule every five.
export function makeupSheet(cols, rows, px = 32, seed = 23) {
  const W = cols * px, H = rows * px;
  const col = canvas(W, H), rough = canvas(W, H);
  const cc = col.getContext('2d'), rc = rough.getContext('2d');
  const ci = cc.createImageData(W, H), ri = rc.createImageData(W, H);
  const h = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / px, v = y / px;
      const fib = fbm(u * 6, v * 1.6, 3, seed);
      const cloud = fbm(u * 0.35, v * 0.35, 4, seed + 2);
      const laid = Math.sin(y * 0.55) * 0.5 + 0.5;
      const g = 232 + (fib - 0.5) * 12 + (cloud - 0.5) * 18 - laid * 2;
      let r = g, gg = g * 0.962, b = g * 0.86;
      const i = (y * W + x) * 4;
      const fx = x % px, fy = y % px;
      const onV = fx === 0, onH = fy === 0;
      const heavy = (onV && Math.floor(x / px) % 5 === 0) || (onH && Math.floor(y / px) % 5 === 0);
      if (onV || onH) {
        const a = heavy ? 0.55 : 0.34;
        r = mix(r, 120, a); gg = mix(gg, 160, a); b = mix(b, 205, a);
      }
      const fox = fbm(u * 1.3, v * 1.3, 3, seed + 7);
      if (fox > 0.72) { const k = (fox - 0.72) * 1.2; r -= 18 * k; gg -= 24 * k; b -= 40 * k; }
      ci.data[i] = clamp(r, 0, 255); ci.data[i + 1] = clamp(gg, 0, 255); ci.data[i + 2] = clamp(b, 0, 255); ci.data[i + 3] = 255;
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = (0.86 + (fib - 0.5) * 0.1) * 255; ri.data[i + 3] = 255;
      h[y * W + x] = fib * 0.6 + laid * 0.25;
    }
  }
  cc.putImageData(ci, 0, 0);
  rc.putImageData(ri, 0, 0);
  return { map: tex(col, true), roughnessMap: tex(rough, false), normalMap: tex(normalFromHeight(h, W, H, 0.9), false), px };
}

// Type metal (lead, tin, antimony): satin grey with casting marks, the nick
// groove, and ink crept over the top edge.
export function typeMetal(size = 256, seed = 31, ink = null) {
  const col = canvas(size, size), rough = canvas(size, size);
  const cc = col.getContext('2d'), rc = rough.getContext('2d');
  const ci = cc.createImageData(size, size), ri = rc.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = 1 - y / size;
      const n = fbm(u * 5, v * 5, 4, seed);
      const brush = vnoise(u * 90, v * 3, seed + 2);
      const g = 158 + (n - 0.5) * 30 + (brush - 0.5) * 12;
      let c = [g * 0.97, g, g * 1.04];
      let rr = 0.38 + (n - 0.5) * 0.2 + (brush - 0.5) * 0.08;
      const nick = Math.abs(v - 0.33) < 0.035;
      if (nick) { c = c.map((k) => k * 0.55); rr = 0.6; }
      if (ink) {
        const reach = 0.07 + 0.12 * fbm(u * 8, 0.5, 3, seed + 11);
        const a = sstep(1 - reach - 0.04, 1 - reach + 0.04, v) * 0.92;
        c = [mix(c[0], ink[0], a), mix(c[1], ink[1], a), mix(c[2], ink[2], a)];
        rr = mix(rr, 0.28, a);
      }
      const i = (y * size + x) * 4;
      ci.data[i] = clamp(c[0], 0, 255); ci.data[i + 1] = clamp(c[1], 0, 255); ci.data[i + 2] = clamp(c[2], 0, 255); ci.data[i + 3] = 255;
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = clamp(rr) * 255; ri.data[i + 3] = 255;
      h[y * size + x] = (nick ? -1 : 0) + n * 0.3;
    }
  }
  cc.putImageData(ci, 0, 0);
  rc.putImageData(ri, 0, 0);
  return { map: tex(col, true), roughnessMap: tex(rough, false), normalMap: tex(normalFromHeight(h, size, size, 2.5), false) };
}

// ------------------------------------------------------------ stone, iron, paper

export function stone(size = 512, seed = 41) {
  const col = canvas(size, size), rough = canvas(size, size);
  const cc = col.getContext('2d'), rc = rough.getContext('2d');
  const ci = cc.createImageData(size, size), ri = rc.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      // tileable-ish: sample noise on a torus-like wrap
      const n = fbm(u * 6, v * 6, 4, seed);
      const sp = hash2(x, y, seed);
      let g = 44 + (n - 0.5) * 16;
      if (sp > 0.992) g += 40 * (sp - 0.992) / 0.008;
      if (sp < 0.01) g -= 14;
      const i = (y * size + x) * 4;
      ci.data[i] = g * 1.04; ci.data[i + 1] = g; ci.data[i + 2] = g * 0.93; ci.data[i + 3] = 255;
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = (0.45 + (n - 0.5) * 0.3) * 255; ri.data[i + 3] = 255;
    }
  }
  cc.putImageData(ci, 0, 0);
  rc.putImageData(ri, 0, 0);
  return { map: tex(col, true, true), roughnessMap: tex(rough, false, true) };
}

export function metalRough(size = 256, seed = 51, base = 0.45, span = 0.25) {
  const c = canvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x / size * 5, y / size * 5, 4, seed);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = clamp(base + (n - 0.5) * span * 2) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return tex(c, false, true);
}

// Laid paper for the proof: cream with fibres and chain lines.
export function paperCanvas(w, h, seed = 61) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      const n = fbm(u * 40, v * 20, 3, seed);
      const laid = Math.sin(y * 0.9) * 0.5 + 0.5;
      const chain = (x % 64) < 2 ? 1 : 0;
      const g = 238 + (n - 0.5) * 16 - laid * 2 - chain * 5;
      const i = (y * w + x) * 4;
      img.data[i] = g; img.data[i + 1] = g * 0.965; img.data[i + 2] = g * 0.87; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export { canvas, tex, mulberry };
