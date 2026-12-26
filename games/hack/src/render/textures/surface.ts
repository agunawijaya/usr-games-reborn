import * as THREE from 'three';
import { doWork, type Work } from '../workshop';

/**
 * A surface painted in code: colour, height, roughness, ambient occlusion and metalness per pixel,
 * turned into the three textures a physically based material reads. Painting is done once per
 * material and cached; nothing here runs per frame.
 */
export interface SurfaceSample {
  /** Linear-light albedo is not needed: colours are authored in sRGB, as an artist picks them. */
  r: number;
  g: number;
  b: number;
  /** Relative height, any range; only its slopes matter for the normal map. */
  height: number;
  roughness: number;
  ao?: number;
  metal?: number;
}

export interface SurfaceMaps {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  /** Red: ambient occlusion, green: roughness, blue: metalness, as three.js expects. */
  ormMap: THREE.DataTexture;
}

export type SurfacePainter = (u: number, v: number, out: SurfaceSample) => void;

const clamp255 = (x: number) => Math.max(0, Math.min(255, Math.round(x)));

function dataTexture(
  data: Uint8Array<ArrayBuffer>,
  size: number,
  colour: boolean,
): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Paints a square surface of `size` pixels. `bumpiness` scales the height slopes into the normal
 * map: brick mortar wants a strong value, smooth concrete a gentle one. The painting itself is
 * workshop work: the maps come back at once, and are filled when that work is done.
 */
export function paintSurface(size: number, bumpiness: number, paint: SurfacePainter): SurfaceMaps {
  const colour = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const orm = new Uint8Array(size * size * 4);
  const maps: SurfaceMaps = {
    map: dataTexture(colour, size, true),
    normalMap: dataTexture(normal, size, false),
    ormMap: dataTexture(orm, size, false),
  };
  doWork(paintMaps(maps, { colour, normal, orm }, size, bumpiness, paint));
  return maps;
}

function* paintMaps(
  maps: SurfaceMaps,
  { colour, normal, orm }: Record<'colour' | 'normal' | 'orm', Uint8Array>,
  size: number,
  bumpiness: number,
  paint: SurfacePainter,
): Work {
  const heights = new Float32Array(size * size);
  const sample: SurfaceSample = { r: 0, g: 0, b: 0, height: 0, roughness: 1 };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      sample.ao = 1;
      sample.metal = 0;
      paint(x / size, y / size, sample);
      const i = y * size + x;
      colour[i * 4] = clamp255(sample.r);
      colour[i * 4 + 1] = clamp255(sample.g);
      colour[i * 4 + 2] = clamp255(sample.b);
      colour[i * 4 + 3] = 255;
      orm[i * 4] = clamp255((sample.ao ?? 1) * 255);
      orm[i * 4 + 1] = clamp255(sample.roughness * 255);
      orm[i * 4 + 2] = clamp255((sample.metal ?? 0) * 255);
      orm[i * 4 + 3] = 255;
      heights[i] = sample.height;
    }
    yield;
  }
  yield* heightToNormal(heights, size, bumpiness, normal);
  for (const texture of [maps.map, maps.normalMap, maps.ormMap]) texture.needsUpdate = true;
}

/** Sobel slopes of a wrapping height field, packed as a tangent-space normal map. */
function* heightToNormal(
  heights: Float32Array,
  size: number,
  bumpiness: number,
  out: Uint8Array,
): Work {
  const at = (x: number, y: number) =>
    heights[((y + size) % size) * size + ((x + size) % size)] ?? 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx =
        at(x + 1, y - 1) +
        2 * at(x + 1, y) +
        at(x + 1, y + 1) -
        (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy =
        at(x - 1, y + 1) +
        2 * at(x, y + 1) +
        at(x + 1, y + 1) -
        (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      // Texture rows run top to bottom while tangent-space +y points up the surface.
      const nx = -dx * bumpiness;
      const ny = dy * bumpiness;
      const length = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      out[i] = clamp255(((nx / length) * 0.5 + 0.5) * 255);
      out[i + 1] = clamp255(((ny / length) * 0.5 + 0.5) * 255);
      out[i + 2] = clamp255(((1 / length) * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
    yield;
  }
}

/** Mixes two sRGB colours given as [r, g, b] in 0–255. */
export function mix3(
  a: readonly number[],
  b: readonly number[],
  t: number,
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    (a[0] ?? 0) + ((b[0] ?? 0) - (a[0] ?? 0)) * k,
    (a[1] ?? 0) + ((b[1] ?? 0) - (a[1] ?? 0)) * k,
    (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * k,
  ];
}

export const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export function hex3(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}
