import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

/**
 * Shape-making for characters and creatures: everything is a sweep (a tube with a shaped cross
 * section) or a surface patch, each carrying a `param` attribute (along, around) so painters can
 * place trims, stitching and shading without guessing where they are on the shape.
 */

export interface SweepOptions {
  sides?: number;
  /**
   * Radius at a point: `t` runs 0→1 along the path, `angle` is measured round it from the front
   * (the direction of `front`). Return the distance of the skin from the path's centre line.
   */
  radius: (t: number, angle: number) => number;
  /** Which way "front" faces, for the cross-section's angle 0. Defaults to +z. */
  front?: Vector3;
  capStart?: boolean;
  capEnd?: boolean;
}

/** A tube along `path` whose cross-section is shaped by `radius`. */
export function sweep(path: Vector3[], options: SweepOptions): BufferGeometry {
  const sides = options.sides ?? 16;
  const front = (options.front ?? new Vector3(0, 0, 1)).clone().normalize();
  const positions: number[] = [];
  const params: number[] = [];
  const index: number[] = [];
  const tangent = new Vector3();
  const n = new Vector3();
  const b = new Vector3();
  const p = new Vector3();

  for (let i = 0; i < path.length; i++) {
    const t = i / (path.length - 1);
    const previous = path[Math.max(0, i - 1)]!;
    const next = path[Math.min(path.length - 1, i + 1)]!;
    tangent.subVectors(next, previous).normalize();
    const reference = Math.abs(tangent.dot(front)) > 0.97 ? new Vector3(0, 1, 0) : front;
    n.copy(reference).addScaledVector(tangent, -reference.dot(tangent)).normalize();
    b.crossVectors(n, tangent).normalize();
    for (let s = 0; s <= sides; s++) {
      const angle = (s / sides) * Math.PI * 2;
      const r = options.radius(t, angle);
      p.copy(path[i]!)
        .addScaledVector(n, Math.cos(angle) * r)
        .addScaledVector(b, Math.sin(angle) * r);
      positions.push(p.x, p.y, p.z);
      params.push(t, s / sides);
    }
  }
  const ring = sides + 1;
  for (let i = 0; i < path.length - 1; i++) {
    for (let s = 0; s < sides; s++) {
      const a = i * ring + s;
      const c = a + ring;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const cap = (row: number, t: number, flip: boolean) => {
    const centre = path[row]!;
    const centreIndex = positions.length / 3;
    positions.push(centre.x, centre.y, centre.z);
    params.push(t, 0);
    for (let s = 0; s < sides; s++) {
      const a = row * ring + s;
      if (flip) index.push(centreIndex, a + 1, a);
      else index.push(centreIndex, a, a + 1);
    }
  };
  if (options.capStart) cap(0, 0, false);
  if (options.capEnd) cap(path.length - 1, 1, true);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('param', new Float32BufferAttribute(params, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  weldNormals(geometry);
  return geometry;
}

/**
 * Shares one normal between vertices that sit at the same point: the seam where a tube or a
 * surface closes on itself, and the poles of a blob. Without it every seam shows as a crease.
 */
export function weldNormals(geometry: BufferGeometry): void {
  const positions = geometry.attributes.position!;
  const normals = geometry.attributes.normal!;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < positions.count; i++) {
    const key = `${Math.round(positions.getX(i) * 1e5)},${Math.round(positions.getY(i) * 1e5)},${Math.round(positions.getZ(i) * 1e5)}`;
    const group = groups.get(key);
    if (group) group.push(i);
    else groups.set(key, [i]);
  }
  const sum = new Vector3();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    sum.set(0, 0, 0);
    for (const i of group) sum.add(new Vector3().fromBufferAttribute(normals, i));
    // Opposed normals (a ribbon pinched to an edge) have no shared direction: leave them.
    if (sum.lengthSq() < 1e-6) continue;
    sum.normalize();
    for (const i of group) normals.setXYZ(i, sum.x, sum.y, sum.z);
  }
  normals.needsUpdate = true;
}

/**
 * A surface patch over (u, v) in [0, 1]². `place` writes the point for each pair; `u` is stored as
 * `around` and `v` as `along`. Cloaks, skirts, hoods and beards are made this way.
 */
export function surface(
  uSegments: number,
  vSegments: number,
  place: (u: number, v: number, out: Vector3) => void,
  flip = false,
): BufferGeometry {
  const positions: number[] = [];
  const params: number[] = [];
  const index: number[] = [];
  const p = new Vector3();
  for (let j = 0; j <= vSegments; j++) {
    const v = j / vSegments;
    for (let i = 0; i <= uSegments; i++) {
      const u = i / uSegments;
      place(u, v, p);
      positions.push(p.x, p.y, p.z);
      params.push(v, u);
    }
  }
  const row = uSegments + 1;
  for (let j = 0; j < vSegments; j++) {
    for (let i = 0; i < uSegments; i++) {
      const a = j * row + i;
      const c = a + row;
      if (flip) index.push(a, a + 1, c, a + 1, c + 1, c);
      else index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('param', new Float32BufferAttribute(params, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  weldNormals(geometry);
  return geometry;
}

/** A deformable ellipsoid: `shape` may push each point given its unit direction. */
export function blob(
  centre: Vector3,
  radii: Vector3,
  segments: [number, number],
  shape?: (direction: Vector3, out: Vector3) => void,
): BufferGeometry {
  const [around, rings] = segments;
  return surface(around, rings, (u, v, out) => {
    const theta = u * Math.PI * 2;
    const phi = v * Math.PI;
    const direction = new Vector3(
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.cos(theta),
    );
    out.set(direction.x * radii.x, direction.y * radii.y, direction.z * radii.z);
    shape?.(direction, out);
    out.add(centre);
  });
}

/** A straight path of `steps` points from `a` to `b`, optionally bowed sideways by `bow`. */
export function line(a: Vector3, b: Vector3, steps: number, bow = new Vector3()): Vector3[] {
  const points: Vector3[] = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    points.push(
      a
        .clone()
        .lerp(b, t)
        .addScaledVector(bow, Math.sin(t * Math.PI)),
    );
  }
  return points;
}

/** Smooth 0→1 ramp between `from` and `to`. */
export function ramp(x: number, from: number, to: number): number {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** A hump: 0 outside [from, to], 1 at the middle, smooth in between. */
export function bump(x: number, from: number, to: number): number {
  const t = (x - from) / (to - from);
  if (t <= 0 || t >= 1) return 0;
  return Math.sin(t * Math.PI);
}
