import { ExtrudeGeometry, Mesh, Path, Shape, Vector2, type Texture } from 'three';
import type { Rng } from '@usr-games/kit';
import type { PaperColour } from './palette';
import type { PaperStock, PaperOptions } from './materials';

/**
 * Cutting pieces out of card. A piece is a flat outline drawn in its own XY plane (y up, base on
 * y = 0) and given the thickness of card, so its cut edge catches the light and its face casts a
 * shadow. Outlines are roughened slightly: a scissor-cut edge is never a perfect line.
 */

export const CARD = 0.045;
/** Thinner stock for small parts (beard strips, tongue, bricks) so they do not look like board. */
export const FOLIO = 0.025;

export type Outline = readonly Vector2[];

export const v = (x: number, y: number): Vector2 => new Vector2(x, y);

/**
 * Splits every edge into short steps and nudges each step off the line by a hair, smoothed so it
 * reads as a hand cut rather than noise. Corners stay where they were drawn.
 */
export function handCut(points: Outline, rng: Rng, wobble = 0.018, step = 0.22): Vector2[] {
  const result: Vector2[] = [];
  for (let i = 0; i < points.length; i++) {
    const from = points[i]!;
    const to = points[(i + 1) % points.length]!;
    const length = from.distanceTo(to);
    const steps = Math.max(1, Math.round(length / step));
    const normal = new Vector2(to.y - from.y, from.x - to.x).normalize();
    let drift = 0;
    result.push(from.clone());
    for (let s = 1; s < steps; s++) {
      drift = drift * 0.6 + rng.float(-wobble, wobble);
      const point = from.clone().lerp(to, s / steps);
      result.push(point.addScaledVector(normal, drift));
    }
  }
  return result;
}

/** A smooth closed curve through the given points, for leaves, rocks and clouds. */
export function rounded(points: Outline, samplesPerSpan = 6): Vector2[] {
  const result: Vector2[] = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n]!;
    const p1 = points[i]!;
    const p2 = points[(i + 1) % n]!;
    const p3 = points[(i + 2) % n]!;
    for (let s = 0; s < samplesPerSpan; s++) {
      const t = s / samplesPerSpan;
      const t2 = t * t;
      const t3 = t2 * t;
      // Catmull-Rom: passes through every control point, so outlines stay where they were drawn.
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      result.push(v(x, y));
    }
  }
  return result;
}

export const rect = (x: number, y: number, w: number, h: number): Vector2[] => [
  v(x, y),
  v(x + w, y),
  v(x + w, y + h),
  v(x, y + h),
];

/** An ellipse as an outline, for windows, the moon, eyes and pebbles. */
export function ellipse(cx: number, cy: number, rx: number, ry: number, segments = 28): Vector2[] {
  const points: Vector2[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    points.push(v(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry));
  }
  return points;
}

export interface CutOptions extends PaperOptions {
  thickness?: number;
  /** Openings cut through the piece: doors, windows, the gaps in a grate. */
  holes?: readonly Outline[];
  /** Pieces nobody looks at closely skip the shadow pass to keep the frame rate up. */
  shadows?: boolean;
  /** How much paler the cut edge is than the face (heavy board shows more core). */
  core?: number;
  /**
   * Tile a printed face at this many units per repeat instead of stretching it over the piece,
   * so neighbouring panels of one sheet (an arch and its folded wings) share one continuous print.
   */
  faceTile?: number;
}

function outlineToShape(points: Outline, holes: readonly Outline[] = []): Shape {
  const shape = new Shape(points as Vector2[]);
  for (const hole of holes) shape.holes.push(new Path([...hole].reverse()));
  return shape;
}

/** Maps a printed face onto the piece's own bounds instead of tiling it like grain. */
function fitFace(geometry: ExtrudeGeometry, points: Outline): void {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) - minX) / (maxX - minX), (uv.getY(i) - minY) / (maxY - minY));
  }
  uv.needsUpdate = true;
}

function tileFace(geometry: ExtrudeGeometry, tile: number): void {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
  uv.needsUpdate = true;
}

/**
 * Cuts an outline down to the band between two vertical lines (Sutherland–Hodgman against each
 * side in turn). Used to split one sheet into panels along its creases.
 */
export function clipBetween(points: Outline, left: number, right: number): Vector2[] {
  const clip = (input: Vector2[], keep: (p: Vector2) => boolean, edge: number): Vector2[] => {
    const output: Vector2[] = [];
    for (let i = 0; i < input.length; i++) {
      const current = input[i]!;
      const previous = input[(i + input.length - 1) % input.length]!;
      const crossing = (): Vector2 => {
        const t = (edge - previous.x) / (current.x - previous.x);
        return v(edge, previous.y + t * (current.y - previous.y));
      };
      if (keep(current)) {
        if (!keep(previous)) output.push(crossing());
        output.push(current.clone());
      } else if (keep(previous)) {
        output.push(crossing());
      }
    }
    return output;
  };
  const leftCut = Number.isFinite(left) ? clip([...points], (p) => p.x >= left, left) : [...points];
  return Number.isFinite(right) ? clip(leftCut, (p) => p.x <= right, right) : leftCut;
}

/** Cuts one piece of card. Its middle sits on z = 0, so it hinges cleanly from its base. */
export function cut(
  stock: PaperStock,
  colour: PaperColour,
  points: Outline,
  options: CutOptions = {},
): Mesh {
  const thickness = options.thickness ?? CARD;
  const geometry = new ExtrudeGeometry(outlineToShape(points, options.holes), {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 4,
  });
  geometry.translate(0, 0, -thickness / 2);
  if (options.face && options.faceTile) tileFace(geometry, options.faceTile);
  else if (options.face) fitFace(geometry, points);
  const mesh = new Mesh(geometry, [stock.face(colour, options), stock.edge(colour, options.core)]);
  const shadows = (options.shadows ?? true) && !options.tissue;
  mesh.castShadow = shadows;
  mesh.receiveShadow = !options.tissue;
  return mesh;
}

/** A printed piece: shorthand for a cut whose face carries its own drawing. */
export function printed(
  stock: PaperStock,
  colour: PaperColour,
  points: Outline,
  face: Texture,
  options: CutOptions = {},
): Mesh {
  return cut(stock, colour, points, { ...options, face });
}
