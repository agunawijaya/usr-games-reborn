import {
  Bone,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Skeleton,
  SkinnedMesh,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
} from 'three';
import { asGlow, onDetailLayer, softDiscTexture } from '../../stage/layers';
import { paintedFigure } from '../painted';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, surface } from '../rig/sculpt';
import type { RestJoint } from '../rig/skeleton';
import type { BoneRig, Painter, SkinBuilder } from '../rig/skin-builder';

/** One bone of a creature's skeleton: its joint and where its segment ends, in rest space. */
export interface BonePlan {
  name: string;
  parent: string | null;
  head: Vector3;
  tail: Vector3;
}

/** A creature's skeleton. Like the humanoid one, every bone rests unrotated. */
export class CreatureRig implements BoneRig {
  readonly root = new Group();
  readonly bones: Record<string, Bone> = {};
  readonly rest: Record<string, RestJoint> = {};
  readonly skeleton: Skeleton;
  private readonly order: string[];

  constructor(plan: BonePlan[]) {
    this.order = plan.map((bone) => bone.name);
    const byName = new Map(plan.map((bone) => [bone.name, bone]));
    for (const bone of plan) {
      const made = new Bone();
      made.name = bone.name;
      this.bones[bone.name] = made;
      this.rest[bone.name] = { head: bone.head.clone(), tail: bone.tail.clone() };
    }
    for (const bone of plan) {
      const made = this.bones[bone.name]!;
      if (bone.parent) {
        made.position.copy(bone.head).sub(byName.get(bone.parent)!.head);
        this.bones[bone.parent]!.add(made);
      } else {
        made.position.copy(bone.head);
        this.root.add(made);
      }
    }
    this.root.updateMatrixWorld(true);
    this.skeleton = new Skeleton(this.order.map((name) => this.bones[name]!));
  }

  index(name: string): number {
    return this.order.indexOf(name);
  }

  /** Puts every bone back to rest, before the frame's pose is written. */
  relax(): void {
    for (const name of this.order) {
      const bone = this.bones[name]!;
      bone.rotation.set(0, 0, 0);
      bone.position.copy(this.rest[name]!.head);
      const parent = bone.parent;
      if (parent && parent !== this.root) bone.position.sub(this.rest[(parent as Bone).name]!.head);
    }
  }
}

export type CreatureAction = 'attack' | 'hurt' | 'retreat';

let skinMaterial: MeshLambertMaterial | null = null;

/** The matte, vertex-coloured skin every creature shares. */
export function creatureSkin(): MeshLambertMaterial {
  // Double-sided: ears, fronds and wing cases are single sheets seen from both sides.
  skinMaterial ??= paintedFigure(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  return skinMaterial;
}

/**
 * An eye set deep under a brow: a dark glossy ball, a coloured iris that may glow, and the brow
 * above it. Being real geometry under a real ridge, it is hidden from angles where an eye would
 * be, so no front three-quarter view ever shows a third eye.
 */
export function socketEye(
  centre: Vector3,
  radius: number,
  iris: Color,
  facing: Vector3,
  glow: number,
): Group {
  const eye = new Group();
  const ball = new MeshBuilder().add(
    blob(centre, new Vector3(radius, radius * 0.85, radius), [12, 8]),
    (info, out) => {
      const towards = info.normal.dot(facing);
      out.copy(towards > 0.55 ? iris : new Color(0x15100c));
      if (towards > 0.88) out.set(0x0a0705);
    },
  );
  const material = glow > 0 ? new MeshBasicMaterial({ vertexColors: true }) : creatureSkin();
  eye.add(new Mesh(ball.build(), material));
  if (glow > 0) {
    const halo = new Sprite(
      asGlow(new SpriteMaterial({ map: softDiscTexture(), color: iris, opacity: glow })),
    );
    halo.position.copy(centre).addScaledVector(facing, radius * 0.9);
    halo.scale.setScalar(radius * 5);
    halo.name = 'halo';
    eye.add(halo);
  }
  return eye;
}

/** A shelf of hide or bark over the eyes: the brow ridge, sculpted into the skin. */
export function browRidge(
  builder: SkinBuilder,
  from: Vector3,
  to: Vector3,
  thickness: number,
  bone: string,
  paint: Painter,
): void {
  const ridge = surface(10, 6, (u, v, out) => {
    const along = from.clone().lerp(to, u);
    const angle = v * Math.PI;
    out
      .copy(along)
      .add(new Vector3(0, Math.sin(angle) * thickness, Math.cos(angle) * thickness * 1.3));
    out.y += Math.sin(u * Math.PI) * thickness * 0.4;
  });
  builder.add(ridge, { bind: () => [[bone, 1]], paint });
}

/**
 * The common life of every creature: where it stands, which way it faces, what it is doing.
 * Each kind of creature writes its own pose from these in `animate`.
 */
export abstract class Creature {
  readonly root = new Group();
  readonly position = new Vector3();
  facing = 0;
  /** Metres per second, set by whoever moves it. */
  speed = 0;
  protected action: { kind: CreatureAction; started: number; duration: number } | null = null;
  protected mesh: SkinnedMesh | null = null;
  private eyeHalos: Sprite[] = [];

  constructor(protected readonly rig: CreatureRig) {}

  /** Wraps up the body: binds the skin, collects eye glows, moves everything to the detail layer. */
  protected finish(geometry: BufferGeometry): void {
    this.mesh = new SkinnedMesh(geometry, creatureSkin());
    this.mesh.bind(this.rig.skeleton);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.root.add(this.rig.root, this.mesh);
    this.root.traverse((child) => {
      if (child instanceof Sprite && child.name === 'halo') this.eyeHalos.push(child);
    });
    onDetailLayer(this.root);
  }

  placeAt(x: number, y: number, z: number, facing: number): void {
    this.position.set(x, y, z);
    this.facing = facing;
  }

  act(
    kind: CreatureAction,
    now: number,
    duration = kind === 'attack' ? 1.0 : kind === 'hurt' ? 0.55 : 1.4,
  ): void {
    this.action = { kind, started: now, duration };
  }

  /** Holds a fixed moment of an action, for still frames. */
  freezeAction(kind: CreatureAction, progress: number): void {
    this.action = { kind, started: -progress * 1000, duration: 1000 };
  }

  /** How bright the eyes burn: 0 in daylight, more in the dark wood. */
  set eyeGlow(amount: number) {
    for (const halo of this.eyeHalos) (halo.material as SpriteMaterial).opacity = amount;
  }

  update(now: number, delta: number): void {
    this.root.position.copy(this.position);
    this.root.rotation.y = this.facing;
    let progress: number | null = null;
    if (this.action) {
      progress = (now - this.action.started) / this.action.duration;
      if (progress >= 1) {
        this.action = null;
        progress = null;
      }
    }
    this.rig.relax();
    this.animate(now, delta, this.action?.kind ?? null, progress ?? 0);
  }

  protected abstract animate(
    now: number,
    delta: number,
    action: CreatureAction | null,
    progress: number,
  ): void;
}
