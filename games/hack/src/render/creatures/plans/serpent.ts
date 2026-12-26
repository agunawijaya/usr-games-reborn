import * as THREE from 'three';
import { eyes, glowingEyes, onBone, syncHalo, TOOTH } from '../cellar-monsters';
import { contactShadow, part, surface } from '../kit';
import type { Creature } from '../creature';
import { restPose } from '../creature';
import { chain, paint } from '../../sculpt/anatomy';
import type { BoneSpec } from '../../sculpt/body';
import { pose, sculpt } from '../../sculpt/sculpted';
import type { Part, Vec3 } from '../../sculpt/sdf';

/**
 * Long bodies: the snake, the long worm, the great mauve worm, the giant eel. A chain of bones
 * along an S on the floor (raised at the front, like a snake ready to strike), sculpted in one
 * piece, and a slither that travels down the chain.
 */
export interface SerpentSpec {
  id: string;
  length: number;
  /** Body radius at its thickest, in tiles. */
  thickness: number;
  colour: number;
  belly?: number;
  /** Diamonds or rings painted along the back. */
  pattern?: { colour: number; kind: 'diamonds' | 'rings' };
  head: 'snake' | 'eel' | 'maw';
  /** How high the front rises. */
  rear?: number;
  segments?: number;
  eyes: { colour: number; size?: number };
}

export function buildSerpent(spec: SerpentSpec): Creature {
  const n = spec.segments ?? 9;
  const L = spec.length;
  const T = spec.thickness;
  const rear = spec.rear ?? 0.3;
  const points: Vec3[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    // Tail at the back, head forward; the front third rears up off the floor.
    const z = (0.5 - t) * L * -0.8;
    const x = Math.sin(t * Math.PI * 2.2) * L * 0.1 * (1 - t * 0.5);
    const y = T * 0.9 + Math.max(0, t - 0.65) * L * rear * 1.4;
    points.push([x, y, z]);
  }
  const radius = (t: number) =>
    T *
    (spec.head === 'maw'
      ? 0.85 + Math.sin(t * Math.PI) * 0.2
      : 0.35 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.85) * 0.7);
  const body = chain('seg', 'root', points, radius, spec.colour, T * 0.3);
  const bones: BoneSpec[] = [{ name: 'root', at: points[0]! }, ...body.bones];
  const last = `seg${n}`;
  const tip = points[n]!;
  const prev = points[n - 1]!;
  const dir = new THREE.Vector3(tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]).normalize();
  const headLen = T * (spec.head === 'maw' ? 1.2 : 2.2);
  const headTip: Vec3 = [
    tip[0] + dir.x * headLen,
    tip[1] + dir.y * headLen * 0.3,
    tip[2] + dir.z * headLen,
  ];
  bones.push(
    { name: 'head', parent: last, at: tip },
    { name: 'jaw', parent: 'head', at: [tip[0], tip[1] - T * 0.3, tip[2] + dir.z * T * 0.4] },
  );
  const parts: Part[] = [...body.parts];
  if (spec.head === 'maw') {
    // A worm's front is all mouth: a ringed lip around a dark throat.
    parts.push({
      shape: { kind: 'cone', a: tip, b: headTip, ra: T * 1.1, rb: T * 1.25 },
      bone: 'head',
      colour: spec.belly ?? spec.colour,
      blend: T * 0.3,
    });
    parts.push({
      shape: { kind: 'ellipsoid', c: headTip, r: [T * 0.95, T * 0.95, T * 0.6] },
      bone: 'head',
      colour: 0x1a0c10,
      carve: true,
    } as Part);
  } else {
    parts.push(
      {
        shape: {
          kind: 'ellipsoid',
          c: [tip[0] + dir.x * headLen * 0.45, tip[1] + T * 0.05, tip[2] + dir.z * headLen * 0.45],
          r: [T * 0.95, T * 0.62, headLen * 0.6],
        },
        bone: 'head',
        colour: spec.colour,
        blend: T * 0.4,
      },
      {
        shape: {
          kind: 'cone',
          a: [tip[0], tip[1] - T * 0.35, tip[2] + dir.z * T * 0.5],
          b: [headTip[0], headTip[1] - T * 0.35, headTip[2] - dir.z * T * 0.2],
          ra: T * 0.6,
          rb: T * 0.3,
        },
        bone: 'jaw',
        colour: spec.belly ?? spec.colour,
        blend: T * 0.06,
      },
    );
  }
  if (spec.belly !== undefined)
    points.forEach(
      (p, i) =>
        i > 0 &&
        parts.push(
          paint(
            [p[0], p[1] - radius(i / n) * 0.8, p[2]],
            [radius(i / n) * 0.7, radius(i / n) * 0.3, L * 0.06],
            spec.belly!,
            T * 0.1,
          ),
        ),
    );
  if (spec.pattern)
    points.forEach((p, i) => {
      if (i === 0) return;
      const r = radius(i / n);
      parts.push(
        spec.pattern!.kind === 'rings'
          ? paint(p, [r * 1.05, r * 1.05, L * 0.012], spec.pattern!.colour, T * 0.05)
          : paint(
              [p[0], p[1] + r * 0.8, p[2]],
              [r * 0.45, r * 0.25, r * 0.5],
              spec.pattern!.colour,
              T * 0.08,
              [0, Math.PI / 4, 0],
            ),
      );
    });
  const s = sculpt({
    id: spec.id,
    bones,
    parts,
    cell: Math.max(L, T * 4) / 140,
    roughness: 0.45,
    skinSoftness: T * 0.5,
    detail: { scale: (L / 140) * 6, bump: 0.01, mottle: 0.05 },
  });
  s.root.add(contactShadow(L * 0.2, L * 0.42));
  const shine = glowingEyes(spec.eyes.colour);
  if (spec.head !== 'maw')
    eyes(
      s,
      [T * 0.55, tip[1] + T * 0.32, tip[2] + dir.z * headLen * 0.55],
      T * 0.18 * (spec.eyes.size ?? 1),
      { iris: spec.eyes.colour, shine, turn: 0.8, slit: true, squint: 0.75 },
    );
  else {
    // A ring of teeth inside the maw.
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const t = part(
        new THREE.ConeGeometry(T * 0.08, T * 0.35, 5),
        TOOTH,
        onBone(
          s,
          'head',
          headTip[0] + Math.cos(a) * T * 0.8,
          headTip[1] + Math.sin(a) * T * 0.8,
          headTip[2],
        ),
      );
      t.lookAt(new THREE.Vector3(...headTip));
      s.bones.head!.add(t);
    }
  }
  if (spec.head === 'snake') {
    const tongue = part(
      new THREE.CylinderGeometry(T * 0.03, T * 0.03, T * 0.8, 4).rotateX(Math.PI / 2),
      surface({ colour: 0x9a2a3a, roughness: 0.4 }),
      onBone(s, 'jaw', headTip[0], headTip[1] - T * 0.3, headTip[2]),
    );
    tongue.name = 'tongue';
    s.bones.jaw!.add(tongue);
  }
  const creature: Creature = {
    root: s.root,
    rim: s.rim,
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  let phase = 0;
  creature.update = (time, dt, reduced) => {
    const p = creature.pose;
    phase += dt * (1.2 + p.walk * 6);
    for (let i = 1; i <= n; i += 1)
      pose(
        s,
        `seg${i}`,
        i > n * 0.65 ? -p.alert * 0.12 - p.attack * 0.25 : 0,
        reduced ? 0 : Math.sin(phase - i * 0.8) * 0.18 * (1 - (i / n) * 0.4),
      );
    pose(s, 'head', p.attack * 0.2 - p.alert * 0.1);
    pose(s, 'jaw', p.attack * 0.7);
    const tongue = s.bones.jaw!.getObjectByName('tongue');
    if (tongue) tongue.visible = !reduced && Math.sin(time * 3) > 0.6;
    syncHalo(shine);
  };
  return creature;
}
