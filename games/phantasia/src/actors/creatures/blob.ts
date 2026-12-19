import { Color, Group, Vector3 } from 'three';
import { FieldNoise } from '../../world/noise';
import { blob, bump, line, sweep } from '../rig/sculpt';
import { nearestBones, rigid, SkinBuilder, type Painter } from '../rig/skin-builder';
import { Creature, CreatureRig, socketEye, type BonePlan, type CreatureAction } from './kit';

/**
 * The shapeless and the odd: a leech, a weed-tangle from the tide, a mossling, a chest that is
 * not a chest, a mushroom that rings like a bell, a quivering jelly, and a fat thing from the bog.
 * Each squashes and stretches as it moves, lunges to strike and sags when hurt.
 */

export interface BlobLook {
  kind: 'slug' | 'weed' | 'mound' | 'chest' | 'mushroom' | 'jelly' | 'bog';
  /** Height in metres. */
  size: number;
  colour: number;
  colourDark: number;
  marking?: number;
  eyes: { colour: number; glow: number; count?: number };
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const hex = (value: number) => new Color(value);
const grain = new FieldNoise('blob');

function plan(look: BlobLook): BonePlan[] {
  const s = look.size;
  return [
    { name: 'base', parent: null, head: v(0, 0, 0), tail: v(0, s * 0.4, 0) },
    { name: 'top', parent: 'base', head: v(0, s * 0.4, 0), tail: v(0, s, 0) },
    { name: 'front', parent: 'top', head: v(0, s * 0.5, s * 0.2), tail: v(0, s * 0.5, s * 0.5) },
  ];
}

function skin(look: BlobLook): Painter {
  const base = hex(look.colour);
  const dark = hex(look.colourDark);
  const mark = hex(look.marking ?? look.colourDark);
  const s = 1 / look.size;
  return (info, out) => {
    const p = info.position;
    out.copy(base).lerp(dark, grain.fbm(p.x * 5 * s, p.y * 5 * s + p.z * 3 * s, 3) * 0.45);
    if (look.marking !== undefined && grain.at(p.x * 9 * s + 4, p.z * 9 * s + p.y * 6 * s) > 0.7)
      out.lerp(mark, 0.8);
    if (look.kind === 'jelly')
      out.lerp(new Color(0xffffff), Math.pow(Math.max(0, info.normal.y), 6) * 0.5);
    out.multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.25);
  };
}

function sculpt(builder: SkinBuilder, rig: CreatureRig, look: BlobLook, eyes: Group): void {
  const s = look.size;
  const paint = skin(look);
  const all = nearestBones(rig, ['base', 'top', 'front'], 3);
  const top = rigid('top');
  switch (look.kind) {
    case 'slug': {
      // A ringed body lying low, lifting its front with the round sucker of a mouth.
      builder.add(
        sweep(line(v(0, s * 0.25, -s * 1.1), v(0, s * 0.55, s * 0.5), 14, v(0, s * 0.15, 0)), {
          sides: 16,
          capStart: true,
          capEnd: true,
          radius: (t) =>
            s * 0.32 * (0.5 + bump(t, -0.1, 1.1) * 0.6) * (1 + Math.sin(t * 40) * 0.04),
        }),
        { bind: all, paint },
      );
      builder.add(blob(v(0, s * 0.62, s * 0.6), v(s * 0.2, s * 0.2, s * 0.06), [12, 6]), {
        bind: rigid('front'),
        paint: (_i, out) => out.set(0x3a2026),
      });
      break;
    }
    case 'weed': {
      builder.add(blob(v(0, s * 0.35, 0), v(s * 0.45, s * 0.35, s * 0.4), [16, 10]), {
        bind: all,
        paint,
      });
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const root = v(Math.cos(a) * s * 0.3, s * 0.5, Math.sin(a) * s * 0.3);
        builder.add(
          sweep(
            line(
              root,
              root
                .clone()
                .add(v(Math.cos(a) * s * 0.25, s * (0.4 + (k % 3) * 0.15), Math.sin(a) * s * 0.25)),
              5,
              v(0, 0, s * 0.08),
            ),
            { sides: 5, capEnd: true, radius: (t) => s * 0.05 * (1 - t * 0.7) },
          ),
          {
            bind: top,
            paint: (info, out) =>
              out.set(look.marking ?? 0x4a7a3a).lerp(hex(look.colour), info.along * 0.5),
            sway: (info) => info.along * 0.6,
          },
        );
      }
      break;
    }
    case 'mound':
    case 'bog': {
      const belly = look.kind === 'bog' ? 1.25 : 1;
      builder.add(
        blob(
          v(0, s * 0.42, 0),
          v(s * 0.55 * belly, s * 0.45, s * 0.5 * belly),
          [20, 14],
          (d, out) => {
            out.y += Math.max(0, d.y) * s * 0.1 * grain.at(d.x * 4, d.z * 4);
          },
        ),
        { bind: all, paint },
      );
      if (look.kind === 'mound')
        for (let k = 0; k < 18; k++) {
          const a = k * 2.4;
          const at = v(Math.cos(a) * s * 0.35 * Math.sin(k), s * 0.82, Math.sin(a) * s * 0.3);
          builder.add(blob(at, v(s * 0.08, s * 0.05, s * 0.08), [8, 6]), {
            bind: top,
            paint: (_i, out) => out.set(0x6f9a3a),
          });
        }
      else
        for (const side of [-1, 1])
          builder.add(
            sweep(
              line(v(side * s * 0.6, s * 0.45, s * 0.1), v(side * s * 0.85, s * 0.2, s * 0.35), 4),
              { sides: 8, capEnd: true, radius: (t) => s * 0.1 * (1 - t * 0.5) },
            ),
            { bind: rigid('front'), paint },
          );
      builder.add(
        sweep(
          line(
            v(-s * 0.2, s * 0.4, s * 0.48),
            v(s * 0.2, s * 0.4, s * 0.48),
            6,
            v(0, -s * 0.05, s * 0.04),
          ),
          { sides: 5, radius: () => s * 0.025 },
        ),
        { bind: rigid('front'), paint: (_i, out) => out.set(0x231a16) },
      );
      break;
    }
    case 'chest': {
      // A travelling chest, iron-bound, its lid a little open on a pink tongue and two bright eyes.
      const wood: Painter = (info, out) => {
        out
          .set(0x7a5232)
          .lerp(
            new Color(0x3e2a1a),
            Math.pow(Math.abs(Math.sin((info.position.x * 40) / s)), 8) * 0.5,
          );
        if (Math.abs(info.position.x) > s * 0.42 || Math.abs(info.position.z) > s * 0.3)
          out.set(0x6a6a66);
        out.multiplyScalar(0.84 + Math.max(0, info.normal.y) * 0.2);
      };
      builder.add(
        blob(v(0, s * 0.3, 0), v(s * 0.5, s * 0.3, s * 0.34), [8, 8], (d, out) =>
          out.multiplyScalar(1 / Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)) ** 0.85),
        ),
        { bind: rigid('base'), paint: wood },
      );
      builder.add(
        blob(v(0, s * 0.68, -s * 0.05), v(s * 0.5, s * 0.16, s * 0.34), [8, 6], (d, out) =>
          out.multiplyScalar(
            1 / Math.max(Math.abs(d.x), Math.abs(d.y) * 0.6, Math.abs(d.z)) ** 0.85,
          ),
        ),
        { bind: top, paint: wood },
      );
      builder.add(
        sweep(line(v(0, s * 0.56, s * 0.1), v(0, s * 0.5, s * 0.5), 5, v(0, -s * 0.08, 0)), {
          sides: 10,
          capEnd: true,
          radius: (t) => s * 0.1 * (1 - t * 0.5),
        }),
        { bind: rigid('front'), paint: (_i, out) => out.set(0xd8707a) },
      );
      break;
    }
    case 'mushroom': {
      builder.add(
        sweep(line(v(0, 0, 0), v(0, s * 0.74, 0), 6), {
          sides: 14,
          capStart: true,
          radius: (t) => s * 0.16 * (1.2 - t * 0.3),
        }),
        { bind: nearestBones(rig, ['base', 'top'], 3), paint: (_i, out) => out.set(0xe8dcc0) },
      );
      builder.add(
        blob(v(0, s * 0.72, 0), v(s * 0.5, s * 0.3, s * 0.5), [22, 12], (d, out) => {
          if (d.y < 0) out.y = out.y * 0.2;
          // The rim flares like a bell's.
          out.x *= 1 + Math.max(0, 0.2 - d.y) * 0.25;
          out.z *= 1 + Math.max(0, 0.2 - d.y) * 0.25;
        }),
        { bind: top, paint },
      );
      break;
    }
    case 'jelly': {
      // A quivering block, its corners worn round, odd things suspended in it.
      builder.add(
        blob(v(0, s * 0.5, 0), v(s * 0.5, s * 0.5, s * 0.5), [12, 12], (d, out) =>
          out.multiplyScalar(1 / Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)) ** 0.7),
        ),
        { bind: all, paint },
      );
      for (let k = 0; k < 5; k++)
        builder.add(
          blob(
            v(Math.sin(k * 2) * s * 0.2, s * (0.3 + k * 0.1), Math.cos(k * 3) * s * 0.2),
            v(s * 0.06, s * 0.04, s * 0.05),
            [6, 4],
          ),
          { bind: top, paint: (_i, out) => out.set([0xb8913a, 0x8a8a84, 0x6a4a2a][k % 3]!) },
        );
      break;
    }
  }
  const count = look.eyes.count ?? 2;
  const eyeY =
    look.kind === 'slug'
      ? s * 0.72
      : look.kind === 'chest'
        ? s * 0.62
        : look.kind === 'mushroom'
          ? s * 0.45
          : s * 0.62;
  const eyeZ = look.kind === 'slug' ? s * 0.5 : look.kind === 'chest' ? s * 0.3 : s * 0.46;
  for (let k = 0; k < count; k++) {
    const x = count === 1 ? 0 : (k / (count - 1) - 0.5) * s * 0.36;
    eyes.add(
      socketEye(v(x, eyeY, eyeZ), s * 0.07, hex(look.eyes.colour), v(0, 0, 1), look.eyes.glow),
    );
  }
}

export class Ooze extends Creature {
  constructor(
    readonly look: BlobLook,
    readonly seed = 0,
  ) {
    super(new CreatureRig(plan(look)));
    const builder = new SkinBuilder(this.rig);
    const eyes = new Group();
    sculpt(builder, this.rig, look, eyes);
    this.finish(builder.build());
    eyes.position.copy(this.rig.rest.top!.head).negate();
    this.rig.bones.top!.add(eyes);
  }

  get height(): number {
    return this.look.size;
  }

  protected animate(
    now: number,
    _delta: number,
    action: CreatureAction | null,
    progress: number,
  ): void {
    const bones = this.rig.bones;
    const moving = Math.min(1, this.speed / (this.look.size * 1.5));
    // Squash and stretch: a slow breath at rest, a rolling heave when it moves.
    const heave = Math.sin(now * (1.6 + moving * 5) + this.seed);
    bones.top!.scale.set(1 + heave * 0.04, 1 - heave * 0.05, 1 + heave * 0.04);
    bones.top!.rotation.z = Math.sin(now * 0.9 + this.seed) * 0.04;
    if (this.look.kind === 'chest')
      bones.top!.rotation.x =
        -0.25 -
        Math.max(0, Math.sin(now * 2.2)) * 0.15 -
        (action === 'attack' ? bump(progress, 0, 0.8) * 0.6 : 0);
    if (action === 'attack')
      this.rig.root.position.z = this.look.size * 0.4 * bump(progress, 0.1, 0.7);
    else if (action === 'hurt') bones.top!.scale.y *= 1 - bump(progress, 0, 1) * 0.25;
    else if (action === 'retreat') bones.top!.scale.y *= 1 - Math.min(1, progress) * 0.3;
    else this.rig.root.position.z = 0;
  }
}
