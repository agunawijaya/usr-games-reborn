import { Color, DoubleSide, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { FieldNoise } from '../../world/noise';
import { paintedFigure } from '../painted';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, bump, line, surface, sweep } from '../rig/sculpt';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { Creature, CreatureRig, socketEye, type BonePlan, type CreatureAction } from './kit';

/**
 * The birds: a nectar swift, a flock of rooks, the dodo, the Jubjub, the white Chaladrius, a
 * hoard-thieving pilferwing, the great-winged harpy and the gryphon with a lion's hindquarters.
 * A feathered body on two (or four) legs, wings that fold at rest and beat to strike.
 */

export interface FlierLook {
  /** Height at the head when standing, in metres. */
  size: number;
  build: 'sleek' | 'plump';
  beak: 'hooked' | 'straight' | 'long' | 'broad';
  colour: number;
  colourDark: number;
  belly?: number;
  /** Wing bars, a face disc, a crest: the bird's second colour. */
  marking?: number;
  crest?: boolean;
  /** Long tail streamers instead of a short fan. */
  streamers?: boolean;
  flightless?: boolean;
  /** The gryphon: a lion's hindquarters and four legs. */
  lionBack?: number;
  /** How many birds make the creature: the rook flock is five. */
  flock?: number;
  eyes: { colour: number; glow: number };
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const hex = (value: number) => new Color(value);
const grain = new FieldNoise('flier-feathers');

function plan(look: FlierLook): BonePlan[] {
  const s = look.size;
  const bones: BonePlan[] = [
    { name: 'body', parent: null, head: v(0, s * 0.45, -s * 0.15), tail: v(0, s * 0.55, s * 0.18) },
    {
      name: 'neck',
      parent: 'body',
      head: v(0, s * 0.55, s * 0.18),
      tail: v(0, s * 0.82, s * 0.24),
    },
    {
      name: 'head',
      parent: 'neck',
      head: v(0, s * 0.82, s * 0.24),
      tail: v(0, s * 0.85, s * 0.45),
    },
    {
      name: 'tail',
      parent: 'body',
      head: v(0, s * 0.42, -s * 0.38),
      tail: v(0, s * 0.36, -s * 0.7),
    },
  ];
  const legs = look.lionBack !== undefined ? ['FL', 'FR', 'BL', 'BR'] : ['L', 'R'];
  for (const name of legs) {
    const side = name.endsWith('L') ? 1 : -1;
    const z = name.startsWith('B') ? -s * 0.32 : name.startsWith('F') ? s * 0.12 : -s * 0.02;
    bones.push(
      {
        name: `thigh${name}`,
        parent: 'body',
        head: v(side * s * 0.1, s * 0.38, z),
        tail: v(side * s * 0.12, s * 0.2, z + s * 0.03),
      },
      {
        name: `shank${name}`,
        parent: `thigh${name}`,
        head: v(side * s * 0.12, s * 0.2, z + s * 0.03),
        tail: v(side * s * 0.12, 0, z + s * 0.06),
      },
    );
  }
  return bones;
}

function featherPainter(look: FlierLook): Painter {
  const base = hex(look.colour);
  const dark = hex(look.colourDark);
  const belly = hex(look.belly ?? look.colour);
  const lion = look.lionBack !== undefined ? hex(look.lionBack) : null;
  const s = 1 / look.size;
  return (info, out) => {
    const p = info.position;
    // Rows of overlapping feathers: a darker edge to each.
    const row = Math.abs(Math.sin(p.z * 40 * s + Math.sin(p.x * 30 * s) * 1.5 + p.y * 18 * s));
    out.copy(base).lerp(belly, Math.max(0, -info.normal.y) * (look.belly ? 0.9 : 0));
    out.lerp(dark, Math.pow(1 - row, 4) * 0.35 + grain.at(p.x * 6 * s, p.z * 6 * s) * 0.15);
    // A gryphon is a lion behind the wings: the feathers give way to tawny fur.
    if (lion && p.z < -look.size * 0.1)
      out.lerp(lion, Math.min(1, (-look.size * 0.1 - p.z) / (look.size * 0.15)));
    out.multiplyScalar(0.84 + Math.max(0, info.normal.y) * 0.22);
  };
}

/** One bird's wings, folded along its sides at rest; the group opens them to beat. */
function wingPair(look: FlierLook): Group {
  const group = new Group();
  const s = look.size;
  const span = s * (look.flightless ? 0.3 : 0.85);
  for (const side of [-1, 1]) {
    const builder = new MeshBuilder();
    builder.add(
      surface(
        10,
        5,
        (u, w, out) => {
          // Long primaries at the tip, a fan of shorter coverts towards the body.
          const chord = s * (0.35 - u * 0.12) * (look.flightless ? 0.6 : 1);
          const tips = Math.abs(Math.sin(u * Math.PI * 7)) * chord * 0.15 * w;
          out.set(side * u * span, -w * chord * 0.3, -w * chord + tips);
        },
        side < 0,
      ),
      (info, out) => {
        out
          .set(look.colour)
          .lerp(
            new Color(look.marking ?? look.colourDark),
            info.along > 0.6 ? 0.7 : info.around > 0.7 ? 0.4 : 0,
          );
        if (Math.abs(Math.sin(info.around * Math.PI * 7)) < 0.1) out.multiplyScalar(0.7);
      },
    );
    const wing = new Mesh(
      builder.build(),
      paintedFigure(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })),
    );
    wing.name = side < 0 ? 'wingR' : 'wingL';
    wing.position.set(side * s * 0.12, s * 0.58, s * 0.12);
    group.add(wing);
  }
  return group;
}

export class Flier extends Creature {
  private phase = 0;
  private readonly wings: Group;
  private readonly flockBirds: Flier[] = [];

  constructor(
    readonly look: FlierLook,
    readonly seed = 0,
    single = false,
  ) {
    super(new CreatureRig(plan(look)));
    const rig = this.rig;
    const s = look.size;
    const paint = featherPainter(look);
    const builder = new SkinBuilder(rig);
    const plump = look.build === 'plump' ? 1.35 : 1;
    builder.add(
      sweep(line(v(0, s * 0.42, -s * 0.42), v(0, s * 0.58, s * 0.22), 10), {
        sides: 18,
        capStart: true,
        capEnd: true,
        front: v(0, 1, 0),
        radius: (t) => s * 0.17 * plump * (0.45 + bump(t, -0.1, 1.05) * 0.6),
      }),
      { bind: nearestBones(rig, ['body', 'neck', 'tail'], 4), paint },
    );
    const neck = rig.rest.neck!;
    builder.add(
      sweep(line(neck.head, neck.tail, 6), {
        sides: 12,
        radius: (t) => s * 0.085 * plump * (1 - t * 0.3),
      }),
      { bind: nearestBones(rig, ['body', 'neck', 'head'], 4), paint },
    );
    const headAt = rig.rest.head!.head.clone().add(v(0, s * 0.03, s * 0.04));
    const headSize = s * 0.1 * (look.build === 'plump' ? 1.25 : 1);
    builder.add(blob(headAt, v(headSize, headSize * 0.92, headSize * 1.1), [14, 10]), {
      bind: rigid('head'),
      paint,
    });
    const beakSpec = {
      hooked: [0.9, 0.35, 0.5],
      straight: [1.1, 0.28, 0],
      long: [2.2, 0.2, 0],
      broad: [1.3, 0.45, 0.2],
    }[look.beak] as [number, number, number];
    const beakRoot = headAt.clone().add(v(0, -headSize * 0.05, headSize * 0.85));
    builder.add(
      sweep(
        line(
          beakRoot,
          beakRoot.clone().add(v(0, -headSize * beakSpec[2], headSize * beakSpec[0])),
          6,
          v(0, headSize * beakSpec[2] * 0.4, 0),
        ),
        {
          sides: 10,
          capEnd: true,
          radius: (t) => headSize * beakSpec[1] * (1 - t * 0.85),
        },
      ),
      {
        bind: rigid('head'),
        paint: (_i, out) => out.set(look.beak === 'broad' ? 0xd8a030 : 0x3a3226),
      },
    );
    if (look.crest)
      for (let k = 0; k < 5; k++) {
        const root = headAt.clone().add(v(0, headSize * 0.8, -headSize * 0.2 * k));
        builder.add(
          sweep(
            line(root, root.clone().add(v(0, headSize * (0.9 - k * 0.12), -headSize * 0.7)), 3),
            { sides: 5, capEnd: true, radius: (t) => headSize * 0.1 * (1 - t) },
          ),
          {
            bind: rigid('head'),
            paint: (_i, out) => out.set(look.marking ?? look.colourDark),
          },
        );
      }
    // The tail: a fan of feathers, or two long streamers.
    const tail = rig.rest.tail!;
    for (let k = 0; k < (look.streamers ? 2 : 5); k++) {
      const spread = look.streamers ? (k - 0.5) * 0.25 : (k - 2) * 0.18;
      const length = s * (look.streamers ? 0.9 : 0.35);
      builder.add(
        surface(2, 4, (u, w, out) => {
          out
            .copy(tail.head)
            .add(
              v(
                Math.sin(spread) * w * length + (u - 0.5) * s * 0.05,
                -w * length * 0.2,
                -Math.cos(spread) * w * length,
              ),
            );
        }),
        {
          bind: rigid('tail'),
          paint: (info, out) =>
            out.set(look.colourDark).lerp(new Color(look.marking ?? look.colour), info.along * 0.5),
          sway: (info) => info.along * 0.4,
        },
      );
    }
    for (const name of look.lionBack !== undefined ? ['FL', 'FR', 'BL', 'BR'] : ['L', 'R']) {
      const thigh = rig.rest[`thigh${name}`]!;
      const shank = rig.rest[`shank${name}`]!;
      const lion = name.startsWith('B');
      builder.add(
        sweep([...line(thigh.head, thigh.tail, 3), ...line(shank.head, shank.tail, 3).slice(1)], {
          sides: 8,
          capEnd: true,
          radius: (t) => s * (lion ? 0.06 : 0.025) * (1.4 - t),
        }),
        {
          bind: nearestBones(rig, [`thigh${name}`, `shank${name}`], 5),
          paint: lion ? paint : (_i, out) => out.set(0xc89a3a),
        },
      );
      for (let k = 0; k < 3; k++) {
        const root = shank.tail.clone().add(v(0, s * 0.01, 0));
        builder.add(
          sweep(line(root, root.clone().add(v((k - 1) * s * 0.04, 0, s * 0.07)), 1), {
            sides: 4,
            capEnd: true,
            radius: () => s * 0.008,
          }),
          {
            bind: rigid(`shank${name}`),
            paint: (_i, out) => out.set(0x3a2e22),
          },
        );
      }
    }
    const eyes = new Group();
    for (const side of [-1, 1])
      eyes.add(
        socketEye(
          headAt.clone().add(v(side * headSize * 0.62, headSize * 0.18, headSize * 0.45)),
          headSize * 0.2,
          hex(look.eyes.colour),
          v(side * 0.8, 0, 0.6).normalize(),
          look.eyes.glow,
        ),
      );
    this.finish(builder.build());
    eyes.position.copy(rig.rest.head!.head).negate();
    rig.bones.head!.add(eyes);
    this.wings = wingPair(look);
    this.wings.position.copy(rig.rest.body!.head).negate();
    rig.bones.body!.add(this.wings);
    // A flock is the first bird and four more circling round it.
    if (!single && (look.flock ?? 1) > 1) {
      for (let k = 1; k < look.flock!; k++) {
        const bird = new Flier(look, seed + k, true);
        this.flockBirds.push(bird);
        this.root.add(bird.root);
      }
    }
  }

  get height(): number {
    return this.look.size;
  }

  protected animate(
    now: number,
    delta: number,
    action: CreatureAction | null,
    progress: number,
  ): void {
    const bones = this.rig.bones;
    const look = this.look;
    const moving = Math.min(1, this.speed / (look.size * 2));
    this.phase += delta * (3 + moving * 9);
    const hop = Math.abs(Math.sin(this.phase)) * look.size * 0.05 * moving;
    this.rig.root.position.y =
      hop + (look.flock ? look.size * 1.5 + Math.sin(now * 1.3 + this.seed) * look.size * 0.3 : 0);
    // Birds look about in quick turns of the head.
    bones.neck!.rotation.y = Math.round(Math.sin(now * 0.5 + this.seed) * 3) * 0.2;
    bones.head!.rotation.x = Math.sin(now * 1.7) * 0.05;
    bones.tail!.rotation.x = Math.sin(now * 2.3 + this.seed) * 0.08;
    const beating = action === 'attack' || look.flock ? Math.sin(now * (look.flock ? 12 : 16)) : 0;
    const open =
      action === 'attack'
        ? bump(progress, 0, 1)
        : action === 'hurt'
          ? 0.5 * bump(progress, 0, 1)
          : look.flock
            ? 1
            : 0;
    for (const wing of this.wings.children) {
      const side = wing.name === 'wingL' ? 1 : -1;
      // Folded back along the body at rest; spread and beating to strike.
      wing.rotation.y = side * (1.25 - open * 1.2);
      wing.rotation.z = side * (beating * 0.6 * open + 0.1);
    }
    if (action === 'attack') bones.neck!.rotation.x = 0.5 * bump(progress, 0.2, 0.8);
    else if (action === 'hurt') bones.body!.rotation.x = -0.2 * bump(progress, 0, 1);
    for (const [k, bird] of this.flockBirds.entries()) {
      const angle = now * 0.8 + (k / this.flockBirds.length) * Math.PI * 2;
      bird.placeAt(
        Math.cos(angle) * look.size * 2.2,
        look.size * (0.6 + Math.sin(now * 2 + k) * 0.3),
        Math.sin(angle) * look.size * 2.2,
        -angle,
      );
      bird.speed = 1;
      bird.update(now, delta);
      bird.root.position.copy(bird.position);
      bird.root.rotation.y = bird.facing;
    }
  }
}
