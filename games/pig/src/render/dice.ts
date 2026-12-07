import { createRng, type Rng } from '@usr-games/kit';

/** A die's colours: the wood of its body and the burned pips. */
export interface DieLook {
  body: string;
  bodyDeep: string;
  edge: string;
  pip: string;
  pipDeep: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where the light throws a die's shadow, and how dark it is. */
export interface DieShadow {
  dx: number;
  dy: number;
  alpha: number;
}

/**
 * Adapted from Homeward's dice (`games/backgammon`), copied rather than shared because games
 * never import from each other; a kit candidate. Here they are chunky wooden farm dice.
 *
 * Dice that are thrown, not swapped: two small rigid cubes tossed onto the board, bouncing off
 * the wood and the frame, tumbling and settling. The throw is simulated in full first (fixed
 * time step, a seed per throw), the face that lands on top is then given the number that was
 * rolled, and the recorded frames are replayed. Drawn in Canvas 2D with a light oblique view,
 * so the board stays flat and the dice still show their sides as they turn.
 */

type Ctx = CanvasRenderingContext2D;
type Vec3 = [number, number, number];
type Quat = [number, number, number, number];

export interface DieFrame {
  x: number;
  y: number;
  z: number;
  q: Quat;
}

/** A die striking the wood: where, when (seconds into the throw) and how hard (0–1). */
export interface Impact {
  readonly time: number;
  readonly x: number;
  readonly y: number;
  readonly strength: number;
}

export interface Throw {
  /** One frame per 1/60 s, for each die. */
  readonly frames: readonly (readonly DieFrame[])[];
  readonly impacts: readonly Impact[];
  /** For each die, the turn that makes its landing face show the rolled number. */
  readonly labelTurn: readonly Quat[];
  readonly values: readonly number[];
  readonly size: number;
}

/** How high the oblique view lifts what is above the board, per pixel of height. */
const LIFT = 0.55;
const STEP = 1 / 480;
const FRAME_STEPS = 8;

/** Body faces and their numbers: opposite faces add to seven. */
const FACES: readonly { normal: Vec3; value: number }[] = [
  { normal: [0, 0, 1], value: 1 },
  { normal: [0, 0, -1], value: 6 },
  { normal: [1, 0, 0], value: 2 },
  { normal: [-1, 0, 0], value: 5 },
  { normal: [0, 1, 0], value: 3 },
  { normal: [0, -1, 0], value: 4 },
];

const PIPS: Record<number, readonly [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.5, -0.5],
    [0.5, 0.5],
  ],
  3: [
    [-0.5, -0.5],
    [0, 0],
    [0.5, 0.5],
  ],
  4: [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ],
  5: [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0, 0],
    [-0.5, 0.5],
    [0.5, 0.5],
  ],
  6: [
    [-0.5, -0.55],
    [0.5, -0.55],
    [-0.5, 0],
    [0.5, 0],
    [-0.5, 0.55],
    [0.5, 0.55],
  ],
};

// Vector and quaternion helpers.
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale3 = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

function rotate(q: Quat, v: Vec3): Vec3 {
  const [w, x, y, z] = q;
  const u: Vec3 = [x, y, z];
  const t = scale3(cross(u, v), 2);
  return add(add(v, scale3(t, w)), cross(u, t));
}

function multiply(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

function normalize(q: Quat): Quat {
  const n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

function axisAngle(axis: Vec3, angle: number): Quat {
  const n = length(axis) || 1;
  const s = Math.sin(angle / 2) / n;
  return [Math.cos(angle / 2), axis[0] * s, axis[1] * s, axis[2] * s];
}

function slerp(a: Quat, b: Quat, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let end = b;
  if (cos < 0) {
    cos = -cos;
    end = [-b[0], -b[1], -b[2], -b[3]];
  }
  if (cos > 0.9995)
    return normalize([
      a[0] + (end[0] - a[0]) * t,
      a[1] + (end[1] - a[1]) * t,
      a[2] + (end[2] - a[2]) * t,
      a[3] + (end[3] - a[3]) * t,
    ]);
  const angle = Math.acos(cos);
  const sa = Math.sin((1 - t) * angle) / Math.sin(angle);
  const sb = Math.sin(t * angle) / Math.sin(angle);
  return [
    a[0] * sa + end[0] * sb,
    a[1] * sa + end[1] * sb,
    a[2] * sa + end[2] * sb,
    a[3] * sa + end[3] * sb,
  ];
}

/** The 24 turns of a cube onto itself, used to relabel a die after it lands. */
const CUBE_TURNS: readonly Quat[] = (() => {
  const turns: Quat[] = [];
  const seen = new Set<string>();
  const generators = [
    axisAngle([1, 0, 0], Math.PI / 2),
    axisAngle([0, 1, 0], Math.PI / 2),
    axisAngle([0, 0, 1], Math.PI / 2),
  ];
  const queue: Quat[] = [[1, 0, 0, 0]];
  const key = (q: Quat) => {
    const x = rotate(q, [1, 0, 0]).map(Math.round).join();
    const y = rotate(q, [0, 1, 0]).map(Math.round).join();
    return `${x}|${y}`;
  };
  while (queue.length > 0) {
    const q = queue.shift()!;
    const k = key(q);
    if (seen.has(k)) continue;
    seen.add(k);
    turns.push(q);
    for (const g of generators) queue.push(normalize(multiply(g, q)));
  }
  return turns;
})();

interface Body {
  p: Vec3;
  v: Vec3;
  q: Quat;
  w: Vec3;
  /**
   * Whether the die is inside the area along x and along y. The walls of an axis only act once
   * the die is fully over them, so a die thrown in from outside is not knocked back at the edge.
   */
  inside: [boolean, boolean];
}

/**
 * Simulates a throw of two dice of edge `size` into `area` (screen pixels, z up), entering from
 * `from` (the right edge for you, the left for the rival).
 */
export function simulateThrow(
  values: readonly number[],
  area: Rect,
  size: number,
  from: ThrowFrom,
  seed: string,
): Throw {
  const rng = createRng(seed);
  const half = size / 2;
  // One die or two; a single die is thrown down the middle.
  const bodies: Body[] = values.map((_, i) =>
    launch(rng, area, size, from, values.length === 1 ? 0.5 : i),
  );
  const frames: DieFrame[][] = values.map(() => []);
  const impacts: Impact[] = [];
  const gravity = 5200;
  let settledFor = 0;
  const maxSteps = Math.round(2.6 / STEP);
  for (let step = 0; step < maxSteps; step++) {
    for (const body of bodies) {
      const falling = body.v[2];
      integrate(body, gravity, half, area);
      // A hard landing: the die was dropping and the floor turned it round.
      if (falling < -260 && body.v[2] > falling * 0.2 && body.p[2] < half * 1.6) {
        impacts.push({
          time: step * STEP,
          x: body.p[0],
          y: body.p[1],
          strength: Math.min(1, -falling / 1600),
        });
      }
    }
    if (bodies.length === 2) collideDice(bodies[0]!, bodies[1]!, half);
    if (step % FRAME_STEPS === 0) {
      bodies.forEach((body, i) =>
        frames[i]!.push({ x: body.p[0], y: body.p[1], z: body.p[2], q: body.q }),
      );
    }
    const quiet = bodies.every(
      (body) => length(body.v) < 12 && length(body.w) < 0.9 && body.p[2] < half * 1.05,
    );
    settledFor = quiet ? settledFor + 1 : 0;
    if (settledFor > 40) break;
  }
  // Ease each die flat onto its nearest face over a few frames, so it never rests on an edge.
  bodies.forEach((body, i) => {
    const flat = nearestFlat(body.q);
    const last = frames[i]!.at(-1)!;
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      frames[i]!.push({
        x: last.x,
        y: last.y,
        z: half + (last.z - half) * (1 - t),
        q: slerp(last.q, flat, t * t * (3 - 2 * t)),
      });
    }
  });
  const labelTurn = bodies.map((_, i) => labelFor(frames[i]!.at(-1)!.q, values[i]!));
  return { frames, impacts, labelTurn, values, size };
}

/** Which side of the area a throw comes in from: the thrower's own side. */
export type ThrowFrom = 'bottom' | 'top' | 'right' | 'left';

/** Thrown from the thrower's own side: from below or above across a board, or from the end of a trough. */
function launch(rng: Rng, area: Rect, size: number, from: ThrowFrom, index: number): Body {
  if (from === 'right' || from === 'left') {
    const sign = from === 'right' ? -1 : 1;
    const startX = from === 'right' ? area.x + area.w + size * 2.2 : area.x - size * 2.2;
    const startY = area.y + area.h * (0.35 + index * 0.3) + rng.float(-size * 0.2, size * 0.2);
    return {
      p: [startX, startY, size * rng.float(2.2, 2.6)],
      v: [sign * rng.float(2.5, 2.9) * area.w, rng.float(-0.2, 0.2) * area.h, rng.float(260, 380)],
      q: normalize([rng.float(-1, 1), rng.float(-1, 1), rng.float(-1, 1), rng.float(-1, 1)]),
      w: [rng.float(-30, 30), rng.float(-30, 30), rng.float(-16, 16)],
      inside: [false, true],
    };
  }
  const sign = from === 'bottom' ? -1 : 1;
  const startX = area.x + area.w * (0.42 + index * 0.24) + rng.float(-size * 0.5, size * 0.5);
  const startY = from === 'bottom' ? area.y + area.h + size * 2.4 : area.y - size * 2.4;
  const speed = rng.float(1.15, 1.4) * area.h;
  return {
    p: [startX, startY, size * rng.float(3.0, 4.0)],
    v: [rng.float(-0.3, 0.05) * area.w, sign * speed, rng.float(420, 640)],
    q: normalize([rng.float(-1, 1), rng.float(-1, 1), rng.float(-1, 1), rng.float(-1, 1)]),
    w: [rng.float(-30, 30), rng.float(-30, 30), rng.float(-16, 16)],
    inside: [true, false],
  };
}

const CORNERS: readonly Vec3[] = [-1, 1].flatMap((x) =>
  [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z] as Vec3)),
);

function integrate(body: Body, gravity: number, half: number, area: Rect): void {
  body.v[2] -= gravity * STEP;
  body.p = add(body.p, scale3(body.v, STEP));
  const spin: Quat = [0, body.w[0], body.w[1], body.w[2]];
  const dq = multiply(spin, body.q);
  body.q = normalize([
    body.q[0] + 0.5 * dq[0] * STEP,
    body.q[1] + 0.5 * dq[1] * STEP,
    body.q[2] + 0.5 * dq[2] * STEP,
    body.q[3] + 0.5 * dq[3] * STEP,
  ]);

  const inverseInertia = 6 / (4 * half * half);
  const contact = (r: Vec3, normal: Vec3, depth: number, restitution: number, friction: number) => {
    const velocity = add(body.v, cross(body.w, r));
    const approach = dot(velocity, normal);
    body.p = add(body.p, scale3(normal, depth));
    if (approach >= 0) return;
    const rn = cross(r, normal);
    const denominator = 1 + dot(rn, rn) * inverseInertia;
    const j = (-(1 + restitution) * approach) / denominator;
    body.v = add(body.v, scale3(normal, j));
    body.w = add(body.w, scale3(cross(r, normal), j * inverseInertia));
    // Friction along the surface, no more than the normal push allows.
    const after = add(body.v, cross(body.w, r));
    const tangent = add(after, scale3(normal, -dot(after, normal)));
    const slide = length(tangent);
    if (slide < 1e-6) return;
    const direction = scale3(tangent, 1 / slide);
    const rt = cross(r, direction);
    const jt = Math.min(slide / (1 + dot(rt, rt) * inverseInertia), friction * j);
    body.v = add(body.v, scale3(direction, -jt));
    body.w = add(body.w, scale3(cross(r, direction), -jt * inverseInertia));
  };

  const allWalls: { normal: Vec3; offset: number }[] = [
    { normal: [0, 0, 1], offset: 0 },
    { normal: [1, 0, 0], offset: area.x },
    { normal: [-1, 0, 0], offset: -(area.x + area.w) },
    { normal: [0, 1, 0], offset: area.y - half * 0.6 },
    { normal: [0, -1, 0], offset: -(area.y + area.h + half * 0.6) },
  ];
  if (!body.inside[0]) body.inside[0] = fullyInside(body.p[0], area.x, area.w, half);
  if (!body.inside[1]) body.inside[1] = fullyInside(body.p[1], area.y, area.h, half);
  const walls = allWalls.filter(
    (wall) =>
      wall.normal[2] === 1 ||
      (wall.normal[0] !== 0 && body.inside[0]) ||
      (wall.normal[1] !== 0 && body.inside[1]),
  );
  for (const wall of walls) {
    let deepest: { r: Vec3; depth: number } | null = null;
    for (const corner of CORNERS) {
      const r = rotate(body.q, scale3(corner, half));
      const world = add(body.p, r);
      const depth = wall.offset - dot(world, wall.normal);
      if (depth > 0 && (!deepest || depth > deepest.depth)) deepest = { r, depth };
    }
    if (deepest) {
      const floor = wall.normal[2] === 1;
      contact(deepest.r, wall.normal, deepest.depth, floor ? 0.32 : 0.45, floor ? 0.5 : 0.25);
    }
  }
  // The wood takes the spin out of a die rolling on it.
  if (body.p[2] < half * 1.2) {
    body.w = scale3(body.w, 1 - 1.1 * STEP);
    body.v = [body.v[0] * (1 - 0.55 * STEP), body.v[1] * (1 - 0.55 * STEP), body.v[2]];
  }
}

/** True once a die's centre is far enough in that no corner can still be outside. */
function fullyInside(at: number, start: number, length: number, half: number): boolean {
  return at > start + half * 1.75 && at < start + length - half * 1.75;
}

function collideDice(a: Body, b: Body, half: number): void {
  const delta: Vec3 = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]];
  const distance = length(delta);
  // Two cubes meet somewhere between their inner and outer spheres; this keeps them apart.
  const reach = half * 2.5;
  if (distance >= reach || distance < 1e-6) return;
  const normal = scale3(delta, 1 / distance);
  const push = (reach - distance) / 2;
  a.p = add(a.p, scale3(normal, -push));
  b.p = add(b.p, scale3(normal, push));
  const approach = dot([b.v[0] - a.v[0], b.v[1] - a.v[1], b.v[2] - a.v[2]], normal);
  if (approach >= 0) return;
  const j = (-(1 + 0.4) * approach) / 2;
  a.v = add(a.v, scale3(normal, -j));
  b.v = add(b.v, scale3(normal, j));
  a.w = add(a.w, [normal[1] * 6, -normal[0] * 6, 3]);
  b.w = add(b.w, [-normal[1] * 6, normal[0] * 6, -3]);
}

/** The orientation nearest to `q` that rests flat on a face, keeping its turn about the vertical. */
function nearestFlat(q: Quat): Quat {
  let best = FACES[0]!.normal;
  let bestUp = -Infinity;
  for (const face of FACES) {
    const up = rotate(q, face.normal)[2];
    if (up > bestUp) {
      bestUp = up;
      best = face.normal;
    }
  }
  const current = rotate(q, best);
  const axis = cross(current, [0, 0, 1]);
  const angle = Math.acos(Math.max(-1, Math.min(1, current[2])));
  if (length(axis) < 1e-6) return q;
  return normalize(multiply(axisAngle(axis, angle), q));
}

/** A relabelling turn so the body face pointing up shows `value`. */
function labelFor(q: Quat, value: number): Quat {
  let up = FACES[0]!.normal;
  let bestUp = -Infinity;
  for (const face of FACES) {
    const lift = rotate(q, face.normal)[2];
    if (lift > bestUp) {
      bestUp = lift;
      up = face.normal;
    }
  }
  for (const turn of CUBE_TURNS) {
    if (faceValue(rotate(turn, up)) === value) return turn;
  }
  return [1, 0, 0, 0];
}

function faceValue(normal: Vec3): number {
  for (const face of FACES) if (dot(face.normal, normal) > 0.9) return face.value;
  return 1;
}

/** How long a throw lasts, in seconds. */
export function throwDuration(roll: Throw): number {
  return Math.max(...roll.frames.map((frames) => frames.length)) / 60;
}

/** A die's pose at `time` seconds into the throw (held at rest after it ends). */
export function poseAt(roll: Throw, die: number, time: number): DieFrame {
  const frames = roll.frames[die]!;
  const at = Math.min(frames.length - 1, Math.max(0, time * 60));
  const i = Math.floor(at);
  const next = frames[Math.min(frames.length - 1, i + 1)]!;
  const current = frames[i]!;
  const t = at - i;
  return {
    x: current.x + (next.x - current.x) * t,
    y: current.y + (next.y - current.y) * t,
    z: current.z + (next.z - current.z) * t,
    q: slerp(current.q, next.q, t),
  };
}

/** A die lying still, showing `value`, turned by `yaw` radians: for scenes and the resting state. */
export function restingPose(
  x: number,
  y: number,
  size: number,
  value: number,
  yaw: number,
): { frame: DieFrame; labelTurn: Quat } {
  const q = axisAngle([0, 0, 1], yaw);
  return { frame: { x, y, z: size / 2, q }, labelTurn: labelFor(q, value) };
}

const LIGHT: Vec3 = (() => {
  const v: Vec3 = [-0.45, -0.6, 1];
  const n = length(v);
  return [v[0] / n, v[1] / n, v[2] / n];
})();
const VIEW: Vec3 = (() => {
  const v: Vec3 = [0, LIFT, 1];
  const n = length(v);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

const project = (p: Vec3): [number, number] => [p[0], p[1] - p[2] * LIFT];

/** Higher dice are nearer the eye: drawn a touch larger about their centre. */
function perspective(frame: DieFrame, size: number): number {
  return 1 + Math.max(0, frame.z - size / 2) / (size * 9);
}

/** Draws a die's shadow on the board: broader and fainter the higher it flies. */
export function drawDieShadow(ctx: Ctx, frame: DieFrame, size: number, shadow: DieShadow): void {
  const height = Math.max(0, frame.z - size / 2);
  const spread = 1 + height / (size * 3);
  const alpha = (shadow.alpha * 1.4) / (spread * spread);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.85 * spread);
  gradient.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
  gradient.addColorStop(0.6, `rgba(0, 0, 0, ${alpha * 0.55})`);
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.translate(
    frame.x + shadow.dx * 0.35 * spread + height * 0.25,
    frame.y + shadow.dy * 0.35 * spread + height * 0.18,
  );
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.85 * spread, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draws one die in its pose, its faces lit from the window or the lamp. */
export function drawDie(
  ctx: Ctx,
  frame: DieFrame,
  labelTurn: Quat,
  size: number,
  colours: DieLook,
  faded = false,
): void {
  const grow = perspective(frame, size);
  if (grow > 1.001) {
    const [cx, cy] = project([frame.x, frame.y, frame.z]);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(grow, grow);
    ctx.translate(-cx, -cy);
    drawDieFlat(ctx, frame, labelTurn, size, colours, faded);
    ctx.restore();
    return;
  }
  drawDieFlat(ctx, frame, labelTurn, size, colours, faded);
}

function drawDieFlat(
  ctx: Ctx,
  frame: DieFrame,
  labelTurn: Quat,
  size: number,
  colours: DieLook,
  faded: boolean,
): void {
  const half = size / 2;
  const center: Vec3 = [frame.x, frame.y, frame.z];
  const corner = 0.2;
  const outlineFor = (normal: Vec3, inset: number) => {
    const n = rotate(frame.q, normal);
    // Two axes across the face, in body space, then turned into the world.
    const uBody: Vec3 = Math.abs(normal[0]) > 0.5 ? [0, 1, 0] : [1, 0, 0];
    const vBody = cross(normal, uBody);
    const u = rotate(frame.q, uBody);
    const v = rotate(frame.q, vBody);
    const faceCenter = add(center, scale3(n, half));
    const points: [number, number][] = [];
    const extent = half * inset;
    const r = half * corner * 2 * inset;
    const corners: [number, number, number][] = [
      [extent - r, extent - r, 0],
      [-(extent - r), extent - r, Math.PI / 2],
      [-(extent - r), -(extent - r), Math.PI],
      [extent - r, -(extent - r), Math.PI * 1.5],
    ];
    for (const [cu, cv, start] of corners) {
      for (let k = 0; k <= 4; k++) {
        const angle = start + (k / 4) * (Math.PI / 2);
        const pu = cu + Math.cos(angle) * r;
        const pv = cv + Math.sin(angle) * r;
        points.push(project(add(faceCenter, add(scale3(u, pu), scale3(v, pv)))));
      }
    }
    return { n, u, v, faceCenter, points };
  };

  // The body's silhouette first, in the edge colour: the faces sit on it with a bevel between.
  const silhouette: [number, number][] = [];
  for (const face of FACES) silhouette.push(...outlineFor(face.normal, 1).points);
  const hull = convexHull(silhouette);
  ctx.save();
  if (faded) ctx.globalAlpha = 0.55;
  ctx.fillStyle = colours.bodyDeep;
  fillPolygon(ctx, hull);

  for (const face of FACES) {
    const outline = outlineFor(face.normal, 0.9);
    if (dot(outline.n, VIEW) <= 0.02) continue;
    const light = 0.55 + 0.45 * Math.max(0, dot(outline.n, LIGHT));
    ctx.fillStyle = shade(colours.body, colours.bodyDeep, 1 - light);
    fillPolygon(ctx, outline.points);
    // A soft highlight on faces turned to the light.
    if (dot(outline.n, LIGHT) > 0.75) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      fillPolygon(ctx, outline.points);
    }
    const value = faceValue(rotate(labelTurn, face.normal));
    for (const [pu, pv] of PIPS[value]!) {
      const pipCenter = add(
        outline.faceCenter,
        add(scale3(outline.u, pu * half * 0.95), scale3(outline.v, pv * half * 0.95)),
      );
      const radius = half * (value === 1 ? 0.26 : 0.17);
      const ring: [number, number][] = [];
      for (let k = 0; k < 14; k++) {
        const angle = (k / 14) * Math.PI * 2;
        ring.push(
          project(
            add(
              pipCenter,
              add(
                scale3(outline.u, Math.cos(angle) * radius),
                scale3(outline.v, Math.sin(angle) * radius),
              ),
            ),
          ),
        );
      }
      ctx.fillStyle = shade(colours.pip, colours.pipDeep, 1 - light);
      fillPolygon(ctx, ring);
    }
  }
  ctx.restore();
}

function fillPolygon(ctx: Ctx, points: readonly [number, number][]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function convexHull(points: [number, number][]): [number, number][] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && turn(lower.at(-2)!, lower.at(-1)!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i]!;
    while (upper.length >= 2 && turn(upper.at(-2)!, upper.at(-1)!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Mixes two hex colours: 0 gives `light`, 1 gives `dark`. */
function shade(light: string, dark: string, amount: number): string {
  const a = parseInt(light.slice(1), 16);
  const b = parseInt(dark.slice(1), 16);
  const t = Math.max(0, Math.min(1, amount));
  const channel = (shift: number) =>
    Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}
