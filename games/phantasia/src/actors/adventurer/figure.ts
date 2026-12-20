import {
  Color,
  Group,
  MeshLambertMaterial,
  Quaternion,
  SkinnedMesh,
  Vector3,
  type Bone,
  type Object3D,
} from 'three';
import { onDetailLayer } from '../../stage/layers';
import { FieldNoise } from '../../world/noise';
import { wind } from '../../world/wind';
import {
  addPoses,
  cast,
  hurt,
  idle,
  kneel,
  mixPoses,
  ready,
  seated,
  strike,
  walk,
  type Pose,
  type PoseScale,
} from '../rig/poses';
import {
  buildHumanoidSkeleton,
  HUMANOID_BONES,
  type BoneName,
  type HumanoidSkeleton,
} from '../rig/skeleton';
import { paintedFigure } from '../painted';
import { reach } from '../rig/reach';
import { SkinBuilder } from '../rig/skin-builder';
import { sculptBody, torsoSize, type SculptContext } from './body';
import { CLASS_DESIGNS, type ClassDesign } from './classes';
import { clothMaterial, sculptCloak, sculptRoyalMantle } from './cloak';
import * as gear from './gear';
import { Face, type Mood } from './face';
import { headFrame, sculptHairAndBeard } from './head';
import type { AdventurerLook } from './look';
import { paletteFor, type Palette } from './palette';

export type Stance = 'relaxed' | 'ready' | 'seated' | 'kneel';
export type ActionKind = 'strike' | 'cast' | 'hurt';

interface HandRest {
  /** Where the wrist goes, in the figure's own space, or on the sheathed sword's grip. */
  target: Vector3 | 'pommel';
  /** Which way the elbow points, in the figure's own space. */
  pole: Vector3;
}

type StanceHands = Partial<Record<'L' | 'R', HandRest>>;

/** A long thing held in one hand with its foot on the ground: a staff, a spear. */
interface GroundedItem {
  item: Object3D;
  /** Length below the grip. */
  below: number;
  hand: 'handL' | 'handR';
}

export interface FigureOptions {
  /** Rivals may wear the hood up, peaked, so they read as strangers from afar. */
  hood?: 'up-pointed' | null;
  /** Seat height for the seated stance. */
  seatHeight?: number;
  /** Townsfolk (a trader, a carter) carry none of the class's gear. */
  bare?: boolean;
}

interface Spring {
  value: number;
  velocity: number;
}

const spring = (): Spring => ({ value: 0, velocity: 0 });

/** Critically damped follow, steady at any frame rate. */
function stepSpring(s: Spring, target: number, stiffness: number, delta: number): void {
  const damping = 2 * Math.sqrt(stiffness);
  const steps = Math.max(1, Math.ceil(delta / (1 / 120)));
  const dt = delta / steps;
  for (let k = 0; k < steps; k++) {
    s.velocity += (stiffness * (target - s.value) - damping * s.velocity) * dt;
    s.value += s.velocity * dt;
  }
}

const scratch = new Vector3();
const parentTurn = new Quaternion();
const lean = new Quaternion();

/** Turns a held item to stand upright in the world, leaning a little forwards. */
function uprightIn(
  item: Object3D,
  holder: Object3D,
  facing: Quaternion,
  forwardLean: number,
): void {
  holder.getWorldQuaternion(parentTurn);
  lean.setFromAxisAngle(new Vector3(1, 0, 0), forwardLean);
  item.quaternion.copy(parentTurn.invert()).multiply(facing).multiply(lean);
}

/** The mantle's cloth: a deep crimson that reads royal by day and by lamplight. */
const ROYAL_MANTLE = new Color(0x5c1228);

let bodyMaterial: MeshLambertMaterial | null = null;
let cloth: MeshLambertMaterial | null = null;

/**
 * One adventurer as a living model: player hero and rivals alike. The engine's `Adventurer` owns
 * the rules; this only shows it. Every class differs in outline: see `CLASS_DESIGNS`.
 */
export class AdventurerFigure {
  readonly root = new Group();
  readonly design: ClassDesign;
  readonly palette: Palette;
  readonly rig: HumanoidSkeleton;
  readonly position = new Vector3();
  facing = 0;
  /** Walking speed in metres per second, set by whoever moves the figure. */
  speed = 0;
  stance: Stance = 'relaxed';
  armed = false;
  /** A halfling's pack, set down while kneeling so it never fills the frame of a homage. */
  private pack: Object3D | null = null;
  private readonly carried: Record<
    string,
    { item: Object3D; stowed: [BoneName, Object3D] | null; wielded: [BoneName, Object3D] | null }
  > = {};
  private readonly scale: PoseScale;
  private readonly seedPhase: number;
  private readonly lastPosition = new Vector3();
  private readonly velocity = new Vector3();
  private readonly lookPoint = new Vector3();
  private looking = false;
  private lookYaw = 0;
  private walkPhase = 0;
  private stanceFrom: Stance = 'relaxed';
  private stanceBlend = 1;
  private action: { kind: ActionKind; started: number; duration: number } | null = null;
  private readonly cloakSprings: Record<'L' | 'Back' | 'R', { pitch: Spring; roll: Spring }> = {
    L: { pitch: spring(), roll: spring() },
    Back: { pitch: spring(), roll: spring() },
    R: { pitch: spring(), roll: spring() },
  };
  private seatHeight: number;
  /** Where the feet rest when seated, above the figure's own ground. */
  private seatFloor = 0;
  /** How far forward the seat's edge is from the hips: knees short of it rest on the seat. */
  private seatFront = Infinity;
  private readonly crystal: Object3D | null = null;
  private pose: Pose = { bones: {}, shift: [0, 0, 0] };
  private readonly grounded: GroundedItem[] = [];
  private heldBow: Object3D | null = null;
  private pommel: Object3D | null = null;
  private stanceTargets: StanceHands = {};
  private lantern: ReturnType<typeof gear.beltLantern> | null = null;
  private stanceWeight = 0;
  private crystalSize = 0.5;
  /** Off in the frame harness, so a still never catches an eye half shut by chance. */
  static blinking = true;
  private readonly face: Face;
  private heldBlink: number | null = null;
  private nextBlink = 0;
  private chosenMood: Mood = 'neutral';
  private readonly sculpt: SculptContext;
  private readonly cloakMesh: SkinnedMesh;
  /** A crowned ruler's mantle, clasp and sceptre: built the first time they are worn. */
  private regalia: { mantle: SkinnedMesh; clasp: Object3D; sceptre: Object3D } | null = null;
  private royal = false;

  constructor(
    readonly look: AdventurerLook,
    options: FigureOptions = {},
  ) {
    this.design = CLASS_DESIGNS[look.classId];
    this.palette = paletteFor(look);
    this.rig = buildHumanoidSkeleton(this.design.proportions);
    this.seatHeight = options.seatHeight ?? this.design.proportions.height * 0.27;
    const noise = new FieldNoise(look.seed);
    this.seedPhase = noise.at(1.7, 2.9) * 10;
    const ctx: SculptContext = {
      rig: this.rig,
      design: this.design,
      look,
      palette: this.palette,
      noise,
    };

    const body = new SkinBuilder(this.rig);
    sculptBody(body, ctx);
    sculptHairAndBeard(body, ctx);
    this.face = new Face(ctx);
    bodyMaterial ??= paintedFigure(new MeshLambertMaterial({ vertexColors: true }), {
      cloth: 'marked',
    });
    cloth ??= paintedFigure(clothMaterial(), { cloth: true });
    const bodyMesh = new SkinnedMesh(body.build(), bodyMaterial);
    const cloakMesh = new SkinnedMesh(sculptCloak(ctx, options.hood ?? null), cloth);
    this.sculpt = ctx;
    this.cloakMesh = cloakMesh;
    for (const mesh of [bodyMesh, cloakMesh]) {
      mesh.bind(this.rig.skeleton);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
    }
    this.root.add(this.rig.root, bodyMesh, cloakMesh);
    // The face was built in rest space; the head bone carries it from its joint.
    this.face.group.position.copy(this.rig.rest.head.head).negate();
    this.rig.bones.head.add(this.face.group);

    const r = this.rig.rest;
    const hips = r.hips.head;
    this.scale = {
      hipHeight: hips.y,
      thigh: r.thighL.head.distanceTo(r.shinL.head),
      shin: r.shinL.head.distanceTo(r.footL.head),
      ankle: r.footL.head.y,
    };
    this.crystal = options.bare ? null : this.equip(ctx, noise);
    onDetailLayer(this.root);
  }

  /** Hangs the class's gear on its bones, stowed or wielded. */
  private equip(ctx: SculptContext, noise: FieldNoise): Object3D | null {
    const pal = this.palette;
    const p = this.design.proportions;
    const s = p.height / 1.8;
    const r = this.rig.rest;
    const [hipRx, hipRz] = torsoSize(ctx, 0.12);
    const [, chestRz] = torsoSize(ctx, 0.75);
    const backOut = -(chestRz + 0.085 * p.girth + this.design.cloak.flare * 0.12);
    const fist = new Vector3(0, -0.078 * s, 0.018 * s);
    const head = headFrame(ctx);
    const headOffset = head.centre.clone().sub(r.head.head);
    let crystal: Object3D | null = null;

    const hang = (bone: BoneName, object: Object3D, at: Vector3, rx = 0, ry = 0, rz = 0) => {
      object.position.copy(at);
      object.rotation.set(rx, ry, rz);
      this.rig.bones[bone].add(object);
      return object;
    };

    for (const id of this.design.gear) {
      switch (id) {
        case 'sword': {
          const drawn = hang('handR', gear.sword(pal, s), fist.clone(), 0.12, 0, 0);
          const sheathed = hang(
            'hips',
            gear.sheathedSword(pal, s),
            new Vector3(hipRx + 0.045, -0.01, hipRz * 0.3),
            2.2,
            0,
            0.12,
          );
          this.carried.sword = {
            item: drawn,
            stowed: ['hips', sheathed],
            wielded: ['handR', drawn],
          };
          this.pommel = sheathed;
          break;
        }
        case 'round-shield': {
          const radius = 0.28 * s;
          const onArm = hang(
            'forearmL',
            gear.roundShield(pal, this.look.mark, radius),
            new Vector3(0.075 * s, -0.13 * s, 0.02),
            0,
            Math.PI / 2,
            0,
          );
          const onBack = hang(
            'chest',
            gear.roundShield(pal, this.look.mark, radius),
            new Vector3(0, -0.04 * s, backOut - 0.05),
            0.08,
            Math.PI,
            0,
          );
          this.carried.shield = {
            item: onArm,
            stowed: ['chest', onBack],
            wielded: ['forearmL', onArm],
          };
          break;
        }
        case 'staff': {
          const below = 1.25 * s;
          const held = hang('handR', gear.staff(pal, noise, 2.2 * s, below), fist.clone());
          this.grounded.push({ item: held, below, hand: 'handR' });
          crystal = held.getObjectByName('halo') ?? null;
          break;
        }
        case 'book':
          hang(
            'hips',
            gear.book(pal),
            new Vector3(hipRx * 0.92, -0.1, hipRz * 0.5),
            0.1,
            0.9,
            0.08,
          );
          break;
        case 'bow':
          this.heldBow = hang('handL', gear.bow(pal, 1.55 * s), fist.clone());
          break;
        case 'quiver':
          hang('chest', gear.quiver(pal), new Vector3(-0.06, 0.02, backOut + 0.02), -0.12, 0, 0.42);
          break;
        case 'axe': {
          const held = hang('handR', gear.axe(pal, 0.8), fist.clone(), Math.PI / 2, 0, 0);
          const onBack = hang(
            'chest',
            gear.axe(pal, 0.8),
            new Vector3(0.02, -0.1, backOut - 0.02),
            0,
            0,
            -0.55,
          );
          this.carried.axe = { item: held, stowed: ['chest', onBack], wielded: ['handR', held] };
          break;
        }
        case 'backpack':
          this.pack = hang(
            'chest',
            gear.backpack(pal, 1.05),
            new Vector3(0, -0.05, backOut - 0.13),
            0.05,
            0,
            0,
          );
          break;
        case 'sling': {
          const held = hang('handR', gear.sling(pal), fist.clone());
          const atBelt = hang(
            'hips',
            gear.satchel(pal),
            new Vector3(-hipRx - 0.01, -0.06, hipRz * 0.3),
            0,
            -1.2,
            0,
          );
          atBelt.scale.setScalar(0.6);
          this.carried.sling = { item: held, stowed: ['hips', atBelt], wielded: ['handR', held] };
          break;
        }
        case 'spear': {
          const below = 1.1 * s;
          const held = hang('handR', gear.spear(pal, noise, 2.05 * s, below), fist.clone());
          this.grounded.push({ item: held, below, hand: 'handR' });
          break;
        }
        case 'satchel':
          hang('hips', gear.satchel(pal), new Vector3(-hipRx - 0.04, -0.12, 0.02), 0, -1.45, 0);
          break;
      }
    }
    if (this.design.shoulders === 'pauldrons' || this.design.shoulders === 'one-pauldron') {
      hang(
        'upperArmL',
        gear.pauldron(pal, 1, p.girth * 1.05),
        new Vector3(0.012, -0.045, 0),
        0,
        0,
        -0.18,
      );
      if (this.design.shoulders === 'pauldrons')
        hang(
          'upperArmR',
          gear.pauldron(pal, -1, p.girth * 1.05),
          new Vector3(-0.012, -0.045, 0),
          0,
          0,
          0.18,
        );
    }
    if (this.design.headgear === 'helm')
      hang(
        'head',
        gear.helm(pal, head.size),
        headOffset.clone().add(new Vector3(0, head.size * 0.38, -0.01)),
      );
    if (this.design.headgear === 'hat')
      hang(
        'head',
        gear.hat(pal, head.size, noise),
        headOffset.clone().add(new Vector3(0, head.size * 0.66, -0.02)),
        -0.1,
        0,
        0.06,
      );
    this.addMark(head.size, headOffset, backOut);
    this.stanceTargets = this.classStance(hipRx, chestRz);
    this.setArmed(false);
    return crystal;
  }

  /**
   * Where each class rests its hands when standing still: the dwarf's fists on his hips, the
   * fighter's hand on the pommel, the mage's grip on a grounded staff, the halfling's thumbs in
   * the pack straps, the wildcard leaning on the spear, the elf's bow loose at the hip.
   * Targets are in the figure's own space; poles say which way the elbow points.
   */
  private classStance(hipRx: number, chestRz: number): StanceHands {
    const r = this.rig.rest;
    const p = this.design.proportions;
    const hipY = r.hips.head.y;
    const shoulderY = r.upperArmL.head.y;
    const out = (side: number) => new Vector3(side, -0.15, -0.55);
    switch (this.design.id) {
      case 'dwarf':
        return {
          L: { target: new Vector3(hipRx + 0.05, hipY + 0.06, 0.03), pole: out(1) },
          R: { target: new Vector3(-hipRx - 0.05, hipY + 0.06, 0.03), pole: out(-1) },
        };
      case 'fighter':
        return { L: { target: 'pommel', pole: new Vector3(1, -0.3, -0.4) } };
      case 'mage':
        return {
          R: {
            target: new Vector3(-p.shoulderWidth / 2 - 0.1, shoulderY - 0.26, 0.2),
            pole: new Vector3(-1, -0.6, -0.4),
          },
        };
      case 'halfling':
        return {
          L: {
            target: new Vector3(0.1, r.chest.head.y + 0.03, chestRz + 0.06),
            pole: new Vector3(1, -0.6, 0),
          },
          R: {
            target: new Vector3(-0.1, r.chest.head.y + 0.03, chestRz + 0.06),
            pole: new Vector3(-1, -0.6, 0),
          },
        };
      case 'wildcard':
        return {
          R: {
            target: new Vector3(-p.shoulderWidth / 2 - 0.2, shoulderY - 0.08, 0.14),
            pole: new Vector3(-1, -0.5, -0.3),
          },
          L: { target: new Vector3(hipRx + 0.05, hipY + 0.06, 0.02), pole: out(1) },
        };
      case 'elf':
        return {
          L: {
            target: new Vector3(p.shoulderWidth / 2 + 0.06, hipY + 0.02, 0.1),
            pole: new Vector3(1, 0, -1),
          },
        };
    }
  }

  /** A rival's personal sign: a feather in the hair or hood, or a pennant flown from the back. */
  private addMark(headSize: number, headOffset: Vector3, backOut: number): void {
    const pal = this.palette;
    if (this.look.mark === 'feather') {
      const plume = gear.feather(pal.trim, pal.lining, 0.3);
      plume.position
        .copy(headOffset)
        .add(new Vector3(headSize * 0.9, headSize * 0.5, -headSize * 0.3));
      plume.rotation.set(-0.6, 0, -0.45);
      this.rig.bones.head.add(plume);
    }
    if (this.look.mark === 'banner') {
      const flag = gear.banner(pal);
      flag.position.set(0.12, 0.05, backOut - 0.06);
      this.rig.bones.chest.add(flag);
    }
  }

  /** By night a mage's stone burns brighter, so they can be found on a dark ridge. */
  setNight(night: boolean): void {
    if (!this.crystal) return;
    const halo = this.crystal as Object3D & { material?: { opacity: number } };
    if (halo.material) halo.material.opacity = night ? 0.95 : 0.55;
    this.crystalSize = night ? 1.1 : 0.5;
  }

  /** Lights the lantern at the belt, for walking and fighting by night. */
  setLantern(lit: boolean): void {
    if (lit && !this.lantern) {
      this.lantern = gear.beltLantern();
      const hipRx = this.design.proportions.hipWidth / 2 + 0.12 * this.design.proportions.girth;
      this.lantern.group.position.set(hipRx, -0.04, 0.08);
      this.rig.bones.hips.add(this.lantern.group);
      onDetailLayer(this.lantern.group);
      this.lantern.light.layers.enableAll();
    }
    if (!this.lantern) return;
    this.lantern.group.visible = lit;
    this.lantern.light.intensity = lit ? 7 : 0;
  }

  /** Draws or stows the weapon and shield. */
  setArmed(armed: boolean): void {
    this.armed = armed;
    for (const { stowed, wielded } of Object.values(this.carried)) {
      if (stowed) stowed[1].visible = !armed;
      if (wielded) wielded[1].visible = armed;
    }
    this.showRegalia();
  }

  setStance(stance: Stance): void {
    if (stance === this.stance) return;
    this.stanceFrom = this.stance;
    this.stance = stance;
    this.stanceBlend = 0;
    if (this.pack) this.pack.visible = stance !== 'kneel';
  }

  /** Plays a blow, a spell or a flinch over `duration` seconds, from `now`. */
  act(kind: ActionKind, now: number, duration = kind === 'hurt' ? 0.6 : 0.9): void {
    this.action = { kind, started: now, duration };
  }

  /** How far through the current action the figure is, or null when it is idle. */
  actionProgress(now: number): number | null {
    if (!this.action) return null;
    return (now - this.action.started) / this.action.duration;
  }

  lookAt(point: Vector3 | null): void {
    this.looking = point !== null;
    if (point) this.lookPoint.copy(point);
  }

  /** Holds the pose at a fixed point of an action, for still frames. */
  freezeAction(kind: ActionKind, progress: number): void {
    this.action = { kind, started: -progress * 1000, duration: 1000 };
  }

  /** The chest in world space: where blows land. */
  chest(out: Vector3): Vector3 {
    return this.rig.bones.chest.getWorldPosition(out);
  }

  /** The head in world space, for the crown and for captions. */
  /** Sitting somewhere new: a throne is higher than a stone, and its feet rest on a step. */
  setSeatHeight(height: number, floor = 0, front = Infinity): void {
    this.seatHeight = height;
    this.seatFloor = floor;
    this.seatFront = front;
  }

  headTop(out: Vector3): Vector3 {
    this.rig.bones.head.getWorldPosition(out);
    return out.add(new Vector3(0, this.design.proportions.headSize * 1.75, 0));
  }

  private stancePose(stance: Stance, now: number): Pose {
    switch (stance) {
      case 'ready':
        return addPoses(ready(), {
          bones: { chest: [Math.sin(now * 2.4 + this.seedPhase) * 0.02, 0, 0] },
          shift: [0, Math.sin(now * 2.4) * 0.006, 0],
        });
      case 'seated':
        return addPoses(seated(this.scale, this.seatHeight, this.seatFloor, this.seatFront), {
          bones: { chest: [Math.sin(now * 1.5) * 0.012, 0, 0] },
          shift: [0, 0, 0],
        });
      case 'kneel':
        return addPoses(kneel(this.scale, 0.85, Math.floor(this.seedPhase * 3)), {
          // A slow breath and the smallest settling of the weight: kneeling is never quite still.
          bones: {
            chest: [Math.sin(now * 1.4 + this.seedPhase) * 0.014, 0, 0],
            head: [Math.sin(now * 0.5 + this.seedPhase) * 0.02, 0, 0],
          },
          shift: [0, 0, 0],
        });
      default:
        return idle(now, this.seedPhase);
    }
  }

  private composePose(now: number, delta: number): Pose {
    const stride = Math.min(1, this.speed / 1.6);
    this.walkPhase +=
      delta *
      ((this.speed * 3.6) /
        Math.max(0.6, this.design.proportions.legShare * this.design.proportions.height));
    this.stanceBlend = Math.min(1, this.stanceBlend + delta / 0.35);
    let pose = mixPoses(
      this.stancePose(this.stanceFrom, now),
      this.stancePose(this.stance, now),
      this.stanceBlend,
    );
    if (stride > 0.02 && (this.stance === 'relaxed' || this.stance === 'ready')) {
      const moving = walk(this.walkPhase, stride);
      pose = mixPoses(pose, moving, Math.min(1, stride * 2.2));
    }
    if (this.action) {
      const progress = (now - this.action.started) / this.action.duration;
      if (progress >= 1) this.action = null;
      else {
        const clip =
          this.action.kind === 'strike'
            ? strike(progress)
            : this.action.kind === 'cast'
              ? cast(progress)
              : hurt(progress);
        pose = mixPoses(pose, clip, Math.min(1, progress * 8, (1 - progress) * 8));
      }
    }
    return pose;
  }

  private applyPose(pose: Pose): void {
    const bones = this.rig.bones;
    for (const name of HUMANOID_BONES) {
      if (name.startsWith('cloak')) continue;
      const angles = pose.bones[name];
      const bone: Bone = bones[name];
      if (angles) bone.rotation.set(angles[0], angles[1], angles[2]);
      else bone.rotation.set(0, 0, 0);
    }
    const restHips = this.rig.rest.hips.head;
    bones.hips.position.set(
      restHips.x + pose.shift[0],
      restHips.y + pose.shift[1],
      restHips.z + pose.shift[2],
    );
  }

  private turnHead(delta: number): void {
    let wanted = 0;
    if (this.looking) {
      const dx = this.lookPoint.x - this.position.x;
      const dz = this.lookPoint.z - this.position.z;
      const relative = Math.atan2(
        Math.sin(Math.atan2(dx, dz) - this.facing),
        Math.cos(Math.atan2(dx, dz) - this.facing),
      );
      wanted = Math.max(-1.2, Math.min(1.2, relative));
    }
    this.lookYaw += (wanted - this.lookYaw) * (1 - Math.exp(-5 * delta));
    const neck = this.rig.bones.neck.rotation;
    const head = this.rig.bones.head.rotation;
    neck.y += this.lookYaw * 0.4;
    head.y += this.lookYaw * 0.6;
  }

  /** Rests the hands where the class rests them, and keeps a staff or a spear upright. */
  private holdStance(delta: number): void {
    const still = this.stance === 'relaxed' && !this.action ? 1 - Math.min(1, this.speed / 0.6) : 0;
    this.stanceWeight += (still - this.stanceWeight) * (1 - Math.exp(-6 * Math.max(delta, 1 / 60)));
    this.root.updateMatrixWorld(true);
    const bones = this.rig.bones;
    const rest = this.rig.rest;
    if (this.stanceWeight > 0.01) {
      for (const side of ['L', 'R'] as const) {
        const hand = this.stanceTargets[side];
        if (!hand) continue;
        const target =
          hand.target === 'pommel'
            ? this.pommel
              ? this.pommel.localToWorld(scratch.set(0, 0.06, -0.03))
              : null
            : this.root.localToWorld(scratch.copy(hand.target));
        if (!target) continue;
        reach(
          bones[`upperArm${side}`],
          bones[`forearm${side}`],
          rest[`forearm${side}`].head.clone().sub(rest[`upperArm${side}`].head),
          rest[`hand${side}`].head.clone().sub(rest[`forearm${side}`].head),
          target,
          hand.pole.clone().applyQuaternion(this.root.quaternion),
          this.stanceWeight,
        );
      }
    }
    const relaxed = this.stance === 'relaxed' && !this.action;
    for (const held of this.grounded) {
      const handBone = bones[held.hand];
      handBone.updateWorldMatrix(true, false);
      if (relaxed) {
        const grip = handBone.localToWorld(scratch.set(0, -0.078, 0.02));
        grip.y = this.position.y + held.below;
        held.item.position.copy(handBone.worldToLocal(grip));
        uprightIn(held.item, handBone, this.root.quaternion, 0.05);
      } else {
        held.item.position.set(0, -0.078, 0.02);
        held.item.quaternion.identity();
      }
    }
    if (this.heldBow) {
      if (relaxed) uprightIn(this.heldBow, bones.handL, this.root.quaternion, -0.12);
      else this.heldBow.quaternion.identity();
    }
  }

  /**
   * The cloak trails behind the stride, swings with the legs, lifts in the wind, and is pushed
   * back by an arm swinging into it. Three chains, each a pitch and a roll on a spring.
   */
  private moveCloak(now: number, delta: number): void {
    const lightness = this.design.cloak.lightness;
    const forwardSpeed =
      this.velocity.x * Math.sin(this.facing) + this.velocity.z * Math.cos(this.facing);
    const sideSpeed =
      this.velocity.x * Math.cos(this.facing) - this.velocity.z * Math.sin(this.facing);
    const windDir = wind.uWindDir.value;
    const windForward = windDir.x * Math.sin(this.facing) + windDir.y * Math.cos(this.facing);
    const windSide = windDir.x * Math.cos(this.facing) - windDir.y * Math.sin(this.facing);
    const gust =
      (0.5 + 0.5 * Math.sin(now * 0.9 + this.seedPhase) * Math.sin(now * 0.37)) *
      wind.uWindStrength.value;
    const stride = Math.min(1, this.speed / 1.6);
    const legSwing = Math.sin(this.walkPhase) * stride;
    const kneeling = this.stance === 'kneel' ? 1 : 0;
    const sitting = this.stance === 'seated' ? 1 : 0;
    // A long mantle cannot hang behind a ruler on a throne: it is sat on, its sides drawn forward
    // out over the armrests and down past the knees, the back tucked between shoulders and stone.
    const robedSitting = this.royal ? sitting : 0;
    const armL = this.rig.bones.upperArmL.rotation.x;
    const armR = this.rig.bones.upperArmR.rotation.x;
    const base =
      Math.max(0, forwardSpeed) * 0.16 * lightness - windForward * gust * 0.12 * lightness;
    const targets = {
      L: {
        pitch:
          base +
          Math.max(0, armL) * 0.8 +
          legSwing * 0.08 +
          kneeling * 0.1 +
          sitting * 0.1 -
          robedSitting * 0.5,
        roll: -sideSpeed * 0.08 + windSide * gust * 0.08 * lightness + 0.04 + robedSitting * 0.55,
      },
      Back: {
        pitch:
          base * 1.15 +
          Math.abs(legSwing) * 0.05 +
          kneeling * 0.3 +
          sitting * 0.18 -
          robedSitting * 1.1,
        roll: -sideSpeed * 0.1 + windSide * gust * 0.1 * lightness,
      },
      R: {
        pitch:
          base +
          Math.max(0, armR) * 0.8 -
          legSwing * 0.08 +
          kneeling * 0.1 +
          sitting * 0.1 -
          robedSitting * 0.5,
        roll: -sideSpeed * 0.08 + windSide * gust * 0.08 * lightness - 0.04 - robedSitting * 0.55,
      },
    };
    for (const chain of ['L', 'Back', 'R'] as const) {
      const springs = this.cloakSprings[chain];
      stepSpring(springs.pitch, targets[chain].pitch, 26, delta);
      stepSpring(springs.roll, targets[chain].roll, 22, delta);
      const ripple =
        Math.sin(now * 3.1 + this.seedPhase + (chain === 'L' ? 0 : chain === 'Back' ? 1.7 : 3.1)) *
        0.025 *
        lightness *
        (0.3 + gust);
      const prefix = chain === 'Back' ? 'cloakBack' : chain === 'L' ? 'cloakL' : 'cloakR';
      for (let level = 1; level <= 3; level++) {
        const bone = this.rig.bones[`${prefix}${level}` as BoneName];
        const share = level === 1 ? 0.55 : level === 2 ? 0.3 : 0.25;
        bone.rotation.set(
          springs.pitch.value * share + ripple * level,
          0,
          springs.roll.value * share,
        );
      }
    }
  }

  /** Holds the lids at a blink's `amount` (for a portrait of the blink); null lets it blink. */
  holdBlink(amount: number | null): void {
    this.heldBlink = amount;
  }

  /** The face's mood when stance and action leave it free: a crowned ruler's smile, say. */
  setMood(mood: Mood): void {
    this.chosenMood = mood;
  }

  /**
   * Blinks every few seconds to its own rhythm. A flinch squeezes the eyes and opens the mouth;
   * kneeling lowers the eyes.
   */
  private expressFace(now: number, delta: number): void {
    const blinkLength = 0.16;
    if (now >= this.nextBlink + blinkLength) {
      this.nextBlink = now + 2.2 + ((Math.sin(this.seedPhase * 7.1 + now * 0.37) + 1) / 2) * 2.8;
    }
    const into = (now - this.nextBlink) / blinkLength;
    const blinking = AdventurerFigure.blinking && into >= 0 && into <= 1;
    this.face.blink = this.heldBlink ?? (blinking ? Math.sin(into * Math.PI) : 0);
    const mood: Mood =
      this.action?.kind === 'hurt' ? 'hurt' : this.stance === 'kneel' ? 'kneel' : this.chosenMood;
    if (mood !== this.face.currentMood) this.face.setMood(mood);
    this.face.update(delta);
  }

  update(now: number, delta: number): void {
    if (delta > 0) {
      this.velocity.copy(this.position).sub(this.lastPosition).divideScalar(delta);
      if (this.velocity.lengthSq() > 100) this.velocity.set(0, 0, 0);
    }
    this.lastPosition.copy(this.position);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.facing;
    this.pose = this.composePose(now, delta);
    this.applyPose(this.pose);
    this.turnHead(delta);
    this.holdStance(delta);
    this.moveCloak(now, delta);
    // The sceptre stands upright in the fist whatever the wrist does, tipped a little forward.
    if (this.regalia?.sceptre.visible)
      uprightIn(this.regalia.sceptre, this.rig.bones.handR, this.root.quaternion, 0.12);
    this.expressFace(now, delta);
    if (this.crystal)
      this.crystal.scale.setScalar(
        this.crystalSize * (1 + Math.sin(now * 2.2 + this.seedPhase) * 0.1),
      );
    if (this.lantern?.group.visible) {
      this.lantern.light.intensity = 6.6 + Math.sin(now * 13) * 0.4 + Math.sin(now * 7.3) * 0.5;
      // The lantern hangs plumb whatever the hips do.
      this.lantern.group.quaternion.copy(
        this.rig.bones.hips.getWorldQuaternion(parentTurn).invert().multiply(this.root.quaternion),
      );
    }
  }

  /**
   * Robes a crowned ruler over the class's own clothes, or takes the robes off: a long mantle
   * with an ermine border and a gilt clasp, and a sceptre in the right hand. The mantle covers
   * the travelling cloak, which is hidden while it is worn. In a fight the sceptre gives way to
   * the weapon; the mantle stays on.
   */
  setRegalia(worn: boolean): void {
    if (worn && !this.regalia) this.regalia = this.robe();
    this.royal = worn;
    this.showRegalia();
  }

  private robe(): { mantle: SkinnedMesh; clasp: Object3D; sceptre: Object3D } {
    const r = this.rig.rest;
    const s = this.design.proportions.height / 1.8;
    const mantle = new SkinnedMesh(sculptRoyalMantle(this.sculpt, ROYAL_MANTLE), cloth!);
    // Bound with the cloak's matrix: binding afresh would take the current pose as the rest.
    mantle.bind(this.rig.skeleton, this.cloakMesh.bindMatrix);
    mantle.castShadow = true;
    mantle.frustumCulled = false;
    onDetailLayer(mantle);
    this.root.add(mantle);
    const [, chestRz] = torsoSize(this.sculpt, 0.85);
    const clasp = gear.mantleClasp(s);
    clasp.position.set(
      0,
      r.neck.head.y - r.chest.head.y - 0.035,
      chestRz + 0.06 * this.design.proportions.girth,
    );
    this.rig.bones.chest.add(clasp);
    const sceptre = gear.sceptre(s);
    sceptre.position.set(0, -0.078 * s, 0.018 * s);
    this.rig.bones.handR.add(sceptre);
    onDetailLayer(clasp);
    onDetailLayer(sceptre);
    return { mantle, clasp, sceptre };
  }

  /** What shows while robed: the sceptre out of a fight, the weapon or staff in one. */
  private showRegalia(): void {
    const robes = this.regalia;
    const royal = this.royal;
    this.cloakMesh.visible = !royal;
    if (!robes) return;
    robes.mantle.visible = royal;
    robes.clasp.visible = royal;
    const sceptreOut = royal && !this.armed;
    robes.sceptre.visible = sceptreOut;
    for (const { item } of this.grounded) item.visible = !sceptreOut;
    if (this.heldBow) this.heldBow.visible = !sceptreOut;
  }

  /** Places the figure without a velocity spike (opening a scene, a cut). */
  placeAt(x: number, y: number, z: number, facing: number): void {
    this.position.set(x, y, z);
    this.lastPosition.copy(this.position);
    this.facing = facing;
  }
}
