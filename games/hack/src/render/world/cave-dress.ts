import * as THREE from 'three';
import type { Dice } from '../../engine/dice';
import { HEIGHT, WIDTH, type Floor } from '../../engine/types';
import type { Glow } from './dress';
import { crystalGrowth, fungusCrowd, wetStalagmites } from './hollow-props';
import { withMemory } from './memory';
import { wallHeight, WALL_CUT, type TileMap } from './room';

/**
 * The Deep hollows dressed from the rock itself rather than from rooms (most of these floors are
 * mazes, which have none): wet stalagmites at the foot of the rock and on its crowns, crystals and
 * fungus that are the cave's own lights, spaced so a passage never goes long without one, and an
 * underground stream that crosses the floor, vanishing under the rock and coming out again.
 */
export interface CaveDressing {
  group: THREE.Group;
  glows: Glow[];
  ticks: ((time: number) => void)[];
}

const STEPS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

const CRYSTAL_COLOURS = [0x6ac8ff, 0xa88aff, 0x6affd0, 0x8ad8ff];
const FUNGUS_COLOURS = [0x4ae8c0, 0x5ab8ff, 0x9ae860];

export function dressCave(
  floor: Floor,
  map: TileMap,
  topAt: (x: number, z: number) => number,
  dice: Dice,
  keepClear: (x: number, y: number) => boolean,
): CaveDressing {
  const group = new THREE.Group();
  const glows: Glow[] = [];
  const ticks: CaveDressing['ticks'] = [];
  const unit = () => dice.rn2(1000) / 1000;

  // Open tiles with rock beside them, in a fixed shuffled order, each with the way to its rock.
  const edges: { x: number; y: number; dx: number; dy: number }[] = [];
  for (let y = 0; y < HEIGHT; y += 1)
    for (let x = 0; x < WIDTH; x += 1) {
      const tile = map.at(x, y);
      if (!map.isOpen(x, y) || keepClear(x, y) || (tile !== '.' && tile !== '#')) continue;
      const rockSides = STEPS.filter(([dx, dy]) => map.at(x + dx, y + dy) === 'w');
      if (rockSides.length === 0) continue;
      const [dx, dy] = rockSides[dice.rn2(rockSides.length)]!;
      edges.push({ x, y, dx, dy });
    }
  for (let i = edges.length - 1; i > 0; i -= 1) {
    const j = dice.rn2(i + 1);
    [edges[i], edges[j]] = [edges[j]!, edges[i]!];
  }

  // Lights first, spaced out: one every few steps of passage, crystals and fungus by turns.
  const lights: THREE.Vector2[] = [];
  for (const e of edges) {
    if (lights.some((p) => Math.hypot(p.x - e.x, p.y - e.y) < 4.6)) continue;
    if (dice.rn2(3) !== 0) continue;
    const crystal = dice.rn2(5) < 3;
    const colour = crystal
      ? CRYSTAL_COLOURS[dice.rn2(CRYSTAL_COLOURS.length)]!
      : FUNGUS_COLOURS[dice.rn2(FUNGUS_COLOURS.length)]!;
    const made = crystal ? crystalGrowth(dice, colour) : fungusCrowd(dice, colour);
    const at = new THREE.Vector3(e.x + e.dx * 0.38, 0, e.y + e.dy * 0.38);
    made.group.position.copy(at);
    // Crystals lean out of the rock into the passage; fungus sits square on the floor.
    if (crystal) made.group.rotation.set(-e.dy * 0.55, 0, e.dx * 0.55);
    else made.group.rotation.y = unit() * Math.PI * 2;
    group.add(made.group);
    glows.push({
      at: new THREE.Vector3(at.x - e.dx * 0.15, 0.5, at.z - e.dy * 0.15),
      colour,
      intensity: crystal ? 2.8 : 2.0,
      reach: crystal ? 4.6 : 3.6,
      material: made.glow,
      object: made.group,
    });
    lights.push(new THREE.Vector2(e.x, e.y));
  }

  // Wet stalagmites at the foot of the rock, kept low so they never hide anyone.
  for (const e of edges) {
    if (lights.some((p) => p.x === e.x && p.y === e.y) || dice.rn2(4) !== 0) continue;
    const cluster = wetStalagmites(dice, 0.22 + unit() * 0.38);
    const side = (unit() - 0.5) * 0.5;
    cluster.position.set(e.x + e.dx * 0.36 + e.dy * side, 0, e.y + e.dy * 0.36 + e.dx * side);
    group.add(cluster);
  }

  // On the rock's crowns, taller dripstone and the odd patch of fungus: they break its skyline.
  for (let y = 0; y < HEIGHT; y += 1)
    for (let x = 0; x < WIDTH; x += 1) {
      if (map.at(x, y) !== 'w' || keepClear(x, y)) continue;
      const tall = wallHeight(map, x, y) > WALL_CUT;
      const roll = dice.rn2(tall ? 6 : 12);
      if (roll > 1) continue;
      const px = x + (unit() - 0.5) * 0.5;
      const pz = y + (unit() - 0.5) * 0.5;
      const top = topAt(px, pz);
      if (top < 0.3) continue;
      if (roll === 0) {
        const cluster = wetStalagmites(dice, tall ? 0.35 + unit() * 0.5 : 0.18 + unit() * 0.2);
        cluster.position.set(px, top - 0.04, pz);
        group.add(cluster);
      } else if (tall && dice.rn2(2) === 0) {
        const made = fungusCrowd(dice, FUNGUS_COLOURS[dice.rn2(FUNGUS_COLOURS.length)]!);
        made.group.position.set(px, top - 0.03, pz);
        made.group.scale.setScalar(0.8);
        group.add(made.group);
        glows.push({
          at: new THREE.Vector3(px, top + 0.3, pz),
          colour: 0x4ae8c0,
          intensity: 1.2,
          reach: 3,
          material: made.glow,
          object: made.group,
        });
      }
    }

  const stream = undergroundStream(floor, map, dice, keepClear);
  if (stream) {
    group.add(stream.group);
    ticks.push(stream.tick);
  }
  return { group, glows, ticks };
}

/**
 * A stream that crosses the floor west to east in a slow meander. It is drawn whole, and the rock
 * covers it wherever it runs underground, so it only shows where it crosses a passage. The path is
 * chosen from a few candidates: the one that crosses the most open ground without running over
 * stairs, doors or the sanctum.
 */
function undergroundStream(
  floor: Floor,
  map: TileMap,
  dice: Dice,
  keepClear: (x: number, y: number) => boolean,
): { group: THREE.Group; tick: (time: number) => void } | null {
  let best: { path: (x: number) => number; score: number } | null = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const centre = 4 + dice.rn2(HEIGHT - 8);
    const a1 = 1.2 + dice.rn2(4) * 0.5;
    const a2 = 0.4 + dice.rn2(4) * 0.2;
    const f1 = 0.09 + dice.rn2(5) * 0.02;
    const f2 = 0.27 + dice.rn2(5) * 0.03;
    const p1 = dice.rn2(628) / 100;
    const p2 = dice.rn2(628) / 100;
    const path = (x: number) => centre + a1 * Math.sin(x * f1 + p1) + a2 * Math.sin(x * f2 + p2);
    let score = 0;
    let crossed = -1;
    let ok = true;
    for (let x = 1; x < WIDTH - 1 && ok; x += 0.25) {
      const tx = Math.round(x);
      const ty = Math.round(path(x));
      if (ty < 1 || ty >= HEIGHT - 1) continue;
      const t = floor.tiles[ty * WIDTH + tx];
      if (t === 'stairsDown' || t === 'stairsUp' || t === 'door' || t === 'doorway' || t === 'pool')
        ok = false;
      if (map.isOpen(tx, ty) && keepClear(tx, ty) && t !== 'floor' && t !== 'corridor') ok = false;
      if (map.isOpen(tx, ty) && ty * WIDTH + tx !== crossed) {
        crossed = ty * WIDTH + tx;
        score += 1;
      }
    }
    if (ok && score >= 8 && (!best || score > best.score)) best = { path, score };
  }
  if (!best) return null;

  const water = ribbon(best.path, 0.3, (x) => 0.04 * Math.sin(x * 0.7));
  const bank = ribbon(best.path, 0.52, (x) => 0.06 * Math.sin(x * 0.5 + 1));
  const uniforms = { uTime: { value: 0 } };
  const waterMaterial = streamMaterial(0x1a3438, 0.16, 0.92, uniforms, true);
  const bankMaterial = streamMaterial(0x0e1012, 0.22, 0.6, uniforms, false);
  const group = new THREE.Group();
  const bankMesh = new THREE.Mesh(bank, bankMaterial);
  bankMesh.position.y = 0.006;
  bankMesh.renderOrder = 1;
  const waterMesh = new THREE.Mesh(water, waterMaterial);
  waterMesh.position.y = 0.014;
  waterMesh.renderOrder = 2;
  waterMesh.receiveShadow = true;
  group.add(bankMesh, waterMesh);
  group.name = 'stream';
  group.userData.dynamic = true;
  return { group, tick: (time) => (uniforms.uTime.value = time) };
}

/** A flat band along the path, `half` wide each side; `stream.x` runs along it, `.y` across. */
function ribbon(
  path: (x: number) => number,
  half: number,
  wobble: (x: number) => number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const stream: number[] = [];
  const indices: number[] = [];
  let along = 0;
  let previous: THREE.Vector2 | null = null;
  for (let x = 0.5; x <= WIDTH - 1.5; x += 0.2) {
    const centre = new THREE.Vector2(x, path(x));
    const ahead = new THREE.Vector2(x + 0.05, path(x + 0.05)).sub(centre).normalize();
    const across = new THREE.Vector2(-ahead.y, ahead.x);
    if (previous) along += centre.distanceTo(previous);
    previous = centre;
    const w = half + wobble(x);
    for (const side of [-1, 1]) {
      positions.push(centre.x + across.x * w * side, 0, centre.y + across.y * w * side);
      stream.push(along, side);
    }
    const n = positions.length / 3;
    if (n >= 4) indices.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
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
  geometry.setAttribute('stream', new THREE.Float32BufferAttribute(stream, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Running water: dark and glossy, its ripples sliding downstream so the lantern's highlight
 * shivers on it; its edges fade into the wet bank, and the bank into the floor.
 */
function streamMaterial(
  colour: number,
  roughness: number,
  opacity: number,
  uniforms: { uTime: { value: number } },
  ripples: boolean,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: colour,
    roughness,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 stream; varying vec2 vStream;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStream = stream;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStream; uniform float uTime;')
      .replace(
        '#include <normal_fragment_maps>',
        ripples
          ? `{
              // Ripples as a sum of waves moving downstream; the slope tilts the normal.
              float s = vStream.x * 5.0 - uTime * 2.2;
              float c = vStream.y * 3.0;
              vec2 slope = vec2(
                cos(s * 1.7 + sin(c * 2.0 + uTime) * 0.8) * 0.07 + cos(s * 3.9 - c * 1.3) * 0.035,
                sin(c * 2.6 + s * 0.6) * 0.05 + sin(s * 2.3 + c * 3.1 - uTime * 1.3) * 0.03);
              normal = normalize((viewMatrix * vec4(-slope.x, 1.0, -slope.y, 0.0)).xyz);
            }`
          : '',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.25, 0.85, 0.75) * streamGlow;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float edge = abs(vStream.y);
        float streamGlow = 0.0;
        diffuseColor.a *= smoothstep(1.0, 0.55, edge) * ${opacity.toFixed(2)};
        ${
          ripples
            ? `// Streaks of current sliding downstream, deeper water dark in the middle, and the
              // stream's own light: specks of something alive, carried along and glowing.
              float current = smoothstep(0.55, 1.0, sin(vStream.x * 3.1 - uTime * 1.6 + sin(vStream.y * 4.0 + vStream.x) * 1.2));
              diffuseColor.rgb *= mix(0.55, 1.0, edge);
              diffuseColor.rgb += vec3(0.1, 0.16, 0.16) * current * (1.0 - edge * 0.6);
              vec2 drift = vec2(vStream.x * 9.0 - uTime * 2.4, vStream.y * 5.0);
              float mote = smoothstep(0.82, 0.97, sin(drift.x * 1.3 + sin(drift.y * 2.1) * 2.0) * sin(drift.x * 0.71 + drift.y * 1.7 + 1.3));
              streamGlow = (0.05 + current * 0.18 + mote * 0.9) * (1.0 - smoothstep(0.45, 0.9, edge));`
            : ''
        }`,
      );
  };
  material.customProgramCacheKey = () => `stream-${ripples ? 'water' : 'bank'}`;
  return withMemory(material, { ragged: true });
}
