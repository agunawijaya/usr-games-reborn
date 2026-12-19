import { Vector3 } from 'three';
import { createRng, type Rng } from '@usr-games/kit';
import type { Boundary } from '../world/boundaries';
import type { EmberLayout } from '../rings/ember-wood';
import type { CinderLayout } from '../rings/cinder-barrens';
import type { FrostwallLayout } from '../rings/frostwall';
import type { HeartlandLayout } from '../rings/heartland';
import type { SaltreachLayout } from '../rings/saltreach';
import type { StonefoldLayout } from '../rings/stonefold';
import type { LandmarkKind, RingId, SceneContents } from '../engine/types';

/** A cell is drawn as a square this many metres across; the hero walks inside it. */
export const SCENE_SPAN = 48;
const HALF = SCENE_SPAN / 2;

export interface ScenePoint {
  x: number;
  z: number;
}

/** A scene in metres: what the engine put in the cell, and where the hero walks in from. */
export interface SceneSpec {
  seed: string;
  ring: RingId;
  landmarks: (ScenePoint & { kind: LandmarkKind })[];
  creatures: (ScenePoint & { id: string; monster: number })[];
  arrival: ScenePoint;
  exits: SceneContents['exits'];
}

/** Cell-local u (west → east) and v (south → north) to scene metres; north is −z. */
export function toScene(u: number, v: number): ScenePoint {
  return { x: (u - 0.5) * SCENE_SPAN, z: (0.5 - v) * SCENE_SPAN };
}

export function toCell(point: ScenePoint): { u: number; v: number } {
  return { u: point.x / SCENE_SPAN + 0.5, v: 0.5 - point.z / SCENE_SPAN };
}

export function sceneSpec(contents: SceneContents, arrival: { u: number; v: number }): SceneSpec {
  return {
    seed: contents.seed,
    ring: contents.ring,
    landmarks: contents.landmarks.map((l) => ({ kind: l.kind, ...toScene(l.u, l.v) })),
    creatures: contents.creatures.map((c) => ({
      id: c.id,
      monster: c.monster,
      ...toScene(c.u, c.v),
    })),
    arrival: toScene(arrival.u, arrival.v),
    exits: contents.exits,
  };
}

/** How much clear ground each landmark needs round it. */
const LANDMARK_ROOM: Record<LandmarkKind, number> = {
  'throne-hill': 12,
  'trading-post': 7.5,
  waymarker: 2.2,
  'hermit-hut': 7,
  'boundary-stones': 6,
  cart: 6,
};

function clearingsOf(spec: SceneSpec): { x: number; z: number; r: number }[] {
  return [
    ...spec.landmarks.map((l) => ({ x: l.x, z: l.z, r: LANDMARK_ROOM[l.kind] })),
    ...spec.creatures.map((c) => ({ x: c.x, z: c.z, r: 3.2 })),
    { ...spec.arrival, r: 4.5 },
  ];
}

function isClear(
  x: number,
  z: number,
  room: number,
  clearings: { x: number; z: number; r: number }[],
): boolean {
  return clearings.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + room);
}

/**
 * A path from the south of the scene to the north that bends towards the landmark, as paths do:
 * people walk to the post, the cart or the stone, not past them.
 */
function pathThrough(spec: SceneSpec, rng: Rng, wander: number): Vector3[] {
  const goal = spec.landmarks.find((l) => l.kind !== 'waymarker') ?? spec.landmarks[0];
  const points: Vector3[] = [];
  let x = rng.float(-6, 6);
  for (const z of [34, 22, 10, -2, -14, -26, -40, -52]) {
    x += rng.float(-wander, wander);
    let px = x;
    if (goal && Math.abs(z - goal.z) < 9) {
      // Pass just in front of the landmark, on the side facing the viewer.
      px = goal.x + (goal.x > 0 ? -3 : 3);
    }
    points.push(new Vector3(Math.max(-HALF - 8, Math.min(HALF + 8, px)), 0, z));
  }
  return points;
}

/** Spread `count` things over an area, clear of the clearings, the path and each other. */
function scatter(
  rng: Rng,
  count: number,
  area: { minX: number; maxX: number; minZ: number; maxZ: number },
  room: number,
  spacing: number,
  avoid: (x: number, z: number) => boolean,
): [number, number][] {
  const placed: [number, number][] = [];
  for (let attempt = 0; attempt < count * 40 && placed.length < count; attempt++) {
    const x = rng.float(area.minX, area.maxX);
    const z = rng.float(area.minZ, area.maxZ);
    if (avoid(x, z)) continue;
    if (placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < spacing)) continue;
    placed.push([x, z]);
  }
  return placed;
}

function distanceToPolyline(points: Vector3[], x: number, z: number): number {
  let best = Infinity;
  for (let k = 0; k < points.length - 1; k++) {
    const a = points[k]!;
    const b = points[k + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return best;
}

/** Where the footpath crosses a given z, for leaving a gap in a wall or hedge there. */
function footpathXAt(footpath: Vector3[], z: number): number {
  for (let k = 0; k < footpath.length - 1; k++) {
    const a = footpath[k]!;
    const b = footpath[k + 1]!;
    if ((a.z - z) * (b.z - z) <= 0) return a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z || 1);
  }
  return footpath[footpath.length - 1]!.x;
}

/**
 * The meadow's edges, just beyond where the hero can walk: west, east and along the northern
 * ridge, each a dry-stone wall, a hedge or open grass by the seed. The ridge line has a gap where
 * the footpath goes over.
 */
function fieldBoundaries(rng: Rng, footpath: Vector3[]): Boundary[] {
  const kind = (): Boundary['kind'] | null => {
    const roll = rng.next();
    return roll < 0.45 ? 'wall' : roll < 0.8 ? 'hedge' : null;
  };
  const bounds: Boundary[] = [];
  for (const side of [-1, 1]) {
    const chosen = kind();
    if (!chosen) continue;
    const x = side * rng.float(29.5, 31.5);
    const points: [number, number][] = [16, 6, -4, -14, -24, -34, -43].map((z) => [
      x + rng.float(-1.2, 1.2),
      z,
    ]);
    bounds.push({ kind: chosen, points, gaps: [] });
  }
  // Along the north only a wall or nothing: a hedge there would hide the farmed country beyond.
  const ridge = rng.chance(0.55) ? 'wall' : null;
  if (ridge) {
    const z = rng.float(-47, -45);
    const points: [number, number][] = [-36, -24, -12, 0, 12, 24, 36].map((x) => [
      x,
      z + rng.float(-1.2, 1.2),
    ]);
    const crossing = footpathXAt(footpath, z) + 36;
    bounds.push({ kind: ridge, points, gaps: [[crossing - 2.2, crossing + 2.2]] });
  }
  return bounds;
}

/** A Heartland meadow for one cell: sometimes a stream, always a path, oaks and stones. */
export function heartlandLayout(spec: SceneSpec): HeartlandLayout {
  const rng = createRng(`${spec.seed}:layout`);
  const clearings = clearingsOf(spec);
  const footpath = pathThrough(spec, rng, 4);
  let stream: Vector3[] | null = null;
  if (rng.chance(0.45)) {
    const z0 = rng.float(-15, 6);
    const amplitude = rng.float(2, 5);
    const phase = rng.float(0, Math.PI * 2);
    const candidate = [-70, -48, -28, -10, 8, 26, 46, 70].map(
      (x) => new Vector3(x, 0, z0 + Math.sin(x * 0.07 + phase) * amplitude + rng.float(-1.5, 1.5)),
    );
    // Water never runs through a landmark or where a creature waits.
    if (clearings.every((c) => distanceToPolyline(candidate, c.x, c.z) > c.r + 1))
      stream = candidate;
  }
  const avoid = (room: number) => (x: number, z: number) =>
    !isClear(x, z, room, clearings) ||
    distanceToPolyline(footpath, x, z) < room + 2 ||
    (stream !== null && distanceToPolyline(stream, x, z) < room + 2.5);
  const oaks = scatter(
    rng,
    rng.int(5, 9),
    { minX: -36, maxX: 36, minZ: -36, maxZ: 12 },
    3.5,
    8,
    avoid(3.5),
  ).map(([x, z]) => [x, z, rng.float(0.75, 1.2)] as [number, number, number]);
  const boulders = scatter(
    rng,
    rng.int(3, 6),
    { minX: -22, maxX: 22, minZ: -24, maxZ: 16 },
    1,
    4,
    avoid(1),
  ).map(([x, z]) => [x, z, rng.float(0.35, 0.85)] as [number, number, number]);
  const stone = spec.landmarks.find((l) => l.kind === 'waymarker');
  return {
    seed: spec.seed,
    stream,
    footpath,
    oaks,
    boulders,
    waymarker: stone ? { x: stone.x, z: stone.z, turn: rng.float(-0.6, 0.6) } : null,
    // Mostly a low rise, so the farmed country shows beyond; now and then a full skyline ridge.
    ridge: rng.chance(0.3),
    rival: false,
    clearings,
    bounds: fieldBoundaries(rng, footpath),
  };
}

/** An Ember Wood stand for one cell: a trail, tall trunks, stones, a log, light and embers. */
export function emberLayout(spec: SceneSpec): EmberLayout {
  const rng = createRng(`${spec.seed}:layout`);
  const clearings = clearingsOf(spec);
  const trail = pathThrough(spec, rng, 3.5);
  const avoid = (room: number) => (x: number, z: number) =>
    !isClear(x, z, room, clearings) || distanceToPolyline(trail, x, z) < room + 1.6;
  const trees = scatter(
    rng,
    rng.int(2, 4),
    { minX: -12, maxX: 12, minZ: -22, maxZ: 10 },
    1.5,
    7,
    avoid(1.5),
  );
  const boulders = scatter(
    rng,
    rng.int(3, 6),
    { minX: -20, maxX: 20, minZ: -22, maxZ: 16 },
    1,
    4,
    avoid(1),
  ).map(([x, z]) => [x, z, rng.float(0.4, 0.9)] as [number, number, number]);
  const logAt = scatter(
    rng,
    rng.chance(0.6) ? 1 : 0,
    { minX: -16, maxX: 16, minZ: -18, maxZ: 12 },
    3,
    1,
    avoid(3),
  )[0];
  const angle = rng.float(0, Math.PI);
  const log = logAt
    ? {
        from: [logAt[0] - Math.cos(angle) * 2.4, logAt[1] - Math.sin(angle) * 2.4] as [
          number,
          number,
        ],
        to: [logAt[0] + Math.cos(angle) * 2.4, logAt[1] + Math.sin(angle) * 2.4] as [
          number,
          number,
        ],
      }
    : null;
  const shafts = scatter(rng, 5, { minX: -12, maxX: 12, minZ: -20, maxZ: 8 }, 0, 4, () => false);
  const emberLights = scatter(
    rng,
    4,
    { minX: -14, maxX: 14, minZ: -18, maxZ: 12 },
    0,
    6,
    () => false,
  );
  return {
    seed: spec.seed,
    trail,
    scatter: rng.int(68, 82),
    clearings: clearings.map((c) => ({ ...c, r: c.r + 1.5 })),
    trees,
    boulders,
    log,
    shafts,
    emberLights,
  };
}

/**
 * A stretch of the Stonefold: the path along the low ground, tors on the knolls beyond it, a
 * cairn by the way, boulders strewn about, a hawthorn or two, sheep grazing in a loose group,
 * and walls climbing the fells at the edges.
 */
export function stonefoldLayout(spec: SceneSpec): StonefoldLayout {
  const rng = createRng(`${spec.seed}:layout`);
  const clearings = clearingsOf(spec);
  const footpath = pathThrough(spec, rng, 5);
  const avoid = (room: number) => (x: number, z: number) =>
    !isClear(x, z, room, clearings) || distanceToPolyline(footpath, x, z) < room + 1.5;
  const tors = scatter(rng, rng.int(1, 3), { minX: -22, maxX: 22, minZ: -24, maxZ: -6 }, 4, 12, avoid(4)).map(
    ([x, z]) => [x, z, rng.float(0.8, 1.4)] as [number, number, number],
  );
  const cairnAt = rng.chance(0.75) ? scatter(rng, 1, { minX: -9, maxX: 9, minZ: -14, maxZ: -2 }, 1.5, 1, (x, z) => !isClear(x, z, 1.5, clearings) || distanceToPolyline(footpath, x, z) > 5)[0] : undefined;
  const boulders = scatter(rng, rng.int(10, 18), { minX: -24, maxX: 24, minZ: -26, maxZ: 12 }, 1, 2.5, avoid(1)).map(
    ([x, z]) => [x, z, rng.float(0.3, 0.9)] as [number, number, number],
  );
  const thorns = scatter(rng, rng.int(0, 3), { minX: -24, maxX: 24, minZ: -30, maxZ: 6 }, 3, 10, avoid(3));
  const flockAt = scatter(rng, 1, { minX: -14, maxX: 14, minZ: -14, maxZ: 2 }, 5, 1, avoid(5))[0];
  const sheep: [number, number][] = flockAt
    ? Array.from({ length: rng.int(3, 6) }, () => [flockAt[0] + rng.float(-4, 4), flockAt[1] + rng.float(-3, 3)] as [number, number])
    : [];
  const walls = fieldBoundaries(rng, footpath).filter((bound) => bound.kind === 'wall');
  return {
    seed: spec.seed,
    footpath,
    tors,
    cairn: cairnAt ? { x: cairnAt[0], z: cairnAt[1] } : null,
    boulders,
    thorns,
    sheep,
    walls,
    clearings,
  };
}

/**
 * A reach of the Saltreach: one or two creeks winding to the sea, tide pools in the mud, a line
 * of old posts running out from the strand, sometimes a beached boat, driftwood and weedy rocks.
 * Water never runs through a landmark or where a creature waits.
 */
export function saltreachLayout(spec: SceneSpec): SaltreachLayout {
  const rng = createRng(`${spec.seed}:layout`);
  const clearings = clearingsOf(spec);
  const footpath = pathThrough(spec, rng, 4);
  const creeks: Vector3[][] = [];
  for (let attempt = 0; attempt < 12 && creeks.length < rng.int(1, 2); attempt++) {
    const x0 = rng.float(-24, 24);
    const candidate = [30, 14, -2, -18, -34, -52].map((z, k) => new Vector3(x0 + Math.sin(k * 1.3 + attempt) * rng.float(4, 9), 0, z));
    if (clearings.every((c) => distanceToPolyline(candidate, c.x, c.z) > c.r + 2)) creeks.push(candidate);
  }
  const wet = (room: number) => (x: number, z: number) =>
    !isClear(x, z, room, clearings) ||
    distanceToPolyline(footpath, x, z) < room + 1.5 ||
    creeks.some((creek) => distanceToPolyline(creek, x, z) < room + 2.5);
  const pools = scatter(rng, rng.int(2, 5), { minX: -22, maxX: 22, minZ: -30, maxZ: 10 }, 2.5, 6, wet(2.5)).map(
    ([x, z]) => [x, z, rng.float(1.2, 2.4)] as [number, number, number],
  );
  const postX = rng.float(-18, 18);
  const posts: [number, number][] = Array.from({ length: rng.int(6, 10) }, (_, k) => [postX + k * 0.35 + rng.float(-0.2, 0.2), -34 - k * 2.2]);
  const boatAt = rng.chance(0.6) ? scatter(rng, 1, { minX: -20, maxX: 20, minZ: -38, maxZ: -33 }, 2.5, 1, wet(2))[0] : undefined;
  const driftwood = scatter(rng, rng.int(2, 5), { minX: -26, maxX: 26, minZ: -39, maxZ: -31 }, 1.5, 3, wet(1)).map(
    ([x, z]) => [x, z, rng.float(0, Math.PI)] as [number, number, number],
  );
  const rocks = scatter(rng, rng.int(3, 7), { minX: -26, maxX: 26, minZ: -42, maxZ: -20 }, 1, 3, wet(1)).map(
    ([x, z]) => [x, z, rng.float(0.4, 1.0)] as [number, number, number],
  );
  return {
    seed: spec.seed,
    creeks,
    pools,
    posts,
    boat: boatAt ? { x: boatAt[0], z: boatAt[1], turn: rng.float(0, Math.PI) } : null,
    driftwood,
    rocks,
    footpath,
    clearings,
  };
}

/**
 * A stretch of the Frostwall pass: the path between rising snowfields, spruces in clusters on
 * the lower slopes, rock outcrops, sometimes a frozen tarn, and poles marking the way.
 */
export function frostwallLayout(spec: SceneSpec): FrostwallLayout {
  const rng = createRng(`${spec.seed}:layout`);
  const clearings = clearingsOf(spec);
  const footpath = pathThrough(spec, rng, 3);
  // A frozen stream winds across the pass in about half the scenes, never through a landmark.
  let stream: Vector3[] | null = null;
  if (rng.chance(0.55)) {
    const z0 = rng.float(-20, 2);
    const phase = rng.float(0, Math.PI * 2);
    const candidate = [-70, -45, -24, -8, 8, 24, 45, 70].map(
      (x) => new Vector3(x, 0, z0 + Math.sin(x * 0.06 + phase) * 6 + rng.float(-2, 2)),
    );
    if (clearings.every((c) => distanceToPolyline(candidate, c.x, c.z) > c.r + 1.5)) stream = candidate;
  }
  const avoid = (room: number) => (x: number, z: number) =>
    !isClear(x, z, room, clearings) ||
    distanceToPolyline(footpath, x, z) < room + 1.5 ||
    (stream !== null && distanceToPolyline(stream, x, z) < room + 2);
  const tarnAt = rng.chance(0.5) ? scatter(rng, 1, { minX: -20, maxX: 20, minZ: -26, maxZ: -6 }, 6, 1, avoid(6))[0] : undefined;
  const tarn = tarnAt ? { x: tarnAt[0], z: tarnAt[1], r: rng.float(4, 6.5) } : null;
  const withTarn = (room: number) => (x: number, z: number) => avoid(room)(x, z) || (tarn !== null && Math.hypot(x - tarn.x, z - tarn.z) < tarn.r + room + 1);
  // Spruces grow in clusters, as they do where the wind lets them.
  const clusters = scatter(rng, rng.int(4, 7), { minX: -30, maxX: 30, minZ: -34, maxZ: 8 }, 3, 11, withTarn(3));
  const pines: [number, number, number][] = [];
  for (const [cx, cz] of clusters) {
    for (let k = 0; k < rng.int(4, 9); k++) {
      const x = cx + rng.float(-5, 5);
      const z = cz + rng.float(-5, 5);
      if (!withTarn(1.5)(x, z)) pines.push([x, z, rng.float(0.7, 1.2)]);
    }
  }
  const rocks = scatter(rng, rng.int(9, 15), { minX: -26, maxX: 26, minZ: -32, maxZ: 12 }, 1, 3, withTarn(1)).map(
    ([x, z]) => [x, z, rng.float(0.4, 1.2)] as [number, number, number],
  );
  const poles: [number, number][] = [];
  for (let k = 0; k < footpath.length - 1; k += 1) {
    const a = footpath[k]!;
    if (a.z < 16 && a.z > -40) poles.push([a.x + 1.6, a.z]);
  }
  return { seed: spec.seed, footpath, pines, rocks, tarn, poles, clearings, stream };
}

/**
 * A stretch of the Cinder Barrens: the path picked across old lava, clusters of basalt columns,
 * one to three vents breathing sparks, burnt trees standing silver, scattered cinder boulders.
 */
export function cinderLayout(spec: SceneSpec): CinderLayout {
  const rng = createRng(`${spec.seed}:layout`);
  const clearings = clearingsOf(spec);
  const footpath = pathThrough(spec, rng, 4);
  const avoid = (room: number) => (x: number, z: number) =>
    !isClear(x, z, room, clearings) || distanceToPolyline(footpath, x, z) < room + 1.5;
  const columns = scatter(rng, rng.int(4, 6), { minX: -26, maxX: 26, minZ: -32, maxZ: 6 }, 3, 10, avoid(3)).map(([x, z]) => ({
    x,
    z,
    count: rng.int(6, 14),
    height: rng.float(2.4, 5),
  }));
  // A lava channel running beside the path, never across it or through a landmark.
  let channel: CinderLayout['channel'] = null;
  for (let attempt = 0; attempt < 8 && !channel; attempt++) {
    const candidate = {
      // East of the path: the side a ring's opening camera and the walking camera both look at.
      x0: rng.float(9, 15),
      amplitude: rng.float(1.5, 3.5),
      wave: rng.float(0.06, 0.11),
      phase: rng.float(0, Math.PI * 2),
    };
    const at = (z: number) => candidate.x0 + candidate.amplitude * Math.sin(candidate.wave * z + candidate.phase);
    const clear = Array.from({ length: 25 }, (_, k) => -40 + k * 2.5).every(
      (z) => isClear(at(z), z, 2.5, clearings) && distanceToPolyline(footpath, at(z), z) > 4,
    );
    if (clear) channel = candidate;
  }
  const nearChannel = (x: number, z: number, room: number) =>
    channel !== null && Math.abs(x - (channel.x0 + channel.amplitude * Math.sin(channel.wave * z + channel.phase))) < room + 2.5;
  // A ruined watchtower on the far side of the plain, where the eye rests.
  // East-south-east of a southern arrival, in the middle distance: the way a ring's opening
  // camera looks (it stands west of the hero, looking past them).
  const ruinAt = scatter(rng, 1, { minX: 12, maxX: 22, minZ: 4, maxZ: 16 }, 6, 1, (x, z) => avoid(4)(x, z) || nearChannel(x, z, 3))[0];
  const ruin = ruinAt ? { x: ruinAt[0], z: ruinAt[1] } : null;
  const vents = scatter(rng, rng.int(2, 4), { minX: -20, maxX: 20, minZ: -26, maxZ: 4 }, 3, 9, (x, z) => avoid(3)(x, z) || nearChannel(x, z, 2));
  const snags = scatter(rng, rng.int(4, 8), { minX: -24, maxX: 24, minZ: -30, maxZ: 8 }, 2, 6, avoid(2));
  const boulders = scatter(rng, rng.int(10, 18), { minX: -26, maxX: 26, minZ: -32, maxZ: 12 }, 1, 3, avoid(1)).map(
    ([x, z]) => [x, z, rng.float(0.3, 0.9)] as [number, number, number],
  );
  return { seed: spec.seed, footpath, columns, vents, snags, boulders, clearings, channel, ruin };
}
