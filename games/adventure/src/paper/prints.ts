import { NoColorSpace, RepeatWrapping, type Texture } from 'three';
import { printedFace } from './textures';

/**
 * The printing on individual pieces. Each painter draws in pixels on a near-white sheet; dark
 * marks become scoring, ink or shade once the piece is tinted. Kept as light as possible: a
 * pop-up book prints only what the card cannot fold.
 */

/** Bricks scored into the card: a pale groove with a shadow line under each course. */
export function brickFace(name: string, columns: number, courses: number): Texture {
  return printedFace(name, 512, Math.round((512 * courses) / (columns * 2.6)), (c, rng, w, h) => {
    const rowH = h / courses;
    const brickW = w / columns;
    for (let row = 0; row < courses; row++) {
      const y = row * rowH;
      const offset = row % 2 ? brickW / 2 : 0;
      for (let col = -1; col <= columns; col++) {
        const x = col * brickW + offset;
        c.fillStyle = `rgba(${rng.chance(0.5) ? '90,40,30' : '255,240,225'},${rng.float(0.03, 0.12)})`;
        c.fillRect(x + 2, y + 2, brickW - 4, rowH - 4);
      }
      c.fillStyle = 'rgba(255,248,236,0.55)';
      c.fillRect(0, y, w, 2.2);
      c.fillStyle = 'rgba(60,25,15,0.35)';
      c.fillRect(0, y + 2.2, w, 1.6);
      for (let col = 0; col <= columns; col++) {
        const x = col * brickW + offset;
        c.fillStyle = 'rgba(255,248,236,0.5)';
        c.fillRect(x, y, 2, rowH);
        c.fillStyle = 'rgba(60,25,15,0.3)';
        c.fillRect(x + 2, y, 1.4, rowH);
      }
    }
  });
}

/** Overlapping roof slates, each course a scalloped shadow. */
export function slateFace(name: string): Texture {
  return printedFace(name, 512, 256, (c, rng, w, h) => {
    const courses = 7;
    const rowH = h / courses;
    for (let row = 0; row < courses; row++) {
      const y = row * rowH;
      const width = w / 11;
      for (let col = -1; col < 12; col++) {
        const x = col * width + (row % 2 ? width / 2 : 0);
        c.fillStyle = `rgba(30,20,15,${rng.float(0.04, 0.16)})`;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + width - 2, y);
        c.lineTo(x + width - 2, y + rowH * 0.8);
        c.quadraticCurveTo(x + width / 2, y + rowH + 3, x + 1, y + rowH * 0.8);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(25,15,10,0.35)';
        c.lineWidth = 1.5;
        c.stroke();
      }
    }
  });
}

/** Planks with grain lines and nail heads, for doors and the axe's haft. */
export function plankFace(name: string, planks: number, vertical = true): Texture {
  return printedFace(name, 256, 512, (c, rng, w, h) => {
    const across = vertical ? w : h;
    const along = vertical ? h : w;
    const plank = across / planks;
    for (let p = 0; p < planks; p++) {
      for (let line = 0; line < 7; line++) {
        const start = p * plank + rng.float(4, plank - 4);
        c.strokeStyle = `rgba(70,40,20,${rng.float(0.08, 0.22)})`;
        c.lineWidth = rng.float(0.7, 1.6);
        c.beginPath();
        for (let s = 0; s <= along; s += 16) {
          const wave = Math.sin(s / rng.float(40, 90) + line) * 2.5;
          if (vertical) c.lineTo(start + wave, s);
          else c.lineTo(s, start + wave);
        }
        c.stroke();
      }
      c.fillStyle = 'rgba(40,20,10,0.45)';
      if (vertical) c.fillRect(p * plank, 0, 3, along);
      else c.fillRect(0, p * plank, along, 3);
    }
  });
}

/** Bark: long vertical fissures. */
export function barkFace(name: string): Texture {
  return printedFace(name, 128, 512, (c, rng, w, h) => {
    for (let i = 0; i < 26; i++) {
      const x = rng.float(0, w);
      c.strokeStyle = `rgba(40,25,15,${rng.float(0.15, 0.4)})`;
      c.lineWidth = rng.float(1, 3);
      c.beginPath();
      let y = rng.float(-40, h);
      c.moveTo(x, y);
      const end = y + rng.float(60, 200);
      for (; y < end; y += 12) c.lineTo(x + rng.float(-2.5, 2.5), y);
      c.stroke();
    }
  });
}

/**
 * Rock: angular facets in light and shade, and a few cracks. Hatching on the shaded side keeps
 * it a cut-paper picture rather than a photograph of stone.
 */
export function rockFace(name: string, hatch = true): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    for (let i = 0; i < 9; i++) {
      c.fillStyle = `rgba(${rng.chance(0.5) ? '255,255,255' : '40,35,30'},${rng.float(0.05, 0.14)})`;
      c.beginPath();
      const cx = rng.float(0, w);
      const cy = rng.float(0, h);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + rng.float(-0.3, 0.3);
        const r = rng.float(50, 150);
        c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = `rgba(30,25,20,${rng.float(0.25, 0.5)})`;
      c.lineWidth = rng.float(1.2, 2.6);
      c.beginPath();
      let x = rng.float(0, w);
      let y = rng.float(0, h);
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += rng.float(-40, 40);
        y += rng.float(10, 50);
        c.lineTo(x, y);
      }
      c.stroke();
    }
    if (!hatch) return;
    c.strokeStyle = 'rgba(30,25,20,0.16)';
    c.lineWidth = 1.4;
    for (let x = -h; x < w; x += 9) {
      c.beginPath();
      c.moveTo(x + w * 0.55, h);
      c.lineTo(x + w * 0.55 + h * 0.5, 0);
      c.stroke();
    }
  });
}

/** Lets a printed face repeat when it is tiled across several panels of one sheet. */
export function repeating<T extends Texture>(texture: T): T {
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/**
 * Marks a repeating printed face as running water: it slides along its sheet at this speed
 * (sheets per second) while the room stands. The book runs it (book/idles.ts).
 */
export function flowing<T extends Texture>(texture: T, speed: { u?: number; v?: number }): T {
  texture.userData.flow = { u: speed.u ?? 0, v: speed.v ?? 0 };
  return texture;
}

/**
 * Strata in cave walls: wavering bands of umber and slate. Seamless from side to side, because it
 * is tiled across the panels of an arch and along cliff faces: every wave has a whole number of
 * periods across the sheet, and cracks that run off one edge come back on the other.
 */
export function strataFace(name: string): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    const wave = (x: number, k: number, phase: number) =>
      Math.sin((x / w) * Math.PI * 2 * k + phase);
    let y = 0;
    while (y < h) {
      const band = rng.float(14, 46);
      const k1 = rng.int(1, 3);
      const k2 = rng.int(1, 4);
      const p1 = rng.float(0, 6);
      const p2 = rng.float(0, 6);
      c.fillStyle = `rgba(${rng.chance(0.5) ? '60,45,35' : '255,245,230'},${rng.float(0.05, 0.14)})`;
      c.beginPath();
      c.moveTo(0, y + wave(0, k1, p1) * 6);
      for (let x = 0; x <= w; x += 16) c.lineTo(x, y + wave(x, k1, p1) * 6);
      for (let x = w; x >= 0; x -= 16) c.lineTo(x, y + band + wave(x, k2, p2) * 6);
      c.closePath();
      c.fill();
      y += band;
    }
    c.strokeStyle = 'rgba(25,20,15,0.25)';
    for (let i = 0; i < 12; i++) {
      c.lineWidth = rng.float(1, 2);
      const steps: [number, number][] = [];
      let x = rng.float(0, w);
      let yy = rng.float(0, h);
      steps.push([x, yy]);
      for (let k = 0; k < 4; k++)
        steps.push([(x += rng.float(-30, 30)), (yy += rng.float(15, 45))]);
      for (const shift of [-w, 0, w]) {
        c.beginPath();
        steps.forEach(([sx, sy], n) => (n ? c.lineTo(sx + shift, sy) : c.moveTo(sx + shift, sy)));
        c.stroke();
      }
    }
  });
}

/**
 * Flowstone: rock that once ran like water and set. Long vertical streaks of lighter and darker
 * mineral, each wavering a little as it falls, with drip lines and the odd ripple rim across them.
 * Tiles side to side, so a whole wall can wear it.
 */
export function flowstoneFace(name: string): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    let x = 0;
    while (x < w) {
      const band = rng.float(10, 34);
      const sway = rng.float(3, 9);
      const k = rng.int(1, 3);
      const phase = rng.float(0, 6);
      c.fillStyle = `rgba(${rng.chance(0.55) ? '255,238,214' : '70,30,10'},${rng.float(0.06, 0.18)})`;
      c.beginPath();
      for (let y = 0; y <= h; y += 16)
        c.lineTo(x + Math.sin((y / h) * Math.PI * 2 * k + phase) * sway, y);
      for (let y = h; y >= 0; y -= 16)
        c.lineTo(x + band + Math.sin((y / h) * Math.PI * 2 * k + phase + 0.6) * sway, y);
      c.closePath();
      c.fill();
      x += band * rng.float(0.7, 1);
    }
    // Fine drip lines running down the streaks.
    c.lineCap = 'round';
    for (let i = 0; i < 40; i++) {
      const x0 = rng.float(0, w);
      const y0 = rng.float(0, h * 0.6);
      const length = rng.float(40, 220);
      c.strokeStyle = `rgba(${rng.chance(0.5) ? '255,240,220' : '60,25,10'},${rng.float(0.12, 0.3)})`;
      c.lineWidth = rng.float(1, 2.5);
      for (const shift of [-w, 0, w]) {
        c.beginPath();
        c.moveTo(x0 + shift, y0);
        c.quadraticCurveTo(
          x0 + shift + rng.float(-6, 6),
          y0 + length / 2,
          x0 + shift + rng.float(-4, 4),
          y0 + length,
        );
        c.stroke();
      }
    }
    // Ripple rims: small curved ledges where the flow once paused.
    c.strokeStyle = 'rgba(255,236,210,0.28)';
    c.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const cx = rng.float(0, w);
      const cy = rng.float(0, h);
      const r = rng.float(10, 26);
      for (const shift of [-w, 0, w]) {
        c.beginPath();
        c.arc(cx + shift, cy, r, Math.PI * 0.15, Math.PI * 0.85);
        c.stroke();
      }
    }
  });
}

/**
 * Dripstone: calcite laid down by water running down it. Fine vertical streaks, and every so
 * often a pale growth ring where the drip paused, wavering across the width.
 */
export function dripstoneFace(name: string): Texture {
  return printedFace(name, 256, 512, (c, rng, w, h) => {
    for (let i = 0; i < 12; i++) {
      const x = rng.float(0, w);
      c.strokeStyle = `rgba(${rng.chance(0.5) ? '255,244,226' : '60,40,25'},${rng.float(0.05, 0.14)})`;
      c.lineWidth = rng.float(1, 3);
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + rng.float(-8, 8), h / 2, x + rng.float(-5, 5), h);
      c.stroke();
    }
    let y = rng.float(20, 50);
    while (y < h) {
      const phase = rng.float(0, 6);
      c.strokeStyle = `rgba(255,246,230,${rng.float(0.14, 0.28)})`;
      c.lineWidth = rng.float(2, 4);
      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const yy = y + Math.sin((x / w) * Math.PI * 2 + phase) * 5;
        if (x === 0) c.moveTo(x, yy);
        else c.lineTo(x, yy);
      }
      c.stroke();
      c.strokeStyle = 'rgba(50,30,20,0.1)';
      c.lineWidth = 1.2;
      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const yy = y + 5 + Math.sin((x / w) * Math.PI * 2 + phase) * 5;
        if (x === 0) c.moveTo(x, yy);
        else c.lineTo(x, yy);
      }
      c.stroke();
      y += rng.float(70, 150);
    }
  });
}

/** The road: two wheel ruts, a grassy crown and scattered gravel. */
export function roadFace(name: string): Texture {
  return printedFace(name, 256, 768, (c, rng, w, h) => {
    for (const rut of [0.3, 0.7]) {
      c.fillStyle = 'rgba(90,65,40,0.18)';
      c.beginPath();
      for (let y = 0; y <= h; y += 16) c.lineTo(w * rut + Math.sin(y / 90) * 5 - 9, y);
      for (let y = h; y >= 0; y -= 16) c.lineTo(w * rut + Math.sin(y / 90) * 5 + 9, y);
      c.fill();
    }
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(${rng.chance(0.5) ? '80,60,40' : '255,250,240'},${rng.float(0.15, 0.4)})`;
      c.beginPath();
      c.ellipse(
        rng.float(0, w),
        rng.float(0, h),
        rng.float(1, 3),
        rng.float(1, 2.4),
        rng.float(0, 3),
        0,
        7,
      );
      c.fill();
    }
    c.strokeStyle = 'rgba(90,110,60,0.35)';
    for (let i = 0; i < 70; i++) {
      const x = w * 0.5 + rng.float(-14, 14);
      const y = rng.float(0, h);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rng.float(-4, 4), y - rng.float(5, 11));
      c.stroke();
    }
  });
}

/** Tufts of grass printed on a meadow: small upward strokes in clusters. */
export function meadowFace(name: string): Texture {
  return printedFace(name, 1024, 1024, (c, rng, w, h) => {
    for (let cluster = 0; cluster < 240; cluster++) {
      const cx = rng.float(0, w);
      const cy = rng.float(0, h);
      c.strokeStyle = `rgba(${rng.chance(0.6) ? '60,80,40' : '255,255,240'},${rng.float(0.18, 0.4)})`;
      c.lineWidth = 1.3;
      for (let blade = 0; blade < 6; blade++) {
        const x = cx + rng.float(-7, 7);
        c.beginPath();
        c.moveTo(x, cy);
        c.quadraticCurveTo(
          x + rng.float(-3, 3),
          cy - 5,
          x + rng.float(-6, 6),
          cy - rng.float(7, 14),
        );
        c.stroke();
      }
    }
  });
}

/** The sky backdrop: brighter near the horizon, and a few long pencil strokes of cloud. */
export function skyFace(name: string): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    const glow = c.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, 'rgba(60,70,90,0.12)');
    glow.addColorStop(0.75, 'rgba(255,255,255,0.0)');
    glow.addColorStop(1, 'rgba(255,250,235,0.35)');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 14; i++) {
      c.lineWidth = rng.float(1, 2.5);
      const y = rng.float(h * 0.2, h * 0.8);
      const x = rng.float(-50, w);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rng.float(60, 180), y + rng.float(-3, 3));
      c.stroke();
    }
  });
}

/** Leaf veins and a soft shade at the base of each canopy layer. */
export function leafFace(name: string): Texture {
  return printedFace(name, 256, 256, (c, rng, w, h) => {
    const shade = c.createLinearGradient(0, h, 0, 0);
    shade.addColorStop(0, 'rgba(20,40,20,0.22)');
    shade.addColorStop(0.5, 'rgba(20,40,20,0)');
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(30,50,25,0.22)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 30; i++) {
      const x = rng.float(0, w);
      const y = rng.float(0, h);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 4, y - 6, x + rng.float(-3, 9), y - rng.float(8, 14));
      c.stroke();
    }
  });
}

/** Cross-hatching for the shaded half of a piece: the dwarf's face, the snake's scales. */
export function hatchFace(name: string, density: number, from = 0.45): Texture {
  return printedFace(name, 256, 256, (c, _rng, w, h) => {
    c.strokeStyle = 'rgba(40,20,15,0.32)';
    c.lineWidth = 1.2;
    for (let x = -h; x < w; x += density) {
      c.beginPath();
      c.moveTo(x, h);
      c.lineTo(x + h, 0);
      c.stroke();
    }
    c.globalCompositeOperation = 'destination-out';
    const keep = c.createLinearGradient(0, 0, w, 0);
    keep.addColorStop(0, 'rgba(0,0,0,1)');
    keep.addColorStop(from, 'rgba(0,0,0,0.8)');
    keep.addColorStop(Math.min(1, from + 0.3), 'rgba(0,0,0,0)');
    c.fillStyle = keep;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  });
}

/** Scales: overlapping rows of small arcs, with a pale band along the belly. */
export function scaleFace(name: string): Texture {
  return printedFace(name, 256, 256, (c, _rng, w, h) => {
    c.strokeStyle = 'rgba(20,40,15,0.35)';
    c.lineWidth = 1.4;
    for (let y = 0; y < h * 0.62; y += 13) {
      for (let x = (y / 13) % 2 ? 0 : 8; x < w; x += 16) {
        c.beginPath();
        c.arc(x, y, 8, 0.15 * Math.PI, 0.85 * Math.PI);
        c.stroke();
      }
    }
    c.fillStyle = 'rgba(255,250,200,0.55)';
    c.fillRect(0, h * 0.66, w, h * 0.34);
    c.strokeStyle = 'rgba(80,80,30,0.3)';
    for (let x = 0; x < w; x += 14) {
      c.beginPath();
      c.moveTo(x, h * 0.66);
      c.lineTo(x, h);
      c.stroke();
    }
  });
}

/** A dry stream bed: rounded pebbles, each with a pale top and a shadow tucked under it. */
export function pebbleBedFace(name: string): Texture {
  return printedFace(name, 1024, 512, (c, rng, w, h) => {
    for (let i = 0; i < 420; i++) {
      const x = rng.float(0, w);
      const y = rng.float(0, h);
      const rx = rng.float(5, 15);
      const ry = rx * rng.float(0.55, 0.85);
      const tilt = rng.float(-0.6, 0.6);
      c.fillStyle = 'rgba(60,50,40,0.28)';
      c.beginPath();
      c.ellipse(x + 1.5, y + 2.5, rx, ry, tilt, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(${rng.chance(0.5) ? '255,252,245' : '150,140,125'},${rng.float(0.35, 0.75)})`;
      c.beginPath();
      c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(70,60,50,0.3)';
      c.lineWidth = 1;
      c.stroke();
    }
  });
}

/**
 * Shallow water seen from above: soft bands of depth along the flow and short broken ripple
 * marks, all irregular. Never a continuous stripe: a line down the middle reads as a road.
 */
export function waterFace(name: string): Texture {
  return printedFace(name, 512, 1024, (c, rng, w, h) => {
    for (let i = 0; i < 26; i++) {
      const x = rng.float(0, w);
      const y = rng.float(0, h);
      const glow = c.createRadialGradient(x, y, 0, x, y, rng.float(60, 160));
      glow.addColorStop(0, `rgba(20,50,70,${rng.float(0.05, 0.12)})`);
      glow.addColorStop(1, 'rgba(20,50,70,0)');
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
    }
    c.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const x = rng.float(0, w);
      const y = rng.float(0, h);
      const length = rng.float(10, 46);
      const light = rng.chance(0.55);
      c.strokeStyle = light
        ? `rgba(255,255,255,${rng.float(0.18, 0.4)})`
        : `rgba(15,40,60,${rng.float(0.1, 0.22)})`;
      c.lineWidth = rng.float(1.2, 3.2);
      c.beginPath();
      // A ripple is a shallow arc lying across the flow.
      c.moveTo(x - length / 2, y);
      c.quadraticCurveTo(x, y - rng.float(3, 9), x + length / 2, y + rng.float(-2, 2));
      c.stroke();
    }
  });
}

/**
 * Trodden earth: uneven tone worn paler where feet fall most, grit and small stones, and the
 * prints of boots coming and going along the middle.
 */
export function earthFace(name: string): Texture {
  return printedFace(name, 384, 1024, (c, rng, w, h) => {
    const worn = c.createLinearGradient(0, 0, w, 0);
    worn.addColorStop(0, 'rgba(70,45,25,0.16)');
    worn.addColorStop(0.35, 'rgba(255,245,225,0.12)');
    worn.addColorStop(0.65, 'rgba(255,245,225,0.12)');
    worn.addColorStop(1, 'rgba(70,45,25,0.16)');
    c.fillStyle = worn;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = rng.float(0, w);
      const y = rng.float(0, h);
      const blot = c.createRadialGradient(x, y, 0, x, y, rng.float(10, 34));
      blot.addColorStop(0, `rgba(80,55,30,${rng.float(0.05, 0.13)})`);
      blot.addColorStop(1, 'rgba(80,55,30,0)');
      c.fillStyle = blot;
      c.fillRect(x - 40, y - 40, 80, 80);
    }
    for (let i = 0; i < 420; i++) {
      const pale = rng.chance(0.45);
      c.fillStyle = pale
        ? `rgba(255,250,238,${rng.float(0.25, 0.55)})`
        : `rgba(70,48,28,${rng.float(0.2, 0.45)})`;
      c.beginPath();
      c.ellipse(
        rng.float(0, w),
        rng.float(0, h),
        rng.float(0.8, 3),
        rng.float(0.8, 2.2),
        rng.float(0, 3),
        0,
        7,
      );
      c.fill();
    }
    // Boot prints: a sole and a heel, alternating left and right, some walking each way.
    for (const [lane, toward] of [
      [0.4, -1],
      [0.62, 1],
    ] as const) {
      for (let y = 40, step = 0; y < h - 40; y += rng.float(70, 86), step++) {
        const x = w * lane + (step % 2 ? 16 : -16) + rng.float(-4, 4);
        c.save();
        c.translate(x, y);
        c.rotate(rng.float(-0.12, 0.12) + (toward > 0 ? Math.PI : 0));
        c.fillStyle = `rgba(70,45,25,${rng.float(0.2, 0.3)})`;
        // The sole: broad at the toe, narrowing at the waist.
        c.beginPath();
        c.moveTo(-8, -20);
        c.quadraticCurveTo(0, -30, 8, -20);
        c.lineTo(6, 2);
        c.quadraticCurveTo(0, 5, -6, 2);
        c.closePath();
        c.fill();
        c.beginPath();
        c.ellipse(0, 14, 6.5, 7, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
  });
}

/** Flagstones: irregular slabs with pale chipped edges and dark joints. */
export function flagstoneFace(name: string): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    const rows = 4;
    for (let row = 0; row < rows; row++) {
      let x = row % 2 ? -rng.float(20, 60) : 0;
      const y = (row * h) / rows;
      while (x < w) {
        const width = rng.float(90, 170);
        c.fillStyle = `rgba(${rng.chance(0.5) ? '255,250,240' : '60,50,40'},${rng.float(0.04, 0.14)})`;
        c.fillRect(x + 3, y + 3, width - 6, h / rows - 6);
        c.strokeStyle = 'rgba(40,30,25,0.45)';
        c.lineWidth = 3;
        c.strokeRect(x + 1.5, y + 1.5, width - 3, h / rows - 3);
        c.strokeStyle = 'rgba(255,250,240,0.35)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x + 4, y + h / rows - 5);
        c.lineTo(x + 4, y + 4);
        c.lineTo(x + width - 5, y + 4);
        c.stroke();
        x += width;
      }
    }
  });
}

/** Lime plaster on an inside wall: faint trowel arcs and a darker band of damp at the foot. */
export function plasterFace(name: string): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    for (let i = 0; i < 60; i++) {
      c.strokeStyle = `rgba(${rng.chance(0.5) ? '255,255,250' : '120,100,80'},${rng.float(0.05, 0.12)})`;
      c.lineWidth = rng.float(6, 16);
      const x = rng.float(0, w);
      const y = rng.float(0, h);
      c.beginPath();
      c.arc(x, y, rng.float(30, 90), rng.float(0, 3), rng.float(3, 5));
      c.stroke();
    }
    const damp = c.createLinearGradient(0, h, 0, h * 0.72);
    damp.addColorStop(0, 'rgba(70,60,45,0.28)');
    damp.addColorStop(1, 'rgba(70,60,45,0)');
    c.fillStyle = damp;
    c.fillRect(0, 0, w, h);
    // The shade under the roof: inside walls darken towards the rafters.
    const eaves = c.createLinearGradient(0, 0, 0, h * 0.45);
    eaves.addColorStop(0, 'rgba(50,35,25,0.42)');
    eaves.addColorStop(1, 'rgba(50,35,25,0)');
    c.fillStyle = eaves;
    c.fillRect(0, 0, w, h);
  });
}

/**
 * A soft wisp for tissue mist: opaque in a long lens down the middle, feathering to nothing at
 * every edge, with a few torn lighter streaks. Used as an alpha mask (white shows, black hides).
 */
export function mistMask(name: string): Texture {
  const texture = printedFace(name, 256, 256, (c, rng, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    // Densest just under the cut top, thinning to nothing at the foot.
    const fall = c.createLinearGradient(0, 0, 0, h);
    fall.addColorStop(0, 'rgba(255,255,255,0.95)');
    fall.addColorStop(0.25, 'rgba(255,255,255,0.7)');
    fall.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    fall.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = fall;
    c.fillRect(0, 0, w, h);
    // Clouding in the vellum: soft thicker and thinner patches.
    for (let i = 0; i < 18; i++) {
      const x = rng.float(0, w);
      const y = rng.float(h * 0.1, h * 0.7);
      const r = rng.float(20, 60);
      const blot = c.createRadialGradient(x, y, 0, x, y, r);
      const shade = rng.chance(0.5) ? '255,255,255' : '0,0,0';
      blot.addColorStop(0, `rgba(${shade},${rng.float(0.08, 0.18)})`);
      blot.addColorStop(1, `rgba(${shade},0)`);
      c.fillStyle = blot;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  // A mask is data, not colour: it must not be decoded as sRGB.
  texture.colorSpace = NoColorSpace;
  return texture;
}

/**
 * The cave page: dark paper with its own printing, strata smudges and pale cut-paper flecks, so
 * the page that turns over into the cave is a page, not a grey slab.
 */
export function cavePageFace(name: string): Texture {
  return printedFace(name, 1024, 1024, (c, rng, w, h) => {
    for (let i = 0; i < 40; i++) {
      const y = rng.float(0, h);
      const band = rng.float(18, 70);
      c.fillStyle = `rgba(${rng.chance(0.5) ? '40,30,25' : '255,240,220'},${rng.float(0.04, 0.1)})`;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= w; x += 48) c.lineTo(x, y + Math.sin(x / 90 + i) * 10);
      for (let x = w; x >= 0; x -= 48) c.lineTo(x, y + band + Math.sin(x / 70 + i) * 10);
      c.closePath();
      c.fill();
    }
    // Faint printed outlines of arches, the way a pop-up page shows where its pieces fold from.
    c.strokeStyle = 'rgba(255,240,220,0.14)';
    c.lineWidth = 2.5;
    c.setLineDash([10, 8]);
    for (let i = 0; i < 5; i++) {
      const x = rng.float(w * 0.15, w * 0.85);
      const y = rng.float(h * 0.2, h * 0.9);
      const r = rng.float(80, 200);
      c.beginPath();
      c.arc(x, y, r, Math.PI, 0);
      c.stroke();
    }
    c.setLineDash([]);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(255,245,230,${rng.float(0.05, 0.16)})`;
      c.fillRect(rng.float(0, w), rng.float(0, h), rng.float(1, 2.5), rng.float(1, 2.5));
    }
  });
}

/**
 * The edge of a stack of pages torn through: hundreds of fine leaves seen edge on, each a hair
 * lighter or darker than the next and wavering a little where the tear pulled it, going darker
 * down the stack until the bottom is lost in shadow. Stretched over a cliff from its lip down.
 */
export function pageStackFace(name: string): Texture {
  return printedFace(name, 512, 1024, (c, rng, w, h) => {
    let y = 0;
    while (y < h) {
      const leaf = rng.float(3, 7);
      const tone = rng.chance(0.5) ? '70,58,48' : '255,250,240';
      c.fillStyle = `rgba(${tone},${rng.float(0.08, 0.3)})`;
      const phase = rng.float(0, 6);
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x / 70 + phase) * 1.5);
      for (let x = w; x >= 0; x -= 32) c.lineTo(x, y + leaf + Math.sin(x / 70 + phase) * 1.5);
      c.closePath();
      c.fill();
      // A dark hairline between leaves, now and then, where two pages part.
      if (rng.chance(0.35)) {
        c.fillStyle = `rgba(40,32,26,${rng.float(0.25, 0.5)})`;
        c.fillRect(0, y + leaf - 0.8, w, 0.9);
      }
      y += leaf;
    }
    // Deeper down the stack the lamp cannot reach: the leaves fade into the dark.
    const dark = c.createLinearGradient(0, 0, 0, h);
    dark.addColorStop(0, 'rgba(10,8,8,0)');
    dark.addColorStop(0.3, 'rgba(10,8,8,0.15)');
    dark.addColorStop(0.65, 'rgba(10,8,8,0.7)');
    dark.addColorStop(1, 'rgba(6,5,6,0.97)');
    c.fillStyle = dark;
    c.fillRect(0, 0, w, h);
  });
}

/** Fur: short curved strokes in clumps, darker towards the underside. */
export function furFace(name: string, density = 1): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    const under = c.createLinearGradient(0, 0, 0, h);
    under.addColorStop(0.55, 'rgba(30,20,10,0)');
    under.addColorStop(1, 'rgba(30,20,10,0.25)');
    c.fillStyle = under;
    c.fillRect(0, 0, w, h);
    c.lineCap = 'round';
    for (let i = 0; i < 900 * density; i++) {
      const x = rng.float(0, w);
      const y = rng.float(0, h);
      const length = rng.float(8, 18);
      const angle = Math.PI / 2 + rng.float(-0.5, 0.5);
      c.strokeStyle = rng.chance(0.6)
        ? `rgba(35,22,12,${rng.float(0.15, 0.35)})`
        : `rgba(255,235,200,${rng.float(0.1, 0.25)})`;
      c.lineWidth = rng.float(1, 2.2);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(
        x + 4,
        y + length / 2,
        x + Math.cos(angle) * length,
        y + Math.sin(angle) * length,
      );
      c.stroke();
    }
  });
}

/** Foil: diagonal sheen bands and a scatter of bright specks, the way stamped foil catches light. */
export function foilFace(name: string): Texture {
  return printedFace(name, 256, 256, (c, rng, w, h) => {
    for (let i = 0; i < 7; i++) {
      const x = rng.float(-w, w);
      const band = c.createLinearGradient(x, 0, x + w * 0.5, h);
      const shade = rng.chance(0.5) ? '255,255,255' : '60,40,10';
      band.addColorStop(0, `rgba(${shade},0)`);
      band.addColorStop(0.5, `rgba(${shade},${rng.float(0.12, 0.3)})`);
      band.addColorStop(1, `rgba(${shade},0)`);
      c.fillStyle = band;
      c.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 120; i++) {
      c.fillStyle = `rgba(255,255,240,${rng.float(0.3, 0.8)})`;
      c.fillRect(rng.float(0, w), rng.float(0, h), 1.5, 1.5);
    }
  });
}

/** Blue-and-white porcelain: our own pattern of rolling waves and a band of clouds. */
export function porcelainFace(name: string): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    const blue = 'rgba(30,60,150,0.85)';
    c.strokeStyle = blue;
    c.fillStyle = blue;
    c.lineWidth = 6;
    for (const y of [h * 0.12, h * 0.88]) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    // A band of curling waves round the belly.
    c.lineWidth = 4;
    for (let x = 0; x < w; x += 64) {
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.arc(x + 32, h * 0.62, 26 - k * 8, Math.PI, Math.PI * 2.1);
        c.stroke();
      }
    }
    // Clouds above: small scrolls.
    c.lineWidth = 3.5;
    for (let i = 0; i < 9; i++) {
      const x = rng.float(20, w - 20);
      const y = rng.float(h * 0.22, h * 0.42);
      c.beginPath();
      c.arc(x, y, 12, 0, Math.PI * 1.6);
      c.arc(x + 20, y + 2, 9, Math.PI, Math.PI * 2.6);
      c.stroke();
    }
    c.fillRect(0, h * 0.74, w, 5);
    for (let x = 8; x < w; x += 22) {
      c.beginPath();
      c.moveTo(x, h * 0.75);
      c.lineTo(x + 8, h * 0.82);
      c.lineTo(x + 16, h * 0.75);
      c.fill();
    }
  });
}

/** A knotted rug: border bands, a field of medallions and a fringe line, in our own design. */
export function rugFace(name: string): Texture {
  return printedFace(name, 512, 768, (c, _rng, w, h) => {
    const red = 'rgba(150,40,30,0.95)';
    const blue = 'rgba(35,65,120,0.95)';
    const gold = 'rgba(214,166,76,0.95)';
    const cream = 'rgba(240,226,196,0.95)';
    c.fillStyle = red;
    c.fillRect(0, 0, w, h);
    c.fillStyle = blue;
    c.fillRect(24, 24, w - 48, h - 48);
    c.fillStyle = gold;
    c.fillRect(48, 48, w - 96, h - 96);
    c.fillStyle = red;
    c.fillRect(60, 60, w - 120, h - 120);
    // The border's running pattern.
    c.fillStyle = cream;
    for (let y = 30; y < h - 30; y += 30) {
      for (const x of [36, w - 36]) {
        c.beginPath();
        c.moveTo(x, y - 8);
        c.lineTo(x + 7, y);
        c.lineTo(x, y + 8);
        c.lineTo(x - 7, y);
        c.fill();
      }
    }
    // Medallions down the field.
    for (const [cy, r] of [
      [h * 0.3, 70],
      [h * 0.5, 110],
      [h * 0.7, 70],
    ] as const) {
      for (const [colour, size] of [
        [blue, 1],
        [gold, 0.72],
        [cream, 0.45],
        [red, 0.22],
      ] as const) {
        c.fillStyle = colour;
        c.beginPath();
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const rr = r * size * (k % 2 ? 0.78 : 1);
          c.lineTo(w / 2 + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8);
        }
        c.fill();
      }
    }
    c.fillStyle = gold;
    for (const [x, y] of [
      [110, 120],
      [w - 110, 120],
      [110, h - 120],
      [w - 110, h - 120],
    ] as const) {
      c.beginPath();
      c.arc(x, y, 22, 0, Math.PI * 2);
      c.fill();
    }
  });
}

/**
 * A painted wooden sign: planks, a border and hand-lettered words. The words are passed in, so
 * the sign carries whatever the original text says it reads.
 */
export function signFace(name: string, lines: readonly string[], font: string): Texture {
  return printedFace(name, 640, 320, (c, rng, w, h) => {
    for (let p = 1; p < 3; p++) {
      c.fillStyle = 'rgba(70,40,20,0.4)';
      c.fillRect(0, (p * h) / 3, w, 3);
    }
    for (let i = 0; i < 30; i++) {
      c.strokeStyle = `rgba(80,50,25,${rng.float(0.08, 0.2)})`;
      c.lineWidth = rng.float(1, 2);
      const y = rng.float(0, h);
      c.beginPath();
      for (let x = 0; x <= w; x += 20) c.lineTo(x, y + Math.sin(x / 60 + i) * 3);
      c.stroke();
    }
    c.fillStyle = 'rgba(120,30,20,0.92)';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const size = Math.min(92, (h * 0.8) / lines.length);
    c.font = `700 ${size}px ${font}`;
    lines.forEach((line, i) => {
      const y = h / 2 + (i - (lines.length - 1) / 2) * size * 1.05;
      c.save();
      c.translate(w / 2, y);
      c.rotate(rng.float(-0.03, 0.03));
      c.fillText(line, 0, 0, w * 0.9);
      c.restore();
    });
  });
}
