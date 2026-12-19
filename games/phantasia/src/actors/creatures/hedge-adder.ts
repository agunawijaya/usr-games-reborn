import { Color, Vector3 } from 'three';
import { blob, bump, ramp, surface, sweep } from '../rig/sculpt';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { Creature, CreatureRig, socketEye, type BonePlan, type CreatureAction } from './kit';

const BACK = new Color(0x8a8248);
const BACK_DARK = new Color(0x3a3420);
const ZIGZAG = new Color(0x2c2618);
const BELLY = new Color(0xd8c99a);
const EYE = new Color(0xd99a2a);
const TONGUE = new Color(0x9a2f3a);

const SEGMENTS = 16;
const SEGMENT_LENGTH = 0.2;
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A straight chain at rest, head at the front (+z), the tail running back. */
function plan(): BonePlan[] {
  const bones: BonePlan[] = [];
  for (let k = 0; k < SEGMENTS; k++) {
    bones.push({
      name: `seg${k}`,
      parent: k === 0 ? null : `seg${k - 1}`,
      head: v(0, 0.09, -k * SEGMENT_LENGTH),
      tail: v(0, 0.09, -(k + 1) * SEGMENT_LENGTH),
    });
  }
  bones.push({ name: 'head', parent: 'seg0', head: v(0, 0.09, 0), tail: v(0, 0.08, 0.2) });
  bones.push({ name: 'tongue', parent: 'head', head: v(0, 0.06, 0.2), tail: v(0, 0.06, 0.32) });
  return bones;
}

/** Olive back with a dark zigzag running its length, pale belly scales. */
const scales: Painter = (info, out) => {
  const p = info.position;
  const up = info.normal.y;
  if (up < -0.35) {
    out.copy(BELLY).multiplyScalar(Math.abs(Math.sin(p.z * 70)) < 0.15 ? 0.78 : 1);
    return;
  }
  out.copy(BACK).lerp(BACK_DARK, Math.max(0, -up) * 0.7);
  const zig = Math.abs(((((p.z * 5) % 1) + 1) % 1) - 0.5) * 0.12 - 0.03;
  if (Math.abs(p.x - zig) < 0.028 && up > 0.3) out.copy(ZIGZAG);
  const fleck = Math.abs(Math.sin(p.z * 160) * Math.sin(p.x * 160));
  if (fleck > 0.85) out.multiplyScalar(0.85);
};

/**
 * The hedge adder: a long olive snake with a dark zigzag down its back, at home in the meadow
 * hedges of the Heartland and the Ember Wood. It rears its head in an S to watch, sways, flicks
 * its tongue, and strikes from the curve. Amber eyes sit under raised brow scales.
 */
export class HedgeAdder extends Creature {
  constructor() {
    super(new CreatureRig(plan()));
    const builder = new SkinBuilder(this.rig);
    const length = SEGMENTS * SEGMENT_LENGTH;
    const path = Array.from({ length: SEGMENTS * 3 + 1 }, (_, k) =>
      v(0, 0.09, -(k / (SEGMENTS * 3)) * length),
    );
    const body = sweep(path, {
      sides: 14,
      front: v(0, 1, 0),
      capEnd: true,
      radius: (t, angle) => {
        const r = 0.07 + bump(t, 0, 0.75) * 0.06 - ramp(t, 0.7, 1) * 0.06;
        // Flat below, slightly wider than tall.
        const below = Math.cos(angle) < -0.5 ? 0.82 : 1;
        return Math.max(0.006, r) * (Math.abs(Math.sin(angle)) > 0.7 ? 1.1 : 1) * below;
      },
    });
    builder.add(body, {
      bind: nearestBones(
        this.rig,
        Array.from({ length: SEGMENTS }, (_, k) => `seg${k}`),
        4,
      ),
      paint: scales,
    });
    const head = blob(v(0, 0.1, 0.1), v(0.1, 0.065, 0.14), [16, 10], (d, out) => {
      // A broad jaw behind, a rounded snout in front, a flat crown.
      if (d.z < 0) out.x *= 1.18;
      if (d.y > 0.3) out.y *= 0.75;
      if (d.z > 0.6) out.x *= 0.85;
    });
    builder.add(head, {
      bind: rigid('head'),
      paint: (info, out) => {
        scales(info, out);
        const mouth = Math.abs(info.position.y - 0.085) < 0.006 && info.position.z > 0.08;
        if (mouth) out.copy(BACK_DARK);
      },
    });
    for (const side of [1, -1]) {
      const brow = sweep(
        [v(side * 0.05, 0.142, 0.08), v(side * 0.068, 0.145, 0.12), v(side * 0.055, 0.14, 0.17)],
        {
          sides: 6,
          radius: (t) => 0.014 + bump(t, 0, 1) * 0.006,
          capStart: true,
          capEnd: true,
        },
      );
      builder.add(brow, { bind: rigid('head'), paint: BACK });
    }
    const tongue = surface(2, 8, (u, w, out) => {
      const fork = w > 0.6 ? (w - 0.6) * (u - 0.5) * 0.12 : 0;
      out.set((u - 0.5) * 0.008 + fork, 0.075, 0.18 + w * 0.13);
    });
    builder.add(tongue, { bind: rigid('tongue'), paint: TONGUE });
    this.finish(builder.build());
    for (const side of [1, -1]) {
      const eye = socketEye(
        v(side * 0.068, 0.025, 0.035),
        0.017,
        EYE,
        v(side, 0.15, 0.6).normalize(),
        0,
      );
      this.rig.bones.head!.add(eye);
    }
  }

  protected animate(
    now: number,
    _delta: number,
    action: CreatureAction | null,
    progress: number,
  ): void {
    const b = this.rig.bones;
    const travel = this.speed > 0.05 ? now * 6 : 0;
    let strike = 0;
    let recoil = 0;
    if (action === 'attack') strike = bump(progress, 0.2, 0.75);
    if (action === 'hurt') recoil = bump(progress, 0, 1);
    // The neck falls from the raised head down to the ground in a gentle S, then lies in curves.
    const neckPitch = [-0.36, -0.36, -0.3, -0.2];
    const neckYaw = [0.25, -0.45, 0.4, -0.2];
    const straighten = 1 - strike * 0.6;
    let rise = 0;
    let slope = 0;
    for (let k = 0; k < neckPitch.length; k++) {
      slope += neckPitch[k]! * straighten;
      rise += Math.sin(-slope) * SEGMENT_LENGTH;
    }
    for (let k = 0; k < SEGMENTS; k++) {
      const bone = b[`seg${k}`]!;
      const sway = Math.sin(now * 1.3 - k * 0.5) * 0.05;
      if (k < neckPitch.length) {
        bone.rotation.set(
          neckPitch[k]! * straighten + recoil * 0.1,
          neckYaw[k]! * straighten + sway + Math.sin(now * 0.9) * 0.06,
          0,
        );
      } else if (k === neckPitch.length) {
        bone.rotation.set(-slope, sway, 0);
      } else {
        const curve = Math.sin(k * 0.95 + 0.6 + travel * 0.4) * (this.speed > 0.05 ? 0.5 : 0.45);
        bone.rotation.set(0, curve + sway, 0);
      }
    }
    b.seg0!.position.y += rise;
    b.seg0!.position.z += strike * 0.35 - recoil * 0.15;
    b.head!.rotation.set(
      -neckPitch[0]! * straighten + 0.12 - strike * 0.2 + recoil * 0.3,
      -neckYaw[0]! * 0.6 + Math.sin(now * 0.6) * 0.12,
      0,
    );
    const flick = bump((now * 0.8) % 2.2, 0, 0.4);
    b.tongue!.scale.setScalar(0.2 + flick * 0.8);
    b.tongue!.rotation.x = Math.sin(now * 30) * 0.15 * flick;
  }
}
