import { Color, Mesh, MeshPhongMaterial, Vector3 } from 'three';
import { onDetailLayer } from '../../stage/layers';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, bump, line, ramp, surface, sweep } from '../rig/sculpt';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { FieldNoise } from '../../world/noise';
import { Creature, CreatureRig, socketEye, type BonePlan, type CreatureAction } from './kit';

const BARK = new Color(0x6b5240);
const BARK_DARK = new Color(0x2e221b);
const BARK_PALE = new Color(0x9c8672);
const MOSS = new Color(0x5f7a2c);
const MOSS_LIGHT = new Color(0x8fa63e);
const SNOUT = new Color(0x7a4c42);
const IVORY = new Color(0xefe4c8);
const THORN = new Color(0x3a2a20);
const FERN = new Color(0x5f8a2e);
const FUNGUS = new Color(0xe2cfa6);
const EMBER = new Color(0xffa040);

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

function plan(): BonePlan[] {
  const legs = (side: number, suffix: string, front: boolean): BonePlan[] => {
    const z = front ? 0.42 : -0.62;
    const top = front ? 0.95 : 0.92;
    return [
      {
        name: `upper${suffix}`,
        parent: front ? 'chest' : 'pelvis',
        head: v(side * 0.22, top, z),
        tail: v(side * 0.24, 0.5, z + (front ? 0.03 : 0.1)),
      },
      {
        name: `lower${suffix}`,
        parent: `upper${suffix}`,
        head: v(side * 0.24, 0.5, z + (front ? 0.03 : 0.1)),
        tail: v(side * 0.24, 0.1, z + (front ? 0.01 : -0.04)),
      },
      {
        name: `hoof${suffix}`,
        parent: `lower${suffix}`,
        head: v(side * 0.24, 0.1, z + (front ? 0.01 : -0.04)),
        tail: v(side * 0.24, 0, z + 0.06),
      },
    ];
  };
  return [
    { name: 'pelvis', parent: null, head: v(0, 0.98, -0.55), tail: v(0, 1.02, 0) },
    { name: 'chest', parent: 'pelvis', head: v(0, 1.02, 0), tail: v(0, 1.12, 0.5) },
    { name: 'neck', parent: 'chest', head: v(0, 1.1, 0.5), tail: v(0, 1.02, 0.8) },
    { name: 'head', parent: 'neck', head: v(0, 1.02, 0.8), tail: v(0, 0.72, 1.45) },
    { name: 'earL', parent: 'head', head: v(0.17, 1.13, 0.86), tail: v(0.32, 1.24, 0.74) },
    { name: 'earR', parent: 'head', head: v(-0.17, 1.13, 0.86), tail: v(-0.32, 1.24, 0.74) },
    { name: 'tail', parent: 'pelvis', head: v(0, 1.0, -0.98), tail: v(0, 0.84, -1.16) },
    ...legs(1, 'FL', true),
    ...legs(-1, 'FR', true),
    ...legs(1, 'BL', false),
    ...legs(-1, 'BR', false),
  ];
}

const bark = new FieldNoise('thornback-bark');

/** The height of the top of the back along its length, as the body's spine and profile make it. */
function backHeight(z: number): number {
  const line: [number, number][] = [
    [-0.9, 1.28],
    [-0.46, 1.34],
    [-0.09, 1.47],
    [0.24, 1.7],
    [0.5, 1.66],
    [0.72, 1.48],
  ];
  if (z <= line[0]![0]) return line[0]![1];
  for (let k = 0; k < line.length - 1; k++) {
    const [z0, y0] = line[k]!;
    const [z1, y1] = line[k + 1]!;
    if (z <= z1) return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
  }
  return line.at(-1)![1];
}

/** Bark plates split by dark cracks, paler on the ridges, moss creeping over what faces the sky. */
const barkPaint: Painter = (info, out) => {
  const p = info.position;
  const plates = bark.at(p.x * 7 + p.z * 2, p.y * 9 + p.z * 5);
  const crack = Math.max(0, 0.16 - Math.abs(plates - 0.5)) / 0.16;
  out
    .copy(BARK)
    .lerp(BARK_PALE, Math.max(0, plates - 0.55) * 1.5)
    .lerp(BARK_DARK, crack * 0.85);
  const moss = Math.max(0, info.normal.y - 0.42) * (0.6 + bark.at(p.x * 3 + 40, p.z * 3) * 0.8);
  if (moss > 0.08)
    out.lerp(bark.at(p.x * 9, p.z * 9) > 0.5 ? MOSS : MOSS_LIGHT, Math.min(1, moss * 2));
  out.multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.25);
};

/**
 * The thornback boar: a forest guardian of bark and moss, a metre and a quarter at the shoulder,
 * with a ridge of thorns, ivory tusks, a fern on its back and ember eyes deep under a brow of
 * bark. Gruff, a little comic: it snorts and flicks its leaf ears. It never bleeds; a beaten one
 * backs off into the trees.
 */
export class Thornback extends Creature {
  /** The wet nose and the tusks: glossy, so they catch the light. */
  private readonly gloss = new MeshBuilder();
  private snortAt = 0;

  constructor() {
    super(new CreatureRig(plan()));
    const builder = new SkinBuilder(this.rig);
    this.sculptBody(builder);
    this.sculptHead(builder);
    this.sculptLegs(builder);
    this.sculptPlates(builder);
    this.sculptBackGrowth(builder);
    this.finish(builder.build());
    const glossy = new Mesh(
      this.gloss.build(),
      new MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: 0x8a8070 }),
    );
    glossy.position.copy(this.rig.rest.head!.head).negate();
    glossy.castShadow = true;
    this.rig.bones.head!.add(glossy);
    onDetailLayer(glossy);
    this.addEyes();
  }

  private sculptBody(builder: SkinBuilder): void {
    const spine = [
      v(0, 0.98, -1.02),
      v(0, 1.0, -0.78),
      v(0, 1.0, -0.4),
      v(0, 1.03, 0),
      v(0, 1.12, 0.36),
      v(0, 1.1, 0.62),
      v(0, 1.03, 0.84),
    ];
    const smooth: Vector3[] = [];
    for (let k = 0; k < spine.length - 1; k++)
      smooth.push(...line(spine[k]!, spine[k + 1]!, 4).slice(k === 0 ? 0 : 1));
    // [t, side, up, down]: a heavy barrel slung low between short legs, the hump over the shoulders.
    // A lean rump and a tucked flank, all the mass forward in the shoulders and the hump.
    const keys = [
      [0, 0.17, 0.16, 0.17],
      [0.1, 0.34, 0.3, 0.4],
      [0.3, 0.4, 0.33, 0.46],
      [0.5, 0.48, 0.44, 0.58],
      [0.68, 0.52, 0.6, 0.6],
      [0.82, 0.44, 0.56, 0.5],
      [0.93, 0.36, 0.38, 0.42],
      [1, 0.31, 0.3, 0.34],
    ];
    const at = (t: number) => {
      for (let k = 0; k < keys.length - 1; k++) {
        const a = keys[k]!;
        const b = keys[k + 1]!;
        if (t <= b[0]!) {
          const s = (t - a[0]!) / (b[0]! - a[0]!);
          const e = s * s * (3 - 2 * s);
          return [
            a[1]! + (b[1]! - a[1]!) * e,
            a[2]! + (b[2]! - a[2]!) * e,
            a[3]! + (b[3]! - a[3]!) * e,
          ];
        }
      }
      return keys.at(-1)!.slice(1);
    };
    const body = sweep(smooth, {
      sides: 30,
      front: v(0, 1, 0),
      capStart: true,
      radius: (t, angle) => {
        const [side, up, down] = at(t) as [number, number, number];
        const vertical = Math.cos(angle) > 0 ? up : down;
        const r =
          (side * vertical) /
          Math.sqrt((vertical * Math.sin(angle)) ** 2 + (side * Math.cos(angle)) ** 2);
        return r * (1 + (bark.at(t * 30, angle * 3) - 0.5) * 0.06);
      },
    });
    builder.add(body, {
      bind: nearestBones(this.rig, ['pelvis', 'chest', 'neck', 'tail'], 4),
      paint: barkPaint,
    });
    const tail = sweep([v(0, 1.0, -0.98), v(0, 0.92, -1.12), v(0.03, 0.8, -1.18)], {
      sides: 6,
      radius: (t) => 0.035 * (1 - t * 0.5),
      capEnd: true,
    });
    builder.add(tail, { bind: rigid('tail'), paint: barkPaint });
    for (let k = 0; k < 4; k++) {
      const leaf = surface(3, 4, (a, b, out) => {
        const angle = k * 1.6;
        out.set(
          0.03 + Math.cos(angle) * b * 0.09 + (a - 0.5) * 0.04,
          0.8 - b * 0.06,
          -1.18 + Math.sin(angle) * b * 0.09,
        );
      });
      builder.add(leaf, { bind: rigid('tail'), paint: FERN });
    }
  }

  private sculptHead(builder: SkinBuilder): void {
    // A short, heavy wedge: broad jowls behind, tapering to the snout.
    const path = [v(0, 1.04, 0.74), v(0, 1.0, 0.94), v(0, 0.9, 1.12), v(0, 0.78, 1.3)];
    const head = sweep(path, {
      sides: 22,
      front: v(0, 1, 0),
      capEnd: true,
      radius: (t, angle) => {
        const r = 0.34 - t * 0.2 + bump(t, 0.1, 0.55) * 0.03;
        const below = Math.max(0, -Math.cos(angle));
        // Deep in the jaw, flatter on top: a boar's wedge.
        return r * (1 + below * 0.22 * (1 - t)) * (Math.abs(Math.sin(angle)) > 0.6 ? 0.92 : 1);
      },
    });
    builder.add(head, {
      bind: rigid('head'),
      paint: (info, out) => {
        barkPaint(info, out);
        const mouth =
          info.along > 0.55 &&
          Math.abs(info.position.y - (0.88 - info.along * 0.2)) < 0.012 &&
          Math.abs(info.position.x) > 0.07;
        if (mouth) out.copy(BARK_DARK);
      },
    });
    // The snout: a wet, dark disc with two nostrils, glossy so it catches the light.
    this.gloss.add(
      blob(v(0, 0.79, 1.33), v(0.13, 0.1, 0.035), [18, 10], (d, out) => {
        if (d.z < 0) out.z *= 2.5;
      }),
      (info, out) => {
        out.copy(SNOUT).multiplyScalar(0.75 + Math.max(0, info.normal.y) * 0.3);
        const nostril =
          Math.abs(Math.abs(info.position.x) - 0.05) < 0.025 &&
          Math.abs(info.position.y - 0.785) < 0.03 &&
          info.normal.z > 0.7;
        if (nostril) out.set(0x1e100c);
      },
    );
    // The brow: a heavy shelf of bark over each eye, so the eyes sit in shadow.
    for (const side of [1, -1]) {
      const brow = sweep(
        [v(side * 0.06, 1.12, 0.96), v(side * 0.16, 1.11, 0.94), v(side * 0.25, 1.05, 0.86)],
        {
          sides: 8,
          radius: (t) => 0.045 + bump(t, 0, 1) * 0.02,
          capStart: true,
          capEnd: true,
        },
      );
      builder.add(brow, {
        bind: rigid('head'),
        paint: (info, out) =>
          out.copy(BARK_PALE).lerp(BARK_DARK, Math.max(0, -info.normal.y) * 0.8),
      });
      const tusk = sweep(
        [
          v(side * 0.1, 0.72, 1.2),
          v(side * 0.16, 0.77, 1.28),
          v(side * 0.21, 0.89, 1.28),
          v(side * 0.2, 0.99, 1.2),
        ],
        {
          sides: 10,
          radius: (t) => 0.036 * (1 - t * 0.85),
          capEnd: true,
        },
      );
      this.gloss.add(tusk, (info, out) => out.copy(IVORY).multiplyScalar(0.8 + info.along * 0.2));
      const ear = surface(5, 6, (a, b, out) => {
        const width = Math.sin(b * Math.PI) * 0.09;
        out.set(
          side * (0.17 + b * 0.17),
          1.13 + b * 0.11 + (a - 0.5) * 0.02,
          0.86 - b * 0.1 + (a - 0.5) * width * 2,
        );
      });
      builder.add(ear, {
        bind: rigid(side > 0 ? 'earL' : 'earR'),
        paint: (info, out) => {
          out.copy(info.normal.y > 0 ? MOSS : SNOUT).multiplyScalar(0.9);
          if (Math.abs(info.around - 0.5) < 0.08) out.multiplyScalar(0.7);
        },
      });
    }
  }

  private sculptLegs(builder: SkinBuilder): void {
    for (const suffix of ['FL', 'FR', 'BL', 'BR']) {
      const upper = this.rig.rest[`upper${suffix}`]!;
      const lower = this.rig.rest[`lower${suffix}`]!;
      const hoof = this.rig.rest[`hoof${suffix}`]!;
      const front = suffix.startsWith('F');
      const path = [
        ...line(upper.head.clone().add(v(0, 0.08, 0)), upper.tail, 5),
        ...line(lower.head, lower.tail, 5).slice(1),
      ];
      const leg = sweep(path, {
        sides: 12,
        radius: (t) => (t < 0.5 ? (front ? 0.19 : 0.21) - t * 0.16 : 0.115 - (t - 0.5) * 0.07),
      });
      builder.add(leg, {
        bind: nearestBones(
          this.rig,
          [front ? 'chest' : 'pelvis', `upper${suffix}`, `lower${suffix}`],
          5,
        ),
        paint: barkPaint,
      });
      const cloven = sweep(
        line(
          hoof.head.clone().add(v(0, 0.02, 0)),
          hoof.head
            .clone()
            .setY(0.005)
            .add(v(0, 0, 0.05)),
          3,
        ),
        {
          sides: 10,
          radius: (t, angle) =>
            (0.085 + t * 0.014) *
            (Math.abs(Math.sin(angle)) < 0.15 && Math.cos(angle) > 0 ? 0.6 : 1),
          capEnd: true,
        },
      );
      builder.add(cloven, { bind: rigid(`hoof${suffix}`), paint: BARK_DARK });
    }
  }

  /** Thorns along the spine, a fern on the hump, bracket fungus on the flank. */
  /**
   * Plates of bark along the back like shingles, the front one over the next: the boar's armour.
   * Each is a curved shield, pale and mossy on top, dark at its lifted rim.
   */
  private sculptPlates(builder: SkinBuilder): void {
    const plates = 10;
    for (let k = 0; k < plates; k++) {
      const t = k / (plates - 1);
      const z = 0.62 - t * 1.5;
      const ridge = backHeight(z) + 0.025;
      const width = 0.34 + Math.exp(-((z - 0.3) ** 2) / 0.2) * 0.16;
      const length = 0.27;
      const plate = surface(10, 5, (a, b, out) => {
        const across = (a - 0.5) * 2;
        const drop = across * across * 0.16 + (b - 0.5) * 0.04;
        out.set(
          across * width,
          ridge - drop + b * 0.04 - Math.abs(across) * 0.02,
          z + (0.5 - b) * length,
        );
        // The rear edge lifts off the hide.
        out.y += b * b * 0.03;
      });
      builder.add(plate, {
        bind: rigid(z > 0 ? 'chest' : 'pelvis'),
        paint: (info, out) => {
          barkPaint(info, out);
          if (info.along > 0.78) out.lerp(BARK_DARK, 0.6);
        },
      });
    }
  }

  private sculptBackGrowth(builder: SkinBuilder): void {
    for (let k = 0; k < 17; k++) {
      const t = k / 16;
      const z = -0.85 + t * 1.55;
      const y = backHeight(z) + 0.06;
      const height = 0.05 + bump(t, 0.3, 0.95) * 0.1;
      const lean = -0.25;
      const thorn = sweep(line(v(0, y - 0.06, z), v(0, y + height, z + lean * height), 3), {
        sides: 6,
        radius: (s) => 0.035 * (1 - s),
        capEnd: true,
      });
      builder.add(thorn, { bind: rigid(z > 0 ? 'chest' : 'pelvis'), paint: THORN });
    }
    for (let k = 0; k < 6; k++) {
      const angle = (k / 6) * Math.PI * 2 + 0.3;
      const frond = surface(8, 10, (a, b, out) => {
        const reach = b * 0.42;
        const leaflets = Math.abs(Math.sin(b * Math.PI * 7)) * 0.05 * (1 - b);
        const across = (a - 0.5) * 2 * (0.025 + leaflets);
        out.set(
          0.05 + Math.cos(angle) * reach + Math.sin(angle) * across,
          1.64 + Math.sin(b * Math.PI * 0.8) * 0.22 - b * b * 0.18,
          0.18 + Math.sin(angle) * reach - Math.cos(angle) * across,
        );
      });
      builder.add(frond, {
        bind: rigid('chest'),
        paint: (info, out) => out.copy(FERN).multiplyScalar(0.75 + info.along * 0.4),
        sway: (info) => info.along,
      });
    }
    for (const [x, y, z, size] of [
      [0.42, 0.95, -0.2, 0.09],
      [0.4, 0.86, -0.1, 0.07],
      [-0.44, 0.98, 0.05, 0.08],
    ] as const) {
      const shelf = surface(10, 4, (a, b, out) => {
        const angle = (a - 0.5) * Math.PI;
        out.set(
          x + Math.sign(x) * Math.cos(angle) * b * size * 0.7,
          y + (1 - b) * 0.01 - b * b * 0.02,
          z + Math.sin(angle) * b * size,
        );
      });
      builder.add(shelf, {
        bind: rigid(z > 0 ? 'chest' : 'pelvis'),
        paint: (info, out) => out.copy(FUNGUS).multiplyScalar(0.8 + info.along * 0.25),
      });
    }
  }

  private addEyes(): void {
    for (const side of [1, -1]) {
      // Under the brow, but far enough out that an eye shows from above and from the front.
      const centre = v(side * 0.2, 1.02, 0.97);
      const facing = v(side * 0.6, 0.05, 0.8).normalize();
      const eye = socketEye(
        centre.clone().sub(this.rig.rest.head!.head),
        0.044,
        EMBER,
        facing,
        0.6,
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
    const breath = Math.sin(now * 2.1);
    let stride = Math.min(1, this.speed / 1.5);
    const phase = now * (4 + this.speed * 3);
    let headPitch = Math.sin(now * 0.8) * 0.04 + breath * 0.015;
    let headYaw = Math.sin(now * 0.33) * 0.12;
    let lunge = 0;
    let crouch = 0;
    let earsBack = 0;

    // Every few seconds a snort: a sharp toss of the head.
    if (now > this.snortAt + 4.5) this.snortAt = now;
    const snort = bump(now - this.snortAt, 0, 0.35);
    headPitch -= snort * 0.18;

    if (action === 'attack') {
      // Head down, weight back, then a drive forward and an upward rip of the tusks.
      const brace = bump(progress, 0, 0.55);
      const drive = ramp(progress, 0.3, 0.5) * (1 - ramp(progress, 0.65, 1));
      const rip = bump(progress, 0.42, 0.72);
      headPitch += brace * 0.4 - rip * 0.75;
      crouch = brace * 0.08;
      lunge = drive * 0.7 - brace * 0.12;
      earsBack = 1;
      stride = Math.max(stride, drive * 0.8);
    } else if (action === 'hurt') {
      const flinch = bump(progress, 0, 0.6);
      lunge = -flinch * 0.3;
      headPitch -= flinch * 0.3;
      headYaw += flinch * 0.4;
      earsBack = 1;
    } else if (action === 'retreat') {
      headPitch += 0.25;
      earsBack = 1;
    }

    b.pelvis!.position.z += lunge;
    b.pelvis!.position.y += -crouch + Math.abs(Math.sin(phase)) * 0.03 * stride + breath * 0.006;
    b.pelvis!.rotation.x = crouch * 0.6 - lunge * 0.05;
    b.chest!.rotation.x = -breath * 0.012 - crouch * 0.4;
    b.neck!.rotation.x = headPitch * 0.4;
    b.neck!.rotation.y = headYaw * 0.5;
    b.head!.rotation.x = headPitch;
    b.head!.rotation.y = headYaw * 0.5;
    for (const [suffix, offset] of [
      ['FL', 0],
      ['BR', 0],
      ['FR', Math.PI],
      ['BL', Math.PI],
    ] as const) {
      const swing = Math.sin(phase + offset) * 0.5 * stride;
      const lift = Math.max(0, Math.cos(phase + offset)) * 0.7 * stride;
      const front = suffix.startsWith('F');
      b[`upper${suffix}`]!.rotation.x = -swing + (front ? -crouch * 1.5 : crouch * 1.2);
      b[`lower${suffix}`]!.rotation.x =
        (front ? -lift : lift) * 0.8 + (front ? crouch * 0.8 : -crouch);
      b[`hoof${suffix}`]!.rotation.x = front ? lift * 0.6 : -lift * 0.4;
    }
    const flick = bump((now * 0.7) % 3, 0, 0.25);
    b.earL!.rotation.set(-earsBack * 0.5, 0, flick * 0.6 - earsBack * 0.3);
    b.earR!.rotation.set(
      -earsBack * 0.5,
      0,
      -bump(((now + 1.3) * 0.7) % 3, 0, 0.25) * 0.6 + earsBack * 0.3,
    );
    b.tail!.rotation.set(0.2, Math.sin(now * 3.2) * 0.4, 0);
  }
}
