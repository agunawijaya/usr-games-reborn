import { Group, type Mesh, type Vector2 } from 'three';
import { cut, ellipse, handCut, printed, v, FOLIO, type Outline } from '../paper/cut';
import { barkFace, leafFace, rockFace, skyFace, strataFace } from '../paper/prints';
import type { Appearance, PaperColour } from '../paper/palette';
import { place, scalloped, type RoomBuilder } from './builder';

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

/** A dripstone hanging down from y = 0, ridged along its length. */
export function dripstone(
  b: RoomBuilder,
  colour: PaperColour,
  length: number,
  width: number,
  name: string,
): Mesh {
  const rng = b.rng.split(name);
  const outline: Outline = [
    v(-width / 2, 0),
    v(-width * 0.32, -length * 0.4),
    v(-width * 0.12, -length * 0.85),
    v(0, -length),
    v(width * 0.1, -length * 0.8),
    v(width * 0.3, -length * 0.35),
    v(width / 2, 0),
  ];
  return printed(b.stock, colour, handCut(outline, rng, 0.012, 0.12), rockFace(name, false), {
    thickness: FOLIO,
  });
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

export function backdrop(b: RoomBuilder, width: number, height: number, name: string): Backdrop {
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
  moon.position.set(width * 0.62, height * 0.72, 0.14);
  night.push(moon);
  right.add(moon);

  return {
    left,
    right,
    setAppearance(appearance) {
      for (const piece of day) piece.visible = appearance === 'light';
      for (const piece of night) piece.visible = appearance === 'dark';
    },
  };
}
