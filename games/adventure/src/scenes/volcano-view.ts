import { Group, PointLight, Vector3, type Vector2 } from 'three';
import type { Rng } from '@usr-games/kit';
import { cut, ellipse, handCut, printed, rounded, v, FOLIO, type Outline } from '../paper/cut';
import { repeating, rockFace, strataFace } from '../paper/prints';
import { printedFace } from '../paper/textures';
import type { PaperStock } from '../paper/materials';
import type { PaperColour } from '../paper/palette';
import { framing } from '../stage/camera';
import { roomSentences } from '../story/text';
import { lumpy, place, RoomBuilder, type PlanPoint } from './builder';
import { FLOOR_WORDS, WALL_WORDS } from './click-words';
import { dripstone, rock, stalagmite } from './props';
import { patch, raisedFloor, risingMist } from './terrain';
import type { RoomScene } from './room';

/**
 * The breath-taking view, location 126. The reader stands at the mouth of a passage on a ledge
 * high in the wall of a vast cavern, looking out and down. Layered like a tunnel book: the ledge
 * and the rock brow over it in front; dark spires of tortured rock rising out of the unseen depth
 * in the middle distance; beyond them, far below, the volcano throwing up lava, its river of fire
 * winding left through a gorge to a bottomless pit, a sulphur lake with a steaming island on the
 * right; behind it all a far wall glowing with heat, and white alabaster hanging from the roof.
 * All ages: fire and glare, nothing worse.
 */

/** Lava's glow breathes: a fifth stronger and weaker, about every three seconds. */
const LAVA_HEAT = { depth: 0.22, period: 3.2 };

/** The ledge stands this high above the cavern floor (the page). */
const LEDGE = 20;
/** The reader's eye above the ledge, and how far back from its lip they stand. */
const EYE = 2.6;
const BACK = 4.2;
/** The gaze falls this many degrees below level: the lip runs along the foot of the picture. */
const GAZE = 15;
/** The volcano's place on the cavern floor and its height. */
const VOLCANO = { x: 1, z: -55, height: 16, half: 17 } as const;

export function buildVolcanoView(stock: PaperStock, rng: Rng): RoomScene {
  const b = new RoomBuilder(stock, rng.split('volcano-view'));

  b.labelAs(FLOOR_WORDS);
  cavernFloor(b);
  b.labelAs(['river', 'fire', 'lava', 'magma']);
  riverOfFire(b);
  b.labelAs(WALL_WORDS);
  farWall(b);
  b.labelAs(['alabaster', 'formations', 'rock']);
  alabaster(b);
  b.labelAs(['volcano', 'lava', 'mountain']);
  const volcano = buildVolcano(b);
  b.stand(volcano.group, {
    at: [VOLCANO.x, VOLCANO.z],
    delay: 0.2,
    duration: 0.8,
    line: 1,
    crease: VOLCANO.half * 2,
  });
  b.labelAs(['geyser', 'lake', 'sulphur', 'sulfur']);
  const geyser = sulphurLake(b);
  b.labelAs(['spires', 'formations', 'rock']);
  middleSpires(b);
  b.labelAs(['ledge', 'floor', 'rock']);
  ledge(b);
  b.labelAs(null);
  const sparks = ashSparks(b);

  // The glare: the crater's red-orange light thrown over the cavern floor and the near rock.
  const glare = new PointLight(0xff6a30, 24, 110, 1);
  glare.position.set(VOLCANO.x, VOLCANO.height - 2, VOLCANO.z + 14);
  b.group.add(glare);

  const eye = new Vector3(0, LEDGE + EYE, BACK);
  // The look point stays near: on narrow stages the eye backs away along its line of sight, by a
  // share of this distance, and a far look point would pull the reader back off the lip.
  const gaze = (degrees: number, from: Vector3) =>
    new Vector3(from.x, from.y - 8 * Math.tan((degrees * Math.PI) / 180), from.z - 8);
  return {
    id: 'volcano-view',
    page: 'cave',
    title: 'Breath-taking View',
    lines: roomSentences(126),
    group: b.group,
    popup: b.popup,
    // At the lip, looking out and down: the ledge along the foot of the picture, the volcano's
    // crater below eye level, the roof's white formations dipping into the top.
    framing: framing(eye, gaze(GAZE, eye)),
    rising: framing(eye.clone().setZ(BACK + 0.3), gaze(GAZE - 3, eye)),
    spots: { ledge: { at: new Vector3(-1.6, LEDGE, 1.6), yaw: 0.2 } },
    haze: { near: 40, far: 190, colour: { light: 0x9a5a48, dark: 0x4a2220 } },
    // A low, deep red fill: the lava has to be the brightest thing in the cavern.
    fill: { scale: 1.1, colour: { light: 0xc0624a, dark: 0x8a3424 } },
    anchors: b.anchors,
    animate(now, reducedMotion) {
      if (reducedMotion) return;
      geyser(now);
      volcano.animate(now);
      sparks(now);
    },
  };
}

/** The cavern floor far below: dark rock crazed with glowing cracks, brightest near the volcano. */
function cavernFloor(b: RoomBuilder): void {
  b.flap('umberDeep', patch(lumpy(b.rng.split('cavern-floor'), 0, -70, 90, 50, 18, 0.05)), {
    delay: 0,
    line: 0,
    face: rockFace('cavern-floor', false),
    duration: 0.5,
    core: 0,
  });
  for (let i = 0; i < 16; i++) {
    const rng = b.rng.split(`floor-crack-${i}`);
    const start: PlanPoint = [rng.float(-40, 40), rng.float(-95, -42)];
    b.flap('spice', crackStrip(rng, start, rng.float(4, 10)), {
      delay: 0.05,
      layer: 1,
      line: 0,
      core: 0,
      glow: { colour: 'saffron', light: 0.7, dark: 1 },
      pulse: LAVA_HEAT,
    });
  }
}

/** A thin jagged crack in plan, wandering from `start`. */
function crackStrip(rng: Rng, start: PlanPoint, length: number): PlanPoint[] {
  const left: PlanPoint[] = [];
  const right: PlanPoint[] = [];
  let [x, z] = start;
  let heading = rng.float(0, Math.PI * 2);
  const steps = 6;
  for (let k = 0; k <= steps; k++) {
    const width = 0.25 * (1 - k / steps) + 0.04;
    left.push([x - Math.sin(heading) * width, z + Math.cos(heading) * width]);
    right.push([x + Math.sin(heading) * width, z - Math.cos(heading) * width]);
    heading += rng.float(-0.8, 0.8);
    x += Math.cos(heading) * (length / steps);
    z += Math.sin(heading) * (length / steps);
  }
  return [...left, ...right.reverse()];
}

/**
 * The river of fire: from the volcano's left foot it winds left through the gorge and pours over
 * into the bottomless pit. An orange flow with a yellow core.
 */
function riverOfFire(b: RoomBuilder): void {
  const course = (t: number): PlanPoint => [
    VOLCANO.x - 8 - t * 24,
    VOLCANO.z + 4 + t * 6 + Math.sin(t * 6) * 2.2,
  ];
  const band = (width: (t: number) => number): PlanPoint[] => {
    const near: PlanPoint[] = [];
    const far: PlanPoint[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const [x, z] = course(t);
      near.push([x, z + width(t)]);
      far.push([x, z - width(t)]);
    }
    return [...far, ...near.reverse()];
  };
  b.flap(
    'spice',
    band((t) => 1.4 + Math.sin(t * 5) * 0.35),
    {
      delay: 0.25,
      layer: 2,
      line: 1,
      core: 0,
      glow: { colour: 'saffron', light: 0.9, dark: 1.3 },
      pulse: LAVA_HEAT,
    },
  );
  b.flap(
    'saffron',
    band((t) => 0.55 + Math.sin(t * 7) * 0.15),
    {
      delay: 0.27,
      layer: 3,
      line: 1,
      core: 0,
      glow: { colour: 'gold', light: 1.1, dark: 1.6 },
      pulse: LAVA_HEAT,
    },
  );
  // The pit it falls into: black, with a glowing lip where the fire goes over.
  const [pitX, pitZ] = course(1);
  b.flap('abyss', patch(lumpy(b.rng.split('pit'), pitX - 3, pitZ, 4.5, 3.2, 14, 0.15)), {
    delay: 0.25,
    layer: 4,
    line: 1,
    core: 0,
  });
}

/** The far wall: rock aglow with its own heat, brightest at its foot, fading into the dark above. */
function farWall(b: RoomBuilder): void {
  const heat = printedFace('far-wall-heat', 256, 256, (c, rng, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(20,8,8,0.85)');
    grad.addColorStop(0.55, 'rgba(60,20,12,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      c.strokeStyle = `rgba(30,10,8,${rng.float(0.2, 0.5)})`;
      c.lineWidth = rng.float(1, 3);
      let x = rng.float(0, w);
      let y = rng.float(0, h);
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += rng.float(-14, 14);
        y += rng.float(4, 16);
        c.lineTo(x, y);
      }
      c.stroke();
    }
  });
  for (const [i, part] of [
    { x: -56, z: -78, yaw: 0.4 },
    { x: 0, z: -88, yaw: 0 },
    { x: 56, z: -78, yaw: -0.4 },
  ].entries()) {
    const wall = new Group();
    const outline: Vector2[] = [v(-36, 0), v(36, 0)];
    for (let k = 0; k <= 12; k++) outline.push(v(36 - k * 6, 56 + b.rng.float(-3, 3)));
    wall.add(
      printed(b.stock, 'spice', handCut(outline, b.rng.split(`far-wall-${i}`), 0.02, 0.8), heat, {
        thickness: 0.2,
        glow: { colour: 'spice', light: 0.5, dark: 0.7 },
      }),
    );
    b.stand(wall, { at: [part.x, part.z], yaw: part.yaw, delay: 0.1, duration: 0.6, line: 1 });
  }
}

/** White alabaster formations hanging from the roof far overhead, their tips dipping into view. */
function alabaster(b: RoomBuilder): void {
  for (let i = 0; i < 16; i++) {
    const rng = b.rng.split(`alabaster-${i}`);
    const length = rng.float(10, 18);
    const formation = dripstone(
      b,
      'pearl',
      length,
      length * rng.float(0.3, 0.45),
      `alabaster-${i}`,
      // Pure white stone catching the glare from below, rather than going dark above it.
      { glow: { colour: 'pearl', light: 0.22, dark: 0.4 } },
    );
    const holder = new Group().add(formation);
    holder.position.y = 34;
    b.stand(holder, {
      at: [rng.float(-30, 30), rng.float(-70, -40)],
      yaw: rng.float(-0.3, 0.3),
      delay: 0.5 + i * 0.02,
      duration: 0.4,
      line: 1,
    });
  }
}

interface Volcano {
  group: Group;
  animate(now: number): void;
}

/**
 * The volcano: a broken cone with concave flanks, a notched crater lit from inside, shoulders of
 * older rock behind and in front, lava running down its flanks, and gouts bursting out of the
 * crater and falling back.
 */
function buildVolcano(b: RoomBuilder): Volcano {
  const group = new Group();
  const { height, half } = VOLCANO;
  const rng = b.rng.split('volcano');
  // The fire inside the crater, standing behind the cone so only a glowing sliver shows in the notch.
  group.add(
    place(
      cut(b.stock, 'spice', rounded(lumpy(rng, 0, height - 0.6, 2.6, 1.1, 12, 0.25), 3), {
        thickness: FOLIO,
        shadows: false,
        glow: { colour: 'saffron', light: 0.8, dark: 1.2 },
        pulse: LAVA_HEAT,
      }),
      0,
      0,
      -0.3,
    ),
  );
  // An older shoulder behind, peaking off to the right.
  group.add(
    place(
      printed(
        b.stock,
        'umberDeep',
        cone(rng, half * 1.25, height * 0.7, 5, 1.2),
        repeating(strataFace('volcano-back')),
        { thickness: 0.2 },
      ),
      half * 0.4,
      0,
      -0.15,
    ),
  );
  group.add(
    printed(
      b.stock,
      'umber',
      cone(rng, half, height, 2.4, 1.6),
      repeating(strataFace('volcano-strata')),
      {
        thickness: 0.3,
      },
    ),
  );
  // Lava down the flanks: an orange flow with a hot yellow core along the same path.
  const paths: { path: Vector2[]; top: number; bottom: number }[] = [
    {
      path: [v(-0.6, height - 0.8), v(-2.5, height * 0.7), v(-6, height * 0.35), v(-9, 0)],
      top: 0.7,
      bottom: 1.6,
    },
    {
      path: [v(0.8, height - 0.8), v(2, height * 0.6), v(5.5, height * 0.3), v(7, 0)],
      top: 0.6,
      bottom: 1.4,
    },
    { path: [v(0, height - 0.8), v(0.4, height * 0.5), v(-0.8, 0)], top: 0.45, bottom: 1.1 },
  ];
  paths.forEach(({ path, top, bottom }, i) => {
    const flow = cut(b.stock, 'spice', flowRibbon(rng, path, top, bottom), {
      thickness: FOLIO,
      glow: { colour: 'saffron', light: 0.9, dark: 1.3 },
      pulse: LAVA_HEAT,
    });
    const core = cut(b.stock, 'saffron', flowRibbon(rng, path, top * 0.4, bottom * 0.4), {
      thickness: FOLIO,
      glow: { colour: 'gold', light: 1, dark: 1.5 },
      pulse: LAVA_HEAT,
    });
    group.add(place(flow, 0, 0, 0.18 + i * 0.01), place(core, 0, 0, 0.19 + i * 0.01));
  });
  // Foothills in front: lower ridges that the flows disappear behind before reaching the floor.
  for (const [i, side] of ([-1, 1] as const).entries()) {
    group.add(
      place(
        printed(
          b.stock,
          'umberDeep',
          cone(rng, half * 0.55, height * 0.28, 1, 0.8),
          repeating(strataFace(`foothill-${i}`)),
          { thickness: 0.2 },
        ),
        side * half * 0.62,
        0,
        0.35,
      ),
    );
  }
  // Gouts of lava bursting from the crater and falling back.
  const gouts: { piece: Group; phase: number; reach: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const r = b.rng.split(`gout-${i}`);
    const gout = new Group();
    const tall = r.float(2.5, 4.5);
    const flame = rounded(
      [
        v(-0.9, 0),
        v(0.9, 0),
        v(0.6, tall * 0.45),
        v(0.15, tall),
        v(-0.35, tall * 0.6),
        v(-0.7, tall * 0.35),
      ],
      3,
    );
    gout.add(
      cut(b.stock, 'spice', flame, {
        thickness: FOLIO,
        shadows: false,
        glow: { colour: 'saffron', light: 0.9, dark: 1.3 },
        pulse: LAVA_HEAT,
      }),
    );
    const hot: Outline = flame.map((p) => v(p.x * 0.5, p.y * 0.7));
    gout.add(
      place(
        cut(b.stock, 'saffron', hot, {
          thickness: FOLIO,
          shadows: false,
          glow: { colour: 'gold', light: 1.1, dark: 1.6 },
          pulse: LAVA_HEAT,
        }),
        0,
        0,
        0.01,
      ),
    );
    // Droplets thrown off the top.
    for (let d = 0; d < 3; d++) {
      gout.add(
        place(
          cut(
            b.stock,
            'saffron',
            ellipse(r.float(-1.2, 1.2), tall + r.float(0.3, 1.4), 0.22, 0.28, 8),
            { thickness: FOLIO, shadows: false, glow: { colour: 'gold', light: 1, dark: 1.4 } },
          ),
          0,
          0,
          0.02,
        ),
      );
    }
    gout.position.set(r.float(-1.6, 1.6), height - 1, 0.1);
    group.add(gout);
    gouts.push({ piece: gout, phase: r.float(0, 6), reach: r.float(1, 3) });
  }
  return {
    group,
    animate(now) {
      for (const [i, gout] of gouts.entries()) {
        const lift = Math.max(0, Math.sin(now * 1.6 + gout.phase));
        gout.piece.position.y = height - 1 + lift * gout.reach;
        gout.piece.scale.setScalar(0.6 + lift * 0.55 + (i % 2) * 0.1);
      }
    },
  };
}

/**
 * A volcano's outline: concave flanks rising from a base `half` either side, roughened, to a
 * notched crater `crater` wide and `dip` deep.
 */
function cone(rng: Rng, half: number, height: number, crater: number, dip: number): Outline {
  const points: Vector2[] = [];
  const steps = 14;
  const flank = (side: -1 | 1) => {
    const run: Vector2[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const x = side * (half - (half - crater / 2) * t);
      const y =
        height * (1 - Math.pow(1 - t, 1.7)) + (k > 0 && k < steps ? rng.float(-0.25, 0.25) : 0);
      run.push(v(x, y));
    }
    return run;
  };
  points.push(...flank(-1));
  // The crater: a broken rim dipping in the middle.
  for (let k = 1; k < 6; k++) {
    const x = -crater / 2 + (crater * k) / 6;
    points.push(v(x, height - dip * Math.sin((k / 6) * Math.PI) + rng.float(-0.2, 0.25)));
  }
  points.push(...flank(1).reverse());
  return points;
}

/** A lava flow down a flank: a ribbon along `path`, narrow at the crater and wider below. */
function flowRibbon(rng: Rng, path: readonly Vector2[], top: number, bottom: number): Outline {
  const left: Vector2[] = [];
  const right: Vector2[] = [];
  const steps = 18;
  for (let k = 0; k <= steps; k++) {
    const t = (k / steps) * (path.length - 1);
    const i = Math.min(Math.floor(t), path.length - 2);
    const a = path[i]!;
    const c = path[i + 1]!;
    const f = t - i;
    const x = a.x + (c.x - a.x) * f;
    const y = a.y + (c.y - a.y) * f;
    const width = (top + (bottom - top) * (k / steps)) / 2 + rng.float(-0.08, 0.08);
    left.push(v(x - width, y));
    right.push(v(x + width, y));
  }
  return [...left, ...right.reverse()];
}

/** The sulphur lake on the right, its barren island, and the geyser of steam roaring out of it. */
function sulphurLake(b: RoomBuilder): (now: number) => void {
  const lake = { x: VOLCANO.x + 14, z: VOLCANO.z + 10 };
  b.flap('pear', patch(lumpy(b.rng.split('lake'), lake.x, lake.z, 11, 6, 16, 0.12)), {
    delay: 0.25,
    layer: 2,
    line: 1,
    core: 0,
    // Its own sickly yellow holds against the red glare.
    glow: { colour: 'pear', light: 0.35, dark: 0.5 },
  });
  // A crust of paler sulphur round the shore.
  b.flap('gold', patch(lumpy(b.rng.split('lake-crust'), lake.x, lake.z, 12.5, 7, 18, 0.1)), {
    delay: 0.24,
    layer: 1,
    line: 1,
    core: 0,
  });
  for (let i = 0; i < 6; i++) {
    const r = b.rng.split(`lake-bubble-${i}`);
    b.flap(
      'goldShade',
      patch(lumpy(r, lake.x + r.float(-8, 8), lake.z + r.float(-4, 4), 0.6, 0.4, 8, 0.2)),
      {
        delay: 0.3,
        layer: 3,
        line: 1,
        core: 0,
      },
    );
  }
  const island = new Group();
  island.add(
    printed(
      b.stock,
      'umberDeep',
      handCut(
        rounded([v(-3, 0), v(3, 0), v(1.8, 1.4), v(0.4, 1.9), v(-1.6, 1.2)], 3),
        b.rng,
        0.02,
        0.2,
      ),
      rockFace('island', false),
      { thickness: 0.15 },
    ),
  );
  b.stand(island, { at: [lake.x, lake.z], delay: 0.3, duration: 0.3, line: 1 });
  return risingMist(
    b,
    { x0: lake.x - 1.5, x1: lake.x + 1.5, z0: lake.z - 0.5, z1: lake.z + 0.5, base: 1.6 },
    5,
    [18, 28],
    { delay: 0.6, line: 1 },
    'geyser',
    0.5,
    [3, 5],
  );
}

/** A spire of tortured rock: leaning, ragged, with ledges and a broken top. */
function tortured(rng: Rng, height: number, width: number): Outline {
  const left: Vector2[] = [];
  const right: Vector2[] = [];
  const lean = rng.float(-0.25, 0.25) * width;
  const steps = 9;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const narrow = width * (1 - t * 0.8) * 0.5;
    const drift = lean * t * t;
    // Every few steps a ledge juts out on one side or the other.
    const jutL = k % 3 === 1 ? rng.float(0.1, 0.35) * width : 0;
    const jutR = k % 3 === 2 ? rng.float(0.1, 0.35) * width : 0;
    left.push(v(drift - narrow - jutL + rng.float(-0.06, 0.06) * width, height * t));
    right.push(v(drift + narrow + jutR + rng.float(-0.06, 0.06) * width, height * t));
  }
  // A broken top: two or three teeth.
  const top = right[steps]!;
  const crown = [
    v(top.x - width * 0.08, height * 1.06),
    v(top.x - width * 0.15, height * 0.97),
    v(top.x - width * 0.22, height * 1.1),
  ];
  return [...left, ...crown.reverse(), ...right.reverse()];
}

/**
 * The gorge's tortured rock, in the middle distance: dark spires rising out of the unseen depth,
 * silhouetted against the glow, thickest on the left where the gorge runs.
 */
function middleSpires(b: RoomBuilder): void {
  const spires: { x: number; z: number; height: number; colour: PaperColour }[] = [
    { x: -15, z: -24, height: 17, colour: 'umberDeep' },
    { x: -10, z: -30, height: 14, colour: 'umber' },
    { x: -21, z: -34, height: 19, colour: 'umberDeep' },
    { x: -6, z: -38, height: 11, colour: 'umber' },
    { x: 13, z: -22, height: 15, colour: 'umberDeep' },
    { x: 19, z: -30, height: 18, colour: 'umber' },
  ];
  spires.forEach((spire, i) => {
    const r = b.rng.split(`spire-${i}`);
    const piece = new Group();
    piece.add(
      printed(
        b.stock,
        spire.colour,
        handCut(tortured(r, spire.height, spire.height * 0.28), r, 0.02, 0.2),
        rockFace(`spire-${i}`, false),
        { thickness: 0.2 },
      ),
    );
    b.stand(piece, {
      at: [spire.x, spire.z],
      yaw: r.float(-0.3, 0.3),
      delay: 0.3 + i * 0.02,
      duration: 0.4,
      line: 1,
    });
  });
}

/**
 * The ledge the reader stands on: a broad shelf whose broken lip runs across the foot of the
 * picture, a few stumps and stones on it, and a brow of rock overhead with drips hanging from it.
 */
function ledge(b: RoomBuilder): void {
  const shelf: PlanPoint[] = [];
  for (let i = 0; i <= 40; i++) {
    const x = -50 + (100 * i) / 40;
    shelf.push([x, b.rng.float(-0.6, 0.5)]);
  }
  shelf.push([50, 20], [-50, 20]);
  raisedFloor(b, {
    outline: shelf,
    height: LEDGE,
    colour: 'caveRock',
    delay: 0.02,
    line: 0,
    name: 'view-ledge',
  });
  for (const [i, spot] of [
    { x: -3.2, z: 1.2, h: 1.1 },
    { x: 3.6, z: 1.8, h: 1.5 },
  ].entries()) {
    const mite = new Group().add(
      stalagmite(b, 'dripstone', spot.h, spot.h * 0.45, `ledge-mite-${i}`),
    );
    mite.position.y = LEDGE;
    b.stand(mite, { at: [spot.x, spot.z], delay: 0.4, duration: 0.3, line: 0 });
  }
  const stone = new Group().add(rock(b, 'caveRock', 'archNear', 1.1, 0.6, 'ledge-stone'));
  stone.position.y = LEDGE;
  b.stand(stone, { at: [2.2, 0.9], delay: 0.4, duration: 0.3, line: 0 });
  // The brow: the passage's roof running out over the ledge, its ragged edge across the top.
  const brow = new Group();
  const edge: Vector2[] = [v(30, 14), v(-30, 14)];
  for (let k = 0; k <= 30; k++)
    edge.push(v(-30 + k * 2, b.rng.float(-0.4, 0.5) - Math.cos(((k - 15) / 15) * 1.2) * 0.8));
  brow.add(
    printed(b.stock, 'caveRockDeep', handCut(edge, b.rng, 0.02, 0.2), rockFace('brow', false), {
      thickness: 0.2,
    }),
  );
  for (let i = 0; i < 7; i++) {
    const r = b.rng.split(`brow-drip-${i}`);
    const drip = dripstone(b, 'caveRock', r.float(0.6, 1.4), r.float(0.2, 0.35), `brow-drip-${i}`);
    drip.position.set(r.float(-9, 9), 0.2, 0.1);
    brow.add(drip);
  }
  brow.position.y = LEDGE + EYE + 2.2;
  b.stand(brow, { at: [0, -1.5], delay: 0.05, duration: 0.5, line: 0, crease: 60 });
}

/** Sparks of ash drifting up out of the glare. */
function ashSparks(b: RoomBuilder): (now: number) => void {
  const sparks: { piece: Group; x: number; z: number; phase: number }[] = [];
  for (let i = 0; i < 30; i++) {
    const r = b.rng.split(`spark-${i}`);
    const spark = new Group();
    spark.add(
      cut(b.stock, 'saffron', ellipse(0, 0, 0.14, 0.14, 6), {
        thickness: FOLIO,
        shadows: false,
        glow: { colour: 'gold', light: 1.2, dark: 1.6 },
      }),
    );
    const x = r.float(-24, 24);
    const z = r.float(-60, -20);
    spark.position.set(x, 0, z);
    b.group.add(spark);
    sparks.push({ piece: spark, x, z, phase: r.float(0, 30) });
  }
  return (now) => {
    for (const spark of sparks) {
      const t = (now * 1.2 + spark.phase) % 32;
      spark.piece.position.set(spark.x + Math.sin(t + spark.phase) * 0.8, t, spark.z);
    }
  };
}
