import type { Vector2 } from 'three';
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type Object3D } from 'three';
import type { Rng } from '@usr-games/kit';
import { Hinge, PopUp, FOLDED_OVER, type HingeOptions } from '../paper/hinge';
import type { PaperStock } from '../paper/materials';
import { cut, handCut, rounded, v, type CutOptions, type Outline } from '../paper/cut';
import type { PaperColour } from '../paper/palette';

/**
 * Helpers for laying out a room. Rooms are planned in room coordinates: x across the page, z
 * towards the reader, y up. Flat pieces are planned as (x, z) points on the page; standing pieces
 * are cut upright and hinged where they meet the page.
 */

/** A point on the page, (x across, z towards the reader). */
export type PlanPoint = readonly [number, number];

/** How far each layer of flat paper sits above the one beneath, so layers never flicker. */
const LAYER_STEP = 0.014;

const creaseShadow = new MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.16,
  depthWrite: false,
});
const creaseLight = new MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.12,
  depthWrite: false,
});

/** The score line left in the page where a piece folds up out of it. */
function crease(width: number): Group {
  const group = new Group();
  const dark = new Mesh(new PlaneGeometry(width, 0.035), creaseShadow);
  const light = new Mesh(new PlaneGeometry(width, 0.03), creaseLight);
  dark.rotation.x = light.rotation.x = -Math.PI / 2;
  dark.position.set(0, 0.004, 0.03);
  light.position.set(0, 0.004, 0.065);
  group.add(dark, light);
  return group;
}

export interface StandOptions extends Omit<HingeOptions, 'at'> {
  at: PlanPoint;
  /** Width of the score line in the page; 0 for pieces that stand on other pieces. */
  crease?: number;
  /** Height above the page, for pieces hinged on top of something else. */
  lift?: number;
}

/**
 * A piece other pieces may hang from: an arch's roof, a ledge, a beam. `outline` is the piece's
 * own cut outline in its XY plane, so a hanging piece can find the roof directly above it.
 */
export interface Ceiling {
  piece: Object3D;
  outline: Outline;
  /** Half the board's thickness: hung pieces are glued to its front face. */
  halfThickness: number;
}

/** A record of one hung piece, for the anchoring test: its root must lie on its ceiling. */
export interface Anchor {
  name: string;
  /** The hanging piece; its local origin is the root where it meets the ceiling. */
  piece: Object3D;
  ceiling: Ceiling;
  /** Length of the piece below its root, for the proportion check. */
  length: number;
}

/** How far a hung piece's root sits inside the solid card above the opening. */
const ROOT_INSET = 0.07;

export interface HangOptions {
  /** Across the ceiling piece, in its own coordinates. */
  x: number;
  delay: number;
  duration?: number;
  line?: number;
  /** The piece's length below its root, recorded for the proportion check. */
  length: number;
  name: string;
}

export interface FlapOptions extends CutOptions {
  delay: number;
  /** Height of the surface the flap lies on: a raised ledge or platform. */
  lift?: number;
  line?: number;
  duration?: number;
  /** Which layer of flat paper: higher layers lie on top of lower ones. */
  layer?: number;
  /** Which edge the flap folds from: it opens from that side towards the opposite one. */
  from?: 'back' | 'left' | 'right';
  /** Holes cut through the flap, given on the page like its outline: a stairwell, a pit. */
  planHoles?: readonly (readonly PlanPoint[])[];
}

/**
 * Marks a dark opening with the motion word that walks through it, so a click on the dark there
 * goes that way. The word is the original's; the picture never says where it leads.
 */
export function markWay<T extends Object3D>(opening: T, word: string): T {
  opening.userData.way = word;
  return opening;
}

/** The click target a piece of the picture belongs to, nearest first. */
export type ClickTarget =
  | { kind: 'thing'; object: number; root: Object3D }
  | { kind: 'way'; word: string }
  | { kind: 'scenery'; words: readonly string[] };

export function clickTarget(piece: Object3D | null): ClickTarget | null {
  for (let node = piece; node; node = node.parent) {
    const thing = /^thing-(\d+)$/.exec(node.name);
    if (thing) return { kind: 'thing', object: Number(thing[1]), root: node };
    if (typeof node.userData.way === 'string') return { kind: 'way', word: node.userData.way };
    if (Array.isArray(node.userData.scenery))
      return { kind: 'scenery', words: node.userData.scenery as string[] };
  }
  return null;
}

export class RoomBuilder {
  readonly group = new Group();
  readonly popup = new PopUp();
  readonly anchors: Anchor[] = [];
  /** The scenery words the pieces placed now answer to when clicked, most specific first. */
  private label: readonly string[] | null = null;

  constructor(
    readonly stock: PaperStock,
    readonly rng: Rng,
  ) {}

  /**
   * Builds with every piece placed meanwhile answering a click as these scenery words (the book
   * looks them up in the room's scenery, first match wins). Nested labels win over outer ones.
   */
  labelled<T>(words: readonly string[], build: () => T): T {
    const outer = this.label;
    this.label = words;
    try {
      return build();
    } finally {
      this.label = outer;
    }
  }

  /**
   * From here on, every piece placed answers a click as these words, until the next call; null
   * stops labelling. For hand-built scenes that place their pieces in a long run of calls.
   */
  labelAs(words: readonly string[] | null): void {
    this.label = words;
  }

  private marked(hinge: Hinge): Hinge {
    if (this.label) hinge.base.userData.scenery = this.label;
    return this.popup.add(hinge);
  }

  /** A piece cut upright that swings up from lying back on the page. */
  stand(content: Object3D, options: StandOptions): Hinge {
    const [x, z] = options.at;
    const hinge = new Hinge(content, { ...options, at: new Vector3(x, options.lift ?? 0, z) });
    if (options.crease) hinge.base.add(crease(options.crease));
    this.group.add(hinge.base);
    return this.marked(hinge);
  }

  /**
   * A piece hanging from a ceiling piece (a dripstone from an arch's roof). It is glued to the
   * ceiling's front face at the roof directly above `x`, so it moves with the ceiling as that
   * rises, and it swings down from flat against the roof once the ceiling stands.
   */
  hangFrom(ceiling: Ceiling, content: Object3D, options: HangOptions): Hinge {
    const roof = roofAbove(ceiling.outline, options.x);
    const hinge = new Hinge(content, {
      at: new Vector3(options.x, roof + ROOT_INSET * 0.4, ceiling.halfThickness + 0.012),
      // Folded up towards the reader along the roof, it swings down like a flap let go.
      from: -Math.PI * 0.48,
      delay: options.delay,
      duration: options.duration ?? 0.34,
      line: options.line,
    });
    ceiling.piece.add(hinge.base);
    this.anchors.push({ name: options.name, piece: content, ceiling, length: options.length });
    return this.marked(hinge);
  }

  /**
   * A flat piece of the floor that unfolds from one edge: grass, a road, a pool of shadow. Its
   * outline is given on the page, and it is hinged along its back (or side) edge.
   */
  flap(colour: PaperColour, outline: readonly PlanPoint[], options: FlapOptions): Hinge {
    const points = outline.map(([x, z]) => v(x, z));
    const xs = points.map((p) => p.x);
    const zs = points.map((p) => p.y);
    const side = options.from ?? 'back';
    const hingeX =
      side === 'left'
        ? Math.min(...xs)
        : side === 'right'
          ? Math.max(...xs)
          : (Math.min(...xs) + Math.max(...xs)) / 2;
    const hingeZ = side === 'back' ? Math.min(...zs) : (Math.min(...zs) + Math.max(...zs)) / 2;
    // The flap is cut in its hinge's frame: local +z runs away from the hinge across the flap.
    const yaw = side === 'back' ? 0 : side === 'left' ? Math.PI / 2 : -Math.PI / 2;
    const toHinge = ([x, z]: PlanPoint) => {
      const dx = x - hingeX;
      const dz = z - hingeZ;
      // Rotating the page by -yaw brings each point into the hinge's frame.
      const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      const lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      return v(lx, -lz);
    };
    const local = outline.map(toHinge);
    const holes = (options.planHoles ?? []).map((hole) => hole.map(toHinge));
    const piece = cut(this.stock, colour, handCut(local, this.rng, 0.03, 0.35), {
      // Ground flaps are thin: a thick edge lying on the floor catches the lamp as a bright rim.
      thickness: 0.008,
      shadows: false,
      ...options,
      ...(holes.length ? { holes } : {}),
    });
    const lying = new Group();
    lying.rotation.x = -Math.PI / 2;
    lying.add(piece);
    const hinge = new Hinge(lying, {
      at: new Vector3(
        hingeX,
        (options.lift ?? 0) + (options.layer ?? 0) * LAYER_STEP + 0.012,
        hingeZ,
      ),
      yaw,
      from: FOLDED_OVER,
      to: 0,
      delay: options.delay,
      duration: options.duration ?? 0.5,
      line: options.line,
    });
    this.group.add(hinge.base);
    return this.marked(hinge);
  }

  /** A loose bundle of pieces built together and hinged as one. */
  assembly(...parts: Object3D[]): Group {
    const group = new Group();
    group.add(...parts);
    return group;
  }
}

/** Places an object at an offset inside an assembly, returning it for chaining. */
export function place<T extends Object3D>(object: T, x: number, y: number, z = 0, tilt = 0): T {
  object.position.set(x, y, z);
  object.rotation.z = tilt;
  return object;
}

/** An irregular outline around a centre: rocks, canopies and clouds start here. */
export function lumpy(
  rng: Rng,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  bumps: number,
  roughness = 0.18,
): Outline {
  const points = [];
  for (let i = 0; i < bumps; i++) {
    const a = (i / bumps) * Math.PI * 2;
    const r = 1 + rng.float(-roughness, roughness);
    points.push(v(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r));
  }
  return points;
}

/**
 * A leafy, scalloped outline: many small lobes round an irregular blob, the way a paper artist
 * cuts a canopy, a bush or a cloud with short curved snips.
 */
export function scalloped(
  rng: Rng,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  lobes: number,
  depth = 0.1,
): Outline {
  const points = [];
  const wobble = Array.from({ length: 5 }, () => rng.float(-0.12, 0.12));
  for (let i = 0; i < lobes * 2; i++) {
    const a = (i / (lobes * 2)) * Math.PI * 2;
    // A slow wobble of the whole shape, with each lobe's tip and notch on top of it.
    const shape = 1 + wobble[i % 5]! * 0.6 + Math.sin(a * 2 + wobble[0]!) * 0.06;
    const r = shape * (i % 2 ? 1 - depth : 1 + rng.float(-0.02, 0.04));
    points.push(v(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r));
  }
  return rounded(points, 3);
}

/**
 * The underside of the solid card directly above `x`: walking down the vertical line at `x` from
 * the top of the piece, the first point where it leaves the card. A hung piece's root sits just
 * above it, inside the card.
 */
export function roofAbove(outline: Outline, x: number): number {
  const crossings: number[] = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]!;
    const b = outline[(i + 1) % outline.length]!;
    if ((a.x <= x && b.x > x) || (b.x <= x && a.x > x)) {
      crossings.push(a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y));
    }
  }
  crossings.sort((p, q) => q - p);
  // Crossings come in pairs, top first: [top of card, underside of card, top of next card, ...].
  const roof = crossings[1];
  if (roof === undefined || roof < 0.05) throw new Error(`no roof to hang from at x = ${x}`);
  return roof;
}

/** Whether a point lies inside an outline (even-odd rule). */
export function insideOutline(outline: Outline, point: Vector2): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i]!;
    const b = outline[j]!;
    if (a.y > point.y !== b.y > point.y) {
      const crossX = a.x + ((point.y - a.y) / (b.y - a.y)) * (b.x - a.x);
      if (point.x < crossX) inside = !inside;
    }
  }
  return inside;
}
