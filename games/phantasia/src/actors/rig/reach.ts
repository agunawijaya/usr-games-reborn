import { Quaternion, Vector3, type Bone } from 'three';

const shoulder = new Vector3();
const toTarget = new Vector3();
const pole = new Vector3();
const elbow = new Vector3();
const wanted = new Vector3();
const parentTurn = new Quaternion();
const solved = new Quaternion();

/**
 * Two-bone reach: turns an upper limb and its lower limb so the end of the lower one lands on
 * `target` (world space), bending towards `poleDirection`. `weight` blends from the current pose,
 * so a stance can fade in and out. Used for a hand on a pommel, fists on hips, a grip on a staff.
 */
export function reach(
  upper: Bone,
  lower: Bone,
  restUpper: Vector3,
  restLower: Vector3,
  target: Vector3,
  poleDirection: Vector3,
  weight: number,
): void {
  if (weight <= 0) return;
  const a = restUpper.length();
  const b = restLower.length();
  upper.updateWorldMatrix(true, false);
  upper.getWorldPosition(shoulder);
  toTarget.subVectors(target, shoulder);
  const distance = Math.min(Math.max(toTarget.length(), Math.abs(a - b) + 1e-3), (a + b) * 0.995);
  toTarget.normalize();
  const cosine = (a * a + distance * distance - b * b) / (2 * a * distance);
  const angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
  pole.copy(poleDirection).addScaledVector(toTarget, -poleDirection.dot(toTarget)).normalize();
  elbow
    .copy(shoulder)
    .addScaledVector(toTarget, Math.cos(angle) * a)
    .addScaledVector(pole, Math.sin(angle) * a);

  turnTowards(upper, restUpper, wanted.subVectors(elbow, shoulder).normalize(), weight);
  upper.updateWorldMatrix(false, false);
  lower.updateWorldMatrix(false, false);
  const end = shoulder.clone().addScaledVector(toTarget, distance);
  turnTowards(lower, restLower, wanted.subVectors(end, elbow).normalize(), weight);
  lower.updateWorldMatrix(false, true);
}

/** Rotates `bone` so its rest direction points along `worldDirection`. */
function turnTowards(
  bone: Bone,
  restDirection: Vector3,
  worldDirection: Vector3,
  weight: number,
): void {
  bone.parent!.getWorldQuaternion(parentTurn);
  const local = worldDirection.clone().applyQuaternion(parentTurn.invert());
  solved.setFromUnitVectors(restDirection.clone().normalize(), local);
  bone.quaternion.slerp(solved, weight);
}
