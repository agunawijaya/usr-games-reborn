import type { BufferGeometry } from 'three';
import {
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { hashString } from '@usr-games/kit';
import { markSharp, paintedFigure } from '../painted';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, surface, sweep } from '../rig/sculpt';
import type { Painter } from '../rig/skin-builder';
import type { SculptContext } from './body';
import { faceFor, hairline, headFrame, type FaceBuild } from './head';

/**
 * The face: skull, nose, ears, eyes, lids, brows and lips, built in rest space as one rigid
 * group that hangs from the head bone. The parts that move (eyeballs, lids, brows, lips) are
 * their own meshes, so a face can blink, flinch, smile and lower its eyes.
 */

export type Mood = 'neutral' | 'hurt' | 'win' | 'kneel';

/** What the face is doing, as amounts on top of the class's resting face. */
interface Expression {
  /** Upper lids coming down; 1 more closes them. */
  lids: number;
  /** Lower lids pushed up by the cheeks. */
  squint: number;
  /** Both brows raised; negative lowers them. */
  browLift: number;
  /** Inner ends of the brows raised: worry, pain, humility. */
  browInner: number;
  /** Inner ends of the brows drawn down and together. */
  furrow: number;
  smile: number;
  open: number;
  /** Corners of the mouth pulled down. */
  frown: number;
  /** Eyes lowered. */
  gazeDown: number;
}

const CALM: Expression = {
  lids: 0,
  squint: 0,
  browLift: 0,
  browInner: 0,
  furrow: 0,
  smile: 0,
  open: 0,
  frown: 0,
  gazeDown: 0,
};

const MOODS: Record<Mood, Partial<Expression>> = {
  neutral: {},
  hurt: {
    lids: 0.5,
    squint: 0.7,
    browInner: 0.8,
    furrow: 0.5,
    smile: -0.25,
    open: 0.55,
    frown: 0.6,
  },
  win: { squint: 0.6, browLift: 0.2, smile: 0.85, open: 0.14 },
  kneel: { lids: 0.38, gazeDown: 0.75, browInner: 0.4, frown: 0.25 },
};

const IRISES = [0x5a3a22, 0x6e5a2e, 0x3f6a4a, 0x4c6a86, 0x8a6a3a, 0x3a2a1e];
/** Height of the mouth's line below the head's centre, in head sizes. */
const MOUTH_Y = -0.55;
/** How far the upper lid's edge sits above the eye's middle when wide open, in radians. */
const UPPER_OPEN = 0.66;
const LOWER_OPEN = -0.37;

const gauss = (d: number, width: number) => Math.exp(-(d * d) / (width * width));
const positive = (x: number) => Math.max(0, x);
/** Eases from 0 at `from` to 1 at `to` (either way round), with no corner at either end. */
function ease(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Where the eyes sit, as unit directions from the head's centre. */
function eyeDirection(side: number, face: FaceBuild): Vector3 {
  return new Vector3(side * 0.37 * face.width, 0.06, 0.92).normalize();
}

/**
 * The nose as relief on the face, so it grows out of the cheeks with no seam: a bridge from
 * between the eyes that broadens to a rounded tip, and the wings either side. Takes a direction
 * from the head's centre (its x and y) and returns how far forward the skin stands, in head sizes.
 */
function noseRelief(face: FaceBuild): (x: number, y: number) => number {
  const root = 0.2;
  const tip = 0.12 - 0.42 * face.noseLength;
  const base = tip - 0.09 * face.noseTip;
  const ballRadius = 0.075 * face.noseTip;
  const wingX = 0.095 * face.noseWidth;
  return (x, y) => {
    const t = Math.min(1, Math.max(0, (root - y) / (root - tip)));
    const halfWidth = (0.05 + 0.045 * t) * face.noseWidth;
    const ridge = (0.02 + 0.1 * Math.pow(t, 1.25)) * face.noseLength * gauss(x, halfWidth);
    const fade = ease(root + 0.1, root - 0.02, y) * ease(base - 0.012, tip + 0.01, y);
    const ball =
      0.045 * face.noseTip * gauss(Math.hypot(x / (ballRadius * 1.15), (y - tip) / ballRadius), 1);
    const wings =
      0.05 *
      face.noseWidth *
      gauss(Math.hypot((Math.abs(x) - wingX) / 0.05, (y - tip + 0.025) / 0.045), 1);
    return ridge * fade + ball + wings;
  };
}

/**
 * The skull and the face's planes, every one a smooth swell or hollow: the cranium, a jaw that
 * narrows in a soft curve to the chin, brow ridge, sockets, cheekbones, the muzzle and the nose.
 */
function shapeSkull(face: FaceBuild, size: number) {
  const eyes = [eyeDirection(1, face), eyeDirection(-1, face)];
  const nose = noseRelief(face);
  return (d: Vector3, out: Vector3) => {
    const front = ease(-0.25, 1, d.z);
    const facing = Math.pow(positive(d.z), 3);
    const back = ease(0.15, -1, d.z);
    const jawLine = ease(0.12, 0.95, -d.y);
    out.z *= 1 + back * 0.12 * ease(-0.5, 0.7, d.y);
    out.y *= 1 + ease(0, 1, d.y) * 0.04 - back * 0.03;
    out.x *= face.width * (1 - (0.2 + face.jaw) * jawLine * (0.35 + front * 0.65));
    out.x *= 1 + gauss(d.y + 0.55, 0.2) * gauss(Math.abs(d.x) - 0.72, 0.24) * 0.025;
    out.z *= 1 - 0.16 * jawLine * jawLine * (1 - front * 0.4);
    // The face is a plane, not a ball: flatter between the cheekbones.
    out.z -= Math.pow(positive(d.z), 6) * gauss(d.x, 0.55) * 0.05 * size;
    out.z += gauss(d.y + 0.86, 0.14) * Math.pow(positive(d.z), 4) * (0.07 + face.chin) * size;
    out.z -= gauss(d.y + 0.7, 0.07) * gauss(d.x, 0.25) * facing * 0.012 * size;
    out.z += gauss(d.y - 0.27, 0.11) * facing * (0.025 + face.brow) * size;
    out.multiplyScalar(1 - gauss(d.y - 0.3, 0.2) * gauss(Math.abs(d.x) - 0.78, 0.14) * 0.035);
    for (const eye of eyes) out.multiplyScalar(1 - gauss(d.angleTo(eye), 0.2) * 0.08);
    const cheek = gauss(Math.abs(d.x) - 0.58, 0.16) * gauss(d.y + 0.14, 0.14) * front;
    out.x += Math.sign(d.x) * cheek * (0.02 + face.cheek) * size;
    out.z += cheek * (0.015 + face.cheek * 0.5) * size;
    const hollow = gauss(Math.abs(d.x) - 0.52, 0.2) * gauss(d.y + 0.45, 0.18) * front;
    out.multiplyScalar(1 - hollow * positive(0.02 - face.cheek * 0.2));
    out.z += gauss(d.x, 0.3) * gauss(d.y + 0.52, 0.17) * Math.pow(positive(d.z), 4) * 0.035 * size;
    out.z += nose(d.x, d.y) * facing * size;
  };
}

type Shape = (d: Vector3, out: Vector3) => void;

function placeOnSkull(shape: Shape, d: Vector3, size: number, out: Vector3): Vector3 {
  out.set(d.x * size * 0.8, d.y * size, d.z * size * 0.94);
  shape(d, out);
  return out;
}

/**
 * The skull as a surface sampled most finely where the face is: around the head, the front gets
 * more than twice its share of columns; up and down, the band from brow to chin does. The seam
 * runs down the back of the head, under the hair.
 */
function skullGeometry(shape: Shape, centre: Vector3, size: number): BufferGeometry {
  const d = new Vector3();
  const middle = 0.58;
  return surface(144, 120, (u, v, out) => {
    const x = u * 2 - 1;
    const theta = Math.PI * (0.42 * x + 0.58 * x * x * x);
    const phi =
      Math.PI *
      (v -
        (0.5 / (2 * Math.PI)) *
          (Math.sin(2 * Math.PI * (v - middle)) + Math.sin(2 * Math.PI * middle)));
    d.set(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
    placeOnSkull(shape, d, size, out).add(centre);
  });
}

/** The point of the skin in front of (x, y), both in head sizes from the head's centre. */
function skinFinder(shape: Shape, centre: Vector3, size: number) {
  const d = new Vector3();
  return (x: number, y: number): Vector3 => {
    const out = new Vector3();
    let dx = x / 0.8;
    let dy = y;
    for (let k = 0; k < 10; k++) {
      d.set(dx, dy, Math.sqrt(Math.max(0.02, 1 - dx * dx - dy * dy))).normalize();
      placeOnSkull(shape, d, size, out);
      dx += (x * size - out.x) / (0.8 * size);
      dy += (y * size - out.y) / size;
    }
    return out.add(centre);
  };
}

/**
 * Skin, painted: warm on the cheeks, nose and ears, cooler on the jaw and temples, the sockets in
 * shadow under the brow, and a soft shadow along the hairline.
 */
function skinPainter(ctx: SculptContext, centre: Vector3, size: number, face: FaceBuild): Painter {
  const { palette, design, look } = ctx;
  const local = new Vector3();
  const cool = palette.skin.clone().multiply(new Color(0.84, 0.88, 0.97));
  // Warmth that reddens the skin without darkening it, so a cheek never reads as a bruise.
  const rosy = palette.skin.clone().multiply(new Color(1.1, 0.84, 0.78));
  const nose = noseRelief(face);
  const hasHair = design.headgear !== 'helm' && look.hairStyle !== 'shaved';
  const width = face.width;
  return (info, colour) => {
    local.copy(info.position).sub(centre).divideScalar(size);
    const facing = ease(0, 0.6, local.z / local.length());
    colour.copy(palette.skin);
    const cheeks = gauss(Math.hypot(Math.abs(local.x) - 0.5, (local.y + 0.22) * 1.3), 0.26);
    colour.lerp(rosy, cheeks * (0.36 + face.rosy * 0.45) * facing);
    const noseWarmth = Math.min(1, nose(local.x / (0.8 * width), local.y) * 9);
    colour.lerp(rosy, noseWarmth * (0.35 + face.rosy * 0.35) * facing);
    colour.lerp(rosy, gauss(Math.hypot(local.x, local.y + 0.8), 0.18) * 0.2 * facing);
    colour.lerp(cool, ease(0.5, 1, -local.y) * 0.5);
    colour.lerp(cool, gauss(Math.hypot(Math.abs(local.x) - 0.74, local.y - 0.28), 0.2) * 0.45);
    // The sockets: darkest just under the brow, softening down to the cheek.
    const underBrow = gauss(Math.hypot((Math.abs(local.x) - 0.34) / 1.5, local.y - 0.19), 0.09);
    const socket = gauss(Math.hypot(Math.abs(local.x) - 0.36, local.y - 0.08), 0.2);
    colour.lerp(palette.skinShade, (underBrow * 0.45 + socket * 0.25) * facing);
    // Nostrils: two small shadows under the tip.
    if (info.normal.y < -0.2) {
      const tipY = 0.12 - 0.42 * face.noseLength;
      const nostril = gauss(
        Math.hypot((Math.abs(local.x) - 0.05 * face.noseWidth) / 1.4, local.y - tipY + 0.07),
        0.026,
      );
      colour.lerp(palette.skinShade.clone().multiplyScalar(0.8), nostril * 0.4);
    }
    // The underside of the nose and the upper lip are lifted a little, so the nose's shadow
    // never reads as a moustache on a small face.
    colour.multiplyScalar(1 + gauss(Math.hypot(local.x * 1.2, local.y + 0.42), 0.12) * 0.08);
    // The forehead and the bridge of the nose catch the sky.
    colour.multiplyScalar(1 + gauss(Math.hypot(local.x * 1.4, local.y - 0.5), 0.3) * 0.05 * facing);
    if (hasHair) {
      const azimuth = Math.atan2(local.x / (0.86 * width), local.z / 0.95);
      const polar = Math.atan2(Math.hypot(local.x / (0.86 * width), local.z / 0.95), local.y);
      const edge = hairline(azimuth, look.hairStyle);
      const shadow = ease(edge + 0.24, edge - 0.02, polar);
      colour.lerp(palette.skinShade.clone().multiply(new Color(0.85, 0.86, 0.95)), shadow * 0.45);
    }
    if (face.weathered > 0) {
      // Lines across the brow and fanning from the outer corners of the eyes.
      const across = Math.pow(Math.abs(Math.sin(local.y * 48)), 10);
      const forehead =
        ease(0.36, 0.42, local.y) * ease(0.64, 0.58, local.y) * ease(0.46, 0.38, Math.abs(local.x));
      colour.multiplyScalar(1 - across * forehead * 0.14 * face.weathered);
      const crow = Math.hypot(Math.abs(local.x) - 0.6, local.y - 0.06);
      const fan = Math.pow(
        Math.abs(Math.cos(Math.atan2(local.y - 0.06, Math.abs(local.x) - 0.6) * 5)),
        12,
      );
      colour.multiplyScalar(1 - fan * ease(0.17, 0.08, crow) * 0.12 * face.weathered);
    }
  };
}

/** An ear: a rim curling round a hollow, set behind the jaw; an elf's runs up to a point. */
function sculptEar(
  builder: MeshBuilder,
  ctx: SculptContext,
  centre: Vector3,
  size: number,
  side: number,
  face: FaceBuild,
): void {
  const { palette, design } = ctx;
  const base = centre
    .clone()
    .add(new Vector3(side * 0.79 * size * face.width, -0.05 * size, -0.06 * size));
  const height = design.pointedEars ? 0.62 : 0.4;
  const rim = Array.from({ length: 22 }, (_, k) => {
    const a = (k / 21) * Math.PI * 1.35 - 0.25;
    const k6 = (k / 21) * 11;
    const point = design.pointedEars && k6 > 4 && k6 < 8 ? 1 + (1 - Math.abs(k6 - 6) / 2) * 0.9 : 1;
    const back = design.pointedEars ? 1 + Math.max(0, Math.sin(a)) * 0.6 : 1;
    return base
      .clone()
      .add(
        new Vector3(
          side * 0.06 * size * Math.sin(a),
          Math.sin(a) * height * size * 0.5 * point + 0.02 * size,
          -Math.cos(a) * 0.15 * size * back,
        ),
      );
  });
  builder.add(
    sweep(rim, {
      sides: 10,
      radius: (t) => (0.034 - t * 0.006) * size,
      capStart: true,
      capEnd: true,
    }),
    (info, out) =>
      out
        .copy(palette.skin)
        .multiply(new Color(1.06, 0.9, 0.86))
        .multiplyScalar(0.97 + info.along * 0.03),
  );
  builder.add(
    blob(
      base.clone().add(new Vector3(-side * 0.01 * size, 0, -0.06 * size)),
      new Vector3(0.04, 0.17, 0.11).multiplyScalar(size),
      [16, 12],
    ),
    (info, out) =>
      out
        .copy(palette.skin)
        .lerp(palette.skinShade, 0.45)
        .multiply(new Color(1.05, 0.9, 0.86))
        .multiplyScalar(0.9 + Math.abs(info.normal.x) * 0.1),
  );
}

/** Turns a point about the eye's sideways axis: positive brings the front down. */
function turnDown(p: Vector3, angle: number): Vector3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return new Vector3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}

/** A point on an eye of radius `r` in its own frame: `across` and `up` are angles from its front. */
function onEye(across: number, up: number, r: number): Vector3 {
  return new Vector3(
    Math.sin(across) * Math.cos(up) * r,
    Math.sin(up) * r,
    Math.cos(across) * Math.cos(up) * r,
  );
}

/**
 * The eyeball's iris and pupil are drawn by its shader from the direction it faces, so they stay
 * round and crisp at any size. The vertex colour carries the iris colour; the top of the white
 * lies in the lid's shadow.
 */
function eyeMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGaze;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGaze = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGaze;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        {
          vec3 e = normalize(vGaze);
          float angle = acos(clamp(e.z, -1.0, 1.0));
          float soft = fwidth(angle) * 1.5 + 0.01;
          vec3 white = vec3(0.93, 0.9, 0.85) * (1.0 - 0.4 * smoothstep(-0.1, 0.6, e.y));
          float spokes = sin(atan(e.y, e.x) * 23.0) * 0.5 + 0.5;
          vec3 iris = vColor * mix(1.3, 0.75, smoothstep(0.27, 0.6, angle)) * (0.9 + spokes * 0.18);
          iris *= 1.0 - 0.55 * smoothstep(0.52, 0.64, angle);
          iris *= 1.0 - 0.3 * smoothstep(0.0, 0.5, e.y);
          vec3 colour = mix(iris, white, smoothstep(0.64 - soft, 0.64 + soft, angle));
          colour = mix(vec3(0.03, 0.025, 0.02), colour, smoothstep(0.24 - soft, 0.24 + soft, angle));
          diffuseColor.rgb = colour;
        }`,
      );
  };
  material.customProgramCacheKey = () => 'eye-iris';
  return paintedFigure(material, { sharp: true });
}

let skinMaterial: MeshLambertMaterial | undefined;
let irisMaterial: MeshLambertMaterial | undefined;
let glintMaterial: MeshBasicMaterial | undefined;

interface Eye {
  side: number;
  /** Turns with the gaze. */
  ball: Group;
  /** Turned to the socket; the lids rotate inside it. */
  frame: Group;
  upper: Mesh;
  lower: Mesh;
  glint: Mesh;
  radius: number;
}

interface Brow {
  pivot: Group;
  rest: Vector3;
  side: number;
}

interface MouthPose {
  smile: number;
  wry: number;
  open: number;
  frown: number;
  press: number;
}

/** One adventurer's face, with its expressions. */
export class Face {
  readonly group = new Group();
  /** How far the lids are shut for a blink, 0 to 1, on top of everything else. */
  blink = 0;
  private readonly build: FaceBuild;
  private readonly size: number;
  private readonly centre: Vector3;
  private readonly eyes: Eye[] = [];
  private readonly brows: Brow[] = [];
  private readonly lips: Mesh;
  private readonly inside: Group;
  private readonly insideRest: Vector3;
  private readonly current: Expression = { ...CALM };
  private target: Expression = { ...CALM };
  private mood: Mood = 'neutral';

  constructor(ctx: SculptContext) {
    const { centre, size } = headFrame(ctx);
    this.centre = centre;
    this.size = size;
    this.build = faceFor(ctx);
    const face = this.build;
    skinMaterial ??= paintedFigure(new MeshLambertMaterial({ vertexColors: true }), {
      sharp: true,
      skin: true,
    });
    irisMaterial ??= eyeMaterial();
    glintMaterial ??= markSharp(new MeshBasicMaterial({ color: 0xffffff }));

    const shape = shapeSkull(face, size);
    const skinAt = skinFinder(shape, centre, size);
    const skin = new MeshBuilder();
    skin.add(skullGeometry(shape, centre, size), skinPainter(ctx, centre, size, face));
    for (const side of [1, -1]) sculptEar(skin, ctx, centre, size, side, face);
    const head = new Mesh(skin.build(), skinMaterial);
    head.castShadow = true;
    this.group.add(head);

    for (const side of [1, -1]) {
      this.eyes.push(this.sculptEye(ctx, side));
      this.brows.push(this.sculptBrow(ctx, side));
    }
    this.lips = this.sculptLips(ctx, skinAt);
    const mouth = skinAt(0, MOUTH_Y - 0.01);
    this.insideRest = mouth.clone().add(new Vector3(0, 0, 0.006 * size));
    this.inside = this.sculptInside(ctx);
    this.inside.position.copy(this.insideRest);
    this.group.add(this.lips, this.inside);
    this.update(1);
  }

  setMood(mood: Mood): void {
    this.mood = mood;
    this.target = { ...CALM, ...MOODS[mood] };
  }

  get currentMood(): Mood {
    return this.mood;
  }

  /** Eases towards the mood's expression and poses every moving part. */
  update(delta: number): void {
    const follow = 1 - Math.exp(-delta * 12);
    for (const key of Object.keys(CALM) as (keyof Expression)[]) {
      this.current[key] += (this.target[key] - this.current[key]) * follow;
    }
    const now = this.current;
    const rest = this.build;
    const size = this.size;

    const squint = Math.min(1, Math.max(0, rest.squint + now.squint));
    const lower = squint * 0.38;
    const closing = Math.max(Math.min(1, Math.max(0, rest.lids + now.lids)), this.blink);
    const upper = closing * (UPPER_OPEN - LOWER_OPEN + 0.04 - lower);
    const edge = UPPER_OPEN - upper;
    const focus = this.centre.clone().add(new Vector3(0, -size * now.gazeDown * 9, size * 25));
    for (const eye of this.eyes) {
      eye.upper.rotation.x = upper;
      eye.lower.rotation.x = -lower;
      const look = focus.clone().sub(eye.ball.position).normalize();
      eye.ball.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), look);
      // The catch of light sits high on the eye, and slips under the lid as it comes down.
      const glintUp = Math.min(0.3, edge - 0.14);
      eye.glint.visible = glintUp > LOWER_OPEN + lower + 0.12;
      eye.glint.position.copy(onEye(0.3, glintUp, eye.radius * 1.005));
    }
    for (const brow of this.brows) {
      brow.pivot.position
        .copy(brow.rest)
        .add(
          new Vector3(
            -brow.side * now.furrow * 0.012 * size,
            (now.browLift * 0.035 + now.browInner * 0.022 - now.furrow * 0.02) * size,
            0,
          ),
        );
      brow.pivot.rotation.z = brow.side * (now.furrow * 0.22 - now.browInner * 0.32);
    }
    const influences = this.lips.morphTargetInfluences!;
    influences[0] = now.smile;
    influences[1] = now.open;
    influences[2] = now.frown;
    const open = Math.max(0, rest.open + now.open);
    this.inside.visible = open > 0.03;
    this.inside.scale.set(1 + now.smile * 0.08, Math.max(0.01, open), 1);
    this.inside.position
      .copy(this.insideRest)
      .add(new Vector3(0, (-0.028 * open + 0.012 * now.smile) * size, 0));
  }

  /** An eyeball that turns to look, in a frame of lids that close over it, with its catch-light. */
  private sculptEye(ctx: SculptContext, side: number): Eye {
    const { palette } = ctx;
    const face = this.build;
    const size = this.size;
    const direction = eyeDirection(side, face);
    const yaw = Math.atan2(direction.x, direction.z);
    const radius = 0.112 * size * face.eyeSize;
    const socket = this.centre.clone().addScaledVector(direction, size * 0.83);
    const iris = new Color(IRISES[hashString(ctx.look.seed) % IRISES.length]!);

    const ball = new Group();
    ball.position.copy(socket);
    ball.add(
      new Mesh(
        new MeshBuilder()
          .add(blob(new Vector3(), new Vector3(radius, radius, radius), [40, 30]), iris)
          .build(),
        irisMaterial,
      ),
    );

    const frame = new Group();
    frame.position.copy(socket);
    frame.rotation.y = yaw;
    const tilt = face.eyeTilt * side;
    const upperEdge = (across: number) => UPPER_OPEN + across * tilt * 0.3 - across * across * 0.12;
    const lowerEdge = (across: number) => LOWER_OPEN - across * tilt * 0.15 + across * across * 0.1;
    const skinShade = palette.skin.clone().lerp(palette.skinShade, 0.4);
    const lash = palette.hair.clone().multiplyScalar(0.28);

    const upperParts = new MeshBuilder();
    upperParts.add(
      // The lid is its edge swept back over the eye about the axis it closes on, so whatever
      // the lid's angle it covers everything above its edge. It wraps the eye's corners.
      surface(32, 24, (u, v, out) => {
        const across = (u - 0.5) * 3.1;
        // The lid swells over the eye, then folds back into the socket: its crease.
        const fold = gauss(v - 0.78, 0.07) * 0.04 - gauss(v - 0.68, 0.05) * 0.03;
        const edge = onEye(across, upperEdge(across), radius * (1.14 + (1 - v) * 0.04 + fold));
        out.copy(turnDown(edge, -(1 - v) * 2.5));
      }),
      (info, out) => {
        const v = info.along;
        out.copy(palette.skin).lerp(skinShade, 0.3 + 0.35 * ease(0.7, 0.3, v));
        out.multiplyScalar(1 - 0.32 * gauss(v - 0.68, 0.045));
        out.lerp(palette.blush, 0.12 * ease(0.75, 0.95, v));
      },
    );
    const lashLine = Array.from({ length: 17 }, (_, k) => {
      const across = (k / 16 - 0.5) * 2.3;
      return onEye(across, upperEdge(across) - 0.01, radius * 1.16);
    });
    upperParts.add(
      sweep(lashLine, {
        sides: 8,
        radius: (t) =>
          radius *
          (0.045 + (side > 0 ? t : 1 - t) * 0.04) *
          Math.pow(Math.sin(Math.min(1, t * 1.15) * Math.PI) + 0.25, 0.5),
        capStart: true,
        capEnd: true,
      }),
      lash,
    );
    const upper = new Mesh(upperParts.build(), skinMaterial);

    const lowerParts = new MeshBuilder();
    lowerParts.add(
      surface(
        32,
        16,
        (u, v, out) => {
          const across = (u - 0.5) * 3.1;
          const edge = onEye(
            across,
            lowerEdge(across),
            radius * (1.11 + (1 - v) * 0.04 + gauss(v - 0.86, 0.1) * 0.02),
          );
          out.copy(turnDown(edge, (1 - v) * 2.2));
        },
        true,
      ),
      (info, out) => {
        const v = info.along;
        out.copy(palette.skin).lerp(skinShade, 0.15 + 0.2 * ease(0.65, 0.93, v));
        out.lerp(palette.blush, 0.25 * ease(0.93, 1, v));
        out.multiplyScalar(1 - 0.25 * ease(0.97, 1, v));
      },
    );
    const lower = new Mesh(lowerParts.build(), skinMaterial);

    const glint = new Mesh(
      blob(new Vector3(), new Vector3(0.14, 0.14, 0.06).multiplyScalar(radius), [10, 8]),
      glintMaterial,
    );
    frame.add(upper, lower, glint);
    this.group.add(ball, frame);
    return { side, ball, frame, upper, lower, glint, radius };
  }

  /** A brow: tapered from its inner end, arched, set on the ridge; it pivots on its inner end. */
  private sculptBrow(ctx: SculptContext, side: number): Brow {
    const { palette } = ctx;
    const face = this.build;
    const size = this.size;
    const yaw = Math.atan2(eyeDirection(side, face).x, eyeDirection(side, face).z);
    const lift = side > 0 ? face.browLift : 0;
    const browAt = (t: number) => {
      const turn = yaw + (t - 0.4) * side * 0.62;
      const height =
        0.26 +
        face.browsUp * 0.06 +
        Math.sin(t * Math.PI) * face.browArch -
        (1 - t) * face.furrow * 0.08 +
        lift * 0.07 -
        face.eyeTilt * t * 0.015;
      const polar = Math.PI / 2 - height;
      const r = size * (0.99 + face.brow * 0.9);
      return new Vector3(
        Math.sin(polar) * Math.sin(turn) * r * face.width,
        Math.cos(polar) * r,
        Math.sin(polar) * Math.cos(turn) * r,
      ).add(this.centre);
    };
    const path = Array.from({ length: 17 }, (_, k) => browAt(k / 16));
    const rest = path[0]!.clone();
    const geometry = new MeshBuilder()
      .add(
        sweep(
          path.map((p) => p.clone().sub(rest)),
          {
            sides: 10,
            radius: (t, angle) =>
              size *
              0.04 *
              face.browThickness *
              (1 - t * 0.62) *
              (0.4 + Math.sqrt(Math.sin(Math.min(1, t + 0.15) * Math.PI)) * 0.6) *
              (Math.abs(Math.cos(angle)) > 0.5 ? 0.55 : 1),
            capStart: true,
            capEnd: true,
          },
        ),
        (info, out) => {
          // Hairs lie outwards along the brow: a little lighter at the tail, darker at the root.
          const hairs = Math.sin(info.around * Math.PI * 6 + info.along * 40) * 0.07;
          out.copy(palette.hair).multiplyScalar(0.66 + info.along * 0.2 + hairs);
          out.lerp(palette.skinShade, 0.25 * Math.pow(info.along, 3));
        },
      )
      .build();
    const pivot = new Group();
    pivot.position.copy(rest);
    pivot.add(new Mesh(geometry, skinMaterial));
    this.group.add(pivot);
    return { pivot, rest, side };
  }

  /**
   * Upper and lower lip, built in four poses (rest, smile, open, frown) that share one shape, so
   * a mood blends between them.
   */
  private sculptLips(ctx: SculptContext, skinAt: (x: number, y: number) => Vector3): Mesh {
    const { palette } = ctx;
    const face = this.build;
    const size = this.size;
    const lipColour = palette.skin
      .clone()
      .multiply(new Color(0.96, 0.66, 0.64))
      .lerp(palette.lips, 0.3);
    const restPose: MouthPose = {
      smile: face.smile,
      wry: face.wry,
      open: face.open,
      frown: 0,
      press: face.press,
    };
    const lipsIn = (pose: MouthPose): BufferGeometry => {
      const builder = new MeshBuilder();
      for (const upper of [true, false]) {
        const path = Array.from({ length: 21 }, (_, k) => {
          const across = (k / 20 - 0.5) * 2;
          const corner = Math.pow(Math.abs(across), 2.2);
          const width =
            0.25 * face.mouthWidth * (1 + pose.smile * 0.1 + pose.open * 0.04 - pose.press * 0.04);
          const lift =
            (pose.smile + (across > 0 ? pose.wry : -pose.wry * 0.3)) * corner * 0.08 -
            pose.frown * corner * 0.06;
          const bow = upper
            ? -gauss(across, 0.18) * 0.012 + gauss(Math.abs(across) - 0.28, 0.14) * 0.008
            : 0;
          const part = pose.open * (upper ? 0.016 : -0.075) * (1 - Math.pow(Math.abs(across), 1.6));
          const y = MOUTH_Y + lift + bow + part + (upper ? 0.018 : -0.022);
          return skinAt(across * width, y).add(new Vector3(0, 0, (0.02 - corner * 0.012) * size));
        });
        builder.add(
          sweep(path, {
            sides: 12,
            radius: (t) =>
              size *
              (upper ? 0.03 : 0.04) *
              face.lips *
              (1 - pose.press * 0.35) *
              Math.pow(Math.sin(t * Math.PI), 0.6),
            capStart: true,
            capEnd: true,
          }),
          (info, out) =>
            out
              .copy(lipColour)
              .multiplyScalar(upper ? 0.82 : 1 + Math.max(0, info.normal.y) * 0.14),
        );
      }
      return builder.build();
    };
    const geometry = lipsIn(restPose);
    const base = geometry.attributes.position!.array as Float32Array;
    const baseNormals = geometry.attributes.normal!.array as Float32Array;
    const offsets = (pose: Partial<MouthPose>) => {
      const moved = lipsIn({ ...restPose, ...pose });
      const p = moved.attributes.position!.array as Float32Array;
      const n = moved.attributes.normal!.array as Float32Array;
      return {
        position: new Float32BufferAttribute(
          p.map((value, i) => value - base[i]!),
          3,
        ),
        normal: new Float32BufferAttribute(
          n.map((value, i) => value - baseNormals[i]!),
          3,
        ),
      };
    };
    const targets = [
      offsets({ smile: restPose.smile + 1 }),
      offsets({ open: restPose.open + 1 }),
      offsets({ frown: 1 }),
    ];
    geometry.morphAttributes.position = targets.map((t) => t.position);
    geometry.morphAttributes.normal = targets.map((t) => t.normal);
    geometry.morphTargetsRelative = true;
    const mesh = new Mesh(geometry, skinMaterial);
    mesh.updateMorphTargets();
    return mesh;
  }

  /** The dark of an open mouth and the line of the upper teeth, shown as the lips part. */
  private sculptInside(ctx: SculptContext): Group {
    const face = this.build;
    const size = this.size;
    const width = 0.21 * face.mouthWidth * size;
    const parts = new MeshBuilder();
    parts.add(
      blob(new Vector3(), new Vector3(width, 0.05 * size, 0.026 * size), [20, 12]),
      ctx.palette.lips.clone().multiplyScalar(0.22),
    );
    // The teeth fill most of a small opening, so a smile shows a row of them, not a dark hole.
    parts.add(
      blob(
        new Vector3(0, 0.014 * size, 0.012 * size),
        new Vector3(width * 0.74, 0.036 * size, 0.016 * size),
        [16, 10],
      ),
      new Color(0.9, 0.86, 0.78),
    );
    const group = new Group();
    group.add(new Mesh(parts.build(), skinMaterial));
    return group;
  }
}
