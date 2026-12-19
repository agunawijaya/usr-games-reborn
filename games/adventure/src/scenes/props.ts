import { Group, Mesh, Shape, ShapeGeometry, Vector3, type Vector2 } from 'three';
import { Beat, giveIdle } from '../actors/idle';
import {
  clipBetween,
  cut,
  ellipse,
  handCut,
  printed,
  rounded,
  v,
  FOLIO,
  type Outline,
} from '../paper/cut';
import {
  barkFace,
  dripstoneFace,
  flowstoneFace,
  leafFace,
  mistMask,
  repeating,
  rockFace,
  skyFace,
  strataFace,
} from '../paper/prints';
import type { Rng } from '@usr-games/kit';
import type { Appearance, PaperColour } from '../paper/palette';
import type { PaperOptions } from '../paper/materials';
import { place, scalloped, type Ceiling, type RoomBuilder } from './builder';

/**
 * Props that several rooms share: trees, rocks, the folded sky, dripstones and cave arches. Each
 * is a small assembly of cut pieces layered a few millimetres apart, the way a paper engineer
 * would glue them, so the lamp and the sun find an edge on every layer.
 */

const LAYER = 0.09;

export type TreeKind = 'broad' | 'pine';

/** A layered paper tree: a printed trunk and three canopy layers, darkest at the back. */
export function tree(b: RoomBuilder, kind: TreeKind, height: number, name: string): Group {
  const rng = b.rng.split(name);
  const group = new Group();
  const trunkHeight = kind === 'pine' ? height * 0.3 : height * 0.45;
  const trunkWidth = height * 0.07;
  const trunk: Outline = [
    v(-trunkWidth * 1.6, 0),
    v(-trunkWidth * 0.55, trunkHeight * 0.18),
    v(-trunkWidth * 0.5, trunkHeight),
    v(-trunkWidth * 1.4, trunkHeight * 1.25),
    v(-trunkWidth * 0.2, trunkHeight * 1.05),
    v(trunkWidth * 0.3, trunkHeight * 1.3),
    v(trunkWidth * 0.5, trunkHeight * 0.95),
    v(trunkWidth * 0.55, trunkHeight * 0.18),
    v(trunkWidth * 1.5, 0),
  ];
  group.add(printed(b.stock, 'trunk', handCut(trunk, rng), barkFace(`${name}-bark`)));

  const layers: PaperColour[] = ['leafB', 'leafA', 'leafC'];
  layers.forEach((colour, i) => {
    const shrink = 1 - i * 0.2;
    const lift = trunkHeight * 0.85 + i * height * 0.04;
    const outline =
      kind === 'pine'
        ? pineTiers(height - trunkHeight * 0.7, height * 0.42 * shrink, rng.float(-0.1, 0.1))
        : scalloped(
            rng,
            rng.float(-0.12, 0.12) * height,
            (height - lift) * 0.45,
            height * 0.36 * shrink,
            (height - lift) * 0.5 * shrink,
            11 - i * 2,
            0.09,
          );
    const layer = printed(b.stock, colour, handCut(outline, rng, 0.02), leafFace(`${name}-${i}`), {
      thickness: FOLIO,
    });
    group.add(place(layer, 0, lift, LAYER * (i + 1)));
  });
  return group;
}

/** A pine's zig-zag silhouette: tiers that widen towards the base. */
function pineTiers(height: number, halfWidth: number, lean: number): Outline {
  const tiers = 4;
  const left: ReturnType<typeof v>[] = [];
  const right: ReturnType<typeof v>[] = [];
  for (let t = 0; t < tiers; t++) {
    const top = height * (1 - t / tiers);
    const bottom = height * (1 - (t + 1) / tiers) - height * 0.06;
    const w = halfWidth * ((t + 1) / tiers);
    left.push(
      v(-w * 0.45 + lean * top, top - height * 0.04),
      v(-w + lean * bottom, Math.max(0, bottom)),
    );
    right.push(
      v(w * 0.45 + lean * top, top - height * 0.04),
      v(w + lean * bottom, Math.max(0, bottom)),
    );
  }
  return [v(lean * height, height), ...right, ...left.reverse()];
}

/** A rock: an angular body with a lighter facet glued on its sunny side. */
export function rock(
  b: RoomBuilder,
  colour: PaperColour,
  light: PaperColour,
  width: number,
  height: number,
  name: string,
): Group {
  const rng = b.rng.split(name);
  const outline: Outline = [
    v(-width / 2, 0),
    v(-width * 0.46, height * 0.45),
    v(-width * 0.22, height * rng.float(0.85, 1)),
    v(width * 0.08, height),
    v(width * 0.36, height * rng.float(0.7, 0.85)),
    v(width / 2, height * 0.3),
    v(width * 0.48, 0),
  ];
  const group = new Group();
  group.add(printed(b.stock, colour, handCut(outline, rng, 0.025), rockFace(name)));
  const facet: Outline = [
    v(-width * 0.38, height * 0.45),
    v(-width * 0.2, height * 0.86),
    v(width * 0.06, height * 0.92),
    v(-width * 0.02, height * 0.5),
  ];
  group.add(
    place(cut(b.stock, light, handCut(facet, rng, 0.015), { thickness: FOLIO }), 0, 0, 0.05),
  );
  return group;
}

/**
 * The width of a dripstone at `t` along it (0 at the root, 1 at the tip): a long irregular taper
 * with collars where it grew in spurts and small ripples between them.
 */
function dripProfile(rng: Rng, standing: boolean): (t: number) => number {
  const collars = Array.from({ length: rng.int(2, 3) }, () => ({
    at: rng.float(0.18, 0.7),
    size: rng.float(0.08, 0.16),
  }));
  const phase = rng.float(0, 6);
  const ripples = rng.float(5, 8);
  return (t) => {
    const taper = standing ? (1 - t) ** 0.6 : (1 - t) ** 0.85;
    const collar = collars.reduce(
      (sum, c) => sum + c.size * Math.max(0, 1 - Math.abs(t - c.at) / 0.06),
      0,
    );
    const ripple = 0.05 * Math.sin(t * ripples * Math.PI + phase);
    return Math.max(0, taper * (1 + collar + ripple));
  };
}

/**
 * One half of a dripstone's outline, from the fold line out to the edge and back along the fold:
 * the side runs down the profile; a stalactite ends in a thin straw with a drop on it, a
 * stalagmite in a blunt rounded top.
 */
function dripHalf(
  profile: (t: number) => number,
  length: number,
  width: number,
  side: -1 | 1,
  standing: boolean,
  lean: number,
): Outline {
  const steps = 16;
  const points: Vector2[] = [v(0, 0)];
  const straw = width * 0.05;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * (standing ? 0.94 : 0.88);
    const half = Math.max(straw, (width / 2) * profile(t));
    points.push(v(side * half + lean * t * t, (standing ? 1 : -1) * length * t));
  }
  if (standing) {
    // A blunt top: the last of the profile rounds over to the fold line.
    points.push(v(side * straw * 1.6 + lean, length * 0.985), v(lean, length));
  } else {
    // The soda straw, then the drop hanging from it.
    points.push(
      v(side * straw + lean * 0.95, -length * 0.95),
      v(side * straw * 1.8 + lean, -length * 0.975),
      v(side * straw * 0.6 + lean, -length * 1.005),
      v(lean, -length * 1.01),
    );
  }
  return points;
}

/**
 * A dripstone as a paper engineer would make one. Two halves of card scored down the middle and
 * folded into a ridge (one half in light, one in shade), cut to a rippled, collared, irregular
 * taper and printed with drip streaks and growth rings. A paler flowstone sheath is glued over
 * its upper part, ending in a scalloped edge where the water runs off. A stalactite hangs down from
 * y = 0 and ends in a straw with a drop on it; a stalagmite (`standing`) rises from y = 0, broad
 * at its foot and blunt at the top. `glow` lets pale stone hold its own in coloured light (the
 * alabaster over the volcano).
 */
export function dripstone(
  b: RoomBuilder,
  colour: PaperColour,
  length: number,
  width: number,
  name: string,
  look: { standing?: boolean; glow?: PaperOptions['glow']; dripping?: boolean } = {},
): Group {
  const rng = b.rng.split(name);
  const standing = look.standing ?? false;
  const group = new Group();
  const profile = dripProfile(rng, standing);
  const lean = rng.float(-0.08, 0.08) * width;
  const face = repeating(dripstoneFace(`${name}-face`));
  for (const side of [-1, 1] as const) {
    const piece = printed(
      b.stock,
      side < 0 ? colour : 'caveRockDeep',
      handCut(dripHalf(profile, length, width, side, standing, lean), rng, 0.006, 0.08),
      face,
      { thickness: FOLIO, faceTile: Math.max(1.5, width * 2), glow: look.glow },
    );
    // Folded into a ridge towards the reader: the fold line is the nearest part.
    piece.rotation.y = side * 0.55;
    group.add(piece);
  }
  // The sheath: a paler skin over the root half, its lower edge scalloped into runs of water.
  const sheathLength = length * rng.float(0.35, 0.55);
  const lobes = rng.int(3, 4);
  const sheath: Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = (i / 12) * 0.98;
    sheath.push(
      v(
        -(width / 2) * profile(t * (sheathLength / length)) * 0.82,
        (standing ? 1 : -1) * sheathLength * t,
      ),
    );
  }
  for (let i = 0; i <= lobes * 4; i++) {
    const u = i / (lobes * 4);
    const x = (-0.5 + u) * width * profile(sheathLength / length) * 0.82;
    const dip = Math.abs(Math.sin(u * Math.PI * lobes)) * sheathLength * 0.12;
    sheath.push(v(x, (standing ? 1 : -1) * (sheathLength + dip)));
  }
  for (let i = 12; i >= 0; i--) {
    const t = (i / 12) * 0.98;
    sheath.push(
      v(
        (width / 2) * profile(t * (sheathLength / length)) * 0.82,
        (standing ? 1 : -1) * sheathLength * t,
      ),
    );
  }
  const skin = printed(b.stock, 'dripstone', handCut(sheath, rng, 0.004, 0.06), face, {
    thickness: FOLIO,
    glow: look.glow,
    core: 0,
    faceTile: Math.max(1.5, width * 2),
  });
  skin.position.z = width * 0.06;
  group.add(skin);
  if (look.dripping && !standing) {
    group.add(fallingDrop(b, v(lean, -length * 1.01), width * 0.07, rng.split('drop')));
  }
  return group;
}

/**
 * A drop of water at a dripstone's tip: it swells there, lets go and falls straight down to the
 * floor (the floor hides it when it gets there), then another begins to gather, on its own time.
 */
function fallingDrop(b: RoomBuilder, tip: Vector2, size: number, rng: Rng): Group {
  const radius = Math.min(0.06, Math.max(0.025, size));
  const holder = new Group();
  holder.position.set(tip.x, tip.y, 0.02);
  const drop = cut(
    b.stock,
    'streamLight',
    [
      v(0, radius * 1.6),
      ...Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI * (1.2 + (i / 8) * 0.6) - Math.PI * 0.5;
        return v(Math.cos(a) * radius, Math.sin(a) * radius);
      }),
    ],
    { thickness: FOLIO, shadows: false, glow: { colour: 'glint', light: 0.35, dark: 0.6 } },
  );
  holder.add(drop);
  const GATHER = 0.5;
  const beat = new Beat(rng, [1.5, 6], 1.1);
  const below = new Vector3();
  let falling = false;
  giveIdle(holder, {
    run({ now }) {
      const u = beat.at(now);
      drop.visible = u >= 0;
      if (u < 0) {
        falling = false;
        return;
      }
      if (u < GATHER) {
        drop.position.set(0, 0, 0);
        drop.scale.setScalar(0.2 + 0.8 * (u / GATHER));
        return;
      }
      if (!falling) {
        // Straight down in the world, however the arch it hangs from is turned.
        falling = true;
        holder.getWorldPosition(below);
        below.y = 0;
        holder.worldToLocal(below);
      }
      const k = (u - GATHER) / (1 - GATHER);
      drop.scale.setScalar(1);
      drop.position.copy(below).multiplyScalar(k * k);
    },
    rest() {
      drop.visible = false;
    },
  });
  drop.visible = false;
  return holder;
}

/** A stalagmite: a dripstone standing up from the floor, broad at its foot and blunt at the top. */
export function stalagmite(
  b: RoomBuilder,
  colour: PaperColour,
  height: number,
  width: number,
  name: string,
): Group {
  return dripstone(b, colour, height, width, name, { standing: true });
}

/**
 * A cave arch: a broad sheet with an irregular mouth cut through it. Layered one behind another,
 * a few of these make the reader feel inside the rock.
 */
export function arch(
  b: RoomBuilder,
  colour: PaperColour,
  span: { width: number; height: number; mouthWidth: number; mouthHeight: number; offset?: number },
  name: string,
): Mesh {
  const rng = b.rng.split(name);
  const { width, height, mouthWidth, mouthHeight } = span;
  const cx = span.offset ?? 0;
  // The mouth is a notch cut up from the foot of the sheet, an uneven rounded arch: it reaches
  // the floor, so it is part of the outline rather than a hole through the middle.
  const mouth: Vector2[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * (1 - i / steps);
    const jag = i > 0 && i < steps ? rng.float(-0.06, 0.06) : 0;
    mouth.push(
      v(
        cx + Math.cos(a) * (mouthWidth / 2) * (1 + jag),
        Math.sin(a) * mouthHeight * (1 + jag * 1.4),
      ),
    );
  }
  const outline: Outline = [
    v(-width / 2, 0),
    ...mouth,
    v(width / 2, 0),
    v(width / 2 + rng.float(-0.4, 0.4), height * 0.6),
    v(width * 0.42, height),
    v(-width * 0.4, height * rng.float(0.94, 1)),
    v(-width / 2 + rng.float(-0.4, 0.4), height * 0.55),
  ];
  return printed(b.stock, colour, handCut(outline, rng, 0.035, 0.35), strataFace(name));
}

/** The folded sky behind the outdoor rooms, with day and night pieces in front of it. */
export interface Backdrop {
  left: Group;
  right: Group;
  setAppearance(appearance: Appearance): void;
}

/** `moonSide` is the panel the moon hangs on: -1 left, 1 right, chosen so the framing shows it. */
export function backdrop(
  b: RoomBuilder,
  width: number,
  height: number,
  name: string,
  moonSide: -1 | 1 = 1,
): Backdrop {
  const rng = b.rng.split(name);
  const day: Group[] = [];
  const night: Group[] = [];

  const panel = (side: -1 | 1): Group => {
    const group = new Group();
    const top = (x: number) => height + Math.sin(x * 0.7 + side) * 0.25;
    const outline: Outline = [
      v(0, 0),
      v(side * width, 0),
      v(side * width, top(width)),
      v(side * width * 0.5, top(width / 2) + 0.15),
      v(0, top(0)),
    ];
    group.add(printed(b.stock, 'sky', outline, skyFace(`${name}${side}`)));
    // Far hills: a low band of green layered across the foot of the sky.
    const hills: Vector2[] = [v(0, 0), v(side * width, 0)];
    for (let i = 10; i >= 0; i--)
      hills.push(
        v(side * width * (i / 10), 1.2 + Math.sin(i * 1.3 + side * 2) * 0.45 + rng.float(0, 0.3)),
      );
    group.add(
      place(cut(b.stock, 'grassDeep', handCut(hills, rng, 0.02), { thickness: FOLIO }), 0, 0, 0.06),
    );

    for (let i = 0; i < 2; i++) {
      const cloud = new Group();
      const cx = side * width * (0.3 + i * 0.38);
      const cy = height * (0.55 + rng.float(0, 0.25));
      // A cloud is two scalloped layers, the lower one a touch greyer, like stacked tissue.
      cloud.add(
        place(
          cut(b.stock, 'cloud', scalloped(rng, 0, 0.12, 1.6, 0.55, 7, 0.14), { thickness: FOLIO }),
          cx,
          cy,
          0.12,
        ),
      );
      cloud.add(
        place(
          cut(b.stock, 'cloudShade', scalloped(rng, 0.15, -0.12, 1.3, 0.32, 6, 0.12), {
            thickness: FOLIO,
          }),
          cx,
          cy,
          0.16,
        ),
      );
      day.push(cloud);
      group.add(cloud);
    }
    for (let i = 0; i < 7; i++) {
      const star = new Group();
      const r = rng.float(0.09, 0.16);
      const points: Outline = Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        const rr = k % 2 ? r * 0.35 : r;
        return v(Math.cos(a) * rr, Math.sin(a) * rr);
      });
      star.add(
        cut(b.stock, 'star', points, {
          thickness: FOLIO,
          shadows: false,
          glow: { colour: 'star', light: 0, dark: 0.7 },
        }),
      );
      star.position.set(
        side * rng.float(0.5, width - 0.5),
        rng.float(height * 0.45, height * 0.92),
        0.1,
      );
      night.push(star);
      group.add(star);
    }
    return group;
  };

  const left = panel(-1);
  const right = panel(1);

  // The paper moon, with a crescent of shade cut over it, hangs on the right panel.
  const moon = new Group();
  moon.add(
    cut(b.stock, 'moon', ellipse(0, 0, 0.85, 0.85, 36), {
      thickness: FOLIO,
      glow: { colour: 'moon', light: 0, dark: 0.55 },
    }),
  );
  moon.add(
    place(
      cut(b.stock, 'sky', handCut(ellipse(0.42, 0.18, 0.72, 0.72, 30), rng, 0.01), {
        thickness: FOLIO,
      }),
      0,
      0,
      0.04,
    ),
  );
  moon.position.set(moonSide * width * 0.62, height * 0.78, 0.14);
  night.push(moon);
  (moonSide < 0 ? left : right).add(moon);

  return {
    left,
    right,
    setAppearance(appearance) {
      for (const piece of day) piece.visible = appearance === 'light';
      for (const piece of night) piece.visible = appearance === 'dark';
    },
  };
}

/** The shape of a cave arch: the sheet, and the mouth cut up into it from the floor. */
export interface ArchSpan {
  width: number;
  height: number;
  mouthWidth: number;
  mouthHeight: number;
  /** Where the mouth's middle sits across the sheet. */
  offset?: number;
}

export interface ArchStyle {
  /** Board thickness: near arches are heavier card, so their cut edge reads. */
  board?: number;
  /** How far the side wings fold towards the reader at their creases, in radians. */
  fold?: number;
  /** A second sheet glued behind the mouth, a shade lighter: the layered edge of real pop-ups. */
  lip?: PaperColour | null;
  /** Width of the lip that shows inside the mouth. */
  lipWidth?: number;
  /** How pale the board's cut core is. */
  core?: number;
  /** Dripstones cut into the roof of the mouth as part of the sheet, the paper-cut way. */
  teeth?: number;
  /** How ragged the mouth is: 0 a clean arch, 1 badly broken rock. */
  ragged?: number;
  /**
   * Passages leading off: small arched doorways cut up from the foot of the sheet beside the
   * mouth, each with a pocket of dark card behind it. On a wing, they fold with it and face into
   * the room.
   */
  doors?: { x: number; width: number; height: number }[];
  /** What the rock is printed with: horizontal strata (the default) or vertical flowstone. */
  print?: 'strata' | 'flowstone';
}

export interface CaveArch {
  group: Group;
  /** The middle panel, which dripstones hang from. */
  ceiling: Ceiling;
  span: ArchSpan;
}

/** Units per repeat of the strata print, shared by an arch's panels so it runs across creases. */
const STRATA_TILE = 9;
const MOUTH_STEPS = 120;

/**
 * The mouth of an arch, from its left foot over the roof to its right foot. The rock's
 * unevenness is a sum of slow waves rather than noise, so the edge reads as cut rock, not as a
 * zigzag; teeth are cut down from the roof where it is high enough to hold them.
 */
function mouthOutline(
  rng: Rng,
  span: ArchSpan,
  style: ArchStyle,
): (grow: number, withTeeth: boolean) => Vector2[] {
  const cx = span.offset ?? 0;
  const ragged = style.ragged ?? 0.5;
  const waves = Array.from({ length: 4 }, (_, k) => ({
    amplitude: (rng.float(0.015, 0.04) * ragged) / (k + 1),
    frequency: 2 + k * 2.3 + rng.float(0, 1),
    phase: rng.float(0, Math.PI * 2),
  }));
  const toothCount = style.teeth ?? 0;
  const teeth = Array.from({ length: toothCount }, (_, i) => ({
    at: (i + 0.5) / toothCount + rng.float(-0.25, 0.25) / toothCount,
    length: rng.float(0.1, 0.22) * span.mouthHeight,
    width: rng.float(0.012, 0.022),
  }));
  return (grow, withTeeth) => {
    const points: Vector2[] = [];
    for (let i = 0; i <= MOUTH_STEPS; i++) {
      const u = i / MOUTH_STEPS;
      const a = Math.PI * (1 - u);
      const rough = waves.reduce(
        (sum, w) => sum + w.amplitude * Math.sin(u * w.frequency * Math.PI + w.phase),
        0,
      );
      const scale = 1 + (i === 0 || i === MOUTH_STEPS ? 0 : rough);
      const x = cx + Math.cos(a) * (span.mouthWidth / 2 + grow) * scale;
      let y = Math.max(0, Math.sin(a) * (span.mouthHeight + grow) * scale);
      if (withTeeth) {
        // A tooth hangs straight down from the roof: its tip leaves the curve.
        for (const tooth of teeth) {
          const d = Math.abs(u - tooth.at) / tooth.width;
          // A concave taper: broad where it leaves the roof, a fine point at the tip.
          // Its sides ripple where water ran down it, so no tooth is a plain triangle.
          const ripple = 1 + 0.18 * Math.sin(d * 9 + tooth.at * 40) * (1 - d);
          if (d < 1 && Math.sin(a) > 0.55)
            y -= tooth.length * (1 - d) ** 2.4 * Math.sin(a) * ripple;
        }
      }
      points.push(v(x, y));
    }
    return points;
  };
}

/**
 * A cave arch as a paper engineer would make it: heavy board with an uneven mouth cut up from the
 * floor and teeth cut down from its roof, its two wings scored and folded towards the reader, and
 * a paler sheet glued behind so a band of it shows round the mouth. Layered with smaller mouths
 * behind, these make a tunnel book: ring after ring of rock receding into the dark.
 */
export function caveArch(
  b: RoomBuilder,
  colour: PaperColour,
  span: ArchSpan,
  name: string,
  style: ArchStyle = {},
): CaveArch {
  const rng = b.rng.split(name);
  const { width, height, mouthWidth } = span;
  const cx = span.offset ?? 0;
  const board = style.board ?? 0.06;
  const fold = style.fold ?? 0.3;
  const mouth = mouthOutline(rng, span, style);
  const doors = [...(style.doors ?? [])].sort((p, q) => p.x - q.x);
  const doorway = (door: { x: number; width: number; height: number }): Vector2[] =>
    Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * (1 - i / 12);
      return v(door.x + (Math.cos(a) * door.width) / 2, Math.sin(a) * door.height);
    });
  const outline: Outline = [
    v(-width / 2, 0),
    ...doors.filter((door) => door.x < cx).flatMap(doorway),
    ...mouth(0, true),
    ...doors.filter((door) => door.x > cx).flatMap(doorway),
    v(width / 2, 0),
    v(width / 2 + rng.float(-0.3, 0.3), height * 0.6),
    v(width * 0.42, height),
    v(-width * 0.4, height * rng.float(0.95, 1)),
    v(-width / 2 + rng.float(-0.3, 0.3), height * 0.55),
  ];
  const cutOutline = handCut(outline, rng, 0.02, 0.3);
  const margin = Math.min(1.6, (width - mouthWidth) / 4);
  const creaseLeft = cx - mouthWidth / 2 - margin;
  const creaseRight = cx + mouthWidth / 2 + margin;
  const face = repeating(style.print === 'flowstone' ? flowstoneFace(name) : strataFace(name));
  const options = { thickness: board, core: style.core ?? 0.2, faceTile: STRATA_TILE };

  const group = new Group();
  const middle = printed(
    b.stock,
    colour,
    clipBetween(cutOutline, creaseLeft, creaseRight),
    face,
    options,
  );
  group.add(middle);
  for (const side of [-1, 1] as const) {
    const crease = side < 0 ? creaseLeft : creaseRight;
    const wingOutline = clipBetween(
      cutOutline,
      side < 0 ? -Infinity : creaseRight,
      side < 0 ? creaseLeft : Infinity,
    );
    if (wingOutline.length < 3) continue;
    const wing = printed(
      b.stock,
      colour,
      wingOutline.map((p) => v(p.x - crease, p.y)),
      face,
      options,
    );
    // Keep the print continuous across the crease: shift the wing's UVs back to sheet space.
    const uv = wing.geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + crease / STRATA_TILE);
    const hinge = new Group();
    hinge.position.x = crease;
    hinge.rotation.y = side < 0 ? fold : -fold;
    hinge.add(wing);
    for (const door of doors.filter((d) => (side < 0 ? d.x < creaseLeft : d.x > creaseRight))) {
      hinge.add(place(doorDark(b, door, rng), door.x - crease, 0, -board / 2 - 0.3));
    }
    group.add(hinge);
  }
  for (const door of doors.filter((d) => d.x >= creaseLeft && d.x <= creaseRight)) {
    group.add(place(doorDark(b, door, rng), door.x, 0, -board / 2 - 0.3));
  }

  const lipColour = style.lip === undefined ? 'umber' : style.lip;
  if (lipColour) {
    const lipWidth = style.lipWidth ?? 0.07;
    const outer = mouth(0.4, false);
    const inner = mouth(-lipWidth, true);
    const band = [...outer, ...inner.reverse()];
    group.add(
      place(
        cut(b.stock, lipColour, band, { thickness: FOLIO, shadows: false }),
        0,
        0,
        -board / 2 - 0.04,
      ),
    );
  }
  return {
    group,
    ceiling: { piece: middle, outline: cutOutline, halfThickness: board / 2 },
    span,
  };
}

/** A passage mouth's size: its opening on the wall, in room units. */
export interface MouthSize {
  width: number;
  height: number;
}

export interface MouthStyle {
  /** How far the passage runs back before it is lost in the dark. */
  depth?: number;
  /** Which way it bends as it goes, -1 left to 1 right, so one of its walls shows. */
  bend?: number;
  /** The rock of the wall it is cut into: the first ring is this paper. */
  wall?: PaperColour;
}

/** One arch's curve, from its left foot over the crown to its right foot (no floor edge). */
function archCurve(halfWidth: number, height: number, cx = 0, steps = 16): Vector2[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / steps);
    // Full shoulders and a crown a little pointed, as water cuts a passage.
    const rise = Math.sin(a) ** 0.62;
    return v(cx + Math.cos(a) * halfWidth, height * rise);
  });
}

/** The rings a passage recedes through: rock, then deeper rock, then earth shadow, then black. */
const PASSAGE_RINGS: { colour: PaperColour | 'wall'; lip: PaperColour | null; glow: number }[] = [
  { colour: 'wall', lip: 'dripstone', glow: 0.22 },
  { colour: 'caveRockDeep', lip: 'umber', glow: 0.16 },
  { colour: 'umberDeep', lip: 'umber', glow: 0.08 },
  { colour: 'umberDeep', lip: null, glow: 0 },
  { colour: 'abyss', lip: null, glow: 0 },
];

/**
 * The way into a passage, never a flat black card: a short tunnel of rings stepping back into the
 * rock, each a shade darker and a little narrower, bending to one side so a wall of the passage
 * shows. The lamp catches the crown of the nearer rings (a pale lip), its floor runs in and
 * darkens, and only the last ring is black. Built facing +z with its mouth at z = 0.
 */
export function passageMouth(
  b: RoomBuilder,
  size: MouthSize,
  name: string,
  style: MouthStyle = {},
): Group {
  const rng = b.rng.split(name);
  const depth = style.depth ?? Math.max(1.6, size.width * 0.9);
  const bend = (style.bend ?? (rng.float(0, 1) < 0.5 ? -0.6 : 0.6)) * size.width * 0.35;
  const half = size.width / 2;
  const count = PASSAGE_RINGS.length;
  const tunnel = new Group();
  const ringAt = (k: number) => {
    const u = k / count;
    return {
      x: bend * u * u,
      z: -depth * u,
      half: half * (1 - 0.13 * k),
      height: size.height * (1 - 0.11 * k),
    };
  };
  PASSAGE_RINGS.forEach((ring, k) => {
    const here = ringAt(k);
    const next = ringAt(k + 1);
    const colour = ring.colour === 'wall' ? (style.wall ?? 'caveRock') : ring.colour;
    const last = k === count - 1;
    // Each ring is a collar: wide enough to hide the edge of the one behind, its hole the size of
    // the next ring's mouth, so looking in, the passage narrows ring by ring.
    const outerHalf = here.half + 0.45;
    const outer = [
      v(here.x - outerHalf, 0),
      ...archCurve(outerHalf, here.height + 0.45, here.x).slice(1, -1),
      v(here.x + outerHalf, 0),
    ];
    const hole = [
      v(next.x - next.half, 0.001),
      ...archCurve(next.half, next.height, next.x).slice(1, -1),
      v(next.x + next.half, 0.001),
    ];
    const collar = cut(b.stock, colour, handCut(outer, rng, 0.025, 0.3), {
      thickness: 0.03,
      shadows: false,
      core: 0,
      holes: last ? [] : [handCut(hole, rng, 0.02, 0.3)],
    });
    tunnel.add(place(collar, 0, 0, here.z));
    if (ring.lip && !last) {
      // The crown's lip, where the lamp catches the edge of the hole: a thin pale band.
      // Its width follows the passage's size, so a great hall's mouth shows its lip too.
      const lip = Math.max(0.09, size.height * 0.022);
      const crown = archCurve(next.half, next.height, next.x, 12).slice(2, -2);
      const band = [
        ...crown.map((p) => v(p.x + (p.x - next.x) * (lip / next.half), p.y + lip)),
        ...crown.reverse(),
      ];
      tunnel.add(
        place(
          cut(b.stock, ring.lip, band, {
            thickness: FOLIO,
            shadows: false,
            glow: { colour: ring.lip, light: ring.glow, dark: ring.glow * 1.6 },
          }),
          0,
          0,
          here.z + 0.02,
        ),
      );
    }
  });
  // The passage floor, running in under the rings and darkening into the rock.
  const end = ringAt(count - 1);
  const floorShades: PaperColour[] = ['caveRockDeep', 'umberDeep', 'abyss'];
  floorShades.forEach((colour, i) => {
    const from = ringAt(i * 1.5);
    const to = ringAt(Math.min(count - 1, (i + 1) * 1.5));
    const strip = [
      v(from.x - from.half, -from.z),
      v(from.x + from.half, -from.z),
      v(to.x + to.half, -to.z),
      v(to.x - to.half, -to.z),
    ];
    const piece = cut(b.stock, colour, handCut(strip, rng, 0.02, 0.4), {
      thickness: FOLIO,
      shadows: false,
      core: 0,
    });
    piece.rotation.x = -Math.PI / 2;
    piece.position.y = 0.015 + i * 0.002;
    tunnel.add(piece);
  });
  tunnel.userData.depth = -end.z;
  return tunnel;
}

/** A doorway cut in an arch's wing or middle: a short passage set just behind the opening. */
function doorDark(b: RoomBuilder, door: { width: number; height: number }, rng: Rng): Group {
  return passageMouth(
    b,
    { width: door.width + 0.5, height: door.height + 0.3 },
    `door-${rng.int(0, 1e6)}`,
    {
      depth: Math.max(1.4, door.width * 0.8),
    },
  );
}

/**
 * Dripstones hung along the roof of an arch's mouth, longest near the middle. Sizes follow the
 * mouth: a low passage gets short teeth, a great hall long ones, never longer than a third of
 * the height they hang in.
 */
export function hangDripstones(
  b: RoomBuilder,
  arch: CaveArch,
  count: number,
  name: string,
  timing: { delay: number; line?: number },
  colour: PaperColour = 'dripstone',
): void {
  const rng = b.rng.split(name);
  const { mouthWidth, mouthHeight } = arch.span;
  const centre = arch.span.offset ?? 0;
  for (let i = 0; i < count; i++) {
    const across = (i + 0.5) / count - 0.5 + rng.float(-0.04, 0.04);
    const x = centre + across * mouthWidth * 0.8;
    const middle = 1 - Math.abs(across) * 1.4;
    const length = Math.max(0.3, mouthHeight * rng.float(0.08, 0.22) * middle);
    const width = length * rng.float(0.3, 0.45);
    const dripping = rng.split(`drip-${i}`).chance(0.45);
    b.hangFrom(arch.ceiling, dripstone(b, colour, length, width, `${name}-${i}`, { dripping }), {
      x,
      length,
      name: `${name}-${i}`,
      delay: timing.delay + i * 0.03,
      line: timing.line,
    });
  }
}

/**
 * A sheet of vellum mist: a strip with a gently rolling cut top, densest just under that edge and
 * fading to nothing towards its foot. Layered one behind another at different heights, these make
 * the banks of fog of a paper-cut picture; each sways out of step, "almost as if alive". Vellum
 * has no cut edge worth showing, so the sheet has no thickness.
 */
export function mistSheet(
  b: RoomBuilder,
  width: number,
  height: number,
  name: string,
  opacity = 0.42,
): Mesh {
  const rng = b.rng.split(name);
  const phase = rng.float(0, Math.PI * 2);
  const swells = rng.float(1.2, 2.4);
  const points: Vector2[] = [v(-width / 2, 0), v(width / 2, 0)];
  const steps = 28;
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const roll = 0.8 + 0.2 * Math.sin(u * swells * Math.PI * 2 + phase);
    // The ends taper away over the outer fifth, so a band never shows a square corner.
    const taper = Math.min(1, u / 0.2, (1 - u) / 0.2);
    const shoulder = Math.sin((taper * Math.PI) / 2);
    points.push(v(-width / 2 + u * width, height * (0.15 + 0.85 * shoulder) * roll));
  }
  const geometry = new ShapeGeometry(new Shape(points), 2);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const uv = geometry.getAttribute('uv');
  const position = geometry.getAttribute('position');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      (position.getX(i) - box.min.x) / (box.max.x - box.min.x),
      (position.getY(i) - box.min.y) / (box.max.y - box.min.y),
    );
  }
  // Vellum glows a little where light passes through it, so mist stays pale under a warm lamp.
  const mesh = new Mesh(
    geometry,
    b.stock.face('mist', {
      tissue: { opacity, alpha: mistMask(name) },
      glow: { colour: 'mist', light: 0.28, dark: 0.1 },
    }),
  );
  mesh.renderOrder = 2;
  return mesh;
}

/** A tuft of grass: a fringe of thin blades cut from one strip, two greens layered. */
export function grassTuft(b: RoomBuilder, width: number, height: number, name: string): Group {
  const rng = b.rng.split(name);
  const group = new Group();
  (['leafB', 'leafC'] as const).forEach((colour, layer) => {
    const blades = Math.max(3, Math.round(width / 0.09));
    const points: Vector2[] = [v(width / 2, 0), v(-width / 2, 0)];
    for (let i = 0; i < blades; i++) {
      const x = -width / 2 + ((i + 0.5) / blades) * width;
      const tall = height * rng.float(0.55, 1) * (layer ? 0.75 : 1);
      points.push(v(x - width / blades / 2, height * 0.1), v(x + rng.float(-0.05, 0.05), tall));
    }
    points.push(v(width / 2, height * 0.1));
    group.add(
      place(
        cut(b.stock, colour, points, { thickness: FOLIO, shadows: false }),
        rng.float(-0.05, 0.05),
        0,
        layer * 0.03,
      ),
    );
  });
  return group;
}

/** A flat pebble lying on the ground: pale top, darker underside showing as a rim. */
export function pebble(b: RoomBuilder, size: number, colour: PaperColour, name: string): Group {
  const rng = b.rng.split(name);
  const group = new Group();
  const shape = rounded(
    Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      const r = size * rng.float(0.8, 1.15);
      return v(Math.cos(a) * r, Math.sin(a) * r * 0.75);
    }),
    3,
  );
  const top = cut(b.stock, colour, shape, { thickness: 0.06, shadows: false });
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.03;
  group.add(top);
  return group;
}
