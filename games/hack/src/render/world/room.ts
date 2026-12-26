import * as THREE from 'three';
import { brickWall, concreteFloor } from '../textures/surfaces';
import type { SurfaceMaps } from '../textures/surfaces';
import { withMemory } from './memory';

/**
 * Builds a floor from a tile map: one merged floor mesh and one merged wall mesh, with UVs in
 * world space so brick courses and concrete cracks run on across tiles, and ambient occlusion
 * baked into vertex colours where floors meet walls. The camera looks north (−z), so walls on
 * the camera's side of a room are cut low, like a dollhouse with its front taken off.
 *
 * Map legend: `w` wall, `.` room floor, `#` corridor, `+` doorway, `>` stairs down, `<` up,
 * space is solid rock (nothing drawn).
 */
export interface TileMap {
  rows: readonly string[];
  width: number;
  depth: number;
  at(x: number, z: number): string;
  isOpen(x: number, z: number): boolean;
}

export function parseMap(rows: readonly string[]): TileMap {
  const width = Math.max(...rows.map((r) => r.length));
  const at = (x: number, z: number) => (z >= 0 && z < rows.length ? (rows[z]![x] ?? ' ') : ' ');
  return {
    rows,
    width,
    depth: rows.length,
    at,
    isOpen: (x, z) => {
      const c = at(x, z);
      return c !== 'w' && c !== ' ';
    },
  };
}

export const WALL_TALL = 2.3;
export const WALL_SIDE = 2.3;
export const WALL_CUT = 0.55;

/** How tall a wall tile stands, from where its open neighbours are. */
export function wallHeight(map: TileMap, x: number, z: number, tall = WALL_TALL): number {
  if (map.isOpen(x, z - 1)) return WALL_CUT;
  return tall;
}

interface GeometryBuilder {
  positions: number[];
  normals: number[];
  uvs: number[];
  colours: number[];
  indices: number[];
}

const builder = (): GeometryBuilder => ({
  positions: [],
  normals: [],
  uvs: [],
  colours: [],
  indices: [],
});

function finish(b: GeometryBuilder): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(b.uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(b.colours, 3));
  geometry.setIndex(b.indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Adds a grid of `steps × steps` quads; `vertex(s, t)` returns position, uv and an occlusion
 * value for each grid point.
 */
function grid(
  b: GeometryBuilder,
  steps: number,
  normal: readonly [number, number, number],
  vertex: (
    s: number,
    t: number,
  ) => { p: [number, number, number]; uv: [number, number]; ao: number },
): void {
  const start = b.positions.length / 3;
  for (let j = 0; j <= steps; j += 1) {
    for (let i = 0; i <= steps; i += 1) {
      const v = vertex(i / steps, j / steps);
      b.positions.push(...v.p);
      b.normals.push(...normal);
      b.uvs.push(...v.uv);
      b.colours.push(v.ao, v.ao, v.ao);
    }
  }
  for (let j = 0; j < steps; j += 1) {
    for (let i = 0; i < steps; i += 1) {
      const a = start + j * (steps + 1) + i;
      const c = a + steps + 1;
      b.indices.push(a, c, a + 1, c, c + 1, a + 1);
    }
  }
}

/** Soft occlusion on the floor from nearby walls, sampled per vertex. */
function floorOcclusion(map: TileMap, wx: number, wz: number): number {
  let shade = 1;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const tx = Math.round(wx) + dx;
      const tz = Math.round(wz) + dz;
      if (map.isOpen(tx, tz)) continue;
      const nearestX = Math.max(tx - 0.5, Math.min(wx, tx + 0.5));
      const nearestZ = Math.max(tz - 0.5, Math.min(wz, tz + 0.5));
      const d = Math.hypot(wx - nearestX, wz - nearestZ);
      shade = Math.min(shade, 0.38 + 0.62 * Math.min(1, d / 0.55) ** 0.8);
    }
  }
  return shade;
}

/**
 * Walls between the camera and what it looks at are cut down to stubs, so a tall side wall never
 * hides the hero or what is coming. The cut has a clean edge, like a section drawing: a dithered
 * edge read as noise on the stone. `focus` is the camera's target; `eye` is the camera.
 */
export const cutaway = {
  uCutFocus: { value: new THREE.Vector3() },
  uCutEye: { value: new THREE.Vector3() },
  uCutRadius: { value: 2.3 },
  uCutHeight: { value: WALL_CUT },
};

/**
 * `wall` faces are cut above the stub height. A `cap` (a tall wall's top) and a `stub` (the lid of
 * its stump at cut height) switch over at the same edge, the stub showing exactly where the cap is
 * gone, so a cut wall reads as solid masonry rather than a hollow shell.
 */
type CutPart = 'wall' | 'cap' | 'stub';

const CUT_TEST: Record<CutPart, string> = {
  wall: 'if (vCutWorld.y > uCutHeight && inside * nearer > 0.5) discard;',
  cap: 'if (inside * nearer > 0.5) discard;',
  stub: 'if (inside * nearer <= 0.5) discard;',
};

export function withCutaway(
  material: THREE.MeshStandardMaterial,
  part: CutPart = 'wall',
): THREE.MeshStandardMaterial {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, cutaway);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCutWorld;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvCutWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCutWorld;
        uniform vec3 uCutFocus; uniform vec3 uCutEye; uniform float uCutRadius; uniform float uCutHeight;`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        {
          vec3 ray = uCutFocus - uCutEye;
          float along = clamp(dot(vCutWorld - uCutEye, ray) / dot(ray, ray), 0.0, 1.0);
          vec2 offAxis = (vCutWorld - (uCutEye + ray * along)).xz;
          // Only walls on the camera's side of the focus, and only above the stub height.
          float inside = 1.0 - smoothstep(uCutRadius * 0.75, uCutRadius, length(offAxis));
          float nearer = dot(vCutWorld.xz - uCutFocus.xz, uCutEye.xz - uCutFocus.xz) > 0.0 ? 1.0 : 0.0;
          ${CUT_TEST[part]}
        }`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|cutaway-${part}`;
  return material;
}

export interface BuiltRoom {
  group: THREE.Group;
  floor: THREE.Mesh;
  walls: THREE.Mesh;
  floorMaterial: THREE.MeshStandardMaterial;
  wallMaterial: THREE.MeshStandardMaterial;
}

/** What a biome's rooms are made of; the Old cellar's brick and concrete by default. */
export interface RoomStyle {
  wall: () => SurfaceMaps;
  floor: () => SurfaceMaps;
  wallRelief?: number;
  floorRelief?: number;
  /** Tops of the walls in section, and the lighter section of the cut stubs. */
  section?: { cap: number; stub: number; glow: number };
  /** Extra metal on the walls (iron plates). */
  metalWalls?: boolean;
  /** How tall the walls stand: caves are lower, so a labyrinth reads as passages, not as roofs. */
  tall?: number;
  /** The tops in section get the wall's own texture (rock) instead of the masonry fill. */
  capsFromWall?: boolean;
  /** Natural rock, sculpted as one mesh (see `cave.ts`) instead of walls built tile by tile. */
  cave?: boolean;
}

export const CELLAR_ROOM: RoomStyle = { wall: brickWall, floor: concreteFloor };

export function buildRoom(map: TileMap, style: RoomStyle = CELLAR_ROOM): BuiltRoom {
  const concrete = style.floor();
  const brick = style.wall();
  const floorMaterial = withMemory(
    new THREE.MeshStandardMaterial({
      map: concrete.map,
      normalMap: concrete.normalMap,
      roughnessMap: concrete.ormMap,
      aoMap: concrete.ormMap,
      vertexColors: true,
      roughness: 1,
      metalnessMap: concrete.ormMap,
      metalness: 1,
      normalScale: new THREE.Vector2(style.floorRelief ?? 0.9, style.floorRelief ?? 0.9),
    }),
  );
  const wallMaterial = withCutaway(
    withMemory(
      new THREE.MeshStandardMaterial({
        map: brick.map,
        normalMap: brick.normalMap,
        roughnessMap: brick.ormMap,
        aoMap: brick.ormMap,
        vertexColors: true,
        roughness: 1,
        ...(style.metalWalls ? { metalnessMap: brick.ormMap, metalness: 1 } : {}),
        normalScale: new THREE.Vector2(style.wallRelief ?? 1.2, style.wallRelief ?? 1.2),
      }),
    ),
  );
  // The tops show rubble-filled masonry in section: dark, matte and quiet, so a lantern held
  // right over them never turns them into a bright grid. Full-height tops are cut with the walls;
  // the stubs' lids appear only where the cut is.
  // The stubs near the camera are the section of the cut: a little lighter, with a faint glow of
  // their own, so they read as low walls in the dark rather than as black slabs.
  const capSurface = (colour: number, glow: number) =>
    withMemory(
      new THREE.MeshStandardMaterial({
        map: style.capsFromWall ? brick.map : concrete.map,
        normalMap: style.capsFromWall ? brick.normalMap : concrete.normalMap,
        color: colour,
        emissive: glow,
        roughness: 1,
        vertexColors: true,
      }),
    );
  const section = style.section ?? { cap: 0x5e5048, stub: 0x8a7a6c, glow: 0x18120e };
  const capMaterial = withCutaway(capSurface(section.cap, 0x0a0806), 'cap');
  const stubMaterial = withCutaway(capSurface(section.stub, section.glow), 'stub');
  // Walls already at cut height (the camera side of a room) are never cut further. Their tops sit
  // closest to the camera, so they show the wall's own coursing, lit a little brighter at the lip
  // over the room: a low wall seen from above, never a blank dark slab.
  const lowCapMaterial = withMemory(
    new THREE.MeshStandardMaterial({
      map: brick.map,
      normalMap: brick.normalMap,
      color: section.stub,
      emissive: section.glow,
      roughness: 1,
      vertexColors: true,
    }),
  );

  const floors = builder();
  const walls = builder();
  const caps = builder();
  const stubs = builder();
  const lowCaps = builder();
  for (let z = 0; z < map.depth; z += 1) {
    for (let x = 0; x < map.width; x += 1) {
      const c = map.at(x, z);
      if (c === ' ') continue;
      if (c !== 'w') {
        grid(floors, 4, [0, 1, 0], (s, t) => {
          const wx = x - 0.5 + s;
          const wz = z - 0.5 + t;
          return { p: [wx, 0, wz], uv: [wx / 4, -wz / 4], ao: floorOcclusion(map, wx, wz) };
        });
        continue;
      }
      const h = wallHeight(map, x, z, style.tall);
      const faces: { dx: number; dz: number }[] = [
        { dx: 0, dz: 1 },
        { dx: 0, dz: -1 },
        { dx: 1, dz: 0 },
        { dx: -1, dz: 0 },
      ];
      for (const { dx, dz } of faces) {
        if (!map.isOpen(x + dx, z + dz)) continue;
        // The face sits on the tile edge towards the open neighbour, facing it.
        grid(walls, 4, [dx, 0, dz], (s, t) => {
          const along = s - 0.5;
          const fx = dz !== 0 ? x + along * dz * -1 : x + dx * 0.5;
          const fz = dx !== 0 ? z + along * dx : z + dz * 0.5;
          const y = t * h;
          const u = (dz !== 0 ? fx : fz) / 2;
          // Darker at the foot and towards the corners where two walls meet.
          const foot = 0.55 + 0.45 * Math.min(1, y / 0.5);
          return { p: [fx, y, fz], uv: [u, y / 2], ao: foot };
        });
      }
      if (h > WALL_CUT)
        grid(caps, 2, [0, 1, 0], (s, t) => ({
          p: [x - 0.5 + s, h, z - 0.5 + t],
          uv: [(x - 0.5 + s) / 2, (z - 0.5 + t) / 2],
          ao: lowCapLight(map, x, z, s, t) * 0.85,
        }));
      else
        grid(lowCaps, 2, [0, 1, 0], (s, t) => {
          const wx = x - 0.5 + s;
          const wz = z - 0.5 + t;
          return {
            p: [wx, h, wz],
            uv: [wx / 2, wz / 2],
            ao: lowCapLight(map, x, z, s, t),
          };
        });
      if (h > WALL_CUT)
        grid(stubs, 2, [0, 1, 0], (s, t) => ({
          p: [x - 0.5 + s, WALL_CUT, z - 0.5 + t],
          uv: [(x - 0.5 + s) / 2, (z - 0.5 + t) / 2],
          ao: lowCapLight(map, x, z, s, t),
        }));
    }
  }

  const group = new THREE.Group();
  const floor = new THREE.Mesh(finish(floors), floorMaterial);
  floor.receiveShadow = true;
  floor.name = 'floor';
  const wallMesh = new THREE.Mesh(finish(walls), wallMaterial);
  wallMesh.receiveShadow = true;
  // The invisible wall blocks below cast the walls' shadows; the faces and caps never need to.
  wallMesh.castShadow = false;
  const capMesh = new THREE.Mesh(finish(caps), capMaterial);
  capMesh.castShadow = false;
  const stubMesh = new THREE.Mesh(finish(stubs), stubMaterial);
  stubMesh.castShadow = false;
  const lowCapMesh = new THREE.Mesh(finish(lowCaps), lowCapMaterial);
  lowCapMesh.castShadow = false;
  // Wall tops alone cannot cast the right shadow from a light inside the room; solid boxes do.
  const shadowCasters = wallShadowCasters(map, style.tall ?? WALL_TALL);
  group.add(floor, wallMesh, capMesh, stubMesh, lowCapMesh, shadowCasters);
  return { group, floor, walls: wallMesh, floorMaterial, wallMaterial };
}

/**
 * Light across the top of a low wall: brightest along the lip over an open tile, where the
 * lantern catches it, falling off towards the rock behind.
 */
function lowCapLight(map: TileMap, x: number, z: number, s: number, t: number): number {
  const nearest = lipOf(map, x, z, s, t);
  return 0.62 + 0.5 * nearest * nearest;
}

/** How close a point on a wall top is to an edge over open floor: 1 at the lip, 0 inside. */
function lipOf(map: TileMap, x: number, z: number, s: number, t: number): number {
  return Math.max(
    map.isOpen(x, z - 1) ? 1 - t : 0,
    map.isOpen(x, z + 1) ? t : 0,
    map.isOpen(x - 1, z) ? 1 - s : 0,
    map.isOpen(x + 1, z) ? s : 0,
  );
}

/** Invisible solid wall blocks that only cast shadows, so light cannot leak between rooms. */
function wallShadowCasters(map: TileMap, tall: number): THREE.Object3D {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const count = map.rows
    .join('')
    .split('')
    .filter((c) => c === 'w').length;
  const blocks = new THREE.InstancedMesh(geometry, material, count);
  blocks.castShadow = true;
  blocks.receiveShadow = false;
  const matrix = new THREE.Matrix4();
  let i = 0;
  for (let z = 0; z < map.depth; z += 1) {
    for (let x = 0; x < map.width; x += 1) {
      if (map.at(x, z) !== 'w') continue;
      const h = Math.max(wallHeight(map, x, z, tall), tall);
      matrix.compose(
        new THREE.Vector3(x, h / 2, z),
        new THREE.Quaternion(),
        new THREE.Vector3(0.98, h, 0.98),
      );
      blocks.setMatrixAt(i, matrix);
      i += 1;
    }
  }
  blocks.count = i;
  return blocks;
}
