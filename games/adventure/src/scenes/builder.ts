import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type Object3D } from 'three';
import type { Rng } from '@usr-games/kit';
import { Hinge, PopUp, FOLDED_OVER, FLAT_UP, type HingeOptions } from '../paper/hinge';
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

export interface FlapOptions extends CutOptions {
  delay: number;
  line?: number;
  duration?: number;
  /** Which layer of flat paper: higher layers lie on top of lower ones. */
  layer?: number;
  /** Which edge the flap folds from: it opens from that side towards the opposite one. */
  from?: 'back' | 'left' | 'right';
}

export class RoomBuilder {
  readonly group = new Group();
  readonly popup = new PopUp();

  constructor(
    readonly stock: PaperStock,
    readonly rng: Rng,
  ) {}

  /** A piece cut upright that swings up from lying back on the page. */
  stand(content: Object3D, options: StandOptions): Hinge {
    const [x, z] = options.at;
    const hinge = new Hinge(content, { ...options, at: new Vector3(x, options.lift ?? 0, z) });
    if (options.crease) hinge.base.add(crease(options.crease));
    this.group.add(hinge.base);
    return this.popup.add(hinge);
  }

  /** A piece hanging from above (a dripstone from an arch), swung down from the roof. */
  hang(content: Object3D, options: StandOptions): Hinge {
    return this.stand(content, { from: FLAT_UP, ...options });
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
    const local = points.map((p) => {
      const dx = p.x - hingeX;
      const dz = p.y - hingeZ;
      // Rotating the page by -yaw brings each point into the hinge's frame.
      const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      const lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      return v(lx, -lz);
    });
    const piece = cut(this.stock, colour, handCut(local, this.rng, 0.03, 0.35), {
      thickness: 0.02,
      shadows: false,
      ...options,
    });
    const lying = new Group();
    lying.rotation.x = -Math.PI / 2;
    lying.add(piece);
    const hinge = new Hinge(lying, {
      at: new Vector3(hingeX, (options.layer ?? 0) * LAYER_STEP + 0.012, hingeZ),
      yaw,
      from: FOLDED_OVER,
      to: 0,
      delay: options.delay,
      duration: options.duration ?? 0.5,
      line: options.line,
    });
    this.group.add(hinge.base);
    return this.popup.add(hinge);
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
