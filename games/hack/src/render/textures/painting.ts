/**
 * The painting itself, without three.js: a worker does it too (see `render/jobs.ts`).
 *
 * A surface painted in code: colour, height, roughness, ambient occlusion and metalness per pixel,
 * turned into the pixels of the three textures a physically based material reads.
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

export type SurfacePainter = (u: number, v: number, out: SurfaceSample) => void;

export interface Painting {
  /** Pixels along each side; the surface is square. */
  size: number;
  /** Scales the height slopes into the normal map: strong for brick mortar, gentle for concrete. */
  bumpiness: number;
  paint: SurfacePainter;
}

/** Red, green, blue and alpha, a byte each. */
export type Pixels = Uint8Array<ArrayBuffer>;

export interface PaintedSurface {
  colour: Pixels;
  normal: Pixels;
  /** Red: ambient occlusion, green: roughness, blue: metalness, as three.js expects. */
  orm: Pixels;
}

const clamp255 = (x: number) => Math.max(0, Math.min(255, Math.round(x)));

/** One of `count` equal bands across a surface, counted from the top. */
export interface Band {
  index: number;
  count: number;
}

/**
 * Paints one band of a surface, a row of pixels between yields. Large surfaces are painted in
 * bands so that several workers can share one; laid end to end the bands are the same pixels.
 */
export function* paintBand(
  { size, bumpiness, paint }: Painting,
  { index, count }: Band,
): Generator<void, PaintedSurface, void> {
  const top = Math.floor((size * index) / count);
  const rows = Math.floor((size * (index + 1)) / count) - top;
  const colour = new Uint8Array(size * rows * 4);
  const normal = new Uint8Array(size * rows * 4);
  const orm = new Uint8Array(size * rows * 4);
  // The slopes at a band's edges need the heights of the rows next to it.
  const heights = new Float32Array(size * (rows + 2));
  const sample: SurfaceSample = { r: 0, g: 0, b: 0, height: 0, roughness: 1 };
  for (let row = -1; row <= rows; row += 1) {
    const v = ((top + row + size) % size) / size;
    for (let x = 0; x < size; x += 1) {
      sample.ao = 1;
      sample.metal = 0;
      paint(x / size, v, sample);
      heights[(row + 1) * size + x] = sample.height;
      if (row < 0 || row === rows) continue;
      const i = (row * size + x) * 4;
      colour[i] = clamp255(sample.r);
      colour[i + 1] = clamp255(sample.g);
      colour[i + 2] = clamp255(sample.b);
      colour[i + 3] = 255;
      orm[i] = clamp255((sample.ao ?? 1) * 255);
      orm[i + 1] = clamp255(sample.roughness * 255);
      orm[i + 2] = clamp255((sample.metal ?? 0) * 255);
      orm[i + 3] = 255;
    }
    yield;
  }
  yield* heightToNormal(heights, size, bumpiness, normal);
  return { colour, normal, orm };
}

/**
 * Sobel slopes of a height field, packed as a tangent-space normal map. The field wraps from side
 * to side, and has one more row than the map above and below.
 */
function* heightToNormal(
  heights: Float32Array,
  size: number,
  bumpiness: number,
  out: Uint8Array,
): Generator<void, void, void> {
  const rows = out.length / 4 / size;
  const at = (x: number, y: number) => heights[(y + 1) * size + ((x + size) % size)] ?? 0;
  for (let y = 0; y < rows; y += 1) {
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
