export interface GroundPoint {
  x: number;
  z: number;
}

export interface PointOfInterest {
  id: string;
  name: string;
  at: GroundPoint;
}

export interface WalkableArea {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type NudgeKey =
  | 'ArrowUp'
  | 'ArrowDown'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'w'
  | 'a'
  | 's'
  | 'd'
  | 'W'
  | 'A'
  | 'S'
  | 'D';

/** Screen-relative direction as (right, away-from-camera). */
const DIRECTION_BY_KEY: Record<NudgeKey, readonly [number, number]> = {
  ArrowUp: [0, 1],
  w: [0, 1],
  W: [0, 1],
  ArrowDown: [0, -1],
  s: [0, -1],
  S: [0, -1],
  ArrowLeft: [-1, 0],
  a: [-1, 0],
  A: [-1, 0],
  ArrowRight: [1, 0],
  d: [1, 0],
  D: [1, 0],
};

export function isNudgeKey(key: string): key is NudgeKey {
  return Object.hasOwn(DIRECTION_BY_KEY, key);
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Yaw 0 means the camera looks toward -z; positive yaw turns the camera counter-clockwise seen from above. */
export function nudge(
  point: GroundPoint,
  key: NudgeKey,
  cameraYaw: number,
  step: number,
  area: WalkableArea,
): GroundPoint {
  const [right, away] = DIRECTION_BY_KEY[key];
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  // Forward is (-sin, -cos); right is (cos, -sin).
  const dx = right * cos - away * sin;
  const dz = -right * sin - away * cos;
  return {
    x: clamp(point.x + dx * step, area.minX, area.maxX),
    z: clamp(point.z + dz * step, area.minZ, area.maxZ),
  };
}

export function distanceBetween(a: GroundPoint, b: GroundPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function cyclePoint(
  points: readonly PointOfInterest[],
  currentId: string | null,
  backwards: boolean,
  from: GroundPoint,
): PointOfInterest | undefined {
  if (points.length === 0) return undefined;
  const currentIndex =
    currentId === null ? -1 : points.findIndex((point) => point.id === currentId);
  if (currentIndex === -1) return nearestPoint(points, from);
  const offset = backwards ? -1 : 1;
  return points[(currentIndex + offset + points.length) % points.length];
}

function nearestPoint(points: readonly PointOfInterest[], from: GroundPoint): PointOfInterest {
  return points.reduce((best, point) =>
    distanceBetween(point.at, from) < distanceBetween(best.at, from) ? point : best,
  );
}
