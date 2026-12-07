import { createRng, type Rng } from '@usr-games/kit';
import type { Look } from './look';
import {
  type Ctx,
  ellipse,
  fillVertical,
  groundShadow,
  mix,
  polygon,
  roundedRect,
  withAlpha,
} from './paint';

/**
 * The farmyard, on the 1920 × 1080 sheet: sky, rolling fields with hedgerows and trees, a red
 * barn with planked walls, a gambrel roof, an open hayloft and a weather vane on its cupola, a
 * weathered post-and-rail fence, the dirt path to the barn doors, a mud puddle, hay bales and
 * wildflowers. The still parts are painted once (`paintFarm`); clouds, stars, fireflies, the
 * vane and the lantern flames move every frame (`drawFarmLife`).
 */

export const FARM = {
  horizon: 560,
  barn: {
    left: 1250,
    right: 1650,
    ground: 712,
    eave: 500,
    knee: 405,
    ridge: 316,
    backX: 1112,
    backGround: 676,
    backEave: 482,
  },
  fence: { from: -30, to: 1112, top: 628, rail: 52, step: 152 },
  puddle: { x: 330, y: 935, rx: 200, ry: 50 },
  bales: [
    { x: 560, y: 752, w: 170, h: 92 },
    { x: 712, y: 770, w: 160, h: 86 },
  ],
} as const;

const { barn } = FARM;

export function paintFarm(ctx: Ctx, look: Look, options: { bales: boolean }): void {
  const rng = createRng(`oinkway-farm-${look.id}`);
  paintSky(ctx, look, rng);
  paintHills(ctx, look, rng);
  paintGround(ctx, look, rng);
  paintPath(ctx, look, rng);
  paintBarn(ctx, look, rng);
  paintFence(ctx, look, rng);
  paintPuddle(ctx, look);
  if (options.bales)
    for (const bale of FARM.bales) paintBale(ctx, look, bale.x, bale.y, bale.w, bale.h, rng);
  paintFlowers(ctx, look, rng);
}

function paintSky(ctx: Ctx, look: Look, rng: Rng): void {
  ctx.beginPath();
  ctx.rect(-400, -200, 2720, FARM.horizon + 260);
  fillVertical(ctx, -200, FARM.horizon + 40, [
    [0, look.sky.top],
    [0.55, look.sky.middle],
    [1, look.sky.horizon],
  ]);
  const { light } = look;
  const glow = ctx.createRadialGradient(
    light.x,
    light.y,
    light.radius * 0.6,
    light.x,
    light.y,
    light.radius * (look.dark ? 6 : 9),
  );
  glow.addColorStop(0, light.glow);
  glow.addColorStop(1, withAlpha(light.glow, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(-400, -200, 2720, FARM.horizon + 260);
  if (look.dark) paintMoon(ctx, look, rng);
  else paintSun(ctx, look);
}

function paintSun(ctx: Ctx, look: Look): void {
  const { x, y, radius } = look.light;
  const disc = ctx.createRadialGradient(x - radius * 0.2, y - radius * 0.2, 0, x, y, radius);
  disc.addColorStop(0, '#ffffff');
  disc.addColorStop(0.7, look.light.core);
  disc.addColorStop(1, '#ffe7a6');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function paintMoon(ctx: Ctx, look: Look, rng: Rng): void {
  const { x, y, radius } = look.light;
  const disc = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 0, x, y, radius);
  disc.addColorStop(0, '#fffdf2');
  disc.addColorStop(1, '#e6dfc4');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  // Seas and craters, faint.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 9; i++) {
    const cx = x + rng.float(-radius * 0.7, radius * 0.7);
    const cy = y + rng.float(-radius * 0.7, radius * 0.7);
    const r = rng.float(radius * 0.08, radius * 0.28);
    ctx.fillStyle = `rgba(150, 140, 110, ${rng.float(0.12, 0.28)})`;
    ellipse(ctx, cx, cy, r, r * rng.float(0.7, 1));
    ctx.fill();
  }
  ctx.restore();
}

/** Three bands of rolling hills: field stripes and hedgerows on the near ones, trees on the crests. */
function paintHills(ctx: Ctx, look: Look, rng: Rng): void {
  const bands = [
    { base: FARM.horizon - 70, amplitude: 38, colour: look.hills[0], period: 900 },
    { base: FARM.horizon - 34, amplitude: 30, colour: look.hills[1], period: 640 },
    { base: FARM.horizon + 4, amplitude: 20, colour: look.hills[2], period: 520 },
  ];
  bands.forEach((band, index) => {
    const phase = rng.float(0, Math.PI * 2);
    const crest = (x: number) =>
      band.base -
      Math.sin((x / band.period) * Math.PI * 2 + phase) * band.amplitude -
      Math.sin(x / (band.period * 0.37) + phase * 2) * band.amplitude * 0.3;
    ctx.beginPath();
    ctx.moveTo(-400, FARM.horizon + 120);
    for (let x = -400; x <= 2320; x += 16) ctx.lineTo(x, crest(x));
    ctx.lineTo(2320, FARM.horizon + 120);
    ctx.closePath();
    ctx.fillStyle = band.colour;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (index > 0) {
      // Crop rows following the hill, and hedges between the fields.
      ctx.strokeStyle = look.fields.stripe;
      ctx.lineWidth = 2;
      for (let x = -400; x < 2320; x += rng.int(180, 320)) {
        const width = rng.int(140, 260);
        for (let row = 0; row < 7; row++) {
          ctx.beginPath();
          const y0 = crest(x) + 6 + row * 7;
          ctx.moveTo(x, y0);
          ctx.quadraticCurveTo(
            x + width / 2,
            crest(x + width / 2) + 6 + row * 7,
            x + width,
            crest(x + width) + 6 + row * 7,
          );
          ctx.stroke();
        }
        ctx.fillStyle = look.fields.hedge;
        ctx.fillRect(x + width + 4, crest(x + width) - 2, 5, 60);
      }
    }
    // Distance haze on the far bands.
    ctx.fillStyle = look.haze;
    ctx.globalAlpha = index === 0 ? 0.8 : index === 1 ? 0.35 : 0.1;
    ctx.fillRect(-400, 0, 2720, FARM.horizon + 120);
    ctx.globalAlpha = 1;
    ctx.restore();
    if (index < 2) {
      for (let k = 0; k < 7; k++) {
        const x = rng.float(-100, 1900);
        paintTree(
          ctx,
          look,
          x,
          crest(x) + 4,
          rng.float(16, 30) * (index === 0 ? 0.7 : 1),
          index === 0,
          rng,
        );
      }
    }
  });
}

function paintTree(
  ctx: Ctx,
  look: Look,
  x: number,
  y: number,
  size: number,
  far: boolean,
  rng: Rng,
): void {
  ctx.fillStyle = mix(look.wood.deep, look.hills[2], 0.4);
  ctx.fillRect(x - size * 0.08, y - size * 0.9, size * 0.16, size * 0.9);
  const leaf = far
    ? mix(look.hills[2], look.hills[0], 0.5)
    : mix(look.grass.deep, look.hills[2], 0.3);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < 2 ? mix(leaf, '#000000', 0.12) : leaf;
    ellipse(
      ctx,
      x + rng.float(-size * 0.45, size * 0.45),
      y - size * 1.1 - rng.float(0, size * 0.6),
      size * rng.float(0.45, 0.65),
      size * rng.float(0.4, 0.55),
    );
    ctx.fill();
  }
  if (far) {
    ctx.fillStyle = look.haze;
    ellipse(ctx, x, y - size * 1.3, size, size * 0.9);
    ctx.fill();
  }
}

/** Meadow from the hills to the front edge: darker far off, bright and tufted near. */
function paintGround(ctx: Ctx, look: Look, rng: Rng): void {
  ctx.beginPath();
  ctx.rect(-400, FARM.horizon - 10, 2720, 1300 - FARM.horizon);
  fillVertical(ctx, FARM.horizon, 1100, [
    [0, look.grass.deep],
    [0.35, look.grass.base],
    [1, mix(look.grass.base, look.grass.light, 0.25)],
  ]);
  // Patches of lighter and darker growth.
  for (let i = 0; i < 40; i++) {
    const y = rng.float(FARM.horizon + 40, 1100);
    const x = rng.float(-200, 2100);
    const r = rng.float(60, 220) * (y / 1080);
    ctx.fillStyle = withAlpha(rng.chance(0.5) ? look.grass.light : look.grass.deep, 0.18);
    ellipse(ctx, x, y, r, r * 0.28);
    ctx.fill();
  }
  // Blades, thicker and taller towards the viewer.
  ctx.lineCap = 'round';
  for (let i = 0; i < 4200; i++) {
    const y = FARM.horizon + 30 + Math.pow(rng.next(), 0.7) * 560;
    const x = rng.float(-200, 2120);
    const depth = (y - FARM.horizon) / 520;
    const height = 3 + depth * rng.float(6, 16);
    const lean = rng.float(-0.35, 0.35) * height;
    ctx.strokeStyle = rng.chance(0.25) ? look.grass.light : look.grass.blade;
    ctx.globalAlpha = 0.35 + depth * 0.45;
    ctx.lineWidth = 0.6 + depth * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.3, y - height * 0.6, x + lean, y - height);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The dirt track from the barn doors, widening as it comes towards the front. */
function paintPath(ctx: Ctx, look: Look, rng: Rng): void {
  const doorX = (barn.left + barn.right) / 2;
  ctx.beginPath();
  ctx.moveTo(doorX - 70, barn.ground);
  ctx.bezierCurveTo(doorX - 120, 800, 1250, 900, 1060, 1100);
  ctx.lineTo(1520, 1100);
  ctx.bezierCurveTo(1560, 930, doorX + 90, 800, doorX + 70, barn.ground);
  ctx.closePath();
  fillVertical(ctx, barn.ground, 1100, [
    [0, look.dirt.deep],
    [1, look.dirt.base],
  ]);
  ctx.save();
  ctx.clip();
  // Ruts, pebbles and a few hoof prints.
  ctx.strokeStyle = withAlpha(look.dirt.deep, 0.6);
  ctx.lineWidth = 3;
  for (const offset of [-28, 28]) {
    ctx.beginPath();
    ctx.moveTo(doorX + offset * 0.6, barn.ground + 4);
    ctx.bezierCurveTo(doorX + offset - 60, 820, 1290 + offset * 2, 920, 1290 + offset * 3, 1100);
    ctx.stroke();
  }
  for (let i = 0; i < 260; i++) {
    const x = rng.float(1050, 1700);
    const y = rng.float(barn.ground, 1100);
    const size = 1 + ((y - barn.ground) / 400) * rng.float(1, 4);
    ctx.fillStyle = rng.chance(0.6) ? look.dirt.pebble : look.dirt.deep;
    ellipse(ctx, x, y, size, size * 0.6);
    ctx.fill();
  }
  ctx.restore();
}

function paintBarn(ctx: Ctx, look: Look, rng: Rng): void {
  const { left, right, ground, eave, knee, ridge, backX, backGround, backEave } = barn;
  const width = right - left;
  const mid = (left + right) / 2;
  const kneeInset = width * 0.14;

  // Its long shadow on the grass, thrown by the low sun (or the moon).
  ctx.save();
  ctx.fillStyle = withAlpha(look.shadow.colour, look.shadow.alpha * 0.8);
  const reach = (ground - ridge) * look.shadow.dx * 0.55;
  polygon(ctx, [
    [left, ground],
    [right, ground],
    [right + reach, ground + (ground - ridge) * look.shadow.dy * 0.3],
    [left + reach * 0.7, ground + (ground - ridge) * look.shadow.dy * 0.4],
  ]);
  ctx.fill();
  ctx.restore();

  // The side wall, receding to the left.
  polygon(ctx, [
    [backX, backGround],
    [left, ground],
    [left, eave],
    [backX, backEave],
  ]);
  ctx.fillStyle = look.barn.wallDeep;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = look.barn.plankLine;
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const x = backX + (left - backX) * t;
    ctx.beginPath();
    ctx.moveTo(x, backGround + (ground - backGround) * t);
    ctx.lineTo(x, backEave + (eave - backEave) * t);
    ctx.stroke();
  }
  ctx.restore();
  // The side roof, shingled, running back to the ridge.
  polygon(ctx, [
    [backX - 14, backEave + 4],
    [left - 6, eave + 4],
    [left + kneeInset, knee],
    [mid, ridge],
    [backX + (mid - left) * 0.55, ridge + 22],
    [backX + kneeInset * 0.7, knee + 30],
  ]);
  ctx.fillStyle = look.barn.roof;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = look.barn.shingleLine;
  ctx.lineWidth = 1.4;
  for (let row = 0; row < 18; row++) {
    const t = row / 18;
    const y = ridge + (eave - ridge) * t;
    ctx.beginPath();
    ctx.moveTo(backX - 40, y + 30 * (1 - t));
    ctx.lineTo(mid, y);
    ctx.stroke();
    for (let k = 0; k < 10; k++) {
      const x = backX + ((mid - backX) * (k + (row % 2) * 0.5)) / 10;
      ctx.beginPath();
      ctx.moveTo(x, y + 30 * (1 - t) * (1 - (x - backX) / (mid - backX)));
      ctx.lineTo(x, y + 30 * (1 - t) * (1 - (x - backX) / (mid - backX)) + 12);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(backX - 40, ridge - 10, mid - backX + 60, eave - ridge + 40);
  ctx.restore();

  // The gambrel front: planks, trim, stone footing.
  const facade: [number, number][] = [
    [left, ground],
    [right, ground],
    [right, eave],
    [right - kneeInset, knee],
    [mid, ridge],
    [left + kneeInset, knee],
    [left, eave],
  ];
  polygon(ctx, facade);
  ctx.fillStyle = look.barn.wall;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const plank = 23;
  for (let x = left; x < right; x += plank) {
    ctx.fillStyle = withAlpha(
      rng.chance(0.5) ? look.barn.wallDeep : '#ffffff',
      rng.float(0.03, 0.12),
    );
    ctx.fillRect(x, ridge, plank, ground - ridge);
    ctx.strokeStyle = look.barn.plankLine;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, ridge);
    ctx.lineTo(x, ground);
    ctx.stroke();
    // Knots and weathering streaks.
    if (rng.chance(0.5)) {
      ctx.fillStyle = withAlpha(look.barn.wallDeep, 0.55);
      ellipse(ctx, x + rng.float(6, plank - 6), rng.float(knee, ground - 40), 2.2, 3.6);
      ctx.fill();
    }
    ctx.strokeStyle = withAlpha(look.barn.wallDeep, 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    const sx = x + rng.float(4, plank - 4);
    ctx.moveTo(sx, eave + rng.float(-40, 60));
    ctx.lineTo(sx + rng.float(-2, 2), eave + rng.float(80, 200));
    ctx.stroke();
  }
  // Light falls across the face from the side the sun is on.
  const shade = ctx.createLinearGradient(left, 0, right, 0);
  shade.addColorStop(0, look.dark ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 230, 190, 0.18)');
  shade.addColorStop(1, look.dark ? 'rgba(0, 0, 0, 0.05)' : 'rgba(60, 10, 0, 0.18)');
  ctx.fillStyle = shade;
  ctx.fillRect(left, ridge, width, ground - ridge);
  ctx.restore();

  // Stone footing.
  ctx.fillStyle = look.barn.stoneDeep;
  ctx.fillRect(left - 6, ground - 20, width + 12, 20);
  for (let x = left - 4; x < right + 4;) {
    const w = rng.float(18, 34);
    ctx.fillStyle = mix(look.barn.stone, look.barn.stoneDeep, rng.float(0, 0.5));
    roundedRect(ctx, x, ground - 18, w - 3, 8, 3);
    ctx.fill();
    roundedRect(ctx, x + w * 0.5, ground - 9, w - 3, 8, 3);
    ctx.fill();
    x += w;
  }

  paintTrim(ctx, look, facade);
  paintHayloft(ctx, look, mid, rng);
  paintDoors(ctx, look, mid);
  paintCupola(ctx, look, mid, ridge);
}

function paintTrim(ctx: Ctx, look: Look, facade: [number, number][]): void {
  ctx.save();
  ctx.strokeStyle = look.barn.trim;
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  facade.slice(1).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.lineTo(facade[0]![0], facade[0]![1]);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(look.barn.trimDeep, 0.8);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** The hayloft door stands open on its hinges, bales and loose hay inside, the hoist beam above. */
function paintHayloft(ctx: Ctx, look: Look, mid: number, rng: Rng): void {
  const w = 96;
  const h = 102;
  const x = mid - w / 2;
  const y = barn.knee + 14;
  ctx.fillStyle = look.barn.trim;
  ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
  const inside = ctx.createLinearGradient(0, y, 0, y + h);
  inside.addColorStop(0, look.dark ? '#ffe2a0' : '#2a1a0e');
  inside.addColorStop(1, look.barn.loftInside);
  ctx.fillStyle = inside;
  ctx.fillRect(x, y, w, h);
  // Bales stacked inside and hay hanging over the sill.
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const bx = x + 6 + col * 44 + row * 10;
      const by = y + h - 30 - row * 28;
      ctx.fillStyle = look.dark ? mix(look.hay.mid, '#ffcf70', 0.4) : look.hay.deep;
      roundedRect(ctx, bx, by, 42, 26, 5);
      ctx.fill();
      ctx.strokeStyle = withAlpha(look.hay.deep, 0.8);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 12, by);
      ctx.lineTo(bx + 12, by + 26);
      ctx.moveTo(bx + 30, by);
      ctx.lineTo(bx + 30, by + 26);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = look.hay.light;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 40; i++) {
    const sx = x + rng.float(0, w);
    ctx.beginPath();
    ctx.moveTo(sx, y + h - 2);
    ctx.quadraticCurveTo(
      sx + rng.float(-6, 6),
      y + h + 6,
      sx + rng.float(-10, 10),
      y + h + rng.float(8, 18),
    );
    ctx.stroke();
  }
  // The open door, swung out to the left on two strap hinges.
  polygon(ctx, [
    [x - 8, y - 6],
    [x - 54, y + 4],
    [x - 54, y + h + 2],
    [x - 8, y + h + 8],
  ]);
  ctx.fillStyle = look.barn.wallDeep;
  ctx.fill();
  ctx.strokeStyle = look.barn.trim;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.lineTo(x - 52, y + h);
  ctx.stroke();
  // Hoist beam with a pulley and rope.
  ctx.fillStyle = look.wood.deep;
  ctx.fillRect(mid - 8, y - 46, 16, 32);
  ctx.fillRect(mid - 6, y - 30, 70, 12);
  ctx.strokeStyle = look.metal.deep;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(mid + 56, y - 12, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = mix(look.hay.deep, look.wood.deep, 0.4);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mid + 63, y - 12);
  ctx.quadraticCurveTo(mid + 70, y + 60, mid + 64, y + 130);
  ctx.stroke();
}

/**
 * The barn's sliding doors: two leaves hung from a rail above the doorway. Eavesdrop slides the
 * right leaf open a crack (`drawDoorAjar`) so the farmer can peek out round the left one.
 */
export const BARN_DOORS = {
  left: (barn.left + barn.right) / 2 - 84,
  width: 168,
  top: barn.ground - 170,
  height: 150,
  /** Where the two leaves meet when shut: the free edge of the left leaf. */
  middle: (barn.left + barn.right) / 2,
} as const;

/** One leaf: dark boards framed and braced in an X with the white trim. */
function paintDoorLeaf(ctx: Ctx, look: Look, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = look.dark ? '#2a120e' : look.barn.wallDeep;
  ctx.fillRect(x, y, w, h);
  // Boards, so the leaf reads as wood rather than a flat panel.
  ctx.strokeStyle = look.dark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(60, 10, 6, 0.28)';
  ctx.lineWidth = 2;
  for (let bx = x + w / 6; bx < x + w - 2; bx += w / 6) {
    ctx.beginPath();
    ctx.moveTo(bx, y + 8);
    ctx.lineTo(bx, y + h - 8);
    ctx.stroke();
  }
  ctx.strokeStyle = look.barn.trim;
  ctx.lineWidth = 7;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 6);
  ctx.lineTo(x + w - 6, y + h - 6);
  ctx.moveTo(x + w - 6, y + 6);
  ctx.lineTo(x + 6, y + h - 6);
  ctx.stroke();
}

function paintDoorRail(ctx: Ctx, look: Look, rollers: readonly number[]): void {
  const { left, width, top } = BARN_DOORS;
  ctx.fillStyle = look.metal.deep;
  ctx.fillRect(left - 6, top - 10, width + 60, 8);
  for (const hx of rollers) {
    ctx.fillStyle = look.metal.mid;
    ellipse(ctx, hx, top - 6, 7, 7);
    ctx.fill();
  }
}

/** The big double doors, braced with white trim in an X, with a lantern on a hook beside them. */
function paintDoors(ctx: Ctx, look: Look, mid: number): void {
  const { left: x, width: w, top: y, height: h } = BARN_DOORS;
  for (const half of [0, 1]) paintDoorLeaf(ctx, look, x + half * (w / 2), y, w / 2, h);
  // At night the gap between the doors leaks lamplight.
  if (look.dark) {
    ctx.fillStyle = look.glow.window;
    ctx.fillRect(mid - 2, y + 4, 4, h - 8);
  }
  paintDoorRail(ctx, look, [x + 30, x + w - 30]);
}

/**
 * The right leaf slid `gap` pixels along its rail, opening a dark slot in the middle of the
 * doorway: hay and a post inside by day, lamplight by night. Drawn over the painted farm.
 */
export function drawDoorAjar(ctx: Ctx, look: Look, gap: number): void {
  const { left, width, top, height, middle } = BARN_DOORS;
  const half = width / 2;
  ctx.save();
  // The barn's inside, darker towards the top where the loft floor shades it.
  const inside = ctx.createLinearGradient(0, top, 0, top + height);
  inside.addColorStop(0, look.dark ? '#3a2410' : '#1e120c');
  inside.addColorStop(1, look.dark ? '#a8702e' : '#3e2818');
  ctx.fillStyle = inside;
  ctx.fillRect(middle, top, gap + 2, height);
  if (look.dark) {
    const lamp = ctx.createRadialGradient(
      middle + gap / 2,
      top + 70,
      4,
      middle + gap / 2,
      top + 70,
      90,
    );
    lamp.addColorStop(0, withAlpha(look.glow.window, 0.85));
    lamp.addColorStop(1, withAlpha(look.glow.window, 0));
    ctx.fillStyle = lamp;
    ctx.fillRect(middle, top, gap + 2, height);
  }
  // Loose hay on the barn floor, catching what light there is.
  ctx.strokeStyle = withAlpha(look.hay.light, look.dark ? 0.8 : 0.45);
  ctx.lineWidth = 1.6;
  const rng = createRng('door-hay');
  for (let i = 0; i < 16; i++) {
    const sx = middle + rng.float(0, gap);
    ctx.beginPath();
    ctx.moveTo(sx, top + height - rng.float(0, 10));
    ctx.lineTo(sx + rng.float(-8, 8), top + height - rng.float(10, 24));
    ctx.stroke();
  }
  // The leaf, slid along in front of the wall, and its shadow on the boards it now covers.
  ctx.fillStyle = withAlpha(look.shadow.colour, 0.3);
  ctx.fillRect(middle + gap - 6, top, 6, height);
  paintDoorLeaf(ctx, look, middle + gap, top, half, height);
  paintDoorRail(ctx, look, [left + 30, middle + gap + half - 30]);
  ctx.restore();
}

/** The little louvred cupola on the ridge that carries the weather vane. */
function paintCupola(ctx: Ctx, look: Look, mid: number, ridge: number): void {
  const w = 54;
  const h = 40;
  ctx.fillStyle = look.barn.wall;
  ctx.fillRect(mid - w / 2, ridge - h, w, h + 6);
  ctx.strokeStyle = look.barn.trim;
  ctx.lineWidth = 3;
  ctx.strokeRect(mid - w / 2, ridge - h, w, h + 6);
  ctx.strokeStyle = look.dark ? '#1a0806' : '#5a140e';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(mid - w / 2 + 8, ridge - h + 9 + i * 8);
    ctx.lineTo(mid + w / 2 - 8, ridge - h + 9 + i * 8);
    ctx.stroke();
  }
  polygon(ctx, [
    [mid - w / 2 - 10, ridge - h + 2],
    [mid, ridge - h - 26],
    [mid + w / 2 + 10, ridge - h + 2],
  ]);
  ctx.fillStyle = look.barn.roof;
  ctx.fill();
  ctx.strokeStyle = look.barn.trim;
  ctx.stroke();
}

/** Grey, weathered posts with three rails; some lean, all have cracks, knots and nail heads. */
function paintFence(ctx: Ctx, look: Look, rng: Rng): void {
  const { from, to, top, rail, step } = FARM.fence;
  const weathered = mix(look.wood.light, '#9a978e', look.dark ? 0.2 : 0.55);
  const weatheredDeep = mix(look.wood.deep, '#5e5a52', 0.5);
  const posts: { x: number; lean: number; top: number }[] = [];
  for (let x = from; x <= to; x += step) {
    // The fence runs slightly downhill toward the barn's side wall.
    const t = (x - from) / (to - from);
    posts.push({ x, lean: rng.float(-0.04, 0.04), top: top + t * 18 });
  }
  // Rails behind the posts.
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i]!;
      const b = posts[i + 1]!;
      const ya = a.top + 14 + r * rail;
      const yb = b.top + 14 + r * rail;
      const sag = rng.float(0, 4);
      polygon(ctx, [
        [a.x, ya],
        [b.x, yb],
        [b.x, yb + 14],
        [a.x, ya + 14 + sag * 0.2],
      ]);
      fillVertical(ctx, ya, ya + 14, [
        [0, weathered],
        [1, weatheredDeep],
      ]);
      ctx.strokeStyle = look.wood.grain;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x + 6, ya + 5);
      ctx.lineTo(b.x - 6, yb + 5 + rng.float(-1, 1));
      ctx.moveTo(a.x + 20, ya + 10);
      ctx.lineTo(a.x + rng.float(60, 120), ya + 10 + (yb - ya) * 0.4);
      ctx.stroke();
    }
  }
  for (const post of posts) {
    const height = 168;
    ctx.save();
    ctx.translate(post.x, post.top + height);
    ctx.rotate(post.lean);
    // Its shadow, long and to the right by day.
    ctx.fillStyle = withAlpha(look.shadow.colour, look.shadow.alpha);
    polygon(ctx, [
      [-8, 0],
      [8, 0],
      [8 + height * look.shadow.dx * 0.35, 10 + height * look.shadow.dy * 0.2],
      [-2 + height * look.shadow.dx * 0.35, 12 + height * look.shadow.dy * 0.2],
    ]);
    ctx.fill();
    roundedRect(ctx, -11, -height, 22, height, 4);
    const body = ctx.createLinearGradient(-11, 0, 11, 0);
    body.addColorStop(0, look.dark ? weatheredDeep : mix(weathered, '#ffffff', 0.2));
    body.addColorStop(0.6, weathered);
    body.addColorStop(1, weatheredDeep);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = withAlpha(weatheredDeep, 0.9);
    ctx.lineWidth = 1;
    ctx.stroke();
    // A split down the grain, a knot, and the nails holding each rail.
    ctx.strokeStyle = withAlpha(look.wood.deep, 0.7);
    ctx.beginPath();
    ctx.moveTo(rng.float(-4, 4), -height + 6);
    ctx.lineTo(rng.float(-5, 5), -height + rng.float(40, 90));
    ctx.stroke();
    ctx.fillStyle = withAlpha(look.wood.deep, 0.6);
    ellipse(ctx, rng.float(-4, 4), -rng.float(30, 120), 3, 4.5);
    ctx.fill();
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = look.metal.deep;
      ellipse(ctx, 0, -height + 20 + r * rail, 2, 2);
      ctx.fill();
    }
    // The cut top, a little lighter.
    ctx.fillStyle = mix(weathered, '#ffffff', 0.25);
    ctx.fillRect(-11, -height, 22, 4);
    ctx.restore();
    // Taller grass where the mower never reaches.
    ctx.strokeStyle = look.grass.blade;
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 9; k++) {
      const gx = post.x + rng.float(-18, 18);
      const gy = post.top + height + rng.float(-2, 4);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(
        gx + rng.float(-4, 4),
        gy - 12,
        gx + rng.float(-8, 8),
        gy - rng.float(14, 26),
      );
      ctx.stroke();
    }
  }
}

/** A mud puddle: dark wet earth, a rim of churned mud, and the sky caught in the water. */
function paintPuddle(ctx: Ctx, look: Look): void {
  const { x, y, rx, ry } = FARM.puddle;
  ctx.fillStyle = look.mud.deep;
  ellipse(ctx, x, y + 4, rx * 1.12, ry * 1.25);
  ctx.fill();
  ctx.fillStyle = look.mud.base;
  ellipse(ctx, x, y, rx * 1.06, ry * 1.12);
  ctx.fill();
  // Wet surface reflecting the sky.
  ctx.save();
  ellipse(ctx, x, y, rx * 0.92, ry * 0.82);
  ctx.clip();
  const water = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  water.addColorStop(0, mix(look.sky.middle, look.mud.base, 0.35));
  water.addColorStop(1, mix(look.sky.top, look.mud.deep, 0.55));
  ctx.fillStyle = water;
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  ctx.fillStyle = look.mud.shine;
  ellipse(ctx, x - rx * 0.35, y - ry * 0.35, rx * 0.35, ry * 0.12, -0.05);
  ctx.fill();
  ctx.restore();
  // Hoof prints pressed into the rim.
  for (const [dx, dy] of [
    [-0.95, 0.2],
    [-0.75, 0.7],
    [0.85, -0.5],
    [0.98, 0.3],
  ] as const) {
    ctx.fillStyle = look.mud.deep;
    ellipse(ctx, x + dx * rx, y + dy * ry, 6, 3.5);
    ctx.fill();
    ellipse(ctx, x + dx * rx + 9, y + dy * ry, 6, 3.5);
    ctx.fill();
  }
}

/** A square bale: tied with two strings, loose straw at the ends, its own shadow. */
export function paintBale(
  ctx: Ctx,
  look: Look,
  x: number,
  y: number,
  w: number,
  h: number,
  rng: Rng,
): void {
  groundShadow(
    ctx,
    x + w * 0.5 + h * look.shadow.dx * 0.4,
    y + h,
    w * 0.75,
    h * 0.28,
    look.shadow.alpha * 1.4,
    look.shadow.colour,
  );
  const top = h * 0.32;
  // Top face.
  polygon(ctx, [
    [x, y],
    [x + w, y],
    [x + w - top * 0.4, y - top],
    [x + top * 0.6, y - top],
  ]);
  ctx.fillStyle = look.hay.light;
  ctx.fill();
  // Front face.
  roundedRect(ctx, x, y, w, h, 8);
  fillVertical(ctx, y, y + h, [
    [0, look.hay.mid],
    [1, look.hay.deep],
  ]);
  ctx.save();
  roundedRect(ctx, x, y, w, h, 8);
  ctx.clip();
  ctx.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const sx = x + rng.float(0, w);
    const sy = y + rng.float(0, h);
    ctx.strokeStyle = rng.chance(0.5) ? look.hay.light : look.hay.deep;
    ctx.lineWidth = rng.float(0.8, 1.6);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + rng.float(-14, 14), sy + rng.float(-3, 3));
    ctx.stroke();
  }
  ctx.restore();
  // Baling twine.
  ctx.strokeStyle = look.dark ? '#a0553a' : '#c9653e';
  ctx.lineWidth = 3;
  for (const t of [0.28, 0.72]) {
    ctx.beginPath();
    ctx.moveTo(x + w * t + top * 0.2, y - top);
    ctx.lineTo(x + w * t, y);
    ctx.lineTo(x + w * t, y + h);
    ctx.stroke();
  }
  // Straw sticking out of the ends.
  ctx.strokeStyle = look.hay.light;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? x : x + w;
    const sy = y + rng.float(4, h - 4);
    ctx.beginPath();
    ctx.moveTo(side, sy);
    ctx.lineTo(side + (side === x ? -1 : 1) * rng.float(4, 12), sy + rng.float(-4, 4));
    ctx.stroke();
  }
}

/** Daisies, dandelions and clover heads in the near grass. */
function paintFlowers(ctx: Ctx, look: Look, rng: Rng): void {
  for (let i = 0; i < 70; i++) {
    const x = rng.float(0, 1920);
    const y = rng.float(760, 1075);
    if (
      Math.hypot((x - FARM.puddle.x) / FARM.puddle.rx, (y - FARM.puddle.y) / FARM.puddle.ry) < 1.4
    )
      continue;
    if (x > 1040 && x < 1560 && y > 720) continue;
    const size = 2 + ((y - 760) / 320) * 4;
    const kind = rng.int(0, 2);
    ctx.strokeStyle = look.grass.blade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + size * 2.4);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (kind === 0) {
      ctx.fillStyle = look.dark ? '#c9cbd8' : '#ffffff';
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2;
        ellipse(
          ctx,
          x + Math.cos(a) * size,
          y + Math.sin(a) * size * 0.7,
          size * 0.55,
          size * 0.3,
          a,
        );
        ctx.fill();
      }
      ctx.fillStyle = look.dark ? '#b09a40' : '#f2c230';
    } else if (kind === 1) {
      ctx.fillStyle = look.dark ? '#a39236' : '#f6cf2a';
    } else {
      ctx.fillStyle = look.dark ? '#7a5878' : '#d98bc0';
    }
    ellipse(ctx, x, y, size * (kind === 0 ? 0.45 : 0.8), size * (kind === 0 ? 0.4 : 0.7));
    ctx.fill();
  }
}

/** What moves on the farm: drifting clouds, twinkling stars, the vane, lanterns and fireflies. */
export function drawFarmLife(ctx: Ctx, look: Look, time: number, still: boolean): void {
  const t = still ? 0 : time;
  drawClouds(ctx, look, t);
  if (look.dark) drawStars(ctx, t);
  drawVane(ctx, look, t);
  if (look.dark) {
    drawWindowGlow(ctx, look, t);
    drawLanterns(ctx, look, t);
    drawFireflies(ctx, look, t);
  }
}

function drawClouds(ctx: Ctx, look: Look, time: number): void {
  const rng = createRng(`oinkway-clouds-${look.id}`);
  for (let i = 0; i < 5; i++) {
    const width = rng.float(160, 300);
    const baseX = rng.float(-200, 2000);
    const y = rng.float(70, 300);
    const x = ((baseX + time * rng.float(4, 9) + 400) % 2400) - 300;
    ctx.save();
    ctx.globalAlpha = look.cloud.alpha;
    const puffs = rng.int(5, 7);
    for (let p = 0; p < puffs; p++) {
      const px = x + (p / (puffs - 1) - 0.5) * width;
      const r = width * rng.float(0.16, 0.26) * (1 - Math.abs(p / (puffs - 1) - 0.5));
      ctx.fillStyle = look.cloud.shade;
      ellipse(ctx, px + 4, y + 6, r + 10, r * 0.75 + 6);
      ctx.fill();
    }
    for (let p = 0; p < puffs; p++) {
      const px = x + (p / (puffs - 1) - 0.5) * width;
      const r = width * rng.float(0.16, 0.26) * (1 - Math.abs(p / (puffs - 1) - 0.5)) + 12;
      ctx.fillStyle = look.cloud.body;
      ellipse(ctx, px, y - r * 0.2, r, r * 0.8);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStars(ctx: Ctx, time: number): void {
  const rng = createRng('oinkway-stars');
  for (let i = 0; i < 170; i++) {
    const x = rng.float(-100, 2020);
    const y = rng.float(-40, FARM.horizon - 90);
    const size = rng.chance(0.08) ? rng.float(1.6, 2.4) : rng.float(0.6, 1.3);
    const twinkle = 0.55 + 0.45 * Math.sin(time * rng.float(1, 3) + rng.float(0, 6));
    ctx.fillStyle = `rgba(255, 250, 230, ${twinkle * (1 - y / FARM.horizon) * 0.95})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The rooster on the vane turns a little in the breeze. */
function drawVane(ctx: Ctx, look: Look, time: number): void {
  const mid = (barn.left + barn.right) / 2;
  const base = barn.ridge - 66;
  const metal = look.dark ? '#1a1a22' : '#2a2a30';
  ctx.save();
  ctx.strokeStyle = metal;
  ctx.fillStyle = metal;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mid, base);
  ctx.lineTo(mid, base - 92);
  ctx.stroke();
  // Compass arms.
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mid - 30, base - 28);
  ctx.lineTo(mid + 30, base - 28);
  ctx.moveTo(mid - 14, base - 22);
  ctx.lineTo(mid + 14, base - 34);
  ctx.stroke();
  ctx.font = '700 12px "Fredoka Variable", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('W', mid - 38, base - 28);
  ctx.fillText('E', mid + 38, base - 28);
  // The rooster, swinging slowly round its pin.
  const swing = Math.sin(time * 0.6) * 0.18;
  ctx.translate(mid, base - 70);
  ctx.scale(Math.cos(swing), 1);
  ctx.beginPath();
  ctx.moveTo(-44, 6);
  ctx.lineTo(-30, 2);
  ctx.bezierCurveTo(-34, -14, -24, -30, -10, -26);
  ctx.bezierCurveTo(-8, -38, 2, -42, 6, -34);
  ctx.lineTo(10, -40);
  ctx.lineTo(12, -32);
  ctx.lineTo(20, -30);
  ctx.lineTo(14, -24);
  ctx.bezierCurveTo(22, -14, 18, 0, 8, 6);
  ctx.lineTo(10, 14);
  ctx.lineTo(4, 14);
  ctx.lineTo(2, 8);
  ctx.lineTo(-30, 8);
  ctx.closePath();
  ctx.fill();
  // Its arrow.
  ctx.fillRect(-60, 12, 110, 3);
  polygon(ctx, [
    [50, 6],
    [66, 13],
    [50, 20],
  ]);
  ctx.fill();
  polygon(ctx, [
    [-60, 8],
    [-48, 13],
    [-60, 18],
    [-68, 18],
    [-58, 13],
    [-68, 8],
  ]);
  ctx.fill();
  ctx.restore();
}

function drawWindowGlow(ctx: Ctx, look: Look, time: number): void {
  const mid = (barn.left + barn.right) / 2;
  const flicker = 0.9 + 0.1 * Math.sin(time * 7.3) * Math.sin(time * 3.1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const loft = ctx.createRadialGradient(mid, barn.knee + 60, 10, mid, barn.knee + 60, 160);
  loft.addColorStop(0, withAlpha(look.glow.window, 0.32 * flicker));
  loft.addColorStop(1, withAlpha(look.glow.window, 0));
  ctx.fillStyle = loft;
  ctx.fillRect(mid - 170, barn.knee - 110, 340, 340);
  // A warm fan of light from the door crack across the path.
  const fan = ctx.createLinearGradient(mid, barn.ground - 80, mid, barn.ground + 220);
  fan.addColorStop(0, withAlpha(look.glow.window, 0.28 * flicker));
  fan.addColorStop(1, withAlpha(look.glow.window, 0));
  ctx.fillStyle = fan;
  polygon(ctx, [
    [mid - 3, barn.ground - 20],
    [mid + 3, barn.ground - 20],
    [mid + 90, barn.ground + 220],
    [mid - 70, barn.ground + 220],
  ]);
  ctx.fill();
  ctx.restore();
}

function drawLanterns(ctx: Ctx, look: Look, time: number): void {
  const spots = [
    { x: barn.left + 64, y: barn.ground - 190 },
    { x: barn.right - 64, y: barn.ground - 190 },
  ];
  spots.forEach((spot, i) => {
    const flicker = 0.85 + 0.15 * Math.sin(time * (8 + i) + i * 2) * Math.sin(time * 3.7 + i);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(spot.x, spot.y + 26, 4, spot.x, spot.y + 26, 150);
    halo.addColorStop(0, withAlpha(look.glow.lantern, 0.55 * flicker));
    halo.addColorStop(1, withAlpha(look.glow.lantern, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(spot.x - 150, spot.y - 124, 300, 300);
    ctx.restore();
    // Hook, cage and flame.
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(spot.x - 16, spot.y - 6);
    ctx.lineTo(spot.x, spot.y - 6);
    ctx.lineTo(spot.x, spot.y + 4);
    ctx.stroke();
    ctx.fillStyle = '#1c1c22';
    roundedRect(ctx, spot.x - 11, spot.y + 4, 22, 8, 3);
    ctx.fill();
    ctx.fillStyle = withAlpha(look.glow.lantern, 0.9);
    roundedRect(ctx, spot.x - 9, spot.y + 12, 18, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#fff4cf';
    ellipse(ctx, spot.x, spot.y + 26 - flicker * 2, 3.2, 6 * flicker);
    ctx.fill();
    ctx.strokeStyle = '#1c1c22';
    ctx.lineWidth = 2;
    ctx.strokeRect(spot.x - 9, spot.y + 12, 18, 26);
    ctx.beginPath();
    ctx.moveTo(spot.x, spot.y + 12);
    ctx.lineTo(spot.x, spot.y + 38);
    ctx.stroke();
    ctx.fillStyle = '#1c1c22';
    roundedRect(ctx, spot.x - 12, spot.y + 38, 24, 6, 2);
    ctx.fill();
  });
}

function drawFireflies(ctx: Ctx, look: Look, time: number): void {
  const rng = createRng('oinkway-fireflies');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const baseX = rng.float(0, 1920);
    const baseY = rng.float(FARM.horizon + 40, 1000);
    const x = baseX + Math.sin(time * rng.float(0.3, 0.7) + i) * 40;
    const y = baseY + Math.sin(time * rng.float(0.4, 0.9) + i * 2) * 22;
    const pulse = Math.max(0, Math.sin(time * rng.float(1.2, 2.4) + rng.float(0, 6)));
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 14);
    glow.addColorStop(0, withAlpha(look.glow.firefly, 0.9 * pulse));
    glow.addColorStop(1, withAlpha(look.glow.firefly, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x - 14, y - 14, 28, 28);
  }
  ctx.restore();
}
