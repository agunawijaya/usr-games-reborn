import * as THREE from 'three';
import { doWork, type Work } from '../workshop';
import { createNoise } from './noise';
import { hex3, mix3, paintSurface, smoothstep, type SurfaceMaps } from './surface';

/**
 * The Old cellar's surfaces, all painted in code (zero raster). Each painter works in texture
 * space and says in its comment how much of the world one texture covers, because the room
 * builder sets the UVs to match.
 */

const cache = new Map<string, SurfaceMaps | THREE.DataTexture>();
function cached<T extends SurfaceMaps | THREE.DataTexture>(key: string, make: () => T): T {
  const hit = cache.get(key);
  if (hit) return hit as T;
  const made = make();
  cache.set(key, made);
  return made;
}

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Brick laid in stretcher bond. One texture covers 2 × 2 world units; v = 0 is the floor. */
export function brickWall(): SurfaceMaps {
  return cached('brick', () => {
    const n = createNoise('brick');
    const rows = 26;
    const perRow = 8;
    const mortar = 0.075;
    const brickTones = [
      hex3(0x8a4b37),
      hex3(0x7a3f2f),
      hex3(0x9b5a41),
      hex3(0x6c3a2c),
      hex3(0xa06a52),
    ];
    const mortarTone = hex3(0x6f675c);
    const moss = hex3(0x3f5a2a);
    const mossDeep = hex3(0x24361a);
    const salt = hex3(0xc9c2b2);
    return paintSurface(1024, 2.6, (u, v, out) => {
      // v runs down the texture; flip it so height above the floor grows upwards.
      const up = 1 - v;
      const rowF = up * rows;
      const row = Math.floor(rowF);
      const shift = row % 2 ? 0.5 : 0;
      const colF = u * perRow + shift;
      const col = Math.floor(colF);
      const id = row * 97 + (((col % perRow) + perRow) % perRow);
      const lx = colF - col;
      const ly = rowF - row;
      const wobble = (n.value(u * 64, up * 64, 64) - 0.5) * 0.06;
      const edgeX = Math.min(lx, 1 - lx) * 0.25 + wobble;
      const edgeY = Math.min(ly, 1 - ly) + wobble * 1.4;
      const edge = Math.min(edgeX / 0.25, edgeY);
      const inBrick = smoothstep(mortar * 0.6, mortar * 1.3, edge);
      const tone = brickTones[Math.floor(hash(id) * brickTones.length)] ?? brickTones[0]!;
      const grain = n.fbm(u * 48, up * 48, 48, 4);
      const pits = smoothstep(0.72, 0.8, n.fbm(u * 128 + 9, up * 128, 128, 2));
      let c = mix3(tone, hex3(0x3a2a22), (grain - 0.5) * 0.7 + pits * 0.35 + hash(id + 7) * 0.12);
      // Burnt ends and a few soot-dark bricks keep the wall from reading as wallpaper.
      if (hash(id + 3) > 0.86) c = mix3(c, hex3(0x3b2a24), 0.45);
      const mortarGrain = n.fbm(u * 160, up * 160, 160, 2);
      const mortarColour = mix3(mortarTone, hex3(0x4a443c), mortarGrain * 0.6);
      c = mix3(mortarColour, c, inBrick);

      // Rising damp: darker, wetter, greener towards the floor, ragged at its tide line.
      const tide = 0.32 + (n.fbm(u * 6, 0.5, 6, 3) - 0.5) * 0.18;
      const damp = smoothstep(tide, 0.02, up);
      c = mix3(c, mix3(c, hex3(0x2a2a22), 0.55), damp);
      // Salt bloom where the damp dries out.
      const saltBand =
        smoothstep(0.05, 0, Math.abs(up - tide)) *
        smoothstep(0.55, 0.75, n.fbm(u * 24, up * 24, 24, 3));
      c = mix3(c, salt, saltBand * 0.55);
      // Moss creeps out of the mortar along the foot of the wall.
      const mossMask =
        smoothstep(0.16, 0.0, up) *
        smoothstep(0.45, 0.7, n.fbm(u * 20, up * 20, 20, 4)) *
        (1 - inBrick * 0.55);
      c = mix3(c, mix3(moss, mossDeep, n.value(u * 200, up * 200, 200)), mossMask);
      // Old water streaks run down from where the pipes once leaked.
      const streak =
        smoothstep(0.62, 0.9, n.fbm(u * 18, up * 1.5, 18, 3)) * smoothstep(0.3, 0.9, up);
      c = mix3(c, hex3(0x2c2620), streak * 0.4);

      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = inBrick * (0.8 + grain * 0.2) - pits * 0.25 + mossMask * 0.25;
      out.roughness = 0.92 - damp * 0.45 - streak * 0.1;
      out.ao = 0.55 + inBrick * 0.45;
    });
  });
}

/** Poured concrete, old and cracked. One texture covers 4 × 4 floor tiles. */
export function concreteFloor(): SurfaceMaps {
  return cached('concrete', () => {
    const n = createNoise('concrete');
    const base = hex3(0x77726a);
    const dark = hex3(0x45413b);
    const pale = hex3(0x9a948a);
    return paintSurface(1024, 1.1, (u, v, out) => {
      const mottle = n.fbm(u * 8, v * 8, 8, 5);
      const fine = n.fbm(u * 96, v * 96, 96, 3);
      const stones = n.cells(u * 220, v * 220, 220);
      const aggregate = smoothstep(0.32, 0.22, stones.near) * (hash(stones.id) > 0.55 ? 1 : 0);
      let c = mix3(base, dark, smoothstep(0.35, 0.75, mottle) * 0.6);
      c = mix3(c, pale, (fine - 0.5) * 0.3 + aggregate * 0.12);
      // Big old stains: oil, water, something spilled long ago.
      const stain = smoothstep(0.6, 0.78, n.fbm(u * 3 + 0.3, v * 3, 3, 4));
      c = mix3(c, hex3(0x2f2c27), stain * 0.55);
      // Cracks: a ridged crease, thresholded thin, branching from a few long lines.
      const crackField = n.ridged(u * 5, v * 5, 5, 4);
      const crack =
        smoothstep(0.9, 0.97, crackField) * smoothstep(0.35, 0.55, n.fbm(u * 4 + 5, v * 4, 4, 2));
      c = mix3(c, hex3(0x1c1a17), crack * 0.9);
      // Pitting and chips.
      const pit = smoothstep(0.8, 0.88, n.fbm(u * 60 + 3, v * 60, 60, 2));
      c = mix3(c, hex3(0x3c3934), pit * 0.5);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = mottle * 0.3 + fine * 0.08 + aggregate * 0.04 - crack * 1.0 - pit * 0.12;
      out.roughness = 0.88 - stain * 0.35;
      out.ao = 1 - crack * 0.6 - pit * 0.25;
    });
  });
}

/** Old timber boards running along u. One texture covers 1 × 1 unit, four boards wide. */
export function oldWood(tone: 'dark' | 'pale' = 'dark'): SurfaceMaps {
  return cached(`wood-${tone}`, () => {
    const n = createNoise(`wood-${tone}`);
    const light = hex3(tone === 'dark' ? 0x6b4a30 : 0x9c7a55);
    const deep = hex3(tone === 'dark' ? 0x3a2717 : 0x6a4d32);
    return paintSurface(512, 2.0, (u, v, out) => {
      const boards = 4;
      const boardF = v * boards;
      const board = Math.floor(boardF);
      const lv = boardF - board;
      const gap = smoothstep(0.0, 0.04, lv) * smoothstep(1.0, 0.96, lv);
      const along = u + hash(board) * 3;
      const grain = n.ridged(along * 2, (v + hash(board + 1)) * 40, 2, 3);
      const knotCell = n.cells(along * 3, v * 12, 3);
      const knot =
        smoothstep(0.18, 0.05, knotCell.near) * (hash(knotCell.id + board) > 0.75 ? 1 : 0);
      let c = mix3(light, deep, grain * 0.7 + hash(board + 5) * 0.25);
      c = mix3(c, hex3(0x24170d), knot * 0.8);
      const wear = n.fbm(u * 6, v * 6, 6, 4);
      c = mix3(c, hex3(0x4b4b44), smoothstep(0.55, 0.8, wear) * 0.35);
      c = mix3(hex3(0x120c08), c, gap);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = gap * (0.6 + grain * 0.4) - knot * 0.2;
      out.roughness = 0.8 + grain * 0.1;
      out.ao = 0.4 + gap * 0.6;
    });
  });
}

/** Soft, water-stained cardboard with a strip of brown tape. Covers one box face. */
export function cardboard(): SurfaceMaps {
  return cached('cardboard', () => {
    const n = createNoise('cardboard');
    const base = hex3(0x9a7650);
    return paintSurface(256, 0.8, (u, v, out) => {
      const flute = Math.sin(u * Math.PI * 2 * 42) * 0.5 + 0.5;
      const fibres = n.fbm(u * 64, v * 64, 64, 3);
      let c = mix3(base, hex3(0x7a5a3a), fibres * 0.5);
      const tape = smoothstep(0.43, 0.44, v) * smoothstep(0.57, 0.56, v);
      c = mix3(c, hex3(0xb08a58), tape * 0.8);
      const water = smoothstep(0.55, 0.7, n.fbm(u * 3 + 1, v * 3, 3, 4)) * smoothstep(0.3, 1, v);
      c = mix3(c, hex3(0x5a4028), water * 0.7);
      const edgeDirt = smoothstep(0.08, 0, Math.min(u, 1 - u, v, 1 - v));
      c = mix3(c, hex3(0x4a3a2a), edgeDirt * 0.5);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = flute * 0.08 + tape * 0.05 - water * 0.1;
      out.roughness = 0.95 - tape * 0.4;
    });
  });
}

/** Painted iron gone to rust: flaking paint over brown scale. Covers 1 × 1 unit. */
export function rustyIron(paint = 0x3b4a4a): SurfaceMaps {
  return cached(`rust-${paint}`, () => {
    const n = createNoise(`rust-${paint}`);
    const painted = hex3(paint);
    const rust = hex3(0x7a3e1d);
    const rustDeep = hex3(0x3e1f0e);
    return paintSurface(512, 1.8, (u, v, out) => {
      const patch = n.fbm(u * 6, v * 6, 6, 5);
      const rusted = smoothstep(0.45, 0.6, patch);
      const flake = smoothstep(0.58, 0.62, patch);
      const scale = n.fbm(u * 80, v * 80, 80, 3);
      let c = mix3(painted, hex3(0x262c2c), n.fbm(u * 30, v * 30, 30, 2) * 0.5);
      c = mix3(c, mix3(rust, rustDeep, scale), rusted);
      const drip = smoothstep(0.7, 0.9, n.fbm(u * 12, v * 1.5, 12, 3)) * (1 - rusted);
      c = mix3(c, rust, drip * 0.45);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = (1 - rusted) * 0.3 + flake * 0.3 + rusted * scale * 0.4;
      out.roughness = 0.45 + rusted * 0.5;
      out.metal = (1 - rusted) * 0.55;
    });
  });
}

/** An old mattress: faded ticking stripes, buttons pressed in, a tea-coloured stain. */
export function mattressTicking(): SurfaceMaps {
  return cached('ticking', () => {
    const n = createNoise('ticking');
    return paintSurface(512, 1.4, (u, v, out) => {
      const stripe = smoothstep(0.42, 0.46, Math.abs(((u * 14) % 1) - 0.5));
      let c = mix3(hex3(0xcfc6b2), hex3(0x55657a), stripe * 0.75);
      const fibre = n.fbm(u * 120, v * 120, 120, 2);
      c = mix3(c, hex3(0x8a8274), fibre * 0.25);
      const tuft = n.cells(u * 6, v * 6, 6);
      const dimple = smoothstep(0.22, 0.0, tuft.near);
      const stain = smoothstep(0.55, 0.7, n.fbm(u * 2.5, v * 2.5, 2.5, 4));
      c = mix3(c, hex3(0x8a6a3a), stain * 0.5);
      c = mix3(c, hex3(0x4a453c), smoothstep(0.6, 0.85, n.fbm(u * 5 + 7, v * 5, 5, 4)) * 0.45);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = -dimple * 0.8 + (1 - tuft.near) * 0.3;
      out.roughness = 0.95;
      out.ao = 1 - dimple * 0.5;
    });
  });
}

/**
 * Strand cross-sections for shell fur: each texel holds how far up a hair reaches (0–1) and
 * nothing between hairs. `density` is hairs per texture side.
 */
export function furStrands(density = 96): THREE.DataTexture {
  return cached(`fur-${density}`, () => {
    const size = 512;
    const data = new Uint8Array(size * size * 4);
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    doWork(paintStrands(texture, data, size, density));
    return texture;
  });
}

function* paintStrands(
  texture: THREE.DataTexture,
  data: Uint8Array,
  size: number,
  density: number,
): Work {
  const n = createNoise(`fur-${density}`);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cell = n.cells((x / size) * density, (y / size) * density, density);
      const length = 0.45 + hash(cell.id) * 0.55;
      const strand = smoothstep(0.42, 0.18, cell.near) * length;
      const clump = n.fbm((x / size) * 12, (y / size) * 12, 12, 2);
      const i = (y * size + x) * 4;
      const value = Math.round(Math.min(1, strand * (0.75 + clump * 0.5)) * 255);
      data[i] = value;
      data[i + 1] = Math.round(clump * 255);
      data[i + 2] = 0;
      data[i + 3] = 255;
    }
    yield;
  }
  texture.needsUpdate = true;
}
