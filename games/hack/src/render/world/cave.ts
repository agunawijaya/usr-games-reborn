import * as THREE from 'three';
import { smax } from '../sculpt/sdf';
import { surfaceNets } from '../sculpt/surface-nets';
import { withMemory } from './memory';
import {
  wallHeight,
  WALL_CUT,
  WALL_TALL,
  withCutaway,
  type BuiltRoom,
  type RoomStyle,
  type TileMap,
} from './room';

/**
 * The Deep hollows are a natural cave, not masonry: the rock is one sculpted mesh grown from the
 * floor's tile map as a distance field and meshed with surface nets. Its faces bulge and recede,
 * its tops round over into humps and ridges, and its edge at the floor wanders, so no tile ever
 * shows as a box.
 *
 * The engine's tiles still rule: rock never reaches the middle of an open tile, and walls on the
 * camera's side of a passage stay low, as everywhere else. Where the camera must see through tall
 * rock, the cut shows a lid at the cut height, shaped like the stone's own slice.
 */

/** Field resolution: four samples a tile is enough for rock the size of a person. */
const CELL = 0.25;
/** How far rock may push into an open tile at its edge; the centre line always stays clear. */
const MAX_INTRUSION = 0.2;

/** Seeded 3D value noise, smooth, about −1 to 1. */
function noise3(seed: number): (x: number, y: number, z: number) => number {
  const hash = (i: number, j: number, k: number) => {
    let h = (i * 374761393 + j * 668265263 + k * 1274126177 + seed * 974634511) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const fade = (t: number) => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const k = Math.floor(z);
    const u = fade(x - i);
    const v = fade(y - j);
    const w = fade(z - k);
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const x00 = lerp(hash(i, j, k), hash(i + 1, j, k), u);
    const x10 = lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), u);
    const x01 = lerp(hash(i, j, k + 1), hash(i + 1, j, k + 1), u);
    const x11 = lerp(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u);
    return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w) * 2 - 1;
  };
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  return (
    p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
  );
}

/** A small grid over the floor, sampled smoothly. */
interface Grid2 {
  at(x: number, z: number): number;
}

function grid2(
  map: TileMap,
  step: number,
  value: (x: number, z: number) => number,
): Grid2 & { min: number } {
  const ox = -1.5;
  const oz = -1.5;
  const nx = Math.ceil((map.width + 2) / step) + 1;
  const nz = Math.ceil((map.depth + 2) / step) + 1;
  const data = new Float32Array(nx * nz);
  for (let k = 0; k < nz; k += 1)
    for (let i = 0; i < nx; i += 1) data[k * nx + i] = value(ox + i * step, oz + k * step);
  return {
    min: Math.min(...data),
    // Bicubic (Catmull-Rom): smooth slopes, so no crease shows in the lighting at grid lines.
    at(x, z) {
      const fx = THREE.MathUtils.clamp((x - ox) / step, 1, nx - 2.001);
      const fz = THREE.MathUtils.clamp((z - oz) / step, 1, nz - 2.001);
      const i = Math.floor(fx);
      const k = Math.floor(fz);
      const u = fx - i;
      const w = fz - k;
      const row = (kk: number) => {
        const base = kk * nx + i;
        return catmullRom(data[base - 1]!, data[base]!, data[base + 1]!, data[base + 2]!, u);
      };
      return catmullRom(row(k - 1), row(k), row(k + 1), row(k + 2), w);
    },
  };
}

/**
 * Signed distance in the ground plane to the open floor: negative inside open tiles, positive in
 * the rock. Squares are exact; their union is close enough for rock.
 */
function openDistance(map: TileMap, x: number, z: number): number {
  const tx = Math.round(x);
  const tz = Math.round(z);
  const box = (cx: number, cz: number) => {
    const dx = Math.abs(x - cx) - 0.5;
    const dz = Math.abs(z - cz) - 0.5;
    return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
  };
  if (map.isOpen(tx, tz)) {
    // Inside: how far to the nearest rock tile.
    let best = 0.5;
    for (let dz = -1; dz <= 1; dz += 1)
      for (let dx = -1; dx <= 1; dx += 1)
        if (!map.isOpen(tx + dx, tz + dz)) best = Math.min(best, box(tx + dx, tz + dz));
    return -best;
  }
  let best = 2.5;
  for (let dz = -2; dz <= 2; dz += 1)
    for (let dx = -2; dx <= 2; dx += 1)
      if (map.isOpen(tx + dx, tz + dz)) best = Math.min(best, box(tx + dx, tz + dz));
  return best;
}

/** How tall the rock stands here: each tile's height, blended softly with its neighbours'. */
function rockHeight(map: TileMap, tall: number, x: number, z: number): number {
  const tx = Math.round(x);
  const tz = Math.round(z);
  let sum = 0;
  let weights = 0;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const cx = tx + dx;
      const cz = tz + dz;
      if (map.isOpen(cx, cz)) continue;
      const d2 = (x - cx) ** 2 + (z - cz) ** 2;
      const w = Math.exp(-d2 / 0.18);
      sum += wallHeight(map, cx, cz, tall) * w;
      weights += w;
    }
  }
  return weights > 0 ? sum / weights : tall;
}

export interface CaveRock extends BuiltRoom {
  /** The height of the rock's top at a point, for things that grow on it. */
  topAt(x: number, z: number): number;
}

/**
 * `carved`: wall tiles drawn by something else (the sanctum's masonry), which the rock leaves
 * open.
 */
export function buildCave(
  tiles: TileMap,
  style: RoomStyle,
  seed: number,
  carved: (x: number, z: number) => boolean = () => false,
): CaveRock {
  const map: TileMap = {
    ...tiles,
    at: (x, z) => (carved(x, z) ? '.' : tiles.at(x, z)),
    isOpen: (x, z) => carved(x, z) || tiles.isOpen(x, z),
  };
  const tall = style.tall ?? WALL_TALL;
  const n = noise3(seed);
  const open = grid2(map, CELL, (x, z) => openDistance(map, x, z));
  const height = grid2(map, CELL, (x, z) => rockHeight(map, tall, x, z));
  // The rock's own wander: where its foot sits against the floor, and how its top rolls.
  const wander = grid2(
    map,
    CELL,
    (x, z) => n(x * 0.9, 7.1, z * 0.9) * 0.6 + n(x * 2.3, 3.3, z * 2.3) * 0.4,
  );
  // Crowns: broad swells, and knobs where the rock has grown up into a hump.
  const crown = grid2(
    map,
    CELL,
    (x, z) =>
      n(x * 0.7, 11.7, z * 0.7) * 0.3 +
      n(x * 1.9, 5.5, z * 1.9) * 0.12 +
      Math.max(0, n(x * 1.4, 17.3, z * 1.4) - 0.25) * 0.7,
  );

  const field = (x: number, y: number, z: number): number => {
    const d = open.at(x, z);
    // Strata: faint ledges that run level along the rock, broken by the noise.
    const strata = Math.sin(y * 11 + n(x * 0.6, y * 0.6, z * 0.6) * 4) * 0.035;
    const lump = n(x * 1.6, y * 1.6, z * 1.6) * 0.09 + n(x * 3.4, y * 3.4, z * 3.4) * 0.035;
    // Where the rock meets the floor it may lean into the open tile; above, it may lean back.
    const lean = wander.at(x, z) * 0.13 + 0.03 - Math.min(y, 0.5) * 0.08;
    const face = Math.max(-MAX_INTRUSION, lean + strata + lump);
    const horizontal = face - d;
    // Low rock on the camera's side keeps most of its lowness: only tall rock gets big crowns.
    const h = height.at(x, z);
    const swell = THREE.MathUtils.clamp((h - 0.3) / (tall - 0.3), 0.35, 1);
    const top = y - (h + (crown.at(x, z) + lump * 0.6) * swell);
    return smax(horizontal, top, 0.32);
  };

  const net = surfaceNets(
    field,
    [-1.25, -0.2, -1.25],
    [map.width + 0.25, tall + 0.7, map.depth + 0.25],
    CELL,
  );

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(net.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(net.normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(net.indices, 1));
  geometry.setAttribute('cave', caveAttributes(net.positions, net.normals, n));
  geometry.computeBoundingSphere();

  const rockMaps = style.wall();
  const floorMaps = style.floor();
  const rockMaterial = caveRockMaterial(rockMaps, floorMaps, style);
  const rock = new THREE.Mesh(geometry, rockMaterial);
  rock.name = 'cave-rock';
  rock.castShadow = false;
  rock.receiveShadow = true;

  const floorMaterial = withMemory(
    new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      normalMap: floorMaps.normalMap,
      roughnessMap: floorMaps.ormMap,
      aoMap: floorMaps.ormMap,
      vertexColors: true,
      roughness: 1,
      normalScale: new THREE.Vector2(style.floorRelief ?? 1, style.floorRelief ?? 1),
    }),
    { ragged: true },
  );
  const floor = new THREE.Mesh(caveFloorGeometry(map), floorMaterial);
  floor.name = 'floor';
  floor.receiveShadow = true;

  const lid = caveLid(map, field, style, tall, floorMaps);
  const group = new THREE.Group();
  // The crown's lowest reach: its swells and lumps at their deepest.
  const lowestTop = (x: number, z: number) => {
    const h = height.at(x, z);
    const swell = THREE.MathUtils.clamp((h - 0.3) / (tall - 0.3), 0.35, 1);
    return h + (crown.at(x, z) - 0.14) * swell;
  };
  group.add(floor, rock, lid, shadowCasters(map, lowestTop));
  const topAt = (x: number, z: number) => {
    for (let y = tall + 0.6; y > 0; y -= 0.04) if (field(x, y, z) < 0) return y;
    return 0;
  };
  return { group, floor, walls: rock, floorMaterial, wallMaterial: rockMaterial, topAt };
}

/**
 * Per-vertex extras for the rock shader: wetness (x) that darkens and polishes the foot of the
 * rock, and where glowing lichen grows (y): a sparse teal speckle that lingers in memory and helps
 * the player read the passages in the dark.
 */
function caveAttributes(
  positions: Float32Array,
  normals: Float32Array,
  n: (x: number, y: number, z: number) => number,
): THREE.BufferAttribute {
  const count = positions.length / 3;
  const data = new Float32Array(count * 2);
  for (let v = 0; v < count; v += 1) {
    const x = positions[v * 3]!;
    const y = positions[v * 3 + 1]!;
    const z = positions[v * 3 + 2]!;
    const up = normals[v * 3 + 1]!;
    const seep = n(x * 0.8, 21.3, z * 0.8);
    const wet = THREE.MathUtils.clamp(1 - y / (0.55 + seep * 0.35), 0, 1);
    // Streaks where water runs down the faces.
    const streak = Math.max(0, n(x * 4.1, y * 0.4, z * 4.1) - 0.45) * 1.8 * (1 - Math.abs(up));
    data[v * 2] = Math.min(1, wet + streak);
    // Only where lichen grows: the shader scatters the specks themselves, far finer than vertices.
    const patch = n(x * 0.45, 40.1, z * 0.45);
    data[v * 2 + 1] = y > 0.12 ? THREE.MathUtils.smoothstep(patch, 0.15, 0.45) : 0;
  }
  return new THREE.BufferAttribute(data, 2);
}

/**
 * Rock seen from every side has no sensible UVs, so its texture is projected three ways from the
 * world and blended by the surface's facing (triplanar), normals included.
 */
function caveRockMaterial(
  maps: ReturnType<RoomStyle['wall']>,
  tops: ReturnType<RoomStyle['floor']>,
  style: RoomStyle,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
  });
  const uniforms = {
    uRockMap: { value: maps.map },
    uRockNormal: { value: maps.normalMap },
    uRockOrm: { value: maps.ormMap },
    uTopMap: { value: tops.map },
    uTopNormal: { value: tops.normalMap },
    uTopOrm: { value: tops.ormMap },
    uRockScale: { value: 0.42 },
    uRockRelief: { value: style.wallRelief ?? 1.3 },
    uLichen: { value: new THREE.Color(0x38c8a8) },
  };
  material.userData.caveUniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 cave;
        varying vec3 vTriPos; varying vec3 vTriNormal; varying vec2 vCave;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTriNormal = normalize(mat3(modelMatrix) * objectNormal);
        vCave = cave;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTriPos; varying vec3 vTriNormal; varying vec2 vCave;
        uniform sampler2D uRockMap; uniform sampler2D uRockNormal; uniform sampler2D uRockOrm;
        uniform sampler2D uTopMap; uniform sampler2D uTopNormal; uniform sampler2D uTopOrm;
        uniform float uRockScale; uniform float uRockRelief; uniform vec3 uLichen;
        vec3 triWeights() {
          vec3 w = pow(abs(normalize(vTriNormal)), vec3(4.0));
          return w / (w.x + w.y + w.z);
        }
        // Faces take the rock's strata; crowns take worn stone and grit, seen from above.
        vec4 triSample(sampler2D side, sampler2D top) {
          vec3 w = triWeights();
          vec3 p = vTriPos * uRockScale;
          return texture2D(side, p.zy) * w.x + texture2D(top, p.xz * 1.6) * w.y + texture2D(side, p.xy) * w.z;
        }
        float caveHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1) * 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float caveNoise(vec3 x) {
          vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(caveHash(i), caveHash(i + vec3(1, 0, 0)), f.x),
                mix(caveHash(i + vec3(0, 1, 0)), caveHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(caveHash(i + vec3(0, 0, 1)), caveHash(i + vec3(1, 0, 1)), f.x),
                mix(caveHash(i + vec3(0, 1, 1)), caveHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `{
          vec4 rock = triSample(uRockMap, uTopMap);
          // Wet rock is darker and a little more saturated.
          rock.rgb *= mix(1.0, 0.62, vCave.x);
          diffuseColor *= rock;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness * triSample(uRockOrm, uTopOrm).g;
        roughnessFactor = mix(roughnessFactor, 0.16, vCave.x * 0.85);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          // Whiteout-blended triplanar normal mapping, in world space, then into view space.
          vec3 w = triWeights();
          vec3 p = vTriPos * uRockScale;
          vec3 N = normalize(vTriNormal);
          vec3 tx = texture2D(uRockNormal, p.zy).xyz * 2.0 - 1.0;
          vec3 ty = texture2D(uTopNormal, p.xz * 1.6).xyz * 2.0 - 1.0;
          vec3 tz = texture2D(uRockNormal, p.xy).xyz * 2.0 - 1.0;
          tx.xy *= uRockRelief; ty.xy *= uRockRelief; tz.xy *= uRockRelief;
          tx = vec3(tx.xy + N.zy, abs(tx.z) * N.x);
          ty = vec3(ty.xy + N.xz, abs(ty.z) * N.y);
          tz = vec3(tz.xy + N.xy, abs(tz.z) * N.z);
          vec3 worldNormal = normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z);
          normal = normalize((viewMatrix * vec4(worldNormal, 0.0)).xyz);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // Lichen: fine specks, clumped, only where the patch mask lets it grow.
          float speck = smoothstep(0.86, 0.94, caveNoise(vTriPos * 70.0)) * smoothstep(0.5, 0.7, caveNoise(vTriPos * 4.3));
          totalEmissiveRadiance += uLichen * vCave.y * speck * 0.5;
        }`,
      );
  };
  material.customProgramCacheKey = () => 'cave-rock';
  withMemory(material, { ragged: true });
  withCutaway(material, 'wall');
  return material;
}

/**
 * Where the camera's cut opens tall rock, a lid at the cut height closes the stump: its outline is
 * the rock's own slice at that height (a mask sampled from the field), so the section follows the
 * stone's wandering edge instead of the tile grid.
 */
function caveLid(
  map: TileMap,
  field: (x: number, y: number, z: number) => number,
  style: RoomStyle,
  tall: number,
  maps: ReturnType<RoomStyle['wall']>,
): THREE.Mesh {
  // Twice the field's resolution, so the outline is a curve rather than a polygon.
  const texel = CELL / 2;
  const width = (map.width + 2) / texel;
  const depth = (map.depth + 2) / texel;
  const mask = new Uint8Array(width * depth);
  for (let k = 0; k < depth; k += 1)
    for (let i = 0; i < width; i += 1) {
      const x = -1 + (i + 0.5) * texel;
      const z = -1 + (k + 0.5) * texel;
      // Only near rock that the cut can reach; everywhere else the lid is never drawn.
      if (map.at(Math.round(x), Math.round(z)) !== 'w') continue;
      mask[k * width + i] = field(x, WALL_CUT, z) < 0 ? 255 : 0;
    }
  const texture = new THREE.DataTexture(mask, width, depth, THREE.RedFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const section = style.section ?? { cap: 0x6a6660, stub: 0x7a766e, glow: 0x0c1012 };
  const material = new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    color: section.stub,
    emissive: section.glow,
    roughness: 1,
  });
  const uniforms = {
    uLidMask: { value: texture },
    uLidSize: { value: new THREE.Vector2(map.width + 2, map.depth + 2) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLidXZ;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvLidXZ = (modelMatrix * vec4(transformed, 1.0)).xz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vLidXZ; uniform sampler2D uLidMask; uniform vec2 uLidSize;',
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (texture2D(uLidMask, (vLidXZ + 1.0) / uLidSize).r < 0.5) discard;`,
      );
  };
  material.customProgramCacheKey = () => 'cave-lid';
  withMemory(material, { ragged: true });
  withCutaway(material, 'stub');

  // One quad per tile that stands taller than the cut, and its neighbours, where a slice can be.
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let z = 0; z < map.depth; z += 1)
    for (let x = 0; x < map.width; x += 1) {
      if (map.at(x, z) !== 'w' || wallHeight(map, x, z, tall) <= WALL_CUT) continue;
      const start = positions.length / 3;
      for (const [dx, dz] of [
        [-0.75, -0.75],
        [0.75, -0.75],
        [-0.75, 0.75],
        [0.75, 0.75],
      ] as const) {
        positions.push(x + dx, WALL_CUT, z + dz);
        uvs.push((x + dx) / 2, (z + dz) / 2);
      }
      indices.push(start, start + 2, start + 1, start + 2, start + 3, start + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const lid = new THREE.Mesh(geometry, material);
  lid.name = 'cave-lid';
  lid.castShadow = false;
  // Overlapping quads would draw the lid twice where tiles meet; nudge them apart in depth.
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  return lid;
}

/** The floor runs on under the rock, so wherever the rock's foot pulls back there is ground. */
function caveFloorGeometry(map: TileMap): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colours: number[] = [];
  const indices: number[] = [];
  const steps = 4;
  for (let z = 0; z < map.depth; z += 1) {
    for (let x = 0; x < map.width; x += 1) {
      if (map.at(x, z) === ' ') continue;
      const start = positions.length / 3;
      for (let j = 0; j <= steps; j += 1) {
        for (let i = 0; i <= steps; i += 1) {
          const wx = x - 0.5 + i / steps;
          const wz = z - 0.5 + j / steps;
          positions.push(wx, 0, wz);
          uvs.push(wx / 4, -wz / 4);
          const shade = map.isOpen(x, z) ? 1 : 0.5;
          colours.push(shade, shade, shade);
        }
      }
      for (let j = 0; j < steps; j += 1) {
        for (let i = 0; i < steps; i += 1) {
          const a = start + j * (steps + 1) + i;
          const c = a + steps + 1;
          indices.push(a, c, a + 1, c, c + 1, a + 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Invisible blocks that cast the rock's shadows. Each stands inside its own rock, a little below
 * the lowest point of the crown above it: a block poking through the rock's skin would shade it in
 * stripes. Light may spill over low rock into the next passage, as it would in a cave.
 */
function shadowCasters(map: TileMap, lowestTop: (x: number, z: number) => number): THREE.Object3D {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  let count = 0;
  for (const row of map.rows) for (const c of row) if (c === 'w') count += 1;
  const blocks = new THREE.InstancedMesh(geometry, material, count);
  blocks.castShadow = true;
  const matrix = new THREE.Matrix4();
  let i = 0;
  for (let z = 0; z < map.depth; z += 1) {
    for (let x = 0; x < map.width; x += 1) {
      if (map.at(x, z) !== 'w') continue;
      let top = Infinity;
      for (const [dx, dz] of [
        [0, 0],
        [-0.3, -0.3],
        [0.3, -0.3],
        [-0.3, 0.3],
        [0.3, 0.3],
      ] as const)
        top = Math.min(top, lowestTop(x + dx, z + dz));
      const h = Math.max(0.2, top - 0.12);
      matrix.compose(
        new THREE.Vector3(x, h / 2, z),
        new THREE.Quaternion(),
        new THREE.Vector3(0.56, h, 0.56),
      );
      blocks.setMatrixAt(i, matrix);
      i += 1;
    }
  }
  blocks.count = i;
  return blocks;
}
