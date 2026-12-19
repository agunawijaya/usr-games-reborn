import {
  CatmullRomCurve3,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  Shape,
  Vector3,
  type Object3D,
} from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, ellipse, handCut, rounded, v, FOLIO, type Outline } from '../paper/cut';
import { clamp01, foldAmount, springUp, type PopPiece } from '../paper/hinge';
import { scaleFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { place } from '../scenes/builder';

/**
 * The great snake as a sliceform: a body made of card ribs threaded along its spine, the way paper
 * engineers build curved creatures. The coil lies still on the floor across the exit; the neck
 * rises out of it in an S and sways, and the folded-card head flicks a forked tongue.
 */

const RIB_SPACING = 0.2;
const LOOK = new Matrix4();
const ORIGIN = new Vector3();
const UP = new Vector3(0, 1, 0);
const COIL_TURNS = 1.7;
const BODY_RADIUS = 0.56;
const RIB_THICKNESS = 0.035;

interface Rib {
  mesh: Mesh;
  /** Thickness of the body here, as a scale on the unit rib. */
  radius: number;
}

export interface Snake extends PopPiece {
  root: Group;
  animate(now: number, reducedMotion: boolean): void;
}

/** The unit rib: a round cross-section with a slightly flattened belly. */
function ribGeometry(): ExtrudeGeometry {
  const points = rounded(
    [
      v(-1, -0.55),
      v(-0.95, 0.35),
      v(-0.5, 0.92),
      v(0, 1),
      v(0.5, 0.92),
      v(0.95, 0.35),
      v(1, -0.55),
      v(0.6, -0.85),
      v(-0.6, -0.85),
    ],
    4,
  );
  const geometry = new ExtrudeGeometry(new Shape(points), {
    depth: RIB_THICKNESS,
    bevelEnabled: false,
  });
  geometry.translate(0, 0, -RIB_THICKNESS / 2);
  // Map the printed scales to the rib's bounds so the pale belly band sits at its foot.
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 1) / 2, (uv.getY(i) + 0.85) / 1.85);
  return geometry;
}

/** The coil: a flattened spiral on the floor, outer end at the tail, inner end where the neck rises. */
function coilPoints(): Vector3[] {
  const points: Vector3[] = [];
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = Math.PI * 0.15 + u * COIL_TURNS * Math.PI * 2;
    const radius = 3.3 - 1.9 * u;
    // Ribs lie on the floor: the spine runs at body height, a touch higher where the coil crosses itself.
    const crossing = u > 0.42 && u < 0.62 ? 0.32 : 0;
    points.push(
      new Vector3(
        Math.cos(angle) * radius,
        BODY_RADIUS * 0.85 + crossing,
        Math.sin(angle) * radius * 0.62,
      ),
    );
  }
  return points;
}

function neckPoints(start: Vector3, now: number, sway: number): Vector3[] {
  const lean = (k: number) => Math.sin(now * 0.75 + k * 0.9) * sway * k;
  return [
    start.clone(),
    start.clone().add(new Vector3(0.3, 0.5, 0.5)),
    new Vector3(start.x + 0.6 + lean(0.2), 1.9, start.z + 0.9),
    new Vector3(start.x - 0.1 + lean(0.45), 3.2, start.z + 0.8),
    new Vector3(start.x - 0.6 + lean(0.7), 4.3, start.z + 1.2),
    new Vector3(start.x - 0.3 + lean(0.9), 4.95, start.z + 2.0),
    new Vector3(start.x + lean(1), 5.15, start.z + 2.9),
  ];
}

/** Turns a rib so it stands across the spine at `point`, facing along `tangent`. */
function orient(object: Object3D, point: Vector3, tangent: Vector3): void {
  const forward = tangent.clone().normalize();
  const reference = Math.abs(forward.y) > 0.92 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0);
  const side = new Vector3().crossVectors(reference, forward).normalize();
  const up = new Vector3().crossVectors(forward, side);
  object.matrix.makeBasis(side, up, forward).setPosition(point);
  object.matrix.decompose(object.position, object.quaternion, object.scale);
}

function buildHead(stock: PaperStock, rng: Rng): { head: Group; tongue: Group } {
  const head = new Group();
  // Top plate, lying flat: wide behind the eyes, narrowing to a blunt snout.
  const plate: Outline = rounded(
    [
      v(-0.42, 0),
      v(-0.5, -0.4),
      v(-0.36, -0.95),
      v(0, -1.2),
      v(0.36, -0.95),
      v(0.5, -0.4),
      v(0.42, 0),
    ],
    3,
  );
  const top = cut(stock, 'snakeA', handCut(plate, rng, 0.006, 0.08));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.28;
  head.add(top);
  const crown = cut(
    stock,
    'snakeB',
    handCut(
      rounded([v(-0.22, -0.1), v(-0.28, -0.45), v(0, -0.7), v(0.28, -0.45), v(0.22, -0.1)], 3),
      rng,
    ),
    { thickness: FOLIO },
  );
  crown.rotation.x = -Math.PI / 2;
  crown.position.y = 0.31;
  head.add(crown);
  // Cheeks: two side plates folded down from the top, each with an eye.
  for (const side of [-1, 1]) {
    const cheek = new Group();
    const profile: Outline = [
      v(0, 0.28),
      v(1.2, 0.28),
      v(1.16, 0.06),
      v(0.9, -0.08),
      v(0.2, -0.16),
      v(0, -0.12),
    ];
    cheek.add(cut(stock, 'snakeB', handCut(profile, rng, 0.005, 0.07)));
    // The cheek's own +z points inwards once it is turned, so the eye is set on its -z face.
    cheek.add(
      place(
        cut(stock, 'snakeEye', ellipse(0.62, 0.15, 0.11, 0.09, 16), { thickness: FOLIO }),
        0,
        0,
        -0.03 * side,
      ),
    );
    cheek.add(
      place(
        cut(stock, 'ink', ellipse(0.63, 0.15, 0.022, 0.075, 10), {
          thickness: FOLIO,
          shadows: false,
        }),
        0,
        0,
        -0.05 * side,
      ),
    );
    cheek.rotation.y = -Math.PI / 2 - side * 0.12;
    cheek.position.set(side * 0.43, 0, 0);
    head.add(cheek);
  }
  // The lower jaw, a paler plate hanging slightly open.
  const jaw = cut(
    stock,
    'snakeBelly',
    handCut(rounded([v(-0.36, 0), v(-0.3, -0.85), v(0, -1.05), v(0.3, -0.85), v(0.36, 0)], 3), rng),
    { thickness: FOLIO },
  );
  jaw.rotation.x = -Math.PI / 2 + 0.16;
  jaw.position.y = -0.14;
  head.add(jaw);
  // The tongue: a forked red strip that slides out of the mouth and back.
  const tongue = new Group();
  const fork: Outline = [
    v(-0.03, 0),
    v(0.03, 0),
    v(0.03, -0.42),
    v(0.11, -0.62),
    v(0.06, -0.62),
    v(0, -0.48),
    v(-0.06, -0.62),
    v(-0.11, -0.62),
    v(-0.03, -0.42),
  ];
  const strip = cut(stock, 'tongue', fork, { thickness: FOLIO });
  strip.rotation.x = -Math.PI / 2;
  tongue.add(strip);
  tongue.position.set(0, -0.02, 1.0);
  head.add(tongue);
  return { head, tongue };
}

export function buildSnake(
  stock: PaperStock,
  rng: Rng,
  timing: { delay: number; duration: number; line: number },
): Snake {
  const root = new Group();
  const geometry = ribGeometry();
  const materials = {
    a: [stock.face('snakeA', { face: scaleFace('snake-a') }), stock.edge('snakeA')],
    b: [stock.face('snakeB', { face: scaleFace('snake-b') }), stock.edge('snakeB')],
  };
  const coil = new CatmullRomCurve3(coilPoints(), false, 'centripetal');
  const coilLength = coil.getLength();
  const coilRibs: Rib[] = [];
  const neckRibs: Rib[] = [];
  const makeRib = (index: number, radius: number): Rib => {
    const mesh = new Mesh(geometry, index % 2 ? materials.a : materials.b);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = true;
    root.add(mesh);
    return { mesh, radius };
  };

  const coilCount = Math.floor(coilLength / RIB_SPACING);
  for (let i = 0; i < coilCount; i++) {
    const u = i / coilCount;
    // The tail tapers to a point over its first third.
    const radius = BODY_RADIUS * (0.18 + 0.82 * Math.min(1, u / 0.35));
    const rib = makeRib(i, radius);
    orient(rib.mesh, coil.getPointAt(u), coil.getTangentAt(u));
    coilRibs.push(rib);
  }
  const neckStart = coil.getPointAt(1);
  const neckCount = 30;
  for (let i = 0; i < neckCount; i++) {
    neckRibs.push(makeRib(coilCount + i, BODY_RADIUS * (1 - 0.25 * (i / neckCount))));
  }
  const { head, tongue } = buildHead(stock, rng.split('head'));
  head.scale.setScalar(1.15);
  root.add(head);

  const allRibs = [...coilRibs, ...neckRibs];
  let grown = 0;
  let swayNow = 0;
  let swayAmount = 0.45;

  const placeNeck = (): void => {
    const neck = new CatmullRomCurve3(
      neckPoints(neckStart, swayNow, swayAmount),
      false,
      'centripetal',
    );
    neckRibs.forEach((rib, i) => {
      const u = (i + 0.5) / neckCount;
      orient(rib.mesh, neck.getPointAt(u), neck.getTangentAt(u));
    });
    const tip = neck.getPointAt(1);
    const facing = neck.getTangentAt(1);
    facing.y *= 0.3;
    head.position.copy(tip);
    // Turned in the snake's own frame (Object3D.lookAt would read the target as a world point).
    head.quaternion.setFromRotationMatrix(LOOK.lookAt(facing, ORIGIN, UP));
    head.rotateX(0.12);
  };

  /** Each rib grows from nothing in turn, tail first, so the snake seems to uncoil out of the page. */
  const grow = (amount: number): void => {
    grown = amount;
    allRibs.forEach((rib, i) => {
      const start = (i / allRibs.length) * 0.72;
      const s = springUp(clamp01((amount - start) / 0.28)) * rib.radius;
      rib.mesh.scale.set(s, s, 1);
      rib.mesh.visible = s > 0.001;
    });
    const headScale = springUp(clamp01((amount - 0.82) / 0.18)) * 1.15;
    head.scale.setScalar(Math.max(headScale, 0.0001));
    head.visible = headScale > 0.001;
  };

  placeNeck();
  grow(0);

  return {
    root,
    delay: timing.delay,
    line: timing.line,
    finish: timing.delay + timing.duration,
    rise(t) {
      grow(clamp01((t - timing.delay) / timing.duration));
    },
    fold(t, order, total) {
      grow(1 - foldAmount(t, order, total));
    },
    animate(now, reducedMotion) {
      swayNow = reducedMotion ? 0 : now;
      swayAmount = reducedMotion ? 0 : 0.45;
      placeNeck();
      if (grown > 0) grow(grown);
      // The tongue darts out twice in quick succession every few seconds, then rests.
      const cycle = (now % 3.4) / 3.4;
      const flick = reducedMotion
        ? 0.3
        : Math.max(0, Math.sin(cycle * Math.PI * 6)) * (cycle < 0.34 ? 1 : 0);
      tongue.scale.set(1, 1, 0.25 + flick);
    },
  };
}
