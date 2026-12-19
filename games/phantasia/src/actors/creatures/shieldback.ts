import { Color, Vector3 } from 'three';
import { blob, bump, line, ramp, surface, sweep } from '../rig/sculpt';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { FieldNoise } from '../../world/noise';
import { Creature, CreatureRig, socketEye, type BonePlan, type CreatureAction } from './kit';

const SHELL = new Color(0x3f8050);
const SHELL_SHEEN = new Color(0xb4c84a);
const SHELL_DEEP = new Color(0x1f3a2c);
const SPOT = new Color(0xd9b04a);
const RIM = new Color(0xc9b88a);
const CHITIN = new Color(0x4a3a2a);
const CHITIN_LIGHT = new Color(0x7a6448);
const EYE = new Color(0x7a4a1c);

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Leg roots along the thorax: front, middle, hind. */
const LEG_ROWS = [
  { suffix: '1', z: 0.2, reach: 0.25 },
  { suffix: '2', z: 0.04, reach: 0.02 },
  { suffix: '3', z: -0.12, reach: -0.26 },
];

function plan(): BonePlan[] {
  const bones: BonePlan[] = [
    { name: 'thorax', parent: null, head: v(0, 0.44, 0.02), tail: v(0, 0.46, 0.3) },
    { name: 'abdomen', parent: 'thorax', head: v(0, 0.44, 0.02), tail: v(0, 0.36, -0.62) },
    { name: 'head', parent: 'thorax', head: v(0, 0.42, 0.33), tail: v(0, 0.38, 0.52) },
    { name: 'elytraL', parent: 'thorax', head: v(0.02, 0.6, -0.02), tail: v(0.2, 0.5, -0.64) },
    { name: 'elytraR', parent: 'thorax', head: v(-0.02, 0.6, -0.02), tail: v(-0.2, 0.5, -0.64) },
  ];
  for (const side of [1, -1]) {
    const s = side > 0 ? 'L' : 'R';
    bones.push(
      {
        name: `jaw${s}`,
        parent: 'head',
        head: v(side * 0.06, 0.36, 0.5),
        tail: v(side * 0.02, 0.34, 0.66),
      },
      {
        name: `antenna${s}`,
        parent: 'head',
        head: v(side * 0.08, 0.47, 0.48),
        tail: v(side * 0.24, 0.66, 0.78),
      },
    );
    for (const row of LEG_ROWS) {
      // Short, stout legs set wide: a beetle squats, it does not stilt.
      const root = v(side * 0.16, 0.32, row.z);
      const knee = v(side * 0.33, 0.35, row.z + row.reach * 0.5);
      const foot = v(side * 0.42, 0.02, row.z + row.reach * 0.85);
      bones.push(
        { name: `femur${s}${row.suffix}`, parent: 'thorax', head: root, tail: knee },
        {
          name: `tibia${s}${row.suffix}`,
          parent: `femur${s}${row.suffix}`,
          head: knee,
          tail: foot,
        },
      );
    }
  }
  return bones;
}

const grain = new FieldNoise('shieldback');

/** The wing cases: deep green-bronze, a sheen where they turn from the eye, gold spots, grooves. */
const shellPaint: Painter = (info, out) => {
  const p = info.position;
  out.copy(SHELL).lerp(SHELL_DEEP, Math.max(0, -info.normal.y) * 0.8);
  out.lerp(SHELL_SHEEN, Math.pow(Math.max(0, info.normal.y), 3) * 0.35);
  const groove = Math.abs(Math.sin(Math.abs(p.x) * 70));
  if (groove < 0.12) out.multiplyScalar(0.72);
  const spotCell = grain.at(Math.floor(p.x * 9) * 1.7, Math.floor(p.z * 7) * 2.3);
  const inCell = Math.hypot(((((p.x * 9) % 1) + 1) % 1) - 0.5, ((((p.z * 7) % 1) + 1) % 1) - 0.5);
  if (spotCell > 0.5 && inCell < 0.26 && info.normal.y > 0.1) out.copy(SPOT);
};

const chitinPaint: Painter = (info, out) => {
  out.copy(CHITIN).lerp(CHITIN_LIGHT, Math.max(0, info.normal.y) * 0.5);
};

/**
 * The shieldback beetle of the meadows: knee high, its wing cases a domed bronze-green shell with
 * gold spots, and a round shield of a thorax rimmed in pale horn. It bumbles more than it fights.
 */
export class Shieldback extends Creature {
  constructor() {
    super(new CreatureRig(plan()));
    const builder = new SkinBuilder(this.rig);
    this.sculptShell(builder);
    this.sculptFront(builder);
    this.sculptLegs(builder);
    this.finish(builder.build());
    for (const side of [1, -1]) {
      const head = this.rig.rest.head!.head;
      const eye = socketEye(
        v(side * 0.105, 0.44, 0.45).sub(head),
        0.045,
        EYE,
        v(side, 0.1, 0.5).normalize(),
        0,
      );
      this.rig.bones.head!.add(eye);
    }
  }

  private sculptShell(builder: SkinBuilder): void {
    const belly = blob(v(0, 0.34, -0.24), v(0.22, 0.1, 0.4), [18, 10]);
    builder.add(belly, { bind: rigid('abdomen'), paint: chitinPaint });
    for (const side of [1, -1]) {
      const shell = surface(
        14,
        16,
        (u, w, out) => {
          const across = u * (Math.PI / 2);
          const z = 0.02 - w * 0.68;
          // Widest a third of the way back, rounding off to a blunt tail.
          const radius = 0.34 * Math.sqrt(Math.max(0, 1 - Math.pow((w - 0.38) / 0.66, 2)));
          out.set(side * Math.sin(across) * radius, 0.36 + Math.cos(across) * radius * 0.92, z);
        },
        side < 0,
      );
      builder.add(shell, { bind: rigid(side > 0 ? 'elytraL' : 'elytraR'), paint: shellPaint });
    }
    // The pronotum: a broad round shield over the thorax with a raised pale rim.
    const shield = surface(
      24,
      8,
      (u, w, out) => {
        const angle = (u - 0.5) * Math.PI * 1.3;
        const r = w * 0.27;
        out.set(Math.sin(angle) * r * 1.15, 0.6 - w * w * 0.16, 0.12 + Math.cos(angle) * r * 0.75);
      },
      true,
    );
    builder.add(shield, {
      bind: rigid('thorax'),
      paint: (info, out) => {
        out.copy(SHELL_DEEP).lerp(SHELL, 0.4 + Math.max(0, info.normal.y) * 0.3);
        if (info.along > 0.86) out.copy(RIM);
      },
    });
    const thorax = blob(v(0, 0.44, 0.14), v(0.22, 0.13, 0.2), [16, 10]);
    builder.add(thorax, { bind: rigid('thorax'), paint: chitinPaint });
  }

  private sculptFront(builder: SkinBuilder): void {
    const head = blob(v(0, 0.42, 0.42), v(0.12, 0.09, 0.11), [14, 10], (d, out) => {
      if (d.y > 0.3) out.y *= 0.8;
    });
    builder.add(head, { bind: rigid('head'), paint: chitinPaint });
    // A ridge over the eyes, so each sits in its own hollow.
    const ridge = sweep([v(0.13, 0.5, 0.42), v(0, 0.53, 0.47), v(-0.13, 0.5, 0.42)], {
      sides: 8,
      radius: (t) => 0.024 + bump(t, 0, 1) * 0.01,
      capStart: true,
      capEnd: true,
    });
    builder.add(ridge, {
      bind: rigid('head'),
      paint: (info, out) => out.copy(RIM).multiplyScalar(0.55 + Math.max(0, info.normal.y) * 0.4),
    });
    for (const side of [1, -1]) {
      const s = side > 0 ? 'L' : 'R';
      const jaw = sweep(
        [
          v(side * 0.06, 0.37, 0.48),
          v(side * 0.09, 0.35, 0.58),
          v(side * 0.04, 0.34, 0.66),
          v(side * -0.005, 0.34, 0.66),
        ],
        {
          sides: 6,
          radius: (t) => 0.022 * (1 - t * 0.7),
          capEnd: true,
        },
      );
      builder.add(jaw, {
        bind: rigid(`jaw${s}`),
        paint: (info, out) => out.copy(CHITIN_LIGHT).lerp(RIM, info.along * 0.6),
      });
      const stalk = sweep(
        line(
          v(side * 0.08, 0.47, 0.48),
          v(side * 0.22, 0.64, 0.76),
          8,
          v(side * 0.03, 0.04, -0.04),
        ),
        {
          sides: 5,
          radius: (t) => 0.009 * (1 - t * 0.3) * (Math.sin(t * 40) > 0 ? 1.15 : 1),
        },
      );
      builder.add(stalk, { bind: rigid(`antenna${s}`), paint: CHITIN });
      for (let k = 0; k < 4; k++) {
        const fan = blob(
          v(side * (0.22 + k * 0.012), 0.645 + k * 0.012, 0.76 + k * 0.016),
          v(0.03, 0.012, 0.024),
          [8, 5],
        );
        builder.add(fan, { bind: rigid(`antenna${s}`), paint: CHITIN_LIGHT });
      }
    }
  }

  private sculptLegs(builder: SkinBuilder): void {
    for (const s of ['L', 'R']) {
      for (const row of LEG_ROWS) {
        const femur = this.rig.rest[`femur${s}${row.suffix}`]!;
        const tibia = this.rig.rest[`tibia${s}${row.suffix}`]!;
        const leg = sweep(
          [...line(femur.head, femur.tail, 4), ...line(tibia.head, tibia.tail, 6).slice(1)],
          {
            sides: 7,
            radius: (t, angle) =>
              (t < 0.45 ? 0.056 - t * 0.02 : 0.036 - (t - 0.45) * 0.03) *
              (1 + (Math.sin(angle * 2) > 0.8 && t > 0.5 ? 0.4 : 0)),
            capEnd: true,
          },
        );
        builder.add(leg, {
          bind: nearestBones(
            this.rig,
            ['thorax', `femur${s}${row.suffix}`, `tibia${s}${row.suffix}`],
            6,
          ),
          paint: chitinPaint,
        });
      }
    }
  }

  protected animate(
    now: number,
    _delta: number,
    action: CreatureAction | null,
    progress: number,
  ): void {
    const b = this.rig.bones;
    const stride = Math.min(1, this.speed / 0.8);
    const phase = now * 9 * Math.max(0.2, stride);
    let rear = 0;
    let jaws = 0.1 + Math.max(0, Math.sin(now * 1.7)) * 0.08;
    let shells = 0;
    let shiver = 0;
    let lunge = 0;
    if (action === 'attack') {
      rear = bump(progress, 0, 0.7);
      lunge = ramp(progress, 0.35, 0.5) * (1 - ramp(progress, 0.6, 1)) * 0.35;
      jaws = 0.55 * bump(progress, 0, 0.45) - 0.15 * bump(progress, 0.45, 0.6);
      shells = bump(progress, 0.05, 0.85) * 0.3;
    } else if (action === 'hurt') {
      shiver = bump(progress, 0, 1);
      lunge = -shiver * 0.15;
    } else if (action === 'retreat') {
      jaws = 0;
      shells = 0.05;
    }
    b.thorax!.position.z += lunge;
    b.thorax!.position.y += Math.sin(now * 2.2) * 0.004 + rear * 0.08;
    b.thorax!.rotation.x = -rear * 0.45 + Math.sin(now * 40) * shiver * 0.03;
    b.abdomen!.rotation.x = rear * 0.25 + Math.sin(now * 1.9) * 0.015;
    b.head!.rotation.set(-rear * 0.2 + Math.sin(now * 0.7) * 0.05, Math.sin(now * 0.45) * 0.12, 0);
    b.elytraL!.rotation.set(-shells * 0.5, 0, shells * 0.6);
    b.elytraR!.rotation.set(-shells * 0.5, 0, -shells * 0.6);
    for (const [side, s] of [
      [1, 'L'],
      [-1, 'R'],
    ] as const) {
      b[`jaw${s}`]!.rotation.y = side * jaws;
      b[`antenna${s}`]!.rotation.set(
        Math.sin(now * 3.1 + side) * 0.12 - (action === 'retreat' ? 0.5 : 0),
        side * Math.sin(now * 2.3) * 0.1,
        0,
      );
      LEG_ROWS.forEach((row, index) => {
        const group = (index + (side > 0 ? 0 : 1)) % 2;
        const swing = Math.sin(phase + group * Math.PI) * 0.35 * stride;
        const lift = Math.max(0, Math.cos(phase + group * Math.PI)) * 0.4 * stride;
        const frontRear = index === 0 ? rear : rear * 0.3;
        b[`femur${s}${row.suffix}`]!.rotation.set(0, side * swing, side * (lift + frontRear * 0.6));
        b[`tibia${s}${row.suffix}`]!.rotation.set(
          0,
          0,
          side * -lift * 0.5 - side * frontRear * 0.4,
        );
      });
    }
  }
}
