import { Group, NoColorSpace, PointLight, type Material, type Mesh, type Vector2 } from 'three';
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
import {
  flowing,
  hatchFace,
  repeating,
  rockFace,
  rugFace,
  signFace,
  waterFace,
} from '../paper/prints';
import { printedFace } from '../paper/textures';
import type { PaperColour } from '../paper/palette';
import { lumpy, place, type RoomBuilder } from '../scenes/builder';
import { passageMouth, pebble, rock, type CaveArch } from '../scenes/props';
import { patch, risingMist } from '../scenes/terrain';
import type { RoomFill } from '../stage/lighting';
import type { Feature, RoomRecipe } from './recipe';
import { buildBird } from '../actors/bird';
import { buildBivalve, buildPillow, buildPlant } from '../actors/curios';
import { buildDwarf } from '../actors/dwarf';
import { buildBottle, buildCage, buildLamp, buildRod } from '../actors/objects';
import { buildSnake, type Snake } from '../actors/snake';
import { roomSentences } from '../story/text';

/**
 * Signature dressings: what makes a signature room itself, laid over the room the assembler builds
 * from its recipe. The assembler gives the shell (rings of rock, floor, openings); a dressing adds
 * the room's own pieces, all at the dwarf's scale (2.7 to the tip of his hood): the Y2 rock, the
 * soft room's curtains, the oriental room's drawings. It may lift the room's light or colour it,
 * as the Plover room's green glow does.
 */

/** One ring of rock as the assembler stood it: nearest first. */
export interface RingPlan {
  z: number;
  mouthWidth: number;
  mouthHeight: number;
  offset: number;
  colour: PaperColour;
}

export interface DressingContext {
  b: RoomBuilder;
  recipe: RoomRecipe;
  rings: readonly RingPlan[];
  arches: readonly CaveArch[];
  /** Half the width of the floor in view. */
  half: number;
}

export interface DressingResult {
  fill?: RoomFill;
  /** Moving water, glints and the like, run with the room's animation. */
  animate?: (now: number, reducedMotion: boolean) => void;
}

type Dressing = (ctx: DressingContext) => DressingResult | void;

// --- Shared pieces --------------------------------------------------------------------------------

/** Where a side wall stands: just inside ring `index`'s mouth edge, turned to face the room. */
function sideWall(
  ctx: DressingContext,
  index: number,
  side: -1 | 1,
): { x: number; z: number; yaw: number } {
  const ring = ctx.rings[Math.min(index, ctx.rings.length - 1)]!;
  return {
    x: ring.offset + side * (ring.mouthWidth / 2) * 0.86,
    z: ring.z - 0.4,
    yaw: side * -(Math.PI / 2 - 0.55),
  };
}

/** A sheet painted in code: letters or pictures drawn on canvas, then tinted by the paper. */
function painting(
  name: string,
  width: number,
  height: number,
  draw: (c: CanvasRenderingContext2D, rng: Rng, w: number, h: number) => void,
) {
  return printedFace(name, Math.round(512 * Math.min(2, width / height)), 512, draw);
}

/** Letters daubed on rock: thick strokes, a little uneven, as if done with a finger in soot. */
function daubed(
  lines: readonly string[],
  colour: string,
  font = '"Fraunces Variable", Georgia, serif',
) {
  return (c: CanvasRenderingContext2D, rng: Rng, w: number, h: number) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const size = Math.min(h * 0.8, (h * 0.86) / lines.length);
    c.font = `900 ${size}px ${font}`;
    lines.forEach((line, i) => {
      const y = h / 2 + (i - (lines.length - 1) / 2) * size * 1.02;
      for (let pass = 0; pass < 3; pass++) {
        c.save();
        c.translate(w / 2 + rng.float(-3, 3), y + rng.float(-3, 3));
        c.rotate(rng.float(-0.04, 0.04));
        c.fillStyle = colour.replace('ALPHA', String(pass === 0 ? 0.85 : 0.25));
        c.fillText(line, 0, 0, w * 0.92);
        c.restore();
      }
    });
  };
}

/** A tunnel mouth in a wall sheet: an arch cut through it with a short passage behind. */
function tunnelInSheet(
  b: RoomBuilder,
  width: number,
  height: number,
  colour: PaperColour,
  rng: Rng,
): Group {
  const tunnel = new Group();
  const arch = (k: number): Outline =>
    rounded(
      [
        v(-width * k, 0),
        v(width * k, 0),
        v(width * k * 0.95, height * k * 0.7),
        v(0, height * k),
        v(-width * k * 0.95, height * k * 0.7),
      ],
      4,
    );
  const wall = rounded(
    [
      v(-width * 1.6, 0),
      v(width * 1.6, 0),
      v(width * 1.5, height * 1.5),
      v(0, height * 1.75),
      v(-width * 1.55, height * 1.45),
    ],
    3,
  );
  tunnel.add(
    printed(
      b.stock,
      colour,
      handCut(wall, rng, 0.02, 0.2),
      repeating(rockFace(`tunnel-wall-${rng.int(0, 1e6)}`, false)),
      { thickness: 0.06, holes: [arch(0.5)] },
    ),
  );
  // Behind the hole, the passage itself: rings of darkening rock with lamp-caught lips.
  tunnel.add(
    place(
      passageMouth(b, { width: width * 1.06, height: height * 0.53 }, `tunnel-${rng.int(0, 1e6)}`, {
        depth: Math.max(1.6, width * 1.4),
        wall: colour,
      }),
      0,
      0,
      -0.05,
    ),
  );
  return tunnel;
}

/** Scatter of small flat pieces over the floor between two depths. */
function scatter(
  ctx: DressingContext,
  count: number,
  name: string,
  piece: (rng: Rng, i: number) => Group,
  from = 1,
  to = 2,
): void {
  const rng = ctx.b.rng.split(name);
  const near = ctx.rings[Math.min(from, ctx.rings.length - 1)]!;
  const far = ctx.rings[Math.min(to, ctx.rings.length - 1)]!;
  for (let i = 0; i < count; i++) {
    const z = rng.float(far.z + 0.5, near.z + 2.5);
    const x = rng.float(-1, 1) * ctx.half * 0.8;
    const item = piece(rng, i);
    item.rotation.x = -Math.PI / 2 + rng.float(0.1, 0.35);
    item.rotation.z = rng.float(0, Math.PI * 2);
    ctx.b.stand(item, { at: [x, z], lift: 0.015, delay: 0.3 + i * 0.01, duration: 0.25, line: 1 });
  }
}

// --- The dressings ---------------------------------------------------------------------------------

/**
 * The debris room: "filled with stuff washed in from the surface". Mud spread over the floor,
 * twigs, leaves and stones in drifts, and the low cobbled passage to the east stopped up with a
 * heap of mud and sticks. (The note on the wall is the recipe's writing.)
 */
const debrisRoom: Dressing = (ctx) => {
  const { b } = ctx;
  const mid = ctx.rings[1]!;
  for (let i = 0; i < 4; i++) {
    const rng = b.rng.split(`debris-mud-${i}`);
    b.flap(
      'bankMud',
      patch(
        lumpy(
          rng,
          rng.float(-1, 1) * ctx.half * 0.6,
          mid.z + rng.float(-3, 2),
          rng.float(1.4, 2.6),
          rng.float(0.8, 1.4),
          10,
          0.25,
        ),
      ),
      {
        delay: 0.2,
        layer: 2,
        line: 0,
        core: 0,
      },
    );
  }
  scatter(ctx, 26, 'debris-litter', (rng, i) => {
    const kind = i % 3;
    const item = new Group();
    if (kind === 0) {
      // A twig with a side shoot.
      const length = rng.float(0.5, 1.1);
      item.add(
        cut(b.stock, 'trunk', [v(0, -0.02), v(length, -0.01), v(length, 0.02), v(0, 0.025)], {
          thickness: FOLIO,
        }),
      );
      item.add(
        cut(
          b.stock,
          'trunk',
          [
            v(length * 0.5, 0),
            v(length * 0.7, 0.16),
            v(length * 0.72, 0.14),
            v(length * 0.53, -0.01),
          ],
          { thickness: FOLIO },
        ),
      );
    } else if (kind === 1) {
      const size = rng.float(0.12, 0.2);
      const leaf: Outline = rounded(
        [v(0, 0), v(size, size * 0.45), v(size * 2, 0), v(size, -size * 0.45)],
        3,
      );
      item.add(cut(b.stock, rng.chance(0.5) ? 'leafC' : 'straw', leaf, { thickness: FOLIO }));
    } else {
      item.add(pebble(b, rng.float(0.1, 0.22), 'caveRock', `debris-stone-${i}`));
    }
    return item;
  });
  // The plugged passage: a low mouth on the east wall, stopped with mud and sticks.
  const wall = sideWall(ctx, 1, 1);
  const plugged = tunnelInSheet(b, 1.6, 0.9, ctx.rings[1]!.colour, b.rng.split('plugged'));
  const heap: Outline = rounded(
    [v(-1.0, 0), v(1.0, 0), v(0.8, 0.5), v(0.2, 0.75), v(-0.5, 0.62), v(-0.95, 0.35)],
    4,
  );
  plugged.add(
    place(
      printed(b.stock, 'bankMud', handCut(heap, b.rng, 0.01, 0.1), hatchFace('plug-mud', 4, 0.8)),
      0,
      0,
      0.06,
    ),
  );
  for (let i = 0; i < 6; i++) {
    const rng = b.rng.split(`plug-stick-${i}`);
    const y = rng.float(0.2, 0.6);
    plugged.add(
      place(
        cut(
          b.stock,
          'trunk',
          [v(-0.8, y), v(0.8, y + rng.float(-0.15, 0.15)), v(0.8, y + 0.04), v(-0.8, y + 0.04)],
          { thickness: FOLIO },
        ),
        0,
        0,
        0.08,
      ),
    );
  }
  b.stand(plugged, { at: [wall.x, wall.z], yaw: wall.yaw, delay: 0.35, duration: 0.4, line: 0 });
};

/** Y2: a big rock in the middle of the room with "Y2" painted on it, and broken rock walling the east side. */
const y2: Dressing = (ctx) => {
  const { b } = ctx;
  const mid = ctx.rings[1]!;
  const z = (mid.z + ctx.rings[2]!.z) / 2;
  const boulder = rock(b, 'caveRock', 'dripstone', 3.6, 2.4, 'y2-rock');
  b.stand(boulder, { at: [0, z], delay: 0.35, duration: 0.45, line: 0, crease: 2.8 });
  // The letters are painted on the rock's face: a patch of the same stone inside its outline.
  const sign = printed(
    b.stock,
    'caveRock',
    rounded(lumpy(b.rng.split('y2-sign'), 0, 1.0, 1.15, 0.62, 12, 0.12), 3),
    painting('y2-letters', 2.3, 1.24, daubed(['Y2'], 'rgba(150,40,25,ALPHA)')),
    { thickness: FOLIO, core: 0 },
  );
  b.stand(place(new Group().add(sign), 0, 0, 0), {
    at: [0, z + 0.95],
    delay: 0.5,
    duration: 0.3,
    line: 0,
  });
  // The wall of broken rock to the east.
  for (let i = 0; i < 7; i++) {
    const rng = b.rng.split(`y2-broken-${i}`);
    const piece = rock(
      b,
      i % 2 ? 'caveRockDeep' : 'caveRock',
      'dripstone',
      rng.float(1.2, 2.4),
      rng.float(0.9, 2.2),
      `y2-broken-${i}`,
    );
    b.stand(piece, {
      at: [ctx.half * rng.float(0.55, 0.9), mid.z - rng.float(0, 6)],
      yaw: -0.6,
      delay: 0.4,
      duration: 0.3,
      line: 0,
    });
  }
};

/** The Plover room: lit by an eerie green light. Green crystals in the walls give it, and the room's fill is green. */
const ploverRoom: Dressing = (ctx) => {
  const { b } = ctx;
  for (let i = 0; i < 9; i++) {
    const rng = b.rng.split(`plover-crystal-${i}`);
    const side = i % 2 ? 1 : -1;
    const ring = ctx.rings[1 + (i % 2)]!;
    const crystal = new Group();
    const h = rng.float(0.4, 1.0);
    crystal.add(
      cut(
        b.stock,
        'emeraldLight',
        [v(-h * 0.18, 0), v(h * 0.18, 0), v(h * 0.12, h * 0.8), v(0, h), v(-h * 0.12, h * 0.8)],
        {
          thickness: 0.05,
          glow: { colour: 'emeraldLight', light: 0.9, dark: 1.6 },
        },
      ),
    );
    b.stand(crystal, {
      at: [side * (ring.mouthWidth / 2) * rng.float(0.6, 0.85), ring.z - rng.float(0.2, 1.5)],
      lift: rng.float(0, ring.mouthHeight * 0.4),
      yaw: side * -0.8,
      delay: 0.5,
      duration: 0.3,
      line: 0,
    });
  }
  const glow = new PointLight(0x6cf08c, 9, 14, 1.6);
  glow.position.set(0, ctx.rings[1]!.mouthHeight * 0.5, ctx.rings[1]!.z - 1);
  b.group.add(glow);
  return { fill: { scale: 1.7, colour: { light: 0xa6e8b4, dark: 0x3c9a5e } } };
};

/**
 * The Giant Room: "On the west wall is scrawled the inscription, 'Fee fie foe foo' [sic]." The words
 * are scratched into the rock itself, as with a knife point or a stone: no board and no patch, only
 * grooves, each a dark score with the pale rock showing along its lower lip, the hand uneven and
 * climbing a little as it goes. Sized to sit well inside the picture on the left-hand wall.
 */
const giantRoom: Dressing = (ctx) => {
  const { b } = ctx;
  const wall = sideWall(ctx, 1, -1);
  const height = Math.min(2.2, ctx.rings[1]!.mouthHeight * 0.16);
  const width = height * 4.6;
  const sheet = (
    colour: PaperColour,
    mask: ReturnType<typeof scratchMask>,
    z: number,
    glow?: { light: number; dark: number },
  ) => {
    const piece = cut(b.stock, colour, rect(-width / 2, 0, width, height), {
      thickness: FOLIO,
      shadows: false,
      core: 0,
      face: mask,
      tissue: { opacity: 0.92, alpha: mask },
      ...(glow ? { glow: { colour, ...glow } } : {}),
    });
    // The sheet is only its scratches: its cut edges take the same mask, or they would draw a
    // hairline frame round the words.
    const [face] = piece.material as Material[];
    piece.material = [face!, face!];
    piece.position.z = z;
    return piece;
  };
  const words = 'Fee fie foe foo';
  const scratches = new Group().add(
    // The pale lips of the grooves catch what light there is, so the words read by night too.
    sheet('caveCore', scratchMask('fee-fie-lips', words, 1.6, 2.6, 3.2), 0.05, {
      light: 0.05,
      dark: 0.45,
    }),
    sheet('ink', scratchMask('fee-fie-grooves', words, 0, 0, 4.4), 0.06),
  );
  b.stand(place(new Group().add(scratches), 0, ctx.rings[1]!.mouthHeight * 0.3, 0), {
    at: [wall.x * 0.8, wall.z - 2.2],
    yaw: wall.yaw,
    delay: 0.5,
    duration: 0.4,
    line: 0,
  });
};

/**
 * Letters as one might scratch them into rock: straight, angular strokes, in units of the letter's
 * height (y up from the baseline). Only the letters the Giant Room needs.
 */
const SCRATCHED_LETTERS: Record<string, { advance: number; strokes: [number, number][][] }> = {
  F: {
    advance: 0.62,
    strokes: [
      [
        [0.04, 0],
        [0.08, 1],
      ],
      [
        [0.06, 1],
        [0.58, 0.97],
      ],
      [
        [0.06, 0.52],
        [0.44, 0.55],
      ],
    ],
  },
  f: {
    advance: 0.42,
    strokes: [
      [
        [0.12, 0],
        [0.14, 0.86],
        [0.24, 0.99],
        [0.4, 0.96],
      ],
      [
        [0.0, 0.55],
        [0.34, 0.57],
      ],
    ],
  },
  e: {
    advance: 0.54,
    strokes: [
      [
        [0.05, 0.28],
        [0.44, 0.31],
        [0.41, 0.5],
        [0.24, 0.57],
        [0.07, 0.45],
        [0.04, 0.18],
        [0.16, 0.02],
        [0.38, 0.01],
        [0.47, 0.1],
      ],
    ],
  },
  i: {
    advance: 0.28,
    strokes: [
      [
        [0.12, 0],
        [0.15, 0.52],
      ],
      [
        [0.13, 0.7],
        [0.19, 0.76],
      ],
    ],
  },
  o: {
    advance: 0.56,
    strokes: [
      [
        [0.25, 0.56],
        [0.45, 0.46],
        [0.49, 0.16],
        [0.31, 0.0],
        [0.1, 0.04],
        [0.03, 0.29],
        [0.1, 0.5],
        [0.27, 0.57],
      ],
    ],
  },
  ' ': { advance: 0.36, strokes: [] },
};

/**
 * A mask of scratched words (white where scored, black elsewhere): each stroke cut twice, not
 * quite in the same line, with a wobble along it. `dx`, `dy` shift the strokes (in pixels), so a
 * second mask can draw the pale lip just under the dark groove.
 */
function scratchMask(name: string, words: string, dx: number, dy: number, lineWidth: number) {
  const texture = printedFace(name, 1536, 320, (c, rng, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    const letters = [...words];
    const total = letters.reduce(
      (sum, letter) => sum + (SCRATCHED_LETTERS[letter]?.advance ?? 0.4),
      0,
    );
    const size = Math.min(h * 0.62, (w * 0.94) / total);
    let x = (w - total * size) / 2;
    const baseline = h * 0.82;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#fff';
    letters.forEach((letter, index) => {
      const glyph = SCRATCHED_LETTERS[letter] ?? SCRATCHED_LETTERS[' ']!;
      // The hand climbs a little across the wall and each letter leans its own way.
      const lift = index * size * 0.012;
      const lean = rng.float(-0.06, 0.08);
      for (const stroke of glyph.strokes) {
        for (let pass = 0; pass < 2; pass++) {
          c.lineWidth = lineWidth * (pass ? 0.6 : 1);
          c.globalAlpha = pass ? 0.7 : 1;
          const jitter = pass ? rng.float(1.2, 2.4) : 0;
          c.beginPath();
          stroke.forEach(([sx, sy], k) => {
            const px = x + (sx + sy * lean) * size + dx + rng.float(-1.2, 1.2) + jitter;
            const py = baseline - lift - sy * size + dy + rng.float(-1.2, 1.2) + jitter * 0.4;
            if (k === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          });
          c.stroke();
        }
      }
      x += glyph.advance * size;
    });
    c.globalAlpha = 1;
  });
  // A mask is data, not colour: it must not be decoded as sRGB.
  texture.colorSpace = NoColorSpace;
  return texture;
}

/** The Swiss cheese room: walls riddled with round holes, and a great bedrock block taking up one side. */
const swissCheese: Dressing = (ctx) => {
  const { b } = ctx;
  for (const side of [-1, 1] as const) {
    for (let k = 1; k <= 2; k++) {
      const wall = sideWall(ctx, k, side);
      const ring = ctx.rings[k]!;
      const width = 4.2;
      const height = ring.mouthHeight * 0.75;
      const rng = b.rng.split(`cheese-${side}-${k}`);
      const holes: Outline[] = [];
      for (let i = 0; i < 9; i++) {
        const r = rng.float(0.18, 0.55);
        holes.push(
          ellipse(
            rng.float(-width / 2 + r + 0.1, width / 2 - r - 0.1),
            rng.float(r + 0.1, height - r - 0.2),
            r,
            r * rng.float(0.8, 1.1),
            16,
          ),
        );
      }
      const sheet = new Group();
      sheet.add(
        printed(
          b.stock,
          ring.colour,
          handCut(rect(-width / 2, 0, width, height), rng, 0.02, 0.2),
          repeating(rockFace(`cheese-${side}-${k}`, false)),
          { thickness: 0.06, holes },
        ),
      );
      sheet.add(
        place(
          cut(b.stock, 'abyss', rect(-width / 2, 0, width, height), { shadows: false }),
          0,
          0,
          -0.5,
        ),
      );
      b.stand(sheet, {
        at: [wall.x, wall.z],
        yaw: wall.yaw,
        delay: 0.35,
        duration: 0.4,
        line: 0,
        crease: width,
      });
    }
  }
  const block = new Group();
  const outline: Outline = [
    v(-2.2, 0),
    v(2.0, 0),
    v(2.3, 1.9),
    v(1.2, 2.5),
    v(-1.8, 2.3),
    v(-2.4, 1.4),
  ];
  block.add(
    printed(
      b.stock,
      'caveRockDeep',
      handCut(outline, b.rng, 0.01, 0.1),
      rockFace('bedrock-block', false),
      { thickness: 0.4 },
    ),
  );
  block.add(
    place(
      cut(b.stock, 'caveRock', [v(-1.8, 2.3), v(1.2, 2.5), v(1.0, 2.25), v(-1.6, 2.1)], {
        thickness: FOLIO,
      }),
      0,
      0,
      0.21,
    ),
  );
  b.stand(block, {
    at: [ctx.half * 0.55, ctx.rings[2]!.z + 1],
    yaw: -0.3,
    delay: 0.4,
    duration: 0.45,
    line: 0,
    crease: 4,
  });
};

/** Witt's End: "passages lead off in all directions". Tunnel mouths all round the walls, at every height. */
const wittsEnd: Dressing = (ctx) => {
  const { b } = ctx;
  let n = 0;
  for (const side of [-1, 1] as const) {
    for (let k = 1; k <= 2; k++) {
      const wall = sideWall(ctx, k, side);
      for (let j = 0; j < 2; j++) {
        const rng = b.rng.split(`witt-${n}`);
        const size = rng.float(0.7, 1.2);
        b.stand(tunnelInSheet(b, size, size * 1.3, ctx.rings[k]!.colour, rng), {
          at: [wall.x + side * j * 0.4, wall.z - j * 1.8],
          lift: j * ctx.rings[k]!.mouthHeight * 0.3,
          yaw: wall.yaw,
          delay: 0.35 + n * 0.03,
          duration: 0.35,
          line: 0,
        });
        n++;
      }
    }
  }
  // Holes in the floor, too: the way down is everywhere as well.
  for (let i = 0; i < 3; i++) {
    const rng = b.rng.split(`witt-floor-${i}`);
    b.flap(
      'abyss',
      patch(
        lumpy(
          rng,
          rng.float(-1, 1) * ctx.half * 0.5,
          ctx.rings[1]!.z - rng.float(0, 4),
          rng.float(0.5, 0.9),
          rng.float(0.3, 0.5),
          10,
          0.2,
        ),
      ),
      {
        delay: 0.25,
        layer: 2,
        line: 0,
        core: 0,
      },
    );
  }
};

/**
 * The soft room: "the walls are covered with heavy curtains, the floor with a thick pile carpet.
 * Moss covers the ceiling." Velvet drapes with deep folds and gold tie-backs, a bordered carpet,
 * green moss hanging in tufts from every roof.
 */
const softRoom: Dressing = (ctx) => {
  const { b } = ctx;
  for (const side of [-1, 1] as const) {
    for (let k = 1; k <= 2; k++) {
      const wall = sideWall(ctx, k, side);
      const height = ctx.rings[k]!.mouthHeight * 0.8;
      const width = 3.6;
      const curtain = new Group();
      // Velvet in deep folds: each fold a narrow strip, lit and shaded in turn, flaring a little
      // towards the floor, under a pelmet with a gold fringe.
      const folds = 11;
      for (let f = 0; f < folds; f++) {
        const x0 = -width / 2 + (f * width) / folds;
        const x1 = x0 + width / folds;
        const flare = (f - folds / 2) * 0.02;
        const hem = 0.08 + (f % 3) * 0.04;
        const fold: Outline = [
          v(x0 + flare, hem),
          v(x1 + flare, hem + 0.03),
          v(x1, height - 0.3),
          v(x0, height - 0.3),
        ];
        curtain.add(
          place(
            cut(b.stock, f % 2 ? 'velvet' : 'velvetShade', fold, { thickness: FOLIO }),
            0,
            0,
            (f % 2) * 0.025,
          ),
        );
      }
      curtain.add(
        place(
          printed(
            b.stock,
            'velvetShade',
            rect(-width / 2 - 0.1, height - 0.45, width + 0.2, 0.45),
            hatchFace('pelmet', 3, 0.8),
            { thickness: FOLIO },
          ),
          0,
          0,
          0.05,
        ),
      );
      for (let t = 0; t < 24; t++) {
        const x = -width / 2 + (t + 0.5) * (width / 24);
        curtain.add(
          place(
            cut(
              b.stock,
              'gold',
              [v(x - 0.03, height - 0.45), v(x + 0.03, height - 0.45), v(x, height - 0.6)],
              { thickness: FOLIO },
            ),
            0,
            0,
            0.06,
          ),
        );
      }
      b.stand(curtain, {
        at: [wall.x, wall.z],
        yaw: wall.yaw,
        delay: 0.35 + k * 0.05,
        duration: 0.45,
        line: 0,
        crease: width,
      });
    }
  }
  // The carpet: a deep red field with a gold-and-blue border.
  const near = ctx.rings[0]!;
  const far = ctx.rings[ctx.rings.length - 1]!;
  b.flap(
    'rugRed',
    patch(
      [
        v(-ctx.half * 0.8, far.z + 1),
        v(ctx.half * 0.8, far.z + 1),
        v(ctx.half * 0.85, near.z - 0.5),
        v(-ctx.half * 0.85, near.z - 0.5),
      ].map((p) => v(p.x, p.y)),
    ),
    {
      delay: 0.15,
      layer: 2,
      line: 0,
      face: rugFace('soft-room-carpet'),
      core: 0,
    },
  );
  // Moss on the ceiling: green tufts hung from each arch's roof.
  ctx.arches.slice(0, -1).forEach((arch, k) => {
    for (let i = 0; i < 10; i++) {
      const rng = b.rng.split(`moss-${k}-${i}`);
      const tuft = new Group();
      const length = rng.float(0.2, 0.5);
      const width = rng.float(0.25, 0.5);
      // A clump of fine strands: a fringe of many small points hanging from a fuzzy top.
      const strands: ReturnType<typeof v>[] = [v(-width / 2, 0), v(width / 2, 0)];
      const points = 9;
      for (let p = points; p >= 0; p--) {
        const x = -width / 2 + (p / points) * width;
        const drop = p % 2 ? length * rng.float(0.6, 1) : length * rng.float(0.25, 0.45);
        strands.push(v(x, -drop));
      }
      tuft.add(
        printed(
          b.stock,
          i % 3 ? 'leafB' : 'grassDeep',
          handCut(strands, rng, 0.005, 0.05),
          hatchFace(`moss-${k}-${i}`, 8, 0.6),
          { thickness: FOLIO },
        ),
      );
      const x = (arch.span.offset ?? 0) + (i / 9 - 0.5) * arch.span.mouthWidth * 0.75;
      b.hangFrom(arch.ceiling, tuft, { x, delay: 0.5, line: 0, length, name: `moss-${k}-${i}` });
    }
  });
};

/** The shell room: sedimentary rock with shells set in walls and floor, fans and spirals in pale lime. */
const shellRoom: Dressing = (ctx) => {
  const { b } = ctx;
  const shell = (rng: Rng, size: number): Group => {
    const piece = new Group();
    if (rng.chance(0.5)) {
      // A fan shell: ribs from the hinge.
      const fan: Outline = Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI * (0.15 + 0.7 * (i / 10));
        return v(Math.cos(a) * size, Math.sin(a) * size * (1 + 0.06 * Math.cos(i * 3)));
      }).concat([v(0, 0)]);
      piece.add(cut(b.stock, 'pearl', fan, { thickness: FOLIO }));
      for (let r = 1; r < 5; r++) {
        const a = Math.PI * (0.15 + 0.7 * (r / 5));
        piece.add(
          place(
            cut(
              b.stock,
              'dripstone',
              [
                v(0, 0),
                v(Math.cos(a) * size, Math.sin(a) * size),
                v(Math.cos(a) * size + 0.01, Math.sin(a) * size),
                v(0.01, 0),
              ],
              { thickness: FOLIO },
            ),
            0,
            0,
            0.01,
          ),
        );
      }
    } else {
      // A spiral, drawn as a coil of narrowing rings.
      for (let r = 0; r < 4; r++) {
        const radius = size * (1 - r * 0.22);
        piece.add(
          place(
            cut(
              b.stock,
              r % 2 ? 'pearl' : 'dripstone',
              ellipse(r * size * 0.08, 0, radius, radius, 18),
              { thickness: FOLIO },
            ),
            0,
            0,
            r * 0.008,
          ),
        );
      }
    }
    return piece;
  };
  for (const side of [-1, 1] as const) {
    for (let k = 1; k <= 2; k++) {
      const wall = sideWall(ctx, k, side);
      const ring = ctx.rings[k]!;
      for (let i = 0; i < 7; i++) {
        const rng = b.rng.split(`shell-${side}-${k}-${i}`);
        b.stand(shell(rng, rng.float(0.15, 0.32)), {
          at: [wall.x + rng.float(-0.4, 0.4), wall.z - rng.float(0, 2.5)],
          lift: rng.float(0.3, ring.mouthHeight * 0.55),
          yaw: wall.yaw,
          delay: 0.5,
          duration: 0.25,
          line: 0,
        });
      }
    }
  }
  scatter(ctx, 16, 'shell-floor', (rng) => shell(rng, rng.float(0.1, 0.2)));
};

/**
 * The oriental room: "ancient oriental cave drawings cover the walls". Our own drawings, brushed in
 * ochre, rust and soot: cranes in flight over waves, mountains and a sun, a long dragon among
 * clouds, a figure with a lantern.
 */
const orientalRoom: Dressing = (ctx) => {
  const { b } = ctx;
  const panels: ((c: CanvasRenderingContext2D, rng: Rng, w: number, h: number) => void)[] = [
    // Waves under a sun, with cranes.
    (c, rng, w, h) => {
      c.strokeStyle = 'rgba(40,30,25,0.75)';
      c.lineWidth = 6;
      for (let row = 0; row < 3; row++) {
        for (let x = 0; x < w; x += 70) {
          c.beginPath();
          c.arc(x + row * 35, h * 0.8 - row * 22, 30, Math.PI, Math.PI * 2);
          c.stroke();
        }
      }
      c.fillStyle = 'rgba(160,50,30,0.75)';
      c.beginPath();
      c.arc(w * 0.75, h * 0.28, h * 0.12, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(30,22,18,0.8)';
      c.lineWidth = 5;
      for (let i = 0; i < 3; i++) {
        const x = w * (0.2 + i * 0.16);
        const y = h * (0.35 + (i % 2) * 0.08);
        c.beginPath();
        c.moveTo(x - 50, y + 10);
        c.quadraticCurveTo(x - 20, y - 25, x, y);
        c.quadraticCurveTo(x + 20, y - 25, x + 50, y + 10);
        c.stroke();
      }
    },
    // Mountains with mist bands.
    (c, rng, w, h) => {
      c.fillStyle = 'rgba(40,32,28,0.7)';
      for (let i = 0; i < 4; i++) {
        const x = w * (0.15 + i * 0.24);
        const peak = h * rng.float(0.15, 0.4);
        c.beginPath();
        c.moveTo(x - w * 0.2, h * 0.85);
        c.lineTo(x, peak);
        c.lineTo(x + w * 0.2, h * 0.85);
        c.fill();
      }
      c.fillStyle = 'rgba(255,248,235,0.55)';
      for (let i = 0; i < 3; i++) c.fillRect(0, h * (0.5 + i * 0.1), w, 10);
    },
    // A long dragon among clouds.
    (c, rng, w, h) => {
      c.strokeStyle = 'rgba(150,45,28,0.8)';
      c.lineWidth = 16;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(w * 0.08, h * 0.6);
      for (let x = 0; x <= 1; x += 0.05)
        c.lineTo(w * (0.08 + 0.84 * x), h * (0.55 + 0.18 * Math.sin(x * Math.PI * 3)));
      c.stroke();
      c.fillStyle = 'rgba(150,45,28,0.85)';
      c.beginPath();
      c.arc(w * 0.92, h * 0.52, 24, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(40,30,25,0.6)';
      c.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        const x = w * rng.float(0.1, 0.9);
        const y = h * rng.float(0.15, 0.35);
        c.beginPath();
        c.arc(x, y, 18, Math.PI, 0);
        c.arc(x + 30, y, 14, Math.PI, 0);
        c.stroke();
      }
    },
    // A walking figure with a lantern, and footprints.
    (c, rng, w, h) => {
      c.fillStyle = 'rgba(35,28,22,0.8)';
      c.beginPath();
      c.arc(w * 0.4, h * 0.3, 16, 0, Math.PI * 2);
      c.fill();
      c.fillRect(w * 0.4 - 10, h * 0.34, 20, h * 0.3);
      c.fillRect(w * 0.4 + 10, h * 0.38, 40, 8);
      c.fillStyle = 'rgba(200,140,40,0.85)';
      c.beginPath();
      c.arc(w * 0.4 + 56, h * 0.44, 14, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(35,28,22,0.5)';
      for (let i = 0; i < 6; i++)
        c.fillRect(w * (0.08 + i * 0.05), h * (0.78 + (i % 2) * 0.04), 12, 6);
    },
  ];
  let n = 0;
  for (const side of [-1, 1] as const) {
    for (let k = 1; k <= 2; k++) {
      const wall = sideWall(ctx, k, side);
      const height = ctx.rings[k]!.mouthHeight * 0.4;
      const width = height * 1.7;
      const draw = panels[n % panels.length]!;
      // Brushed straight onto the rock: the panel is the wall's own paper with a ragged edge.
      const panel = printed(
        b.stock,
        ctx.rings[k]!.colour,
        rounded(
          lumpy(b.rng.split(`oriental-${n}`), 0, height / 2, width * 0.52, height * 0.55, 14, 0.1),
          3,
        ),
        painting(`oriental-panel-${n}`, width, height, draw),
        {
          thickness: FOLIO,
          core: 0,
        },
      );
      b.stand(place(new Group().add(panel), 0, 0, 0), {
        at: [wall.x, wall.z],
        lift: height * 0.35,
        yaw: wall.yaw,
        delay: 0.5,
        duration: 0.35,
        line: 0,
      });
      n++;
    }
  }
};

/** The barren room: an empty floor deep in dust, and marks in the dust leading away to the far end. */
const barrenRoom: Dressing = (ctx) => {
  const { b } = ctx;
  const near = ctx.rings[0]!;
  const far = ctx.rings[ctx.rings.length - 1]!;
  b.flap(
    'sack',
    patch(
      lumpy(
        b.rng.split('dust'),
        0,
        (near.z + far.z) / 2,
        ctx.half * 1.1,
        (near.z - far.z) * 0.45,
        14,
        0.08,
      ),
    ),
    {
      delay: 0.15,
      layer: 2,
      line: 0,
      face: hatchFace('dust', 3, 0.92),
      core: 0,
    },
  );
  // Paw marks: pairs of pads and claws, in a winding line to the far wall.
  const rng = b.rng.split('marks');
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const z = near.z - 1 - t * (near.z - far.z - 2);
    const x = Math.sin(t * 4) * ctx.half * 0.25 + (i % 2 ? 0.35 : -0.35);
    const print = new Group();
    print.add(
      cut(b.stock, 'earthDeep', ellipse(0, 0, 0.16, 0.12, 10), {
        thickness: FOLIO,
        shadows: false,
      }),
    );
    for (let toe = -1; toe <= 1; toe++)
      print.add(
        place(
          cut(b.stock, 'earthDeep', ellipse(toe * 0.1, 0.17, 0.045, 0.04, 8), {
            thickness: FOLIO,
            shadows: false,
          }),
          0,
          0,
          0,
        ),
      );
    print.rotation.x = -Math.PI / 2;
    print.rotation.z = rng.float(-0.3, 0.3);
    b.stand(print, { at: [x, z], lift: 0.02, delay: 0.3, duration: 0.2, line: 1 });
  }
};

/** The chamber of boulders: crowded with great rocks, its walls warm, a red glow in the crawl to the west. */
const chamberOfBoulders: Dressing = (ctx) => {
  const { b } = ctx;
  for (let i = 0; i < 9; i++) {
    const rng = b.rng.split(`boulder-${i}`);
    const k = 1 + (i % 2);
    const ring = ctx.rings[k]!;
    const piece = rock(
      b,
      i % 3 ? 'caveRock' : 'umber',
      'dripstone',
      rng.float(1.6, 3.2),
      rng.float(1.2, 2.6),
      `chamber-boulder-${i}`,
    );
    b.stand(piece, {
      at: [rng.float(-1, 1) * ring.mouthWidth * 0.42, ring.z + rng.float(-2.5, 1.5)],
      yaw: rng.float(-0.6, 0.6),
      delay: 0.3 + i * 0.03,
      duration: 0.4,
      line: 0,
      crease: 2,
    });
  }
  // The crawl west, lit from beyond by the volcano.
  const wall = sideWall(ctx, 1, -1);
  const crawl = tunnelInSheet(b, 1.4, 0.7, ctx.rings[1]!.colour, b.rng.split('chamber-crawl'));
  crawl.add(
    place(
      cut(b.stock, 'spice', ellipse(0, 0.25, 0.5, 0.22, 14), {
        shadows: false,
        glow: { colour: 'saffron', light: 0.7, dark: 1.3 },
      }),
      0,
      0,
      -0.85,
    ),
  );
  b.stand(crawl, { at: [wall.x, wall.z], yaw: wall.yaw, delay: 0.35, duration: 0.35, line: 0 });
  return { fill: { scale: 1.2, colour: { light: 0xf2c49a, dark: 0x8a4c2c } } };
};

/**
 * A strip of falling water from the lip (top) to the floor (0), its edges wavering and
 * spreading as it falls.
 */
function fallingRibbon(rng: Rng, x0: number, x1: number, top: number, spread: number): Outline {
  const left: Vector2[] = [];
  const right: Vector2[] = [];
  const steps = 14;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const grow = spread * t * t;
    left.push(v(x0 - grow + rng.float(-0.05, 0.05), top * (1 - t)));
    right.push(v(x1 + grow + rng.float(-0.05, 0.05), top * (1 - t)));
  }
  return [...left, ...right.reverse()];
}

/** One arm of a whirlpool: a band winding in from the rim to the hole. */
function whirlArm(start: number, rim: number, hole: number): Outline {
  const outer: Vector2[] = [];
  const inner: Vector2[] = [];
  const steps = 16;
  for (let k = 0; k <= steps; k++) {
    const r = rim - ((rim - hole) * k) / steps;
    const turn = start + (rim - r) * 2.4;
    const width = 0.4 * (r / rim);
    outer.push(v(Math.cos(turn) * r, Math.sin(turn) * r));
    inner.push(v(Math.cos(turn + width) * r, Math.sin(turn + width) * r));
  }
  return [...outer, ...inner.reverse()];
}

/**
 * The waterfall cavern: "a rushing stream, which cascades over a sparkling waterfall into a
 * roaring whirlpool which disappears through a hole in the floor". The stream pours over a broken
 * rock lip high on the back wall, left of centre: a curtain of wavering strips spreading as it
 * falls, white foam streaks and sparks running down it, a crown of splash and rising spray at its
 * foot, and there the whirlpool, winding in to a dark hole. The middle of the floor stays clear
 * for whatever lies here.
 */
const waterfallCavern: Dressing = (ctx) => {
  const { b } = ctx;
  const back = ctx.rings[ctx.rings.length - 1]!;
  const height = back.mouthHeight * 0.92;
  const width = 3.4;
  const spread = 1.1;
  const x = -Math.min(1.8, ctx.half * 0.3);
  const z = back.z + 0.6;
  const fall = new Group();
  // The lip it pours over; the water's strips run up over its front edge.
  fall.add(
    place(
      printed(
        b.stock,
        'caveRockDeep',
        rounded(lumpy(b.rng.split('fall-lip'), 0, height + 0.25, width / 2 + 1.4, 0.7, 16, 0.3), 3),
        rockFace('fall-lip', false),
        { thickness: 0.2 },
      ),
      0,
      0,
      0.05,
    ),
  );
  // The curtain: overlapping strips, darker behind, lighter in front.
  const strips = 7;
  for (let i = 0; i < strips; i++) {
    const rng = b.rng.split(`fall-strip-${i}`);
    const x0 = -width / 2 + (i * width) / strips - 0.08;
    const x1 = x0 + width / strips + 0.16;
    const side = (i - (strips - 1) / 2) / strips;
    fall.add(
      place(
        printed(
          b.stock,
          i % 2 ? 'streamLight' : 'stream',
          fallingRibbon(rng, x0, x1, height + 0.35, spread * side * 2),
          // Falling water slides down its strip; alternate strips fall at different speeds.
          flowing(repeating(waterFace(`fall-${i}`)), { v: 0.32 + (i % 3) * 0.07 }),
          { thickness: FOLIO, shadows: false },
        ),
        0,
        0,
        0.12 + (i % 2) * 0.04,
      ),
    );
  }
  // Foam streaks: broken white lines running the height of the fall.
  for (let i = 0; i < 8; i++) {
    const rng = b.rng.split(`fall-foam-${i}`);
    const lane = -width / 2 + 0.2 + (i * (width - 0.4)) / 7;
    let y = height - rng.float(0, 0.6);
    while (y > 0.4) {
      const length = Math.min(y, rng.float(0.6, 1.8));
      const t = 1 - y / height;
      const at = lane * (1 + ((spread * 2) / width) * t * t);
      const thin = rng.float(0.025, 0.05);
      // A streak tapering at both ends, like foam drawn out by the fall.
      const streak = rounded(
        [v(at, 0), v(at + thin, length * 0.6), v(at, length), v(at - thin, length * 0.4)],
        2,
      );
      fall.add(
        place(
          cut(b.stock, 'cloud', streak, {
            thickness: FOLIO,
            shadows: false,
          }),
          0,
          y - length,
          0.22,
        ),
      );
      y -= length + rng.float(0.2, 0.7);
    }
  }
  // Sparks of light running down the falling water.
  const sparks: { piece: Group; phase: number; speed: number }[] = [];
  for (let i = 0; i < 18; i++) {
    const rng = b.rng.split(`fall-spark-${i}`);
    const spark = new Group();
    spark.add(
      cut(b.stock, 'glint', [v(-0.025, 0), v(0.025, 0), v(0.012, 0.55), v(-0.012, 0.55)], {
        thickness: FOLIO,
        shadows: false,
        glow: { colour: 'glint', light: 0.8, dark: 1.2 },
      }),
    );
    spark.position.set(rng.float(-width / 2 + 0.1, width / 2 - 0.1), rng.float(0, height), 0.26);
    fall.add(spark);
    sparks.push({ piece: spark, phase: rng.float(0, height), speed: rng.float(2.5, 4) });
  }
  // The splash where it lands: a heap of foam bubbles, biggest in the middle, with droplets
  // thrown up out of it.
  const splash = b.rng.split('fall-splash');
  const reach = width / 2 + spread * 0.8;
  for (let k = 0; k < 14; k++) {
    const across = -reach + (k * 2 * reach) / 13 + splash.float(-0.15, 0.15);
    const middle = 1 - Math.abs(across) / reach;
    const radius = 0.28 + middle * 0.4 + splash.float(-0.06, 0.08);
    const lift = radius * 0.6 + middle * splash.float(0.2, 0.9);
    fall.add(
      place(
        cut(
          b.stock,
          k % 3 === 0 ? 'cloudShade' : 'glint',
          ellipse(across, lift, radius, radius * 0.85, 16),
          {
            thickness: FOLIO,
            shadows: false,
          },
        ),
        0,
        0,
        0.5 + (k % 3) * 0.02,
      ),
    );
  }
  for (let k = 0; k < 10; k++) {
    fall.add(
      place(
        cut(
          b.stock,
          'glint',
          ellipse(splash.float(-reach, reach), splash.float(1.2, 2.4), 0.06, 0.08, 8),
          {
            thickness: FOLIO,
            shadows: false,
          },
        ),
        0,
        0,
        0.58,
      ),
    );
  }
  b.stand(fall, { at: [x, z], delay: 0.4, duration: 0.6, line: 0, crease: width });
  const spray = risingMist(
    b,
    { x0: x - width / 2, x1: x + width / 2, z0: z + 0.7, z1: z + 1.3, base: 0 },
    3,
    [2, 3],
    { delay: 0.6, line: 0 },
    'fall-spray',
    0.2,
    [2.2, 3.4],
  );
  // The whirlpool at its foot, winding in to the hole.
  const rim = 1.9;
  const pool = new Group();
  const turns = new Group();
  pool.add(
    printed(b.stock, 'stream', ellipse(0, 0, rim, rim, 32), repeating(waterFace('whirlpool')), {
      thickness: FOLIO,
      shadows: false,
    }),
  );
  for (let arm = 0; arm < 4; arm++) {
    turns.add(
      place(
        cut(
          b.stock,
          arm % 2 ? 'streamLight' : 'cloud',
          whirlArm((arm * Math.PI) / 2, rim * 0.95, 0.5),
          {
            thickness: FOLIO,
            shadows: false,
          },
        ),
        0,
        0,
        0.01 + arm * 0.003,
      ),
    );
  }
  pool.add(turns);
  pool.add(
    place(
      cut(b.stock, 'stream', ellipse(0, 0, 0.62, 0.62, 20), { thickness: FOLIO, shadows: false }),
      0,
      0,
      0.025,
    ),
  );
  pool.add(
    place(
      cut(b.stock, 'abyss', ellipse(0, 0, 0.48, 0.48, 20), { thickness: FOLIO, shadows: false }),
      0,
      0,
      0.03,
    ),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.03;
  b.stand(new Group().add(pool), { at: [x, z + rim + 0.4], delay: 0.3, duration: 0.3, line: 0 });
  return {
    animate(now, reducedMotion) {
      if (reducedMotion) return;
      for (const spark of sparks)
        spark.piece.position.y = height - ((now * spark.speed + spark.phase) % height);
      turns.rotation.z = -now * 0.8;
      spray(now);
    },
  };
};

/**
 * Mirror canyon: walls rising out of sight, white mist seeping over the floor from the north, small
 * windows high in either wall, and between the walls an enormous two-sided mirror hanging from an
 * unseen point far above, turned a little towards the reader so its face shows.
 */
const mirrorCanyon: Dressing = (ctx) => {
  const { b } = ctx;
  const mid = ctx.rings[1]!;
  const far = ctx.rings[2] ?? mid;
  const height = Math.min(mid.mouthHeight * 0.6, 9);
  const width = height * 0.45;
  const mirror = new Group();
  // The iron frame, with a crest at the top where the chains take hold.
  mirror.add(
    cut(b.stock, 'rod', rect(-width / 2 - 0.15, 0, width + 0.3, height + 0.3), { thickness: 0.12 }),
  );
  mirror.add(
    place(
      cut(
        b.stock,
        'rod',
        rounded(
          [
            v(-width / 2 - 0.15, height + 0.2),
            v(width / 2 + 0.15, height + 0.2),
            v(width / 4, height + 0.75),
            v(0, height + 0.95),
            v(-width / 4, height + 0.75),
          ],
          3,
        ),
        { thickness: 0.12, holes: [ellipse(0, height + 0.55, 0.14, 0.14, 12)] },
      ),
      0,
      0,
      0.01,
    ),
  );
  // The glass: silver holding the canyon in it. The walls close in from either side towards a far
  // gap, banded like the real ones; mist lies along the bottom.
  const glass = printedFace('mirror-glass', 256, 512, (c, rng, w, h) => {
    const gapTop = h * 0.3;
    for (const side of [-1, 1]) {
      const edge = side < 0 ? 0 : w;
      const inner = w / 2 + side * w * 0.08;
      c.fillStyle = 'rgba(58,52,58,0.62)';
      c.beginPath();
      c.moveTo(edge, 0);
      c.lineTo(edge, h);
      c.lineTo(w / 2 + side * w * 0.32, h);
      c.lineTo(inner, gapTop);
      c.lineTo(inner + side * w * 0.04, 0);
      c.closePath();
      c.fill();
      for (let band = 0; band < 14; band++) {
        const y = rng.float(0, h);
        c.strokeStyle = `rgba(30,28,36,${rng.float(0.15, 0.35)})`;
        c.lineWidth = rng.float(1.5, 4);
        c.beginPath();
        c.moveTo(edge, y);
        c.lineTo(edge - side * w * rng.float(0.2, 0.4), y + rng.float(-10, 10));
        c.stroke();
      }
    }
    const sky = c.createLinearGradient(0, 0, 0, gapTop);
    sky.addColorStop(0, 'rgba(40,46,64,0.55)');
    sky.addColorStop(1, 'rgba(40,46,64,0)');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, gapTop);
  });
  mirror.add(
    place(
      printed(b.stock, 'platinumLit', rect(-width / 2, 0.15, width, height), glass, {
        thickness: FOLIO,
        glow: { colour: 'platinumSheen', light: 0.1, dark: 0.16 },
      }),
      0,
      0,
      0.07,
    ),
  );
  const reflectedMist: Vector2[] = [v(width / 2, 0.15), v(-width / 2, 0.15)];
  for (let k = 0; k <= 24; k++) {
    const u = k / 24;
    const roll = 0.02 * Math.sin(u * Math.PI * 3) + 0.012 * Math.sin(u * Math.PI * 7 + 1);
    reflectedMist.push(v(-width / 2 + u * width, height * (0.13 + roll)));
  }
  mirror.add(
    place(
      cut(b.stock, 'cloudShade', reflectedMist, { thickness: FOLIO, shadows: false }),
      0,
      0,
      0.075,
    ),
  );
  for (const [x0, x1] of [
    [-width * 0.3, -width * 0.285],
    [width * 0.12, width * 0.13],
  ]) {
    mirror.add(
      place(
        cut(
          b.stock,
          'glint',
          [v(x0!, 0.4), v(x1!, 0.4), v(x1! + width * 0.15, height), v(x0! + width * 0.15, height)],
          { thickness: FOLIO, shadows: false, glow: { colour: 'glint', light: 0.25, dark: 0.4 } },
        ),
        0,
        0,
        0.08,
      ),
    );
  }
  // Bolts round the iron frame.
  for (let k = 0; k <= 8; k++) {
    for (const x of [-width / 2 - 0.08, width / 2 + 0.08]) {
      mirror.add(
        place(
          cut(b.stock, 'steelLight', ellipse(x, 0.2 + (k * height) / 8, 0.04, 0.04, 8), {
            thickness: FOLIO,
          }),
          0,
          0,
          0.09,
        ),
      );
    }
  }
  // One chain from the crest up into the dark, its links turned alternately face-on and edge-on.
  for (let link = 0; link < 20; link++) {
    const y = height + 1.15 + link * 0.4;
    const edgeOn = link % 2 === 1;
    mirror.add(
      place(
        cut(b.stock, 'rod', ellipse(0, y, edgeOn ? 0.045 : 0.1, 0.22, 10), {
          thickness: FOLIO,
          holes: edgeOn ? [] : [ellipse(0, y, 0.05, 0.13, 8)],
        }),
        0,
        0,
        edgeOn ? 0.02 : 0,
      ),
    );
  }
  b.stand(mirror, {
    at: [0.6, (mid.z + far.z) / 2],
    lift: 1.4,
    yaw: -0.55,
    delay: 0.45,
    duration: 0.6,
    line: 0,
  });
  // The windows, some fifty feet up either wall.
  for (const side of [-1, 1] as const) {
    const wall = sideWall(ctx, 1, side);
    const window = new Group();
    const arch = rounded([v(-0.5, 0), v(0.5, 0), v(0.5, 0.9), v(0, 1.3), v(-0.5, 0.9)], 4);
    window.add(
      cut(
        b.stock,
        mid.colour,
        rounded([v(-0.9, -0.3), v(0.9, -0.3), v(0.9, 1.2), v(0, 1.7), v(-0.9, 1.2)], 4),
        { thickness: 0.06, holes: [arch] },
      ),
    );
    window.add(
      place(
        cut(b.stock, 'windowPane', arch, {
          shadows: false,
          glow: { colour: 'windowPane', light: 0.35, dark: 0.6 },
        }),
        0,
        0,
        -0.2,
      ),
    );
    b.stand(window, {
      at: [wall.x, wall.z],
      lift: mid.mouthHeight * 0.55,
      yaw: wall.yaw,
      delay: 0.5,
      duration: 0.3,
      line: 1,
    });
  }
  // White mist seeping over the floor from the far end.
  const mist = risingMist(
    b,
    { x0: -ctx.half, x1: ctx.half, z0: far.z - 2, z1: mid.z + 2, base: 0 },
    6,
    [0.8, 1.6],
    { delay: 0.55, line: 0 },
    'canyon-floor-mist',
    0.4,
    [5, 9],
  );
  return { animate: (now, reducedMotion) => !reducedMotion && mist(now) };
};

// --- The Repository -------------------------------------------------------------------------------

/** The words a room's own text puts in quotation marks, such as what its signs say. */
function quotesIn(location: number): string[] {
  return [
    ...roomSentences(location)
      .join(' ')
      .matchAll(/"([^"]+)"/g),
  ].map((quote) => quote[1]!);
}

/**
 * The near band of the floor, in front of the first ring: in a hall this big the floor places lie
 * far off, so the Repository's crowds stand nearer, flanking them.
 */
function nearFloor(ctx: DressingContext, x: number, forward: number): [number, number] {
  return [x * ctx.half, ctx.rings[0]!.z + forward];
}

/** Props stood in a loose heap or row round a point, each a little turned. */
function crowd(
  ctx: DressingContext,
  name: string,
  at: [number, number],
  count: number,
  build: (rng: Rng, i: number) => Group,
  spread: { x: number; z: number },
  scale = 1.6,
): void {
  const rng = ctx.b.rng.split(name);
  for (let i = 0; i < count; i++) {
    const piece = new Group().add(build(rng, i));
    piece.scale.setScalar(scale * rng.float(0.9, 1.1));
    ctx.b.stand(piece, {
      at: [at[0] + rng.float(-spread.x, spread.x), at[1] + rng.float(-spread.z, spread.z)],
      yaw: rng.float(-0.5, 0.5),
      delay: 0.4 + i * 0.015,
      duration: 0.25,
      line: 1,
    });
  }
}

/** A sign on a post, its words those the room's text quotes. */
function postedSign(ctx: DressingContext, name: string, words: string, at: [number, number]): void {
  const { b } = ctx;
  const sign = new Group();
  sign.add(cut(b.stock, 'plank', rect(-0.06, 0, 0.12, 2.2), { thickness: 0.06 }));
  const lines = words.length > 22 ? words.split(/(?<=\.)\s+/) : [words];
  sign.add(
    place(
      printed(
        b.stock,
        'signBoard',
        handCut(rect(-1.1, 1.3, 2.2, 0.9), b.rng.split(name), 0.01, 0.1),
        signFace(name, lines, '"Fraunces Variable", Georgia, serif'),
        { thickness: 0.05 },
      ),
      0,
      0,
      0.06,
    ),
  );
  sign.scale.setScalar(1.4);
  b.stand(sign, { at, yaw: -0.25, delay: 0.5, duration: 0.3, line: 1 });
}

/** The Repository's mirror glass: the hall held dimly in it, warm torchlight smeared across it. */
const REPOSITORY_GLASS = printedFace('repository-glass', 512, 256, (c, rng, w, h) => {
  const depth = c.createLinearGradient(0, 0, 0, h);
  depth.addColorStop(0, 'rgba(40,36,44,0.55)');
  depth.addColorStop(0.45, 'rgba(255,214,150,0.25)');
  depth.addColorStop(1, 'rgba(60,50,40,0.5)');
  c.fillStyle = depth;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {
    // Reflected arches: the hall's rings, faint and receding.
    c.strokeStyle = `rgba(40,32,28,${rng.float(0.15, 0.3)})`;
    c.lineWidth = rng.float(3, 6);
    c.beginPath();
    c.ellipse(rng.float(0, w), h, rng.float(40, 90), h * rng.float(0.6, 0.9), 0, Math.PI, 0);
    c.stroke();
  }
});

/**
 * The immense mirror hanging against the left wall and running away to the far end of the hall:
 * panels of silver glass in an iron frame, one to each ring, catching the torchlight in streaks.
 */
function wallMirror(ctx: DressingContext): void {
  const { b } = ctx;
  for (let i = 1; i < ctx.rings.length; i++) {
    const ring = ctx.rings[i]!;
    const wall = sideWall(ctx, i, -1);
    const height = ring.mouthHeight * 0.55;
    const width = Math.abs(ctx.rings[i - 1]!.z - ring.z) * 1.05;
    const panel = new Group();
    panel.add(
      cut(b.stock, 'rod', rect(-width / 2 - 0.2, 0, width + 0.4, height + 0.4), { thickness: 0.1 }),
    );
    panel.add(
      place(
        printed(b.stock, 'platinumLit', rect(-width / 2, 0.2, width, height), REPOSITORY_GLASS, {
          thickness: FOLIO,
          glow: { colour: 'platinumSheen', light: 0.12, dark: 0.18 },
        }),
        0,
        0,
        0.06,
      ),
    );
    for (const at of [-0.3, 0.15]) {
      panel.add(
        place(
          cut(
            b.stock,
            'glint',
            [
              v(at * width, 0.3),
              v(at * width + 0.15, 0.3),
              v(at * width + width * 0.12, height),
              v(at * width + width * 0.12 - 0.15, height),
            ],
            { thickness: FOLIO, shadows: false },
          ),
          0,
          0,
          0.07,
        ),
      );
    }
    b.stand(panel, {
      at: [wall.x, wall.z],
      lift: ring.mouthHeight * 0.1,
      yaw: wall.yaw,
      delay: 0.45,
      duration: 0.4,
      line: 1,
    });
  }
}

/** One tongue of a torch's flame, leaning a little as it licks up. */
function flameTongue(
  b: RoomBuilder,
  x: number,
  tall: number,
  colour: PaperColour,
  glow: PaperColour,
  lean: number,
): Mesh {
  const outline = rounded(
    [
      v(x - 0.22, 0),
      v(x + 0.22, 0),
      v(x + 0.16, tall * 0.5),
      v(x + lean, tall),
      v(x - 0.12, tall * 0.55),
    ],
    3,
  );
  return cut(b.stock, colour, outline, {
    thickness: FOLIO,
    shadows: false,
    glow: { colour: glow, light: 1, dark: 1.4 },
  });
}

/** A massive torch: an iron arm from the wall, a cresset of bars, coals and a fire of several tongues. */
function buildTorch(b: RoomBuilder): { torch: Group; flame: Group } {
  const torch = new Group();
  torch.add(
    cut(b.stock, 'rod', [v(-0.08, 0), v(0.08, 0), v(0.14, 1.5), v(-0.14, 1.5)], {
      thickness: 0.06,
    }),
  );
  torch.add(
    place(
      cut(b.stock, 'saffron', rect(-0.32, 1.45, 0.64, 0.24), {
        thickness: FOLIO,
        shadows: false,
        glow: { colour: 'saffron', light: 1, dark: 1.4 },
      }),
      0,
      0,
      0.02,
    ),
  );
  torch.add(
    place(
      cut(b.stock, 'rod', [v(-0.45, 1.75), v(0.45, 1.75), v(0.3, 1.4), v(-0.3, 1.4)], {
        thickness: 0.06,
        holes: [-0.22, 0, 0.22].map((x) => rect(x - 0.06, 1.48, 0.12, 0.2)),
      }),
      0,
      0,
      0.04,
    ),
  );
  const flame = new Group();
  flame.add(
    place(flameTongue(b, -0.2, 1.1, 'spice', 'saffron', -0.1), 0, 0, 0),
    place(flameTongue(b, 0.18, 1.3, 'spice', 'saffron', 0.12), 0, 0, 0.005),
    place(flameTongue(b, 0, 1.7, 'spice', 'saffron', 0.05), 0, 0, 0.01),
    place(flameTongue(b, 0, 0.95, 'saffron', 'gold', 0.02), 0, 0, 0.015),
  );
  flame.position.y = 1.7;
  torch.add(flame);
  torch.scale.setScalar(2.2);
  return { torch, flame };
}

/** Massive torches high on both walls, flames swaying: the hall's smoky yellow light. */
function torches(ctx: DressingContext): (now: number) => void {
  const { b } = ctx;
  const flames: { piece: Group; phase: number }[] = [];
  for (const i of [1, 2]) {
    for (const side of [-1, 1] as const) {
      const ring = ctx.rings[Math.min(i, ctx.rings.length - 1)]!;
      const wall = sideWall(ctx, i, side);
      const { torch, flame } = buildTorch(b);
      b.stand(torch, {
        // Bracketed out from the wall, so the fire stands clear of the rock.
        at: [wall.x - side * 1.8, wall.z + 0.6],
        lift: ring.mouthHeight * 0.38,
        // Turned mostly towards the reader, so the fire shows broad rather than edge-on.
        yaw: wall.yaw * 0.25,
        delay: 0.5,
        duration: 0.3,
        line: 1,
      });
      flames.push({ piece: flame, phase: i * 1.7 + side });
    }
  }
  return (now) => {
    for (const flame of flames) {
      flame.piece.scale.set(
        1 + Math.sin(now * 5 + flame.phase) * 0.06,
        1 + Math.sin(now * 3.3 + flame.phase) * 0.12,
        1,
      );
    }
  };
}

/** A bundle of black rods with rusty stars, leaning together, tied round the middle. */
function rodBundle(ctx: DressingContext, name: string, at: [number, number]): void {
  const { b } = ctx;
  const bundle = new Group();
  const rng = b.rng.split(name);
  for (let i = 0; i < 9; i++) {
    const rod = buildRod(b.stock, rng.split(`rod-${i}`));
    rod.rotation.z = -Math.PI / 2 + rng.float(-0.18, 0.18);
    rod.position.set(rng.float(-0.25, 0.25), 0, rng.float(-0.06, 0.06));
    bundle.add(rod);
  }
  bundle.add(
    place(cut(b.stock, 'wicker', rect(-0.35, 0.7, 0.7, 0.1), { thickness: FOLIO }), 0, 0, 0.1),
  );
  bundle.scale.setScalar(1.8);
  b.stand(bundle, { at, yaw: 0.3, delay: 0.45, duration: 0.3, line: 1 });
}

/** Where the i-th sleeper lies: a long row running away to the right and back, each one clear. */
function sleeperSpot(at: [number, number], i: number): [number, number] {
  return [at[0] + i * 1.1, at[1] - i * 1.7];
}

/** A letter Z as a cutout: the snore drifting up from a sleeping dwarf. */
function zigzag(size: number): Outline {
  const t = size * 0.32;
  return [
    v(-size, size),
    v(size, size),
    v(size, size - t),
    v(-size + t * 1.6, -size + t),
    v(size, -size + t),
    v(size, -size),
    v(-size, -size),
    v(-size, -size + t),
    v(size - t * 1.6, size - t),
    v(-size, size - t),
  ];
}

/** The dwarves sleeping on the floor, two rows of them on their sides, snores drifting up. */
function sleepingDwarves(ctx: DressingContext, at: [number, number]): (now: number) => void {
  const { b } = ctx;
  const snores: { piece: Group; phase: number; base: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const rng = b.rng.split(`sleeper-${i}`);
    const dwarf = buildDwarf(b.stock, rng).root;
    // Lying on one side, head towards the reader's left, feet to the right.
    dwarf.rotation.z = Math.PI / 2 - rng.float(0, 0.12);
    dwarf.position.y = 0.45;
    const sleeper = new Group().add(dwarf);
    sleeper.scale.setScalar(1.3);
    const [x, z] = sleeperSpot(at, i);
    b.stand(sleeper, {
      at: [x, z],
      yaw: -0.3 + rng.float(-0.2, 0.2),
      delay: 0.5 + i * 0.03,
      duration: 0.3,
      line: 1,
    });
    if (i % 2 === 0) {
      const snore = new Group();
      [0.16, 0.22, 0.3].forEach((size, k) => {
        snore.add(
          place(
            cut(b.stock, 'cloud', zigzag(size), { thickness: FOLIO, shadows: false }),
            k * 0.35,
            k * 0.5,
            0,
          ),
        );
      });
      snore.position.set(x - 0.6, 1.4, z);
      b.group.add(snore);
      snores.push({ piece: snore, phase: i, base: 1.4 });
    }
  }
  return (now) => {
    for (const snore of snores) {
      const t = (now * 0.4 + snore.phase * 0.3) % 1;
      snore.piece.position.y = snore.base + t * 1.4;
      snore.piece.scale.setScalar(0.6 + t * 0.6);
    }
  };
}

/**
 * The Repository, northeast end: "an immense room, even larger than the giant room", lit by massive
 * torches far overhead. Around the reader: a pile of empty bottles, a nursery of young beanstalks,
 * a bed of oysters, a bundle of black rods, a collection of brass lanterns; off to one side a great
 * many dwarves asleep on the floor under a sign; the immense mirror along the left wall.
 */
const repositoryNorthEast: Dressing = (ctx) => {
  const { b } = ctx;
  crowd(
    ctx,
    'bottle-pile',
    nearFloor(ctx, -0.42, 5),
    12,
    (rng) => {
      const bottle = buildBottle(b.stock, rng, 'empty');
      if (rng.next() < 0.5) bottle.rotation.z = (Math.PI / 2) * (rng.next() < 0.5 ? -1 : 1);
      return bottle;
    },
    { x: 1.1, z: 0.8 },
  );
  crowd(
    ctx,
    'beanstalk-nursery',
    nearFloor(ctx, 0.36, 4.5),
    6,
    (rng) => buildPlant(b.stock, rng, 0),
    { x: 1.8, z: 0.5 },
  );
  crowd(
    ctx,
    'oyster-bed',
    nearFloor(ctx, -0.12, 7.5),
    9,
    (rng) => {
      const oyster = buildBivalve(b.stock, rng, 'oyster');
      oyster.rotation.x = -0.5;
      return oyster;
    },
    { x: 1.4, z: 0.6 },
    1.3,
  );
  crowd(ctx, 'lantern-collection', nearFloor(ctx, 0.62, 1.5), 7, (rng) => buildLamp(b.stock, rng), {
    x: 1.6,
    z: 0.6,
  });
  rodBundle(ctx, 'rod-bundle', nearFloor(ctx, -0.65, 1));
  const snoring = sleepingDwarves(ctx, nearFloor(ctx, 0.5, 0));
  postedSign(
    ctx,
    'dwarf-sign',
    quotesIn(115).find((quote) => quote.includes('dwarves')) ?? '',
    nearFloor(ctx, 0.3, 1.5),
  );
  wallMirror(ctx);
  const flicker = torches(ctx);
  return {
    fill: { scale: 1.5, colour: { light: 0xe8c98a, dark: 0x9a7a40 } },
    animate(now, reducedMotion) {
      if (reducedMotion) return;
      flicker(now);
      snoring(now);
    },
  };
};

/** The snake pit: a dark hole ringed with rock, fierce green snakes rearing out of it. */
function snakePit(ctx: DressingContext, at: [number, number]): Snake[] {
  const { b } = ctx;
  b.flap('abyss', patch(lumpy(b.rng.split('snake-pit'), at[0], at[1], 3.2, 2, 14, 0.15)), {
    delay: 0.2,
    layer: 1,
    line: 1,
    core: 0,
  });
  const snakes: Snake[] = [];
  for (let i = 0; i < 3; i++) {
    const snake = buildSnake(b.stock, b.rng.split(`pit-snake-${i}`), {
      delay: 0.6 + i * 0.05,
      duration: 0.6,
      line: 1,
    });
    snake.root.position.set(at[0] - 1.4 + i * 1.4, 0, at[1] + (i % 2) * 0.6);
    snake.root.rotation.y = -0.6 + i * 0.6;
    snake.root.scale.setScalar(0.32);
    b.group.add(snake.root);
    b.popup.add(snake);
    snakes.push(snake);
  }
  return snakes;
}

/**
 * The Repository, southwest end: a pit full of fierce green snakes to one side, a row of wicker
 * cages each holding a sulking bird on the other, a bundle of black rods in the corner, velvet
 * pillows scattered over the floor, the vast mirror running off along the wall, and at the
 * reader's feet the steel grate (the recipe's) beside its sign.
 */
const repositorySouthWest: Dressing = (ctx) => {
  const { b } = ctx;
  const snakes = snakePit(ctx, nearFloor(ctx, -0.45, 4));
  crowd(
    ctx,
    'cage-row',
    nearFloor(ctx, 0.45, 4),
    6,
    (rng) => {
      const cage = buildCage(b.stock, rng);
      const bird = buildBird(b.stock, rng.split('bird')).root;
      // Sulking: hunched low on the cage floor, turned away.
      bird.scale.setScalar(0.7);
      bird.rotation.y = Math.PI * 0.8;
      bird.position.y = 0.06;
      cage.add(bird);
      return cage;
    },
    { x: 2.2, z: 0.3 },
  );
  rodBundle(ctx, 'rod-bundle-sw', nearFloor(ctx, 0.75, -1));
  crowd(
    ctx,
    'velvet-pillows',
    nearFloor(ctx, 0, 6.5),
    10,
    (rng) => {
      const pillow = buildPillow(b.stock, rng);
      pillow.rotation.x = -0.55;
      return pillow;
    },
    { x: ctx.half * 0.45, z: 1.6 },
    1.4,
  );
  // Beside the grate (the recipe's), at the reader's feet.
  postedSign(ctx, 'vault-sign', quotesIn(116)[0] ?? '', [1.6, ctx.rings[0]!.z + 4.6]);
  wallMirror(ctx);
  const flicker = torches(ctx);
  return {
    fill: { scale: 1.5, colour: { light: 0xe8c98a, dark: 0x9a7a40 } },
    animate(now, reducedMotion) {
      for (const snake of snakes) snake.animate(now, reducedMotion);
      if (!reducedMotion) flicker(now);
    },
  };
};

/**
 * Features a signature's dressing draws itself, so the assembler leaves the recipe's generic
 * version out (the Giant Room paints its own words; the waterfall cavern has its own fall,
 * whirlpool and hole; mirror canyon its own mirror, windows and mist).
 */
export const DRAWS_ITS_OWN: Readonly<Record<string, ReadonlySet<Feature['kind']>>> = {
  'giant-room': new Set(['writing']),
  'waterfall-cavern': new Set(['waterfall', 'pool', 'hole']),
  'mirror-canyon': new Set(['mist', 'mirror', 'window']),
  'repository-ne': new Set(['shelf', 'sign', 'mirror']),
  'repository-sw': new Set(['pit', 'shelf', 'pillows', 'mirror', 'sign']),
};

export const DRESSINGS: Readonly<Record<string, Dressing>> = {
  'debris-room': debrisRoom,
  y2,
  'plover-room': ploverRoom,
  'giant-room': giantRoom,
  'swiss-cheese': swissCheese,
  'witts-end': wittsEnd,
  'soft-room': softRoom,
  'shell-room': shellRoom,
  'oriental-room': orientalRoom,
  'barren-room': barrenRoom,
  'chamber-of-boulders': chamberOfBoulders,
  'waterfall-cavern': waterfallCavern,
  'mirror-canyon': mirrorCanyon,
  'repository-ne': repositoryNorthEast,
  'repository-sw': repositorySouthWest,
};
