// Pencil and ink, drawn on canvases laid over the forme.
//   graphite       — next-turn preview ghosts and arrows, danger hatching
//   red pencil     — crashes the next turn will cause; deleatur strokes
//   non-photo blue — hints (the bait square and its path), as printers
//                    used a pencil the camera could not see
//   ink (stains)   — star-shaped splats where robots crash, the faint
//                    impression you leave when you teleport
// Strokes carry a small seeded wobble so they read as hand-drawn but do
// not shimmer from frame to frame.

import { hash2 } from './noise.js';

export const PENCIL = {
  standard: { graphite: '58,61,69', red: '184,50,42', blue: '70,130,200', ink: '207,58,44', inkDark: '120,26,20', black: '21,22,27' },
  colorblind: { graphite: '58,61,69', red: '0,114,178', blue: '86,180,233', ink: '213,94,0', inkDark: '110,48,0', black: '21,22,27' },
  contrast: { graphite: '10,10,10', red: '220,0,0', blue: '0,90,255', ink: '255,42,26', inkDark: '140,10,0', black: '0,0,0' },
};

const TAU = Math.PI * 2;

export class Marks {
  constructor(layer, font) {
    this.l = layer;
    this.ctx = layer.ctx;
    this.px = layer.px;
    this.font = font;
    this.pal = PENCIL.standard;
    this.contrast = false;
  }

  setPalette(name) { this.pal = PENCIL[name]; this.contrast = name === 'contrast'; }
  // square centre in canvas pixels
  cx(x) { return (x - 0.5) * this.px; }
  cy(y) { return (y - 0.5) * this.px; }
  clear() { this.ctx.clearRect(0, 0, this.l.canvas.width, this.l.canvas.height); }
  commit() { this.l.tex.needsUpdate = true; }

  // Cross-hatching on every square a robot could reach next turn.
  // Faded with distance from `near` (you): danger matters where you can go.
  danger(map, alpha = 0.5, near = null) {
    const c = this.ctx, p = this.px;
    c.save();
    c.lineWidth = this.contrast ? 2 : 1.4;
    const fall = (y, x) => (near ? Math.max(0, Math.min(1, (9 - Math.max(Math.abs(y - near.y), Math.abs(x - near.x))) / 6)) : 1);
    for (const band of [1, 0.66, 0.33]) {
    c.strokeStyle = `rgba(${this.pal.graphite},${(this.contrast ? 0.75 : alpha) * band})`;
    c.beginPath();
    for (let y = 1; y <= 22; y++) {
      for (let x = 1; x <= 59; x++) {
        if (!map[y * 60 + x]) continue;
        const f = fall(y, x);
        if (f <= 0 || (band === 1 ? f < 0.8 : band === 0.66 ? f < 0.45 || f >= 0.8 : f >= 0.45)) continue;
        const x0 = (x - 1) * p, y0 = (y - 1) * p;
        const j = (n) => (hash2(x, y, n) - 0.5) * 1.6;
        const step = this.contrast ? p / 4 : p / 5;
        for (let k = step * 0.6; k < p * 2; k += step) {
          // 45 degree strokes clipped to the square, slightly uneven
          const ax = x0 + Math.max(0, k - p), ay = y0 + Math.min(k, p);
          const bx = x0 + Math.min(k, p), by = y0 + Math.max(0, k - p);
          c.moveTo(ax + 2 + j(k), ay - 2 + j(k + 1));
          c.lineTo(bx - 2 + j(k + 2), by + 2 + j(k + 3));
        }
      }
    }
    c.stroke();
    }
    c.restore();
  }

  // Where each robot steps next (ghost outline + short arrow), and the
  // crashes that step will cause (red pencil circles).
  preview(pred, { alpha = 0.85, reveal = [], near = null } = {}) {
    const c = this.ctx, p = this.px;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // further turns first, fainter
    reveal.forEach((turn, n) => {
      const a = alpha * 0.55 * (1 - n / (reveal.length + 1));
      c.strokeStyle = `rgba(${this.pal.graphite},${a})`;
      c.lineWidth = 1;
      c.setLineDash([3, 4]);
      c.beginPath();
      for (const m of turn.moves) {
        c.moveTo(this.cx(m.from.x), this.cy(m.from.y));
        c.lineTo(this.cx(m.to.x), this.cy(m.to.y));
      }
      c.stroke();
      c.setLineDash([]);
      for (const cr of turn.crashes) this.ring(cr.x, cr.y, 0.36, `rgba(${this.pal.red},${a})`, 1.2, cr.x * 7 + n);
    });
    c.strokeStyle = `rgba(${this.pal.graphite},${alpha})`;
    c.lineWidth = this.contrast ? 2.6 : 1.8;
    for (const m of pred.moves) {
      if (m.fate) continue;
      if (near) {
        const d = Math.max(Math.abs(m.to.y - near.y), Math.abs(m.to.x - near.x));
        c.globalAlpha = Math.max(0.28, Math.min(1, (14 - d) / 8));
      }
      const x = this.cx(m.to.x), y = this.cy(m.to.y);
      const j = (n) => (hash2(m.i, m.to.x * 31 + m.to.y, n) - 0.5) * 1.4;
      // a sketched footprint (dashed) and a pencil '+'
      c.setLineDash([3, 3]);
      c.strokeRect(x - p * 0.39 + j(1), y - p * 0.39 + j(2), p * 0.78, p * 0.78);
      c.setLineDash([]);
      const a = p * 0.27;
      c.beginPath();
      c.moveTo(x - a + j(3), y + j(4)); c.lineTo(x + a + j(5), y + j(6));
      c.moveTo(x + j(7), y - a + j(8)); c.lineTo(x + j(9), y + a + j(10));
      c.stroke();
      // arrow from the robot's edge toward the ghost
      const fx = this.cx(m.from.x), fy = this.cy(m.from.y);
      const dx = x - fx, dy = y - fy, len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const ax = fx + ux * p * 0.5, ay = fy + uy * p * 0.5, bx = x - ux * p * 0.46, by = y - uy * p * 0.46;
      if (m.via) {
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(this.cx(m.via.x), this.cy(m.via.y)); c.lineTo(bx, by); c.stroke();
      }
      c.beginPath();
      c.moveTo(bx - ux * 5 - uy * 4, by - uy * 5 + ux * 4);
      c.lineTo(bx, by);
      c.lineTo(bx - ux * 5 + uy * 4, by - uy * 5 - ux * 4);
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const cr of pred.crashes) {
      this.ring(cr.x, cr.y, 0.46, `rgba(${this.pal.red},${Math.min(1, alpha + 0.25)})`, this.contrast ? 2.6 : 1.8, cr.x * 13 + cr.y);
      if (cr.members.length > 2) {
        c.fillStyle = `rgba(${this.pal.red},${alpha + 0.2})`;
        // Pencil script: a system cursive face (no network request; the source
        // port fetched "Caveat" from Google Fonts, which this repo forbids).
        c.font = `italic ${Math.round(p * 0.42)}px "Segoe Script", "Segoe Print", cursive`;
        c.fillText(`×${cr.members.length}`, this.cx(cr.x) + p * 0.55, this.cy(cr.y) - p * 0.5);
      }
    }
    if (pred.dead) {
      // a robot would land on you: a red cross on your square
      c.strokeStyle = `rgba(${this.pal.red},0.9)`;
      c.lineWidth = 2;
    }
    c.restore();
  }

  // A slightly wobbly hand-drawn ring around a square.
  ring(x, y, r, style, w, seed, progress = 1) {
    const c = this.ctx, p = this.px;
    const cx = this.cx(x), cy = this.cy(y);
    c.save();
    c.strokeStyle = style;
    c.lineWidth = w;
    c.beginPath();
    const n = 40, turns = 1.12 * progress;
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * turns;
      const a = t * TAU + hash2(seed, 1, 2) * TAU;
      const rr = r * p * (1 + 0.06 * Math.sin(a * 3 + seed) + (t > 1 ? 0.07 : 0));
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.92;
      if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
    c.restore();
  }

  // Hint: the bait square and the path to it, in non-photo blue.
  bait(from, b) {
    if (!b) return;
    const c = this.ctx, p = this.px;
    const D = { h: [0, -1], j: [1, 0], k: [-1, 0], l: [0, 1], y: [-1, -1], u: [-1, 1], b: [1, -1], n: [1, 1], '.': [0, 0] };
    c.save();
    c.strokeStyle = `rgba(${this.pal.blue},0.85)`;
    c.lineWidth = 1.8;
    c.setLineDash([4, 3]);
    c.beginPath();
    let y = from.y, x = from.x;
    c.moveTo(this.cx(x), this.cy(y));
    for (const k of b.path) { const d = D[k]; y += d[0]; x += d[1]; c.lineTo(this.cx(x), this.cy(y)); }
    c.stroke();
    c.setLineDash([]);
    c.restore();
    this.ring(b.x, b.y, 0.55, `rgba(${this.pal.blue},0.9)`, 2.2, 77);
    this.ring(b.x, b.y, 0.62, `rgba(${this.pal.blue},0.5)`, 1.2, 78);
  }

  // Proofreader's move mark: circle the old square, a line to the new one.
  moveMark(from, to, progress) {
    const c = this.ctx, p = this.px;
    const ax = this.cx(from.x), ay = this.cy(from.y), bx = this.cx(to.x), by = this.cy(to.y);
    const ringP = Math.min(1, progress / 0.3);
    this.ring(from.x, from.y, 0.62, `rgba(${this.pal.graphite},0.85)`, 2, 5, ringP);
    if (progress <= 0.3) return;
    const t = Math.min(1, (progress - 0.3) / 0.7);
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(len * 0.25, p * 6);
    const qx = mx - (dy / len) * bend, qy = my + (dx / len) * bend;
    const sx = ax + (dx / len) * p * 0.62, sy = ay + (dy / len) * p * 0.62;
    c.save();
    c.strokeStyle = `rgba(${this.pal.graphite},0.85)`;
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    let ex = sx, ey = sy, px2 = sx, py2 = sy;
    const N = 48;
    c.moveTo(sx, sy);
    for (let k = 1; k <= N * t; k++) {
      const u = k / N;
      px2 = ex; py2 = ey;
      ex = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * qx + u * u * bx;
      ey = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * qy + u * u * by;
      c.lineTo(ex, ey);
    }
    c.stroke();
    if (t >= 1) {
      this.ring(to.x, to.y, 0.5, `rgba(${this.pal.graphite},0.6)`, 1.4, 9);
      const ux = ex - px2, uy = ey - py2, l = Math.hypot(ux, uy) || 1;
      const hx = ux / l, hy = uy / l;
      c.beginPath();
      c.moveTo(ex, ey); c.lineTo(ex - hx * 9 - hy * 5, ey - hy * 9 + hx * 5);
      c.moveTo(ex, ey); c.lineTo(ex - hx * 9 + hy * 5, ey - hy * 9 - hx * 5);
      c.stroke();
    }
    c.restore();
  }

  // Deleatur: the proofreader's delete mark struck through a fallen sort.
  deleatur(x, y, progress, seed) {
    const c = this.ctx, p = this.px;
    const cx = this.cx(x), cy = this.cy(y);
    c.save();
    c.strokeStyle = `rgba(${this.pal.red},0.9)`;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.beginPath();
    const N = 36;
    for (let k = 0; k <= N * progress; k++) {
      const t = k / N;
      // a rising stroke that ends in a loop
      const loop = Math.max(0, t - 0.55) / 0.45;
      const px = cx - p * 0.45 + t * p * 0.9 + Math.sin(loop * TAU) * p * 0.18 * (loop > 0 ? 1 : 0);
      const py = cy + p * 0.4 - t * p * 0.75 + (loop > 0 ? -Math.cos(loop * TAU) * p * 0.18 + p * 0.18 : 0) + (hash2(seed, k, 4) - 0.5) * 0.8;
      if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
    c.restore();
  }

  // The faint black impression left where you teleported from.
  ghost(x, y, alpha) {
    const c = this.ctx, p = this.px;
    c.save();
    c.fillStyle = `rgba(${this.pal.black},${alpha})`;
    c.font = `${Math.round(p * 0.72)}px ${this.font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('@', this.cx(x), this.cy(y) + p * 0.04);
    c.restore();
  }
}

// Ink splats on the stains layer.
export function splat(layer, pal, x, y, size, seed) {
  const c = layer.ctx, p = layer.px;
  const cx = (x - 0.5) * p, cy = (y - 0.5) * p;
  const rnd = (n) => hash2(seed, n, 31);
  c.save();
  c.fillStyle = `rgba(${pal.ink},0.88)`;
  c.beginPath();
  c.arc(cx, cy, p * 0.32 * size, 0, TAU);
  c.fill();
  const spokes = 7 + Math.floor(rnd(1) * 5);
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * TAU + rnd(k + 2) * 0.6;
    const len = p * (0.45 + rnd(k + 20) * 0.9) * size;
    const w = p * (0.05 + rnd(k + 40) * 0.08) * size;
    c.beginPath();
    c.moveTo(cx + Math.cos(a + 0.25) * w * 2, cy + Math.sin(a + 0.25) * w * 2);
    c.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    c.lineTo(cx + Math.cos(a - 0.25) * w * 2, cy + Math.sin(a - 0.25) * w * 2);
    c.fill();
    const d = p * (0.04 + rnd(k + 60) * 0.06) * size;
    c.beginPath();
    c.arc(cx + Math.cos(a) * (len + d * 2.5), cy + Math.sin(a) * (len + d * 2.5), d, 0, TAU);
    c.fill();
  }
  c.fillStyle = `rgba(${pal.inkDark},0.35)`;
  c.beginPath();
  c.arc(cx + p * 0.05, cy + p * 0.04, p * 0.2 * size, 0, TAU);
  c.fill();
  c.restore();
}

export function droplet(layer, pal, wx, wz, r, alpha = 0.8) {
  const c = layer.ctx, p = layer.px;
  // world -> canvas (square (y,x) centre is (x-30, y-11.5))
  const px = (wx + 29.5) * p, py = (wz + 11) * p;
  c.fillStyle = `rgba(${pal.ink},${alpha})`;
  c.beginPath();
  c.arc(px, py, r * p, 0, TAU);
  c.fill();
}
