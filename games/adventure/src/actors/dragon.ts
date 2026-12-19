import { Group } from 'three';
import type { Rng } from '@usr-games/kit';
import {
  cut,
  ellipse,
  handCut,
  printed,
  rect,
  rounded,
  v,
  FOLIO,
  type Outline,
} from '../paper/cut';
import { hatchFace, rugFace, scaleFace } from '../paper/prints';
import type { PaperStock } from '../paper/materials';
import { place } from '../scenes/builder';
import { easeOut } from '../paper/hinge';
import { Beat, breathing, giveIdle, lid, swinging, taps, type Idle, type Lid } from './idle';

/**
 * The dragon: huge, green and sprawled on its rug, head up on a long neck, wings folded, a spade
 * at the end of its tail. Seen side on, facing +x, resting on y = 0; about three dwarfs long and,
 * with its head raised, nearly two dwarfs tall. Wing and jaw are hinged.
 */

export interface Dragon {
  root: Group;
  /** The near wing, hinged at the shoulder: it can half open. */
  wing: Group;
  jaw: Group;
  head: Group;
}

const LAYER = 0.06;
const TAIL_PIN = v(-6.15, 0.88);
/** The eye and the nostril, on the head's own axes. */
const EYE = { x: 0.42, y: 0.18, rx: 0.11, ry: 0.08 };
const NOSTRIL = v(1.28, 0.12);

export function buildDragon(stock: PaperStock, rng: Rng): Dragon {
  const root = new Group();
  const scales = scaleFace('dragon-scales');

  // Far legs, darker, half hidden.
  for (const x of [-1.9, 1.6]) {
    root.add(
      place(
        cut(
          stock,
          'dragonB',
          handCut(
            rounded([v(x - 0.4, 0), v(x + 0.5, 0), v(x + 0.4, 1.1), v(x - 0.3, 1.2)], 3),
            rng,
            0.01,
            0.08,
          ),
        ),
        0,
        0,
        -LAYER * 2,
      ),
    );
  }
  // The far wing, folded and sticking up past the back.
  root.add(place(cut(stock, 'dragonB', handCut(wingOutline(0.8), rng, 0.01, 0.1)), 0, 0, -LAYER));

  // The tail: tapering away behind in an S, finished with a spade.
  const tail: Outline = rounded(
    [
      v(-2.6, 0.4),
      v(-3.8, 0.2),
      v(-5.0, 0.35),
      v(-5.8, 0.9),
      v(-6.3, 1.0),
      v(-6.2, 0.82),
      v(-5.6, 0.62),
      v(-4.8, 0.12),
      v(-3.6, -0.0),
      v(-2.4, 0.0),
    ],
    4,
  );
  root.add(printed(stock, 'dragonA', handCut(tail, rng, 0.008, 0.08), scales));
  // The spade at the tip, pinned where it joins the tail so it can flick.
  const tip = new Group();
  tip.position.set(TAIL_PIN.x, TAIL_PIN.y, LAYER * 0.2);
  tip.add(
    cut(
      stock,
      'dragonB',
      rounded(
        [v(-6.2, 0.9), v(-6.7, 1.3), v(-6.8, 0.85), v(-6.55, 0.6)].map((p) => p.sub(TAIL_PIN)),
        2,
      ),
    ),
  );
  root.add(tip);

  // The body: a long low barrel with a pale belly.
  const body: Outline = rounded(
    [
      v(-2.9, 0.2),
      v(-2.4, 1.4),
      v(-1.0, 2.0),
      v(0.8, 2.0),
      v(2.2, 1.6),
      v(2.8, 0.9),
      v(2.4, 0.15),
      v(0.4, 0.0),
      v(-1.6, 0.05),
    ],
    4,
  );
  root.add(
    place(printed(stock, 'dragonA', handCut(body, rng, 0.01, 0.1), scales), 0, 0, LAYER * 0.5),
  );
  root.add(
    place(
      cut(
        stock,
        'dragonBelly',
        rounded(
          [v(-2.2, 0.15), v(0.4, 0.05), v(2.4, 0.2), v(2.2, 0.55), v(0.3, 0.42), v(-2.0, 0.5)],
          3,
        ),
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER * 0.9,
    ),
  );
  for (let i = 0; i < 9; i++) {
    const x = -1.9 + i * 0.5;
    root.add(
      place(
        cut(
          stock,
          'goldShade',
          [v(x, 0.12), v(x + 0.03, 0.12), v(x + 0.05, 0.48), v(x + 0.02, 0.48)],
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        LAYER,
      ),
    );
  }
  // Spines down the back and tail, a crest of triangles cut from one strip.
  const spines: ReturnType<typeof v>[] = [];
  const ridge = (x: number) => 2.0 - Math.abs(x - 0) ** 1.9 * 0.12;
  for (let i = 0; i <= 14; i++) {
    const x = -2.8 + i * 0.4;
    spines.push(v(x, ridge(x) - 0.1), v(x + 0.2, ridge(x) + 0.42 - Math.abs(i - 7) * 0.025));
  }
  spines.push(v(2.8, ridge(2.8) - 0.1), v(2.8, ridge(2.8) - 0.3), v(-2.8, ridge(-2.8) - 0.3));
  root.add(place(cut(stock, 'horn', spines, { thickness: FOLIO }), 0, 0, LAYER * 0.3));

  // The neck rises from the shoulders in a curve to the head.
  const neck: Outline = rounded(
    [
      v(1.6, 1.4),
      v(2.4, 2.3),
      v(2.7, 3.4),
      v(3.3, 4.0),
      v(3.9, 3.8),
      v(3.4, 3.2),
      v(3.2, 2.2),
      v(2.7, 1.1),
    ],
    4,
  );
  root.add(
    place(printed(stock, 'dragonA', handCut(neck, rng, 0.008, 0.08), scales), 0, 0, LAYER * 1.2),
  );
  root.add(
    place(
      cut(
        stock,
        'dragonBelly',
        rounded(
          [
            v(2.7, 1.2),
            v(3.15, 2.2),
            v(3.35, 3.2),
            v(3.75, 3.7),
            v(3.5, 3.85),
            v(3.05, 3.3),
            v(2.85, 2.3),
            v(2.45, 1.3),
          ],
          3,
        ),
        { thickness: FOLIO },
      ),
      0,
      0,
      LAYER * 1.5,
    ),
  );

  // The head: long snout, heavy brow, swept-back horns, a slit eye, smoke curling from the nose.
  const head = new Group();
  head.position.set(3.6, 4.0, LAYER * 2);
  const skull: Outline = rounded(
    [
      v(-0.5, -0.1),
      v(-0.2, 0.42),
      v(0.5, 0.5),
      v(1.3, 0.25),
      v(1.45, 0.0),
      v(1.2, -0.12),
      v(0.3, -0.14),
    ],
    4,
  );
  head.add(
    printed(stock, 'dragonA', handCut(skull, rng, 0.006, 0.06), hatchFace('dragon-head', 7, 0.6)),
  );
  for (const [x, length, colour] of [
    [-0.25, 1.2, 'horn'],
    [0.05, 0.9, 'horn'],
  ] as const) {
    head.add(
      place(
        cut(
          stock,
          colour,
          rounded(
            [
              v(x, 0.35),
              v(x + 0.2, 0.38),
              v(x - length * 0.8, 0.35 + length * 0.55),
              v(x - length * 0.6, 0.38 + length * 0.4),
            ],
            2,
          ),
          { thickness: FOLIO },
        ),
        0,
        0,
        -LAYER * 0.3,
      ),
    );
  }
  head.add(
    place(
      cut(stock, 'dragonB', rounded([v(0.15, 0.3), v(0.75, 0.38), v(0.6, 0.25), v(0.2, 0.22)], 2), {
        thickness: FOLIO,
      }),
      0,
      0,
      LAYER * 0.4,
    ),
  );
  head.add(
    place(
      cut(stock, 'dragonEye', ellipse(EYE.x, EYE.y, EYE.rx, EYE.ry, 14), { thickness: FOLIO }),
      0,
      0,
      LAYER * 0.3,
    ),
  );
  head.add(
    place(
      cut(stock, 'ink', ellipse(0.44, 0.18, 0.025, 0.07, 10), { thickness: FOLIO, shadows: false }),
      0,
      0,
      LAYER * 0.5,
    ),
  );
  head.add(
    place(
      cut(stock, 'ink', ellipse(NOSTRIL.x, NOSTRIL.y, 0.05, 0.03, 8), {
        thickness: FOLIO,
        shadows: false,
      }),
      0,
      0,
      LAYER * 0.3,
    ),
  );
  // Teeth along the upper jaw.
  for (let t = 0; t < 6; t++) {
    const x = 0.4 + t * 0.15;
    head.add(
      place(
        cut(stock, 'tooth', [v(x, -0.1), v(x + 0.08, -0.1), v(x + 0.04, -0.24)], {
          thickness: FOLIO,
        }),
        0,
        0,
        LAYER * 0.2,
      ),
    );
  }
  const jaw = new Group();
  jaw.position.set(0.0, -0.1, -LAYER * 0.2);
  jaw.add(
    cut(stock, 'dragonBelly', rounded([v(0, 0), v(1.25, -0.02), v(1.1, -0.22), v(0.2, -0.3)], 3)),
  );
  jaw.rotation.z = -0.12;
  head.add(jaw);
  root.add(head);

  // Near legs with claws, and the near wing folded over the back.
  for (const x of [-1.7, 1.9]) {
    const leg = new Group();
    leg.add(
      printed(
        stock,
        'dragonA',
        handCut(
          rounded([v(x - 0.5, 0.2), v(x + 0.45, 0.25), v(x + 0.5, 1.3), v(x - 0.35, 1.45)], 3),
          rng,
          0.01,
          0.08,
        ),
        scales,
      ),
    );
    for (let c = 0; c < 3; c++) {
      leg.add(
        place(
          cut(
            stock,
            'horn',
            [
              v(x - 0.4 + c * 0.32, 0.22),
              v(x - 0.18 + c * 0.32, 0.22),
              v(x - 0.12 + c * 0.32, 0.0),
            ],
            { thickness: FOLIO },
          ),
          0,
          0,
          LAYER * 0.2,
        ),
      );
    }
    root.add(place(leg, 0, 0, LAYER * 3));
  }
  const wing = new Group();
  wing.position.set(0.3, 1.7, LAYER * 2.6);
  wing.add(
    place(
      printed(
        stock,
        'wing',
        handCut(
          wingOutline(0).map((p) => p.clone().sub(v(0.3, 1.7))),
          rng,
          0.008,
          0.08,
        ),
        hatchFace('dragon-wing', 9, 0.5),
      ),
      0,
      0,
      0,
    ),
  );
  for (let r = 0; r < 4; r++) {
    const tipX = -0.6 - r * 0.55;
    wing.add(
      place(
        cut(
          stock,
          'dragonB',
          [v(0, 0.05), v(tipX, 1.45 - r * 0.25), v(tipX + 0.06, 1.42 - r * 0.25), v(0.06, 0)],
          { thickness: FOLIO },
        ),
        0,
        0,
        LAYER * 0.3,
      ),
    );
  }
  root.add(wing);
  const eyelid = lid(stock, 'dragonA', EYE, LAYER * 0.6);
  head.add(eyelid.group);
  giveIdle(root, ...dragonLife(stock, rng.split('life'), { head, wing, tip, eyelid }));
  return { root, wing, jaw, head };
}

/**
 * The dragon dozes on its rug. Its wing rises and falls with slow breaths, a thin thread of smoke
 * curls from its nostril on each breath out, the spade of its tail twitches now and then, and its
 * eye, shut when the reader comes in, opens a moment later and stays open, blinking slowly.
 */
function dragonLife(
  stock: PaperStock,
  rng: Rng,
  parts: { head: Group; wing: Group; tip: Group; eyelid: Lid },
): Idle[] {
  const { head, wing, tip, eyelid } = parts;
  const wingRest = wing.rotation.z;
  const headRest = head.rotation.z;
  const wisps = [0, 1].map((i) => smokeWisp(stock, rng.split(`wisp-${i}`)));
  wisps.forEach((wisp) => head.add(wisp.group));
  const BREATH = 4.6;
  const breath = breathing(rng.split('breath'), BREATH, (amount) => {
    wing.rotation.z = wingRest + 0.11 * amount;
    head.rotation.z = headRest + 0.035 * amount;
  });
  const phase = rng.float(0, BREATH);
  const smoke: Idle = {
    run({ now }) {
      // Breathing out is the second half of each breath; the second wisp trails the first.
      const out = ((((now + phase) % BREATH) + BREATH) % BREATH) / BREATH;
      wisps.forEach((wisp, i) => wisp.set((out - 0.45 - i * 0.12) / 0.55));
    },
    rest: () => wisps.forEach((wisp) => wisp.set(-1)),
  };
  const flick = swinging(
    rng.split('flick'),
    tip,
    'z',
    () => rng.float(0.6, 0.9) * (rng.chance(0.5) ? 1 : -1),
    [2.5, 7],
    0.7,
    (u) => taps(u, 2),
  );
  // After the page has turned and the room stands, so the reader sees it happen.
  const opensAt = rng.float(2.8, 3.4);
  const blinks = new Beat(rng.split('blink'), [5, 11], 0.6);
  const eye: Idle = {
    run({ now, since }) {
      // Shut as the reader arrives; it opens slowly, then blinks seldom and slowly.
      const waking = Math.min(1, Math.max(0, (since - opensAt) / 0.5));
      eyelid.set(Math.max(1 - easeOut(waking), taps(blinks.at(now), 1)));
    },
    rest: () => eyelid.set(0),
  };
  return [breath, smoke, flick, eye];
}

interface Wisp {
  group: Group;
  /** How far through its rise, 0 to 1; outside that it is gone. */
  set(u: number): void;
}

/** A thread of smoke cut from tissue: it rises from the nostril, curls, thins and is gone. */
function smokeWisp(stock: PaperStock, rng: Rng): Wisp {
  const points = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push(v(0.08 * Math.sin(t * Math.PI * 2.2 + rng.float(0, 1)), t * 0.9));
  }
  const width = (t: number) => 0.025 + 0.04 * t;
  const outline = [
    ...points.map((p, i) => v(p.x - width(i / steps), p.y)),
    ...points.map((p, i) => v(p.x + width(i / steps), p.y)).reverse(),
  ];
  const material = stock.face('mist', { tissue: { opacity: 0.7 } });
  const mesh = cut(stock, 'mist', outline, { thickness: FOLIO, shadows: false });
  mesh.material = material;
  const group = new Group();
  group.add(mesh);
  const drift = rng.float(0.15, 0.3);
  const set = (u: number) => {
    group.visible = u > 0 && u < 1;
    if (!group.visible) {
      group.position.set(0, 0, 0);
      group.rotation.z = 0;
      group.scale.setScalar(1);
      return;
    }
    group.position.set(NOSTRIL.x + 0.05 + drift * u, NOSTRIL.y + 0.35 * u, LAYER * 0.4);
    group.rotation.z = -0.5 - 0.4 * u;
    group.scale.setScalar(0.6 + 0.7 * u);
    material.opacity = 0.7 * Math.sin(Math.PI * Math.min(1, u * 1.4));
  };
  set(-1);
  return { group, set };
}

/** A folded bat wing: a leading edge rising from the shoulder, scalloped membrane below. */
function wingOutline(lift: number): Outline {
  return rounded(
    [
      v(0.3, 1.7),
      v(0.0, 2.9 + lift),
      v(-0.6, 3.3 + lift),
      v(-1.0, 2.6),
      v(-1.5, 2.9 + lift * 0.6),
      v(-1.8, 2.3),
      v(-2.3, 2.5 + lift * 0.4),
      v(-2.2, 1.8),
      v(-0.6, 1.5),
    ],
    3,
  );
}

/**
 * The Persian rug the dragon lies on: our own pattern, with a knotted fringe at each end. Lying
 * flat on y = 0, its long side along x.
 */
export function buildRug(stock: PaperStock, rng: Rng, length = 7.5, width = 4.6): Group {
  const rug = new Group();
  const field = printed(
    stock,
    'rugRed',
    handCut(rect(-length / 2, -width / 2, length, width), rng, 0.01, 0.2),
    rugFace('dragon-rug'),
    { thickness: FOLIO },
  );
  // The pattern is drawn tall; turn it so its long side runs along the rug.
  const uv = field.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.012;
  rug.add(field);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 18; k++) {
      const z = -width / 2 + 0.15 + (k / 17) * (width - 0.3);
      const tassel = cut(
        stock,
        'rugCream',
        [v(0, -0.03), v(0.32, -0.02), v(0.32, 0.02), v(0, 0.03)],
        { thickness: FOLIO, shadows: false },
      );
      tassel.rotation.x = -Math.PI / 2;
      tassel.rotation.z = side > 0 ? 0 : Math.PI;
      tassel.position.set(side * (length / 2 - 0.02), 0.014, z);
      rug.add(tassel);
    }
  }
  return rug;
}
