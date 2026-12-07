import { Group, Quaternion, Vector2, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { buildAxe } from '../actors/axe';
import { clamp01, easeIn, easeInOut, easeOut, springUp, FLAT_BACK } from '../paper/hinge';
import type { PaperStock } from '../paper/materials';
import type { Rng } from '@usr-games/kit';
import type { DropSpot } from '../scenes/room';
import type { Bag } from '../ui/overlays';
import type { Act } from './act';
import type { PlacedRoom } from './travel';

/**
 * The axe as an object in the world: resting on a drop spot (lying where it fell, or standing where
 * it was set down), or in flight between a room and the bag. Its pieces spin about the middle of
 * the axe, not the foot of the haft, so it tumbles the way a thrown axe does.
 */

export type RestPose = 'lying' | 'standing';

/** Middle of the cutout, from the foot of its haft. */
const MIDDLE = new Vector3(0.2, 0.8, 0);
/** A standing axe leans back a little against nothing, like a cutout propped on its base. */
const STAND_LEAN = -0.32;
const LIE_LIFT = 0.03;

export class AxeView {
  /** Turns about the middle of the axe. */
  readonly spinner = new Group();
  /** On a drop spot: the hinge the axe stands up or lies down on. */
  private readonly hinge = new Group();
  private readonly base = new Group();
  pose: RestPose = 'lying';
  /** The room the axe rests in, or null while carried or not yet thrown. */
  room: PlacedRoom | null = null;

  constructor(stock: PaperStock, rng: Rng) {
    const axe = buildAxe(stock, rng.split('axe'));
    axe.position.copy(MIDDLE).negate();
    this.spinner.add(axe);
    this.base.add(this.hinge);
    this.base.visible = false;
  }

  /** Puts the axe on a spot, at full height (`amount` 1) or still folded away (0). */
  rest(room: PlacedRoom, spot: DropSpot, pose: RestPose, amount = 1): void {
    this.room = room;
    this.pose = pose;
    room.scene.group.add(this.base);
    this.base.position.copy(spot.at);
    this.base.rotation.y = spot.yaw;
    this.hinge.add(this.spinner);
    this.spinner.position.copy(MIDDLE);
    this.spinner.quaternion.identity();
    this.spinner.scale.setScalar(1);
    this.spinner.visible = true;
    this.raise(amount);
  }

  /** How far the axe stands up from the page, in step with its room rising or folding. */
  raise(amount: number): void {
    this.base.visible = amount > 0.001;
    if (this.pose === 'lying') {
      this.hinge.rotation.x = FLAT_BACK;
      this.hinge.position.y = LIE_LIFT;
    } else {
      this.hinge.rotation.x = FLAT_BACK + (STAND_LEAN - FLAT_BACK) * amount;
      this.hinge.position.y = 0;
    }
  }

  /** Lifts the axe out of its room into the world, keeping where it is on screen. */
  lift(scene: Scene): void {
    scene.attach(this.spinner);
    this.base.visible = false;
    this.room = null;
  }

  hide(): void {
    this.base.visible = false;
    this.spinner.removeFromParent();
    this.room = null;
  }
}

/** A point in front of the camera under a screen position, `distance` units out. */
export function screenPointInWorld(
  camera: PerspectiveCamera,
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  distance: number,
): Vector3 {
  const box = canvas.getBoundingClientRect();
  const ndc = new Vector2(
    ((x - box.left) / box.width) * 2 - 1,
    -((y - box.top) / box.height) * 2 + 1,
  );
  const direction = new Vector3(ndc.x, ndc.y, 0.5)
    .unproject(camera)
    .sub(camera.position)
    .normalize();
  return camera.position.clone().addScaledVector(direction, distance);
}

/** A rotation that turns the axe's face to the camera. */
const facingCamera = (camera: PerspectiveCamera) => camera.quaternion.clone();

export interface CarryContext {
  scene: Scene;
  camera: PerspectiveCamera;
  bag: Bag;
  bagPoint(): Vector3;
  carriedCount(): number;
}

const LIFT_TIME = 0.2;
const GLIDE_TIME = 0.46;

/** Take: the axe lifts, turns to face the reader, folds flat and glides into the bag. */
export function takeAct(context: CarryContext, axe: AxeView): Act {
  axe.lift(context.scene);
  const start = axe.spinner.position.clone();
  const startTurn = axe.spinner.quaternion.clone();
  const lifted = start.clone().add(new Vector3(0, 0.7, 0));
  let landed = false;
  return {
    length: LIFT_TIME + GLIDE_TIME,
    update(t) {
      const up = easeOut(clamp01(t / LIFT_TIME));
      const glide = easeInOut(clamp01((t - LIFT_TIME) / GLIDE_TIME));
      const position = start.clone().lerp(lifted, up).lerp(context.bagPoint(), glide);
      axe.spinner.position.copy(position);
      axe.spinner.quaternion.copy(startTurn).slerp(facingCamera(context.camera), up);
      // Folding flat: the cutout shrinks and squashes as it reaches the bag's mouth.
      const shrink = 1 - 0.8 * glide;
      axe.spinner.scale.set(shrink, shrink * (1 - 0.85 * easeIn(glide)), 1);
    },
    finish() {
      if (landed) return;
      landed = true;
      axe.hide();
      context.bag.set(context.carriedCount());
      context.bag.bump();
    },
  };
}

/** Drop: the axe slides out of the bag, glides to its spot and folds up on the floor. */
export function dropAct(
  context: CarryContext,
  axe: AxeView,
  room: PlacedRoom,
  spot: DropSpot,
): Act {
  context.bag.set(context.carriedCount());
  context.bag.bump();
  const target = new Vector3();
  const targetTurn = new Quaternion();
  // Where the axe will be once standing, worked out by resting it there and reading it back.
  axe.rest(room, spot, 'standing', 0);
  axe.spinner.getWorldPosition(target);
  axe.spinner.getWorldQuaternion(targetTurn);
  axe.lift(context.scene);
  return {
    length: GLIDE_TIME + 0.5,
    update(t) {
      const glide = easeInOut(clamp01(t / GLIDE_TIME));
      if (t < GLIDE_TIME) {
        axe.spinner.visible = true;
        axe.spinner.position.copy(context.bagPoint()).lerp(target, glide);
        axe.spinner.quaternion.copy(facingCamera(context.camera)).slerp(targetTurn, glide);
        const grow = 0.2 + 0.8 * glide;
        axe.spinner.scale.set(grow, grow * (0.15 + 0.85 * easeOut(glide)), 1);
        return;
      }
      if (!axe.room) axe.rest(room, spot, 'standing', 0);
      axe.raise(springUp(clamp01((t - GLIDE_TIME) / 0.45)));
    },
    finish() {
      axe.rest(room, spot, 'standing', 1);
    },
  };
}
