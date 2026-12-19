import { Bone, Group, Skeleton, Vector3 } from 'three';

/**
 * The bones every two-legged character shares: player heroes, rivals and humanoid creatures.
 * Left is the character's own left (+x when it faces +z). The cloak chains hang from the chest.
 */
export const HUMANOID_BONES = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'shoulderL',
  'upperArmL',
  'forearmL',
  'handL',
  'shoulderR',
  'upperArmR',
  'forearmR',
  'handR',
  'thighL',
  'shinL',
  'footL',
  'thighR',
  'shinR',
  'footR',
  'cloakBack1',
  'cloakBack2',
  'cloakBack3',
  'cloakL1',
  'cloakL2',
  'cloakL3',
  'cloakR1',
  'cloakR2',
  'cloakR3',
] as const;

export type BoneName = (typeof HUMANOID_BONES)[number];

/** Body measurements in metres. A class sets them; a look nudges them. */
export interface Proportions {
  /** Standing height to the crown of the head. */
  height: number;
  /** Hip joint height as a share of the height (long-legged elves near 0.55, dwarves 0.42). */
  legShare: number;
  shoulderWidth: number;
  hipWidth: number;
  /** Half the head's height. Small folk carry larger heads for their size. */
  headSize: number;
  /** Thickness of limbs and torso against an average human (1). */
  girth: number;
  /** Arm length, shoulder to wrist, as a share of the height. */
  armShare: number;
  /** Where the cloak's hem falls, as a height above the ground. */
  cloakHem: number;
}

/** Where each bone's joint sits in the rest pose, and where its segment ends. */
export interface RestJoint {
  head: Vector3;
  tail: Vector3;
}

export interface HumanoidSkeleton {
  readonly root: Group;
  readonly skeleton: Skeleton;
  readonly bones: Record<BoneName, Bone>;
  readonly rest: Record<BoneName, RestJoint>;
  readonly proportions: Proportions;
  index(name: string): number;
}

interface Layout {
  parent: BoneName | null;
  head: Vector3;
  tail: Vector3;
}

/** Joint positions in the rest pose: standing, arms hanging a little away from the body. */
function layout(p: Proportions): Record<BoneName, Layout> {
  const hipY = p.height * p.legShare;
  const headTop = p.height;
  const headCentre = headTop - p.headSize;
  const neckTop = headCentre - p.headSize * 0.72;
  const neckBase = neckTop - p.headSize * 0.55;
  const torso = neckBase - hipY;
  const shoulderY = neckBase - torso * 0.09;
  const arm = p.height * p.armShare;
  const upperArm = arm * 0.53;
  const forearm = arm * 0.47;
  const hand = p.height * 0.1;
  const ankleY = p.height * 0.045;
  const thigh = (hipY - ankleY) * 0.51;
  const s = p.shoulderWidth / 2;
  const h = p.hipWidth / 2;
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const cloakTop = shoulderY - 0.02;
  const cloakDrop = (cloakTop - p.cloakHem) / 3;

  const arms = (side: 1 | -1, suffix: 'L' | 'R') => ({
    [`shoulder${suffix}`]: {
      parent: 'chest',
      head: v(side * s * 0.22, shoulderY + 0.02, 0),
      tail: v(side * s, shoulderY, -0.01),
    },
    [`upperArm${suffix}`]: {
      parent: `shoulder${suffix}`,
      head: v(side * s, shoulderY, -0.01),
      tail: v(side * (s + 0.04), shoulderY - upperArm, -0.02),
    },
    [`forearm${suffix}`]: {
      parent: `upperArm${suffix}`,
      head: v(side * (s + 0.04), shoulderY - upperArm, -0.02),
      tail: v(side * (s + 0.06), shoulderY - upperArm - forearm, 0.02),
    },
    [`hand${suffix}`]: {
      parent: `forearm${suffix}`,
      head: v(side * (s + 0.06), shoulderY - upperArm - forearm, 0.02),
      tail: v(side * (s + 0.065), shoulderY - upperArm - forearm - hand, 0.03),
    },
  });

  const legs = (side: 1 | -1, suffix: 'L' | 'R') => ({
    [`thigh${suffix}`]: {
      parent: 'hips',
      head: v(side * h, hipY - 0.03, 0),
      tail: v(side * h * 0.95, hipY - 0.03 - thigh, 0.015),
    },
    [`shin${suffix}`]: {
      parent: `thigh${suffix}`,
      head: v(side * h * 0.95, hipY - 0.03 - thigh, 0.015),
      tail: v(side * h * 0.92, ankleY, -0.01),
    },
    [`foot${suffix}`]: {
      parent: `shin${suffix}`,
      head: v(side * h * 0.92, ankleY, -0.01),
      tail: v(side * h * 0.95, 0.01, p.height * 0.13),
    },
  });

  const chain = (name: string, x: number, z: number) => ({
    [`${name}1`]: {
      parent: 'chest',
      head: v(x, cloakTop, z),
      tail: v(x * 1.1, cloakTop - cloakDrop, z - 0.03),
    },
    [`${name}2`]: {
      parent: `${name}1`,
      head: v(x * 1.1, cloakTop - cloakDrop, z - 0.03),
      tail: v(x * 1.2, cloakTop - cloakDrop * 2, z - 0.06),
    },
    [`${name}3`]: {
      parent: `${name}2`,
      head: v(x * 1.2, cloakTop - cloakDrop * 2, z - 0.06),
      tail: v(x * 1.3, p.cloakHem, z - 0.09),
    },
  });

  return {
    hips: { parent: null, head: v(0, hipY, 0), tail: v(0, hipY + torso * 0.22, 0) },
    spine: {
      parent: 'hips',
      head: v(0, hipY + torso * 0.22, 0),
      tail: v(0, hipY + torso * 0.52, 0),
    },
    chest: { parent: 'spine', head: v(0, hipY + torso * 0.52, 0), tail: v(0, neckBase, 0) },
    neck: { parent: 'chest', head: v(0, neckBase, -0.01), tail: v(0, neckTop, 0) },
    head: { parent: 'neck', head: v(0, neckTop, 0), tail: v(0, headTop, 0) },
    ...arms(1, 'L'),
    ...arms(-1, 'R'),
    ...legs(1, 'L'),
    ...legs(-1, 'R'),
    ...chain('cloakBack', 0, -0.2 * p.girth),
    ...chain('cloakL', s * 0.9, -0.12 * p.girth),
    ...chain('cloakR', -s * 0.9, -0.12 * p.girth),
  } as Record<BoneName, Layout>;
}

/**
 * Builds the bones in their rest pose. Every bone rests with no rotation, so a pose is written
 * as plain angles: for a bone hanging down (a leg, an arm) a negative x swings it forward; for a
 * bone pointing up (spine, neck) a positive x bends it forward.
 */
export function buildHumanoidSkeleton(p: Proportions): HumanoidSkeleton {
  const plan = layout(p);
  const root = new Group();
  const bones = {} as Record<BoneName, Bone>;
  const rest = {} as Record<BoneName, RestJoint>;
  for (const name of HUMANOID_BONES) {
    const bone = new Bone();
    bone.name = name;
    bones[name] = bone;
    rest[name] = { head: plan[name].head.clone(), tail: plan[name].tail.clone() };
  }
  for (const name of HUMANOID_BONES) {
    const { parent, head } = plan[name];
    const bone = bones[name];
    if (parent) {
      bone.position.copy(head).sub(plan[parent].head);
      bones[parent].add(bone);
    } else {
      bone.position.copy(head);
      root.add(bone);
    }
  }
  root.updateMatrixWorld(true);
  const list = HUMANOID_BONES.map((name) => bones[name]);
  const skeleton = new Skeleton(list);
  return {
    root,
    skeleton,
    bones,
    rest,
    proportions: p,
    index: (name) => HUMANOID_BONES.indexOf(name as BoneName),
  };
}
