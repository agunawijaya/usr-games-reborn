import * as THREE from 'three';
import { contactShadow } from '../creatures/kit';
import { createFill, lightFromCamera, type Fill, type Rim } from '../creatures/rim';
import { buildLantern, type Lantern } from '../props/lantern';
import { buildBody, type HeroBody } from './body';
import type { HeroLook, RoleId } from './look';
import { OUTFITS } from './outfits';

/**
 * The hero as the renderer uses it: the dressed body, the lantern in the left hand, and a small
 * set of poses blended by weight. Poses are plain numbers so scenes and the game drive them the
 * same way, and reduced motion simply stops the secondary motion.
 */
export interface HeroPose {
  /** Walk cycle strength, 0 standing to 1 striding. */
  walk: number;
  /** Bracing: lantern raised high, weight back, the other hand up. */
  brace: number;
  /** Drinking: the right hand brings a bottle to the mouth and the head tips back. */
  drink: number;
  /** Head turn in radians, left positive. */
  look: number;
}

export interface Hero {
  root: THREE.Group;
  body: HeroBody;
  lantern: Lantern;
  pose: HeroPose;
  /** The right hand, where bottles, weapons and the camera are held. */
  rightHand: THREE.Object3D;
  /** The camera-side fill and outline rim that keep the hero readable when backlit. */
  fill: Fill;
  rim: Rim;
  update(time: number, dt: number, reduced: boolean): void;
}

// Held up and out, at chest height: it lights the face and throws the light further.
const HOLD_LANTERN = { shoulderX: -1.2, shoulderZ: 0.3, elbowX: -1.05 };

/**
 * How each role stands, so the six read as different people before any detail does: the Knight
 * upright with the chest out, the Brawler wide and forward, the Hunter low and ready, the Mage
 * a little stooped, the Tourist easy with the weight on one hip, the Caver steady.
 */
interface Stance {
  /** Torso lean, forward positive. */
  lean: number;
  /** Feet apart (radians each hip turns out). */
  spread: number;
  /** Knee bend. */
  crouch: number;
  /** Hip sway to one side. */
  sway: number;
  /** Head lift, chin up positive. */
  chin: number;
  /** How far the free arm hangs out from the body. */
  freeArm: number;
}

const STANCES: Record<RoleId, Stance> = {
  caver: { lean: 0.04, spread: 0.05, crouch: 0.06, sway: 0, chin: 0.02, freeArm: 0.14 },
  tourist: { lean: -0.04, spread: 0.05, crouch: 0.02, sway: 0.09, chin: 0.1, freeArm: 0.16 },
  brawler: { lean: 0.14, spread: 0.26, crouch: 0.2, sway: 0, chin: -0.08, freeArm: 0.36 },
  knight: { lean: -0.08, spread: 0.1, crouch: 0.02, sway: 0, chin: 0.14, freeArm: 0.2 },
  hunter: { lean: 0.2, spread: 0.14, crouch: 0.36, sway: 0, chin: 0.06, freeArm: 0.22 },
  mage: { lean: 0.12, spread: 0.04, crouch: 0.06, sway: 0.04, chin: -0.06, freeArm: 0.1 },
};

export function buildHero(look: HeroLook): Hero {
  const outfit = OUTFITS[look.role](look);
  const body = buildBody(look, outfit.colours);
  outfit.dress(body, look);
  const root = new THREE.Group();
  root.add(body.root);
  root.add(contactShadow(0.2, 0.16, 0.6));
  root.scale.setScalar(1.08);

  const lantern = buildLantern();
  const grip = new THREE.Group();
  // In the curl of the fingers, along the hand bone's own axis.
  grip.position.set(0, -0.07, 0.012);
  body.hands.left.add(grip);
  grip.add(lantern.root);

  // The lantern lights the face from below; a warm lift on the skin stands for the light it
  // bounces off the hero's own coat and scarf, so the face reads at gameplay distance. It is a
  // material glow, not a light: every extra light costs a lighting pass on every pixel.
  body.skin.emissive.setHex(0x6a3a1c);
  body.skin.emissiveIntensity = 0.32;
  const stance = STANCES[look.role];

  const pose: HeroPose = { walk: 0, brace: 0, drink: 0, look: 0 };
  let phase = 0;
  let lastHandX = 0;
  const handWorld = new THREE.Vector3();
  const parentQuat = new THREE.Quaternion();
  const yawOnly = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);

  const update = (time: number, dt: number, reduced: boolean) => {
    phase += dt * 9 * pose.walk;
    const stride = Math.sin(phase) * pose.walk;
    const breathe = reduced ? 0 : Math.sin(time * 2.1) * 0.006;

    const crouch = stance.crouch + pose.brace * 0.25;
    // Lower the hips by exactly what the bent legs lose in height, so the feet stay planted.
    const legDrop = 0.325 * (1 - Math.cos(crouch * 0.9));
    body.hips.position.y = 0.4 - Math.abs(Math.cos(phase)) * 0.025 * pose.walk - legDrop;
    body.hips.rotation.z = stance.sway;
    body.torso.rotation.x = stance.lean + pose.walk * 0.08 - pose.brace * 0.1 - pose.drink * 0.08;
    body.torso.rotation.z = -stance.sway * 1.4;
    body.torso.position.y = breathe;
    // Thighs forward and shins back by the same crouch keep both feet on the floor.
    body.hipsJoints.left.rotation.set(
      stride * 0.6 - crouch * 0.9 - pose.brace * 0.2,
      0,
      stance.spread,
    );
    body.hipsJoints.right.rotation.set(
      -stride * 0.6 - crouch * 0.9 + pose.brace * 0.3,
      0,
      -stance.spread,
    );
    body.knees.left.rotation.x =
      Math.max(0, -Math.sin(phase + 0.6)) * 0.9 * pose.walk + crouch * 1.8;
    body.knees.right.rotation.x =
      Math.max(0, Math.sin(phase + 0.6)) * 0.9 * pose.walk + crouch * 1.8;

    // Lantern arm: held out in front, raised higher when bracing.
    // Bracing pushes the lantern out at arm's length, towards whatever is coming.
    body.shoulders.left.rotation.x = HOLD_LANTERN.shoulderX - pose.brace * 0.45 + stride * 0.08;
    body.shoulders.left.rotation.z = HOLD_LANTERN.shoulderZ + pose.brace * 0.3;
    body.elbows.left.rotation.x = HOLD_LANTERN.elbowX + pose.brace * 0.75;

    // Free arm: swings with the stride, comes up to guard when bracing, lifts a bottle to drink.
    // Drinking: upper arm forward and in, forearm folded back so the hand meets the mouth.
    body.shoulders.right.rotation.x = -stride * 0.5 - pose.brace * 0.7 - pose.drink * 1.15;
    body.shoulders.right.rotation.z = -stance.freeArm - pose.brace * 0.35 + pose.drink * 0.42;
    body.elbows.right.rotation.x = -0.25 - pose.brace * 0.9 - pose.drink * 1.75;
    body.head.rotation.y = pose.look;
    body.head.rotation.x = -stance.chin - stance.lean * 0.6 - pose.drink * 0.3 + pose.brace * 0.08;

    // The lantern always hangs plumb from the grip, whatever the arm does.
    grip.updateWorldMatrix(true, false);
    grip.getWorldPosition(handWorld);
    grip.parent!.getWorldQuaternion(parentQuat);
    root.getWorldQuaternion(yawOnly);
    const euler = new THREE.Euler().setFromQuaternion(yawOnly, 'YXZ');
    yawOnly.setFromAxisAngle(up, euler.y);
    grip.quaternion.copy(parentQuat.invert().multiply(yawOnly));
    const handSpeed = dt > 0 ? (handWorld.x - lastHandX) / dt : 0;
    lastHandX = handWorld.x;
    lantern.update(time, dt, reduced ? 0 : handSpeed, reduced);
  };

  // Readable from any side: a soft camera-side fill (raised by the game when the lantern is
  // beyond the hero) and a faint cool rim that parts the hero from the dark behind them.
  const fill = createFill();
  const rim: Rim = { uRim: { value: 0.18 }, uRimColour: { value: new THREE.Color(0x8a9cbc) } };
  lightFromCamera(root, fill, rim);

  return { root, body, lantern, pose, rightHand: body.hands.right, fill, rim, update };
}
