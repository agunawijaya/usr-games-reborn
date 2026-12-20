import type * as THREE from 'three';

/**
 * What the renderer needs from any creature, pet or monster: a root to place, the poses it
 * blends (all 0–1) and the eyeshine it turns up when the creature stares out of the dark.
 */
export interface CreaturePose {
  walk: number;
  /** Ears up, head raised, tail stiff: something is out there. */
  alert: number;
  /** Nose to the ground. */
  sniff: number;
  /** A lunge or bite, played as a curve from 0 to 1 and back. */
  attack: number;
  hurt: number;
  /** Folding into shadow and dust; 1 is gone. */
  defeat: number;
}

export interface Creature {
  root: THREE.Group;
  pose: CreaturePose;
  /** The eye material that glows when lantern light meets the eyes from the dark. */
  eyeshine: THREE.MeshStandardMaterial;
  /** The outline light that shows the shape a beat after the eyes (0 off). */
  rim?: { uRim: { value: number }; uRimColour: { value: THREE.Color } };
  update(time: number, dt: number, reduced: boolean): void;
}

export function restPose(): CreaturePose {
  return { walk: 0, alert: 0, sniff: 0, attack: 0, hurt: 0, defeat: 0 };
}
