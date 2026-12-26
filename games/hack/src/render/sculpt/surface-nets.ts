/**
 * Surface nets: turns a distance field into a closed mesh. One vertex per grid cell the surface
 * passes through (at the average of its edge crossings), one quad per grid edge the surface
 * crosses. Compared with marching cubes it gives fewer, better-shaped triangles, which suits
 * soft creature bodies. Normals come from the field's gradient, so shading is smooth.
 */
export interface Field {
  (x: number, y: number, z: number): number;
}

export interface NetMesh {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
}

/** Grid points along each side of a block that is measured as one first. */
const BLOCK = 4;

/** Three numbers a vertex: a yield every couple of hundred vertices. */
const NORMALS_PER_STEP = 768;

const CUBE_EDGES: readonly (readonly [number, number])[] = (() => {
  const edges: [number, number][] = [];
  for (let i = 0; i < 8; i += 1) {
    for (let j = 1; j <= 4; j <<= 1) {
      const k = i ^ j;
      if (i <= k) edges.push([i, k]);
    }
  }
  return edges;
})();

type NetInput = [
  field: Field,
  min: readonly [number, number, number],
  max: readonly [number, number, number],
  cell: number,
  /**
   * How far the field may overstate a distance, as a factor. Infinity (the default) trusts it not
   * at all and samples every point, for fields that are not distances.
   */
  safety?: number,
];

export function surfaceNets(...input: NetInput): NetMesh {
  const steps = surfaceNetsInSteps(...input);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** The same mesh made a slab at a time, for the workshop (see `render/workshop.ts`). */
export function* surfaceNetsInSteps(
  ...[field, min, max, cell, safety = Infinity]: NetInput
): Generator<void, NetMesh, void> {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const samples = new Float32Array(nx * ny * nz);
  // Only cells the surface passes through need exact samples; elsewhere the sign is enough. So
  // each block is measured at its centre first, and filled with that when the surface is far off.
  const reach = (BLOCK / 2) * Math.sqrt(3) * cell * safety;
  for (let k0 = 0; k0 < nz; k0 += BLOCK) {
    for (let j0 = 0; j0 < ny; j0 += BLOCK) {
      for (let i0 = 0; i0 < nx; i0 += BLOCK) {
        const middle = field(
          min[0] + (i0 + (BLOCK - 1) / 2) * cell,
          min[1] + (j0 + (BLOCK - 1) / 2) * cell,
          min[2] + (k0 + (BLOCK - 1) / 2) * cell,
        );
        const far = Math.abs(middle) > reach;
        for (let k = k0; k < Math.min(k0 + BLOCK, nz); k += 1) {
          for (let j = j0; j < Math.min(j0 + BLOCK, ny); j += 1) {
            for (let i = i0; i < Math.min(i0 + BLOCK, nx); i += 1) {
              samples[(k * ny + j) * nx + i] = far
                ? middle
                : field(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
            }
          }
        }
      }
    }
    yield;
  }
  const at = (i: number, j: number, k: number) => samples[(k * ny + j) * nx + i] ?? 1;

  const cellVertex = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cellIndex = (i: number, j: number, k: number) => (k * (ny - 1) + j) * (nx - 1) + i;
  const positions: number[] = [];
  const corner = new Float32Array(8);
  for (let k = 0; k < nz - 1; k += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        let mask = 0;
        for (let c = 0; c < 8; c += 1) {
          const v = at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1));
          corner[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 0xff) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;
        for (const [a, b] of CUBE_EDGES) {
          const va = corner[a]!;
          const vb = corner[b]!;
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          sx += (a & 1) + ((b & 1) - (a & 1)) * t;
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          count += 1;
        }
        cellVertex[cellIndex(i, j, k)] = positions.length / 3;
        positions.push(
          min[0] + (i + sx / count) * cell,
          min[1] + (j + sy / count) * cell,
          min[2] + (k + sz / count) * cell,
        );
      }
    }
    yield;
  }

  const indices: number[] = [];
  // Unflipped, a quad faces +axis; flip it when the surface faces the other way.
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) indices.push(a, d, c, a, c, b);
    else indices.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k += 1) {
    for (let j = 1; j < ny - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const inside = at(i, j, k) < 0;
        // Edge along x from (i,j,k): the four cells around it share the corner (i, j, k).
        if (i < nx - 1 && inside !== at(i + 1, j, k) < 0) {
          quad(
            cellVertex[cellIndex(i, j - 1, k - 1)]!,
            cellVertex[cellIndex(i, j, k - 1)]!,
            cellVertex[cellIndex(i, j, k)]!,
            cellVertex[cellIndex(i, j - 1, k)]!,
            !inside,
          );
        }
        if (j < ny - 1 && inside !== at(i, j + 1, k) < 0) {
          quad(
            cellVertex[cellIndex(i - 1, j, k - 1)]!,
            cellVertex[cellIndex(i - 1, j, k)]!,
            cellVertex[cellIndex(i, j, k)]!,
            cellVertex[cellIndex(i, j, k - 1)]!,
            !inside,
          );
        }
        if (k < nz - 1 && inside !== at(i, j, k + 1) < 0) {
          quad(
            cellVertex[cellIndex(i - 1, j - 1, k)]!,
            cellVertex[cellIndex(i, j - 1, k)]!,
            cellVertex[cellIndex(i, j, k)]!,
            cellVertex[cellIndex(i - 1, j, k)]!,
            !inside,
          );
        }
      }
    }
    yield;
  }

  const normals = new Float32Array(positions.length);
  const e = cell * 0.5;
  for (let v = 0; v < positions.length; v += 3) {
    const x = positions[v]!;
    const y = positions[v + 1]!;
    const z = positions[v + 2]!;
    const gx = field(x + e, y, z) - field(x - e, y, z);
    const gy = field(x, y + e, z) - field(x, y - e, z);
    const gz = field(x, y, z + e) - field(x, y, z - e);
    const length = Math.hypot(gx, gy, gz) || 1;
    normals[v] = gx / length;
    normals[v + 1] = gy / length;
    normals[v + 2] = gz / length;
    if (v % NORMALS_PER_STEP === 0) yield;
  }
  return { positions: new Float32Array(positions), normals, indices: new Uint32Array(indices) };
}
