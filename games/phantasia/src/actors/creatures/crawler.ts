import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Vector3,
} from 'three';
import { FieldNoise } from '../../world/noise';
import { paintedFigure } from '../painted';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, bump, line, surface, sweep } from '../rig/sculpt';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { Creature, CreatureRig, socketEye, type BonePlan, type CreatureAction } from './kit';

/**
 * The many-legged: spiders great and small, a centipede of many plates, a lamp moth whose wings
 * glow at dusk, and a leaf-coloured mantis. Each is a body of a few parts on jointed legs that
 * step in the alternating way insects walk.
 */

export interface CrawlerLook {
  kind: 'spider' | 'centipede' | 'moth' | 'mantis';
  /** Body length in metres. */
  size: number;
  colour: number;
  colourDark: number;
  marking?: number;
  /** Fine hair on the body and legs: the big spiders. */
  hairy?: boolean;
  eyes: { colour: number; glow: number };
  /** The moth's wings, or a spider's markings, glow faintly in the dark. */
  glow?: number;
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const hex = (value: number) => new Color(value);
const grain = new FieldNoise('crawler');

interface Layout {
  /** Body parts as centres and radii, front to back. */
  parts: { at: Vector3; radius: Vector3 }[];
  legs: { root: Vector3; side: 1 | -1; reach: number; part: number }[];
  height: number;
}

function layoutOf(look: CrawlerLook): Layout {
  const s = look.size;
  switch (look.kind) {
    case 'spider': {
      const height = s * 0.45;
      const parts = [
        { at: v(0, height, s * 0.18), radius: v(s * 0.2, s * 0.16, s * 0.22) },
        { at: v(0, height * 1.12, -s * 0.28), radius: v(s * 0.3, s * 0.27, s * 0.36) },
      ];
      const legs = [0, 1, 2, 3].flatMap((k) =>
        ([1, -1] as const).map((side) => ({
          root: v(side * s * 0.12, height, s * (0.3 - k * 0.09)),
          side,
          reach: s * (0.85 - Math.abs(k - 1.2) * 0.1),
          part: 0,
        })),
      );
      return { parts, legs, height };
    }
    case 'centipede': {
      const height = s * 0.06;
      const parts = Array.from({ length: 14 }, (_, k) => ({
        at: v(0, height, (0.5 - k / 13) * s),
        radius: v(s * 0.045, s * 0.03, s * 0.04),
      }));
      const legs = parts.flatMap((part, k) =>
        ([1, -1] as const).map((side) => ({
          root: part.at.clone().add(v(side * s * 0.04, 0, 0)),
          side,
          reach: s * 0.08,
          part: k,
        })),
      );
      return { parts, legs, height };
    }
    case 'moth': {
      const height = s * 0.55;
      const parts = [
        { at: v(0, height, s * 0.22), radius: v(s * 0.1, s * 0.1, s * 0.1) },
        { at: v(0, height, 0), radius: v(s * 0.13, s * 0.13, s * 0.18) },
        { at: v(0, height * 0.95, -s * 0.3), radius: v(s * 0.11, s * 0.11, s * 0.28) },
      ];
      const legs = [0, 1, 2].flatMap((k) =>
        ([1, -1] as const).map((side) => ({
          root: v(side * s * 0.08, height - s * 0.06, s * (0.06 - k * 0.08)),
          side,
          reach: s * 0.35,
          part: 1,
        })),
      );
      return { parts, legs, height };
    }
    case 'mantis': {
      const height = s * 0.45;
      const parts = [
        { at: v(0, height * 1.55, s * 0.36), radius: v(s * 0.07, s * 0.06, s * 0.06) },
        { at: v(0, height * 1.25, s * 0.18), radius: v(s * 0.05, s * 0.05, s * 0.2) },
        { at: v(0, height, -s * 0.22), radius: v(s * 0.09, s * 0.08, s * 0.3) },
      ];
      const legs = [1, 2].flatMap((k) =>
        ([1, -1] as const).map((side) => ({
          root: v(side * s * 0.05, height, s * (0.02 - k * 0.12)),
          side,
          reach: s * 0.55,
          part: 2,
        })),
      );
      return { parts, legs, height };
    }
  }
}

function plan(look: CrawlerLook): BonePlan[] {
  const layout = layoutOf(look);
  const bones: BonePlan[] = [
    {
      name: 'body',
      parent: null,
      head: layout.parts[0]!.at.clone().setZ(0),
      tail: layout.parts[0]!.at.clone(),
    },
    {
      name: 'front',
      parent: 'body',
      head: layout.parts[0]!.at.clone().setZ(0),
      tail: layout.parts[0]!.at.clone().add(v(0, 0, look.size * 0.1)),
    },
  ];
  const perSide = layout.legs.length / 2;
  layout.legs.forEach((leg, k) => {
    // Legs fan from front to back; each arches up to a high knee and comes down far out.
    const order = Math.floor(k / 2);
    const fan = look.kind === 'centipede' ? 0 : (0.5 - order / Math.max(1, perSide - 1)) * 1.3;
    const out = v(leg.side * Math.cos(fan), 0, Math.sin(fan));
    const arch = look.kind === 'centipede' ? 0.15 : 0.38;
    const knee = leg.root.clone().addScaledVector(out, leg.reach * 0.42).add(v(0, leg.reach * arch, 0));
    const foot = leg.root.clone().addScaledVector(out, leg.reach).setY(0);
    bones.push(
      { name: `upper${k}`, parent: 'body', head: leg.root, tail: knee },
      { name: `lower${k}`, parent: `upper${k}`, head: knee, tail: foot },
    );
  });
  if (look.kind === 'mantis') {
    for (const side of [1, -1]) {
      const root = layout.parts[1]!.at.clone().add(v(side * look.size * 0.05, 0, look.size * 0.1));
      bones.push({
        name: `claw${side > 0 ? 'L' : 'R'}`,
        parent: 'front',
        head: root,
        tail: root.clone().add(v(side * look.size * 0.05, -look.size * 0.12, look.size * 0.22)),
      });
    }
  }
  return bones;
}

function hidePainter(look: CrawlerLook): Painter {
  const base = hex(look.colour);
  const dark = hex(look.colourDark);
  const mark = hex(look.marking ?? look.colourDark);
  const s = 1 / look.size;
  return (info, out) => {
    const p = info.position;
    out.copy(base);
    if (look.hairy)
      out.lerp(
        dark,
        Math.pow(Math.abs(Math.sin(p.x * 140 * s + p.z * 90 * s + p.y * 60 * s)), 6) * 0.5,
      );
    if (look.marking !== undefined) {
      // A pattern on the back: chevrons for spiders, leaf veins for the mantis.
      const chevron = Math.abs(((p.z * 6 * s + Math.abs(p.x) * 4 * s) % 1) - 0.5) < 0.12;
      if (chevron && info.normal.y > 0.3) out.lerp(mark, 0.75);
    }
    out.lerp(dark, grain.at(p.x * 8 * s, p.z * 8 * s) * 0.2 + Math.max(0, -info.normal.y) * 0.35);
    out.multiplyScalar(0.84 + Math.max(0, info.normal.y) * 0.22);
  };
}

export class Crawler extends Creature {
  private phase = 0;
  private readonly legCount: number;
  private readonly wingGroup: Group | null = null;

  constructor(
    readonly look: CrawlerLook,
    readonly seed = 0,
  ) {
    super(new CreatureRig(plan(look)));
    const rig = this.rig;
    const layout = layoutOf(look);
    const paint = hidePainter(look);
    const builder = new SkinBuilder(rig);
    this.legCount = layout.legs.length;
    layout.parts.forEach((part, k) => {
      builder.add(blob(part.at, part.radius, [16, 10]), {
        bind: k === 0 && look.kind !== 'centipede' ? rigid('front') : rigid('body'),
        paint,
      });
      if (look.kind === 'centipede') {
        // Each plate overlaps the next: a darker band at its rear edge.
        builder.add(
          blob(
            part.at.clone().add(v(0, part.radius.y * 0.5, -part.radius.z * 0.6)),
            v(part.radius.x * 1.05, part.radius.y * 0.5, part.radius.z * 0.3),
            [10, 6],
          ),
          { bind: rigid('body'), paint: (_i, out) => out.set(look.colourDark) },
        );
      }
    });
    const legThick =
      look.size * (look.kind === 'spider' ? 0.025 : look.kind === 'centipede' ? 0.008 : 0.012);
    layout.legs.forEach((_, k) => {
      const upper = rig.rest[`upper${k}`]!;
      const lower = rig.rest[`lower${k}`]!;
      builder.add(
        sweep([...line(upper.head, upper.tail, 4), ...line(lower.head, lower.tail, 5).slice(1)], {
          sides: 7,
          capEnd: true,
          radius: (t) => legThick * (1.2 - t * 0.8 + bump(t, 0.4, 0.6) * 0.3),
        }),
        {
          bind: nearestBones(rig, [`upper${k}`, `lower${k}`], 6),
          paint,
        },
      );
    });
    if (look.kind === 'mantis') {
      for (const side of ['L', 'R']) {
        const claw = rig.rest[`claw${side}`]!;
        builder.add(
          sweep(line(claw.head, claw.tail, 5, v(0, look.size * 0.06, 0)), {
            sides: 8,
            capEnd: true,
            radius: (t) => look.size * 0.025 * (1 - t * 0.6),
          }),
          { bind: rigid(`claw${side}`), paint },
        );
      }
    }
    const head = layout.parts[0]!;
    const eyes = new Group();
    if (look.kind === 'spider') {
      // Eight small eyes in two rows: a cluster of glints, never a face.
      for (let k = 0; k < 8; k++) {
        const row = k < 4 ? 0 : 1;
        const x = ((k % 4) - 1.5) * head.radius.x * 0.3;
        eyes.add(
          socketEye(
            head.at.clone().add(v(x, head.radius.y * (0.45 - row * 0.25), head.radius.z * 0.9)),
            head.radius.x * (row === 0 && Math.abs(x) < head.radius.x * 0.2 ? 0.14 : 0.09),
            hex(look.eyes.colour),
            v(0, 0.1, 1),
            look.eyes.glow,
          ),
        );
      }
      for (const side of [-1, 1])
        builder.add(
          sweep(
            line(
              head.at
                .clone()
                .add(v(side * head.radius.x * 0.3, -head.radius.y * 0.3, head.radius.z * 0.8)),
              head.at
                .clone()
                .add(v(side * head.radius.x * 0.15, -head.radius.y * 0.95, head.radius.z * 1.05)),
              3,
            ),
            { sides: 6, capEnd: true, radius: (t) => head.radius.x * 0.14 * (1 - t * 0.7) },
          ),
          {
            bind: rigid('front'),
            paint: (_i, out) => out.set(0x1a1412),
          },
        );
    } else {
      for (const side of [-1, 1]) {
        eyes.add(
          socketEye(
            head.at
              .clone()
              .add(v(side * head.radius.x * 0.7, head.radius.y * 0.2, head.radius.z * 0.5)),
            head.radius.x * 0.38,
            hex(look.eyes.colour),
            v(side * 0.7, 0, 0.7).normalize(),
            look.eyes.glow,
          ),
        );
        // Antennae: feathered for the moth, fine whips for the rest.
        const root = head.at
          .clone()
          .add(v(side * head.radius.x * 0.35, head.radius.y * 0.8, head.radius.z * 0.4));
        builder.add(
          sweep(
            line(
              root,
              root.clone().add(v(side * look.size * 0.12, look.size * 0.18, look.size * 0.12)),
              5,
              v(0, look.size * 0.05, 0),
            ),
            {
              sides: 4,
              capEnd: true,
              radius: (t) => look.size * (look.kind === 'moth' ? 0.012 : 0.005) * (1 - t * 0.5),
            },
          ),
          {
            bind: rigid('front'),
            paint: (_i, out) => out.set(look.colourDark),
          },
        );
      }
    }
    this.finish(builder.build());
    eyes.position.copy(rig.rest.front!.head).negate();
    rig.bones.front!.add(eyes);
    if (look.kind === 'moth') {
      this.wingGroup = this.mothWings(layout);
      rig.bones.body!.add(this.wingGroup);
    }
  }

  /** Broad soft wings with an eye-spot each, edged darker, glowing faintly in the dark. */
  private mothWings(layout: Layout): Group {
    const look = this.look;
    const group = new Group();
    const s = look.size;
    const base = hex(look.colour);
    const mark = hex(look.marking ?? look.colourDark);
    for (const side of [-1, 1]) {
      const builder = new MeshBuilder();
      for (const [lobe, reach, drop] of [
        [0, 0.95, 0.1],
        [1, 0.7, -0.35],
      ] as const) {
        builder.add(
          surface(
            10,
            6,
            (u, w, out) => {
              const r = Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.5) * s * reach;
              const width = Math.sin(u * Math.PI) * s * 0.45;
              out.set(
                side * r,
                drop * s * 0.4 + (w - 0.5) * width * 0.4,
                (lobe ? -1 : 1) * (w * width) - (lobe ? s * 0.05 : 0),
              );
            },
            side < 0,
          ),
          (info, out) => {
            const spot = Math.hypot(info.around - 0.6, info.along - 0.5) < 0.14;
            out.copy(base).lerp(mark, info.around > 0.85 ? 0.7 : spot ? 0.9 : 0);
            if (spot && Math.hypot(info.around - 0.6, info.along - 0.5) < 0.06) out.set(0xf2e8c8);
          },
        );
      }
      const material =
        (look.glow ?? 0) > 0
          ? new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })
          : paintedFigure(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
      const wing = new Mesh(builder.build(), material);
      wing.position.copy(layout.parts[1]!.at).add(v(side * s * 0.08, s * 0.08, 0));
      wing.name = side < 0 ? 'wingR' : 'wingL';
      group.add(wing);
    }
    group.position.copy(this.rig.rest.body!.head).negate();
    return group;
  }

  get height(): number {
    return layoutOf(this.look).height * 1.6;
  }

  protected animate(
    now: number,
    delta: number,
    action: CreatureAction | null,
    progress: number,
  ): void {
    const bones = this.rig.bones;
    const moving = Math.min(1, this.speed / (this.look.size * 1.5));
    this.phase += delta * (2 + moving * 10);
    // The alternating gait: every other leg lifts and swings together.
    for (let k = 0; k < this.legCount; k++) {
      const offset =
        (k % 2) * Math.PI + Math.floor(k / 2) * (this.look.kind === 'centipede' ? 0.6 : Math.PI);
      const step = Math.sin(this.phase + offset);
      bones[`upper${k}`]!.rotation.y = step * 0.3 * moving;
      bones[`upper${k}`]!.rotation.z = Math.max(0, step) * 0.25 * moving * (k % 2 === 0 ? 1 : -1);
    }
    const front = bones.front!;
    front.rotation.x = Math.sin(now * 2.1 + this.seed) * 0.04;
    if (action === 'attack') front.rotation.x = -0.45 * bump(progress, 0, 0.8);
    else if (action === 'hurt') front.rotation.x = 0.3 * bump(progress, 0, 1);
    else if (action === 'retreat') front.rotation.x = 0.25 * Math.min(1, progress * 2);
    if (this.wingGroup) {
      const beat = Math.sin(now * (action === 'attack' ? 14 : 5)) * 0.5;
      for (const wing of this.wingGroup.children)
        wing.rotation.z = (wing.name === 'wingL' ? 1 : -1) * (0.25 + beat);
    }
    if (this.look.kind === 'mantis') {
      const strike = action === 'attack' ? bump(progress, 0.2, 0.7) : 0;
      bones.clawL!.rotation.x = -0.9 * strike;
      bones.clawR!.rotation.x = -0.9 * strike;
    }
  }
}
