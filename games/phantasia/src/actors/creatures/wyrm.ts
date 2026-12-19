import { Color, DoubleSide, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { FieldNoise } from '../../world/noise';
import { paintedFigure } from '../painted';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, bump, line, surface, sweep } from '../rig/sculpt';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { Creature, CreatureRig, socketEye, type BonePlan, type CreatureAction } from './kit';

/**
 * Every long-bodied creature: the eel and the adder, the many-headed hydra, and the great drakes
 * of the outer rings with their legs, horns, frills and wings. The body is a chain of segments
 * that ripples as it moves; the front rears up to strike.
 */

export interface WyrmLook {
  /** Head to tail, in metres. */
  length: number;
  /** The body's half-thickness at its widest, in metres. */
  girth: number;
  head: 'snake' | 'eel' | 'dragon';
  heads?: 1 | 5;
  legs?: boolean;
  wings?: boolean;
  horns?: boolean;
  frill?: boolean;
  /** A row of spines along the back. */
  spines?: boolean;
  colour: number;
  colourDark: number;
  belly: number;
  /** Bands or diamonds of a second colour, and the colour of fire in the throat and eyes. */
  marking?: number;
  eyes: { colour: number; glow: number };
  /** How high the front rears at rest, 0 lying flat to 1 raised like a cobra. */
  rear: number;
}

const SEGMENTS = 10;
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const hex = (value: number) => new Color(value);
const grain = new FieldNoise('wyrm-scales');

/** Where each body segment rests: a gentle S along the ground, the front lifted by `rear`. */
function spinePoints(look: WyrmLook): Vector3[] {
  const points: Vector3[] = [];
  for (let k = 0; k <= SEGMENTS; k++) {
    const t = k / SEGMENTS;
    const z = (0.5 - t) * look.length;
    const lift = Math.max(0, 0.35 - t) / 0.35;
    const y = look.girth * (look.legs ? 2.4 : 1) + lift * lift * look.rear * look.length * 0.22;
    points.push(v(Math.sin(t * Math.PI * 1.6) * look.length * 0.06, y, z));
  }
  return points;
}

function plan(look: WyrmLook): BonePlan[] {
  const spine = spinePoints(look);
  const bones: BonePlan[] = [];
  // The chain starts mid-body and runs both ways, so both ends can move freely.
  const middle = Math.floor(SEGMENTS / 2);
  bones.push({
    name: `seg${middle}`,
    parent: null,
    head: spine[middle]!,
    tail: spine[middle - 1]!,
  });
  for (let k = middle - 1; k >= 1; k--)
    bones.push({ name: `seg${k}`, parent: `seg${k + 1}`, head: spine[k]!, tail: spine[k - 1]! });
  for (let k = middle + 1; k < SEGMENTS; k++)
    bones.push({ name: `seg${k}`, parent: `seg${k - 1}`, head: spine[k - 1]!, tail: spine[k]! });
  const heads = look.heads ?? 1;
  for (let h = 0; h < heads; h++) {
    // A drake carries its head high on a rising neck; a hydra's necks rise and fan out.
    const fan = heads === 1 ? 0 : (h - 2) * 0.42;
    const rise = look.head === 'dragon' ? 0.13 : heads > 1 ? 0.2 : 0.02;
    const reach = heads === 1 ? look.length * (look.head === 'dragon' ? 0.1 : 0.06) : look.length * 0.11;
    const neckTip = spine[0]!.clone().add(v(Math.sin(fan) * reach * 1.4, look.length * rise, Math.cos(fan) * reach));
    bones.push(
      { name: `neck${h}`, parent: 'seg1', head: spine[1]!.clone().lerp(spine[0]!, 0.5), tail: neckTip },
      { name: `head${h}`, parent: `neck${h}`, head: neckTip, tail: neckTip.clone().add(v(0, 0, look.girth * 2)) },
    );
  }
  if (look.legs) {
    for (const [segment, front] of [
      [2, true],
      [6, false],
    ] as const) {
      for (const side of [-1, 1]) {
        const top = spine[segment]!.clone().add(v(side * look.girth * 0.9, -look.girth * 0.3, 0));
        const foot = top
          .clone()
          .add(
            v(side * look.girth * 1.2, -top.y + 0.02, front ? look.girth * 0.4 : -look.girth * 0.3),
          );
        bones.push({
          name: `leg${front ? 'F' : 'B'}${side > 0 ? 'L' : 'R'}`,
          parent: `seg${segment}`,
          head: top,
          tail: foot,
        });
      }
    }
  }
  return bones;
}

function scalePainter(look: WyrmLook): Painter {
  const base = hex(look.colour);
  const dark = hex(look.colourDark);
  const belly = hex(look.belly);
  const mark = hex(look.marking ?? look.colourDark);
  const size = 1 / look.girth;
  return (info, out) => {
    const p = info.position;
    const down = Math.max(0, -info.normal.y);
    // Overlapping scales: a fine diamond lattice, darker in the gaps between.
    const lattice =
      Math.abs(Math.sin(p.z * 22 * size + p.x * 14 * size)) *
      Math.abs(Math.sin(p.z * 22 * size - p.x * 14 * size + p.y * 10 * size));
    out.copy(base).lerp(dark, (1 - lattice) * 0.35);
    // Bands down the back, broken by the hide's own noise.
    if (
      look.marking !== undefined &&
      Math.sin(p.z * 3.2 * size + grain.at(p.x * 2, p.z * 2) * 2) > 0.55 &&
      down < 0.4
    )
      out.lerp(mark, 0.7);
    // Belly plates: pale, in broad rows.
    if (down > 0.55)
      out.copy(belly).multiplyScalar(0.82 + (Math.sin(p.z * 9 * size) > 0 ? 0.12 : 0));
    out.multiplyScalar(0.82 + Math.max(0, info.normal.y) * 0.22);
  };
}

function sculptBody(builder: SkinBuilder, rig: CreatureRig, look: WyrmLook, paint: Painter): void {
  const spine = spinePoints(look);
  const path: Vector3[] = [];
  for (let k = 0; k < spine.length - 1; k++)
    path.push(...line(spine[k]!, spine[k + 1]!, 4).slice(k === 0 ? 0 : 1));
  const bones = Array.from({ length: SEGMENTS - 1 }, (_, k) => `seg${k + 1}`);
  builder.add(
    sweep(path, {
      sides: 18,
      capStart: true,
      capEnd: true,
      front: v(0, 1, 0),
      // Full through the body, tapering into the tail and a little towards the neck.
      radius: (t, angle) =>
        look.girth *
        (0.55 + bump(t, -0.05, 0.85) * 0.5) *
        (1 - Math.max(0, t - 0.7) * 2.6) *
        (Math.cos(angle) < -0.3 ? 0.88 : 1),
    }),
    { bind: nearestBones(rig, bones, 4), paint },
  );
  if (look.spines) {
    for (let k = 1; k < SEGMENTS - 1; k++) {
      const at = spine[k]!.clone().add(v(0, look.girth * 0.95, 0));
      builder.add(
        sweep(
          line(
            at,
            at.clone().add(v(0, look.girth * 0.55 * (1 - k / SEGMENTS), -look.girth * 0.25)),
            2,
          ),
          { sides: 5, capEnd: true, radius: (t) => look.girth * 0.12 * (1 - t * 0.9) },
        ),
        {
          bind: rigid(`seg${k}`),
          paint: (_info, out) => out.set(look.colourDark),
        },
      );
    }
  }
}

function sculptHead(
  builder: SkinBuilder,
  rig: CreatureRig,
  look: WyrmLook,
  paint: Painter,
  h: number,
  eyes: Group,
): void {
  const neck = rig.rest[`neck${h}`]!;
  const head = rig.rest[`head${h}`]!;
  const g = look.girth * ((look.heads ?? 1) > 1 ? 0.75 : 1);
  builder.add(
    sweep(line(neck.head, neck.tail, 8, v(0, 0, -look.length * 0.03)), {
      sides: 14,
      radius: (t) => g * (0.8 - t * 0.25),
    }),
    {
      bind: nearestBones(rig, ['seg1', `neck${h}`, `head${h}`], 4),
      paint,
    },
  );
  const bind = rigid(`head${h}`);
  const skull = head.head.clone().add(v(0, g * 0.1, g * 0.3));
  const spec = {
    snake: { reach: 1.6, width: 0.8, height: 0.5 },
    eel: { reach: 1.2, width: 0.65, height: 0.6 },
    dragon: { reach: 2.4, width: 0.75, height: 0.7 },
  }[look.head];
  builder.add(
    sweep(
      line(
        skull.clone().add(v(0, 0, -g * 0.4)),
        skull.clone().add(v(0, -g * 0.1, g * spec.reach)),
        8,
      ),
      {
        sides: 16,
        capStart: true,
        capEnd: true,
        front: v(0, 1, 0),
        radius: (t, angle) => {
          const w =
            g *
            spec.width *
            (1 - t * (look.head === 'eel' ? 0.2 : 0.5)) *
            (1 + bump(t, 0, 0.45) * 0.25);
          const hh = g * spec.height * (1 - t * 0.45);
          return (w * hh) / Math.sqrt((hh * Math.sin(angle)) ** 2 + (w * Math.cos(angle)) ** 2);
        },
      },
    ),
    { bind, paint },
  );
  const snout = skull.clone().add(v(0, -g * 0.1, g * spec.reach));
  if (look.head === 'eel') {
    // A round mouth ringed with small pale teeth: a lamprey's, comic rather than cruel.
    builder.add(blob(snout, v(g * 0.45, g * 0.45, g * 0.08), [14, 6]), {
      bind,
      paint: (_info, out) => out.set(0x3a2230),
    });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const at = snout.clone().add(v(Math.cos(a) * g * 0.32, Math.sin(a) * g * 0.32, g * 0.04));
      builder.add(blob(at, v(g * 0.05, g * 0.05, g * 0.07), [6, 4]), {
        bind,
        paint: (_info, out) => out.set(0xeae0c8),
      });
    }
  } else {
    // The mouth line from the nostrils back past the eye; the drake's shows a row of teeth.
    for (const side of [-1, 1]) {
      builder.add(
        sweep(
          line(
            snout.clone().add(v(side * g * 0.25, -g * 0.2, -g * 0.1)),
            skull.clone().add(v(side * g * spec.width * 0.9, -g * 0.22, -g * 0.1)),
            6,
          ),
          { sides: 5, radius: () => g * 0.035 },
        ),
        {
          bind,
          paint: (_info, out) =>
            out.set(look.marking ?? 0x2a1a14).multiplyScalar(look.marking ? 0.6 : 1),
        },
      );
      if (look.head === 'dragon')
        for (let k = 0; k < 5; k++) {
          const at = snout
            .clone()
            .lerp(skull, 0.15 + k * 0.13)
            .add(v(side * g * (0.32 + k * 0.08), -g * 0.3, 0));
          builder.add(
            sweep(line(at, at.clone().add(v(0, -g * 0.12, 0)), 1), {
              sides: 5,
              capEnd: true,
              radius: (t) => g * 0.04 * (1 - t),
            }),
            { bind, paint: (_info, out) => out.set(0xece2c8) },
          );
        }
      builder.add(
        blob(
          snout.clone().add(v(side * g * 0.18, g * 0.15, -g * 0.05)),
          v(g * 0.06, g * 0.04, g * 0.06),
          [6, 4],
        ),
        { bind, paint: (_info, out) => out.set(0x1a1210) },
      );
    }
  }
  if (look.horns) {
    for (const side of [-1, 1]) {
      const root = skull.clone().add(v(side * g * 0.45, g * 0.45, -g * 0.35));
      builder.add(
        sweep(
          line(
            root,
            root.clone().add(v(side * g * 0.35, g * 0.45, -g * 1.3)),
            6,
            v(0, g * 0.25, 0),
          ),
          { sides: 8, capEnd: true, radius: (t) => g * 0.16 * (1 - t * 0.88) },
        ),
        {
          bind,
          paint: (info, out) => out.set(0xe2d6b8).lerp(new Color(0x4a3e30), (1 - info.along) * 0.6),
        },
      );
    }
  }
  if (look.frill) {
    for (const side of [-1, 1]) {
      builder.add(
        surface(
          6,
          3,
          (u, w, out) => {
            out
              .copy(skull)
              .add(
                v(
                  side * (g * 0.6 + w * g * 0.8),
                  g * 0.2 + Math.sin(u * Math.PI) * g * 0.5 * w,
                  -g * 0.6 - u * g * 0.6,
                ),
              );
          },
          side < 0,
        ),
        {
          bind,
          paint: (info, out) =>
            out
              .set(look.marking ?? look.colourDark)
              .lerp(new Color(look.colour), info.around * 0.4),
        },
      );
    }
  }
  // Brow ridges over the eyes, then the eyes themselves.
  for (const side of [-1, 1]) {
    builder.add(
      blob(
        skull.clone().add(v(side * g * 0.42, g * 0.36, g * 0.25)),
        v(g * 0.2, g * 0.12, g * 0.32),
        [8, 6],
      ),
      { bind, paint },
    );
    eyes.add(
      socketEye(
        skull.clone().add(v(side * g * 0.45, g * 0.22, g * 0.35)),
        g * 0.13,
        hex(look.eyes.colour),
        v(side * 0.55, 0.1, 0.8).normalize(),
        look.eyes.glow,
      ),
    );
  }
}

function sculptLegs(builder: SkinBuilder, rig: CreatureRig, look: WyrmLook, paint: Painter): void {
  if (!look.legs) return;
  for (const name of ['legFL', 'legFR', 'legBL', 'legBR']) {
    const leg = rig.rest[name]!;
    const knee = leg.head
      .clone()
      .lerp(leg.tail, 0.5)
      .add(v(0, look.girth * 0.5, 0));
    builder.add(
      sweep([...line(leg.head, knee, 4), ...line(knee, leg.tail, 4).slice(1)], {
        sides: 10,
        capEnd: true,
        radius: (t) => look.girth * 0.32 * (1 - t * 0.45),
      }),
      {
        bind: nearestBones(rig, [name], 2),
        paint,
      },
    );
    for (let k = 0; k < 3; k++) {
      const root = leg.tail
        .clone()
        .add(v((k - 1) * look.girth * 0.18, look.girth * 0.08, look.girth * 0.12));
      builder.add(
        sweep(
          line(
            root,
            root.clone().add(v((k - 1) * look.girth * 0.08, -look.girth * 0.08, look.girth * 0.35)),
            2,
          ),
          { sides: 5, capEnd: true, radius: (t) => look.girth * 0.07 * (1 - t * 0.85) },
        ),
        {
          bind: rigid(name),
          paint: (_info, out) => out.set(0x221a15),
        },
      );
    }
  }
}

/** Bat-like wings on the shoulders: a membrane between long finger bones, half folded. */
function wings(look: WyrmLook): Group | null {
  if (!look.wings) return null;
  const group = new Group();
  const builder = new MeshBuilder();
  const span = look.length * 0.55;
  const fingers = 4;
  for (const side of [-1, 1]) {
    builder.add(
      surface(
        fingers * 4,
        6,
        (u, w, out) => {
          const along = u * span;
          // Scalloped between the fingers, as a bat's wing is.
          const scallop = Math.abs(Math.sin(u * Math.PI * fingers)) * span * 0.12 * w;
          out.set(
            side * along,
            Math.sin(u * Math.PI * 0.6) * span * 0.35 - w * span * 0.4 * (1 - u * 0.3) + scallop,
            -w * span * 0.25 - u * span * 0.1,
          );
        },
        side < 0,
      ),
      (info, out) => {
        out.set(look.colourDark).lerp(new Color(look.marking ?? look.colour), info.along * 0.35);
        if (Math.abs(Math.sin(info.around * Math.PI * fingers)) < 0.08)
          out.set(look.colour).multiplyScalar(0.7);
      },
    );
  }
  group.add(
    new Mesh(
      builder.build(),
      paintedFigure(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })),
    ),
  );
  return group;
}

export class Wyrm extends Creature {
  private phase = 0;
  private readonly wingGroup: Group | null;

  constructor(
    readonly look: WyrmLook,
    readonly seed = 0,
  ) {
    super(new CreatureRig(plan(look)));
    const rig = this.rig;
    const paint = scalePainter(look);
    const builder = new SkinBuilder(rig);
    sculptBody(builder, rig, look, paint);
    sculptLegs(builder, rig, look, paint);
    const eyeGroups: Group[] = [];
    for (let h = 0; h < (look.heads ?? 1); h++) {
      const eyes = new Group();
      sculptHead(builder, rig, look, paint, h, eyes);
      eyeGroups.push(eyes);
    }
    this.finish(builder.build());
    eyeGroups.forEach((eyes, h) => {
      eyes.position.copy(rig.rest[`head${h}`]!.head).negate();
      rig.bones[`head${h}`]!.add(eyes);
    });
    this.wingGroup = wings(look);
    if (this.wingGroup) {
      this.wingGroup.position.set(0, look.girth * 0.8, 0);
      rig.bones.seg2!.add(this.wingGroup);
    }
  }

  get height(): number {
    return spinePoints(this.look)[0]!.y + this.look.girth * 2;
  }

  protected animate(
    now: number,
    delta: number,
    action: CreatureAction | null,
    progress: number,
  ): void {
    const bones = this.rig.bones;
    const look = this.look;
    const moving = Math.min(1, this.speed / 1.2);
    this.phase += delta * (1.2 + moving * 5);
    // A travelling wave down the body: it slithers when moving, sways when still.
    for (let k = 1; k < SEGMENTS; k++) {
      const wave = Math.sin(this.phase - k * 0.8 + this.seed) * (0.05 + moving * 0.22);
      bones[`seg${k}`]!.rotation.y = wave;
    }
    for (let h = 0; h < (look.heads ?? 1); h++) {
      const neck = bones[`neck${h}`]!;
      const head = bones[`head${h}`]!;
      neck.rotation.y = Math.sin(now * 0.7 + h * 1.9) * 0.2;
      head.rotation.x = Math.sin(now * 1.1 + h) * 0.05;
      if (action === 'attack') {
        // Rear back, then strike forward and down.
        neck.rotation.x =
          progress < 0.4 ? -0.5 * (progress / 0.4) : -0.5 + 1.1 * bump(progress, 0.35, 0.9);
      } else if (action === 'hurt') neck.rotation.x = -0.5 * bump(progress, 0, 1);
      else if (action === 'retreat') neck.rotation.x = 0.3 * Math.min(1, progress * 2);
    }
    if (this.wingGroup) {
      const beat = action === 'attack' ? Math.sin(now * 9) * 0.45 : Math.sin(now * 1.4) * 0.08;
      this.wingGroup.rotation.z = beat;
    }
  }
}
