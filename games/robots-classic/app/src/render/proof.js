// The Death Proof: the forme as a letterpress proof, printed on laid paper
// at the moment you died. Robots print as red '+', heaps as red '*', and
// the epitaph is set in black at your square, running right, exactly where
// main.c:177-178 prints "AARRrrgghhhh...." over the field. Drawn on a
// runtime canvas (port ADR 002); the player may keep it.

import { paperCanvas } from './textures.js';
import { hash2 } from './noise.js';

const EPITAPH = 'AARRrrgghhhh....';

// Uneven letterpress ink: print a glyph several times with tiny offsets and
// a speckled mask, so the edges squash and the fill is not flat.
function inkGlyph(g, ch, x, y, size, color, seed, font) {
  g.save();
  g.font = `${size}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.globalAlpha = 0.28;
  for (let k = 0; k < 3; k++) g.fillText(ch, x + (hash2(seed, k, 1) - 0.5) * size * 0.04, y + (hash2(seed, k, 2) - 0.5) * size * 0.04);
  g.globalAlpha = 0.82;
  g.fillText(ch, x, y);
  g.restore();
}

export function printProof(frame, { font, pal, scale = 20, cheated = false, meta = '' } = {}) {
  const cw = scale, ch = scale; // square cells: an exact impression of the forme
  const mx = scale * 2.6, my = scale * 2.4;
  const W = Math.round(59 * cw + mx * 2), H = Math.round(22 * ch + my * 2 + scale * 2);
  const c = paperCanvas(W, H, 61);
  const g = c.getContext('2d');
  const red = `rgb(${pal.ink})`, black = `rgb(${pal.black})`;
  const cx = (x) => mx + (x - 0.5) * cw, cy = (y) => my + (y - 0.5) * ch;
  // a light blind impression of the chase edge
  g.strokeStyle = 'rgba(120,100,70,0.18)';
  g.lineWidth = 2;
  g.strokeRect(mx - cw * 0.6, my - ch * 0.5, 59 * cw + cw * 1.2, 22 * ch + ch);
  const ep = frame.epitaph;
  const covered = new Set();
  if (ep) for (let k = 0; k < EPITAPH.length; k++) covered.add(`${ep.y},${ep.x + k}`);
  for (const h of frame.heaps) if (!covered.has(`${h.y},${h.x}`)) inkGlyph(g, '*', cx(h.x), cy(h.y) + ch * 0.2, ch * 1.45, red, h.y * 64 + h.x, font);
  for (const r of frame.robots) if (!covered.has(`${r.y},${r.x}`)) inkGlyph(g, '+', cx(r.x), cy(r.y), ch * 1.25, red, r.i + 7, font);
  if (ep) {
    for (let k = 0; k < EPITAPH.length; k++) {
      // the epitaph runs past the field's right edge, as in the original
      inkGlyph(g, EPITAPH[k], cx(ep.x + k), cy(ep.y), ch * 1.3, black, k * 13 + 5, '"IBM Plex Mono", monospace');
    }
  } else if (frame.my) inkGlyph(g, '@', cx(frame.my.x), cy(frame.my.y), ch * 1.2, black, 3, font);
  // colophon
  g.save();
  g.fillStyle = 'rgba(40,36,30,0.7)';
  // The colophon: a system serif italic (no network request; the source
  // port fetched "Libre Caslon Text" from Google Fonts, which this repo forbids).
  g.font = `italic ${Math.round(scale * 0.75)}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'right';
  g.fillText(meta, W - mx, H - scale * 1.1);
  g.textAlign = 'left';
  g.fillText('robots(6) · proof', mx, H - scale * 1.1);
  g.restore();
  if (cheated) {
    g.save();
    g.translate(W * 0.78, H * 0.2);
    g.rotate(-0.12);
    g.strokeStyle = red;
    g.fillStyle = red;
    g.globalAlpha = 0.75;
    g.lineWidth = 4;
    g.font = `${Math.round(scale * 2)}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText('CHEATED').width;
    g.strokeRect(-w / 2 - 14, -scale * 1.4, w + 28, scale * 2.8);
    g.fillText('CHEATED', 0, 0);
    g.restore();
  }
  return c;
}

// The back of the freshly printed sheet: every glyph's bite, raised, and
// mirrored where it sits (a height map for the laid sheet's bump).
export function printBite(frame, { font, scale = 20 } = {}) {
  const cw = scale, ch = scale;
  const mx = scale * 2.6, my = scale * 2.4;
  const W = Math.round(59 * cw + mx * 2), H = Math.round(22 * ch + my * 2 + scale * 2);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#000';
  g.filter = 'blur(1.2px)';
  const cx = (x) => mx + (x - 0.5) * cw, cy = (y) => my + (y - 0.5) * ch;
  const put = (s, x, y, size, f) => {
    g.save();
    g.translate(x, y);
    g.scale(-1, 1);
    g.font = `${size}px ${f}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s, 0, 0);
    g.restore();
  };
  for (const h of frame.heaps) put('*', cx(h.x), cy(h.y) + ch * 0.2, ch * 1.45, font);
  for (const r of frame.robots) put('+', cx(r.x), cy(r.y), ch * 1.25, font);
  if (frame.epitaph) for (let k = 0; k < EPITAPH.length; k++) put(EPITAPH[k], cx(frame.epitaph.x + k), cy(frame.epitaph.y), ch * 1.3, '"IBM Plex Mono", monospace');
  return c;
}
