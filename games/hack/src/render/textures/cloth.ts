import { createNoise } from './noise';
import { smoothstep, type Painting } from './painting';

/**
 * Cloth, leather and mail for the heroes. These are painted near-white (or in their own pattern)
 * and tinted by the material colour, so one weave serves every coat colour in the customiser.
 */

/** A plain weave with a little wear, near white so the material colour shows through. */
export function weave(): Painting {
  const n = createNoise('weave');
  return {
    size: 256,
    bumpiness: 3.2,
    paint: (u, v, out) => {
      const threads = 48;
      const warp = Math.sin(u * threads * Math.PI * 2) * 0.5 + 0.5;
      const weft = Math.sin(v * threads * Math.PI * 2) * 0.5 + 0.5;
      const over = (Math.floor(u * threads) + Math.floor(v * threads)) % 2 === 0;
      const h = over ? warp * 0.6 + weft * 0.2 : weft * 0.6 + warp * 0.2;
      const slub = n.fbm(u * 16, v * 16, 16, 3);
      const tone = 205 + (slub - 0.5) * 50 + h * 30;
      out.r = tone;
      out.g = tone;
      out.b = tone;
      out.height = h * 0.5 + slub * 0.2;
      out.roughness = 0.88;
      out.ao = 0.75 + h * 0.25;
    },
  };
}

/** Pebbled leather with creases. */
export function leather(): Painting {
  const n = createNoise('leather');
  return {
    size: 256,
    bumpiness: 2.2,
    paint: (u, v, out) => {
      const pebble = n.cells(u * 40, v * 40, 40);
      const crease = smoothstep(0.92, 0.98, n.ridged(u * 4, v * 4, 4, 3));
      const scuff = n.fbm(u * 6, v * 6, 6, 4);
      const tone = 200 + (scuff - 0.5) * 70 - crease * 50;
      out.r = tone;
      out.g = tone;
      out.b = tone;
      out.height = pebble.edge * 0.6 - crease * 0.8;
      out.roughness = 0.55 + scuff * 0.3;
    },
  };
}

/** Knitted wool: chevrons of stitches, for scarves, hats and the Caver's jumper. */
export function knit(): Painting {
  return {
    size: 256,
    bumpiness: 3.0,
    paint: (u, v, out) => {
      const cols = 24;
      const rows = 32;
      const cx = u * cols;
      const lx = cx - Math.floor(cx) - 0.5;
      const ly = v * rows - Math.floor(v * rows);
      const stitch = 1 - Math.abs(ly - 0.5 - Math.abs(lx) * 0.9) * 2.2;
      const h = Math.max(0, stitch) * smoothstep(0.5, 0.3, Math.abs(lx));
      const tone = 170 + h * 80;
      out.r = tone;
      out.g = tone;
      out.b = tone;
      out.height = h;
      out.roughness = 0.95;
      out.ao = 0.6 + h * 0.4;
    },
  };
}
