import type { Texture } from 'three';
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

/** Strata in cave walls: wavering bands of umber and slate. */
export function strataFace(name: string): Texture {
  return printedFace(name, 512, 512, (c, rng, w, h) => {
    let y = 0;
    while (y < h) {
      const band = rng.float(14, 46);
      c.fillStyle = `rgba(${rng.chance(0.5) ? '60,45,35' : '255,245,230'},${rng.float(0.05, 0.14)})`;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x / 70 + y) * 6);
      for (let x = w; x >= 0; x -= 32) c.lineTo(x, y + band + Math.sin(x / 60 + y) * 6);
      c.closePath();
      c.fill();
      y += band;
    }
    c.strokeStyle = 'rgba(25,20,15,0.25)';
    for (let i = 0; i < 12; i++) {
      c.lineWidth = rng.float(1, 2);
      c.beginPath();
      let x = rng.float(0, w);
      let yy = rng.float(0, h);
      c.moveTo(x, yy);
      for (let k = 0; k < 4; k++) c.lineTo((x += rng.float(-30, 30)), (yy += rng.float(15, 45)));
      c.stroke();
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
