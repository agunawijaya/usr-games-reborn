import { createRng, type Rng } from '@usr-games/kit';
import type { BoardLayout } from './layout';
import type { Look } from './look';
import { layer, paintGrain, roundedRect } from './wood';

/**
 * The room around the board, painted once per size and look. The café: a terrazzo table with
 * chips of brick, sage, ochre and slate, a cup of coffee and a sugar bowl, and over everything
 * the light of a tall window with its bars and a plant's leaves in silhouette. The study: a
 * walnut desk with an oxblood leather blotter under the board, the brass foot of the lamp, a
 * fountain pen, and the lamp's pool of light falling away to dark.
 */

type Ctx = CanvasRenderingContext2D;

export interface RoomLayers {
  /** Under the board. */
  readonly table: HTMLCanvasElement;
  /** Over everything: the window's shadows, or the lamp's falloff. */
  readonly light: HTMLCanvasElement;
  readonly scale: number;
}

export function paintRoom(
  width: number,
  height: number,
  layout: BoardLayout,
  look: Look,
  scale: number,
): RoomLayers {
  const table = layer(width * scale, height * scale);
  const tableCtx = table.getContext('2d')!;
  tableCtx.scale(scale, scale);
  const lightLayer = layer(width * scale, height * scale);
  const lightCtx = lightLayer.getContext('2d')!;
  lightCtx.scale(scale, scale);
  const rng = createRng(`homeward-room-${look.id}`);
  if (look.dark) {
    paintDesk(tableCtx, width, height, layout, look, rng);
    paintLampFalloff(lightCtx, width, height, layout, look);
  } else {
    paintTerrazzo(tableCtx, width, height, look, rng);
    paintCafeProps(tableCtx, width, height, layout, look);
    paintWindowLight(lightCtx, width, height, layout, look, rng);
  }
  return { table, light: lightLayer, scale };
}

function paintTerrazzo(ctx: Ctx, w: number, h: number, look: Look, rng: Rng): void {
  ctx.fillStyle = look.table.base;
  ctx.fillRect(0, 0, w, h);
  // Broad, faint clouding in the stone.
  for (let i = 0; i < 26; i++) {
    const x = rng.float(0, w);
    const y = rng.float(0, h);
    const r = rng.float(120, 420);
    const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(
      0,
      rng.chance(0.5) ? 'rgba(210, 196, 172, 0.22)' : 'rgba(255, 252, 244, 0.25)',
    );
    cloud.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cloud;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const chips = Math.round((w * h) / 230);
  for (let i = 0; i < chips; i++) {
    const x = rng.float(0, w);
    const y = rng.float(0, h);
    const big = rng.chance(0.035);
    const size = big ? rng.float(5, 10) : rng.float(0.9, 3.4);
    ctx.fillStyle = look.table.chips[rng.int(0, look.table.chips.length - 1)]!;
    ctx.globalAlpha = big ? rng.float(0.5, 0.75) : rng.float(0.25, 0.6);
    const corners = rng.int(4, 7);
    const spin = rng.float(0, Math.PI * 2);
    ctx.beginPath();
    for (let k = 0; k < corners; k++) {
      const angle = spin + (k / corners) * Math.PI * 2;
      const reach = size * rng.float(0.55, 1);
      const px = x + Math.cos(angle) * reach;
      const py = y + Math.sin(angle) * reach * rng.float(0.6, 1);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The polished top catches the window: a broad warm sheen from the top left.
  const sheen = ctx.createRadialGradient(
    w * look.light.x,
    h * look.light.y,
    0,
    w * look.light.x,
    h * look.light.y,
    w * look.light.reach,
  );
  sheen.addColorStop(0, look.light.colour);
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
}

/** A cup of coffee on its saucer, and a small bowl of sugar cubes, beside the board. */
function paintCafeProps(ctx: Ctx, w: number, h: number, layout: BoardLayout, look: Look): void {
  const unit = layout.unit;
  const left = layout.outer.x;
  paintCup(
    ctx,
    Math.max(unit * 1.7, left - unit * 2.0),
    layout.outer.y + layout.outer.h - unit * 1.6,
    unit,
    look,
  );
  paintSugarBowl(ctx, Math.max(unit * 1.0, left - unit * 2.6), layout.midY + unit * 0.4, unit);
  void w;
  void h;
}

function paintCup(ctx: Ctx, x: number, y: number, unit: number, look: Look): void {
  const saucer = unit * 1.45;
  ctx.save();
  ctx.shadowColor = 'rgba(60, 40, 20, 0.28)';
  ctx.shadowBlur = unit * 0.5;
  ctx.shadowOffsetX = look.castShadow.dx;
  ctx.shadowOffsetY = look.castShadow.dy;
  ctx.fillStyle = '#f8f4ec';
  ctx.beginPath();
  ctx.arc(x, y, saucer, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // The saucer's well and its glaze ring.
  const well = ctx.createRadialGradient(x - saucer * 0.3, y - saucer * 0.3, 0, x, y, saucer);
  well.addColorStop(0, '#ffffff');
  well.addColorStop(0.7, '#efe8dc');
  well.addColorStop(1, '#d8cfc0');
  ctx.fillStyle = well;
  ctx.beginPath();
  ctx.arc(x, y, saucer * 0.97, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4f7a8c';
  ctx.lineWidth = unit * 0.05;
  ctx.beginPath();
  ctx.arc(x, y, saucer * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  // The cup, its handle, and the coffee with a leaf of milk foam.
  const cup = unit * 0.95;
  ctx.save();
  ctx.shadowColor = 'rgba(60, 40, 20, 0.3)';
  ctx.shadowBlur = unit * 0.3;
  ctx.shadowOffsetX = unit * 0.12;
  ctx.shadowOffsetY = unit * 0.16;
  ctx.fillStyle = '#fbf8f2';
  ctx.beginPath();
  ctx.arc(x, y, cup, 0, Math.PI * 2);
  ctx.fill();
  roundedRect(ctx, x + cup * 0.82, y - cup * 0.2, cup * 0.62, cup * 0.4, cup * 0.2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8e0d2';
  roundedRect(ctx, x + cup * 0.98, y - cup * 0.08, cup * 0.32, cup * 0.16, cup * 0.08);
  ctx.fill();
  const coffee = ctx.createRadialGradient(x - cup * 0.25, y - cup * 0.3, 0, x, y, cup * 0.82);
  coffee.addColorStop(0, '#b0754a');
  coffee.addColorStop(0.6, '#8a5432');
  coffee.addColorStop(1, '#5a311a');
  ctx.fillStyle = coffee;
  ctx.beginPath();
  ctx.arc(x, y, cup * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(250, 236, 212, 0.92)';
  ctx.beginPath();
  ctx.moveTo(x, y + cup * 0.5);
  ctx.bezierCurveTo(
    x - cup * 0.55,
    y + cup * 0.2,
    x - cup * 0.45,
    y - cup * 0.45,
    x,
    y - cup * 0.5,
  );
  ctx.bezierCurveTo(
    x + cup * 0.45,
    y - cup * 0.45,
    x + cup * 0.55,
    y + cup * 0.2,
    x,
    y + cup * 0.5,
  );
  ctx.fill();
  ctx.strokeStyle = '#a06a42';
  ctx.lineWidth = unit * 0.035;
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.moveTo(x, y + cup * 0.45);
    ctx.quadraticCurveTo(x + k * cup * 0.16, y, x + k * cup * 0.06, y - cup * 0.42);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = unit * 0.05;
  ctx.beginPath();
  ctx.arc(x, y, cup * 0.9, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
}

function paintSugarBowl(ctx: Ctx, x: number, y: number, unit: number): void {
  const r = unit * 0.85;
  ctx.save();
  ctx.shadowColor = 'rgba(60, 40, 20, 0.28)';
  ctx.shadowBlur = unit * 0.35;
  ctx.shadowOffsetX = unit * 0.12;
  ctx.shadowOffsetY = unit * 0.18;
  ctx.fillStyle = '#c86f4c';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const inner = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 0.85);
  inner.addColorStop(0, '#f6efe4');
  inner.addColorStop(1, '#d9cdbb');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  const cubes: [number, number, number][] = [
    [-0.28, -0.12, 0.3],
    [0.22, -0.25, -0.2],
    [0.05, 0.28, 0.6],
    [-0.2, 0.3, -0.5],
  ];
  for (const [dx, dy, angle] of cubes) {
    ctx.save();
    ctx.translate(x + dx * r, y + dy * r);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.fillRect(-r * 0.2 + 2, -r * 0.2 + 3, r * 0.4, r * 0.4);
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(-r * 0.2, -r * 0.2, r * 0.4, r * 0.4);
    ctx.fillStyle = 'rgba(200, 190, 175, 0.5)';
    ctx.fillRect(-r * 0.2, r * 0.12, r * 0.4, r * 0.08);
    ctx.restore();
  }
}

/**
 * Sun through a tall window: the scene a shade darker everywhere except a long patch of light
 * across the table and board, cut by the window bars, with leaves of a potted plant at its edge.
 */
function paintWindowLight(
  ctx: Ctx,
  w: number,
  h: number,
  layout: BoardLayout,
  look: Look,
  rng: Rng,
): void {
  const skew = h * 0.5;
  const paneTop = -h * 0.1;
  const paneLeft = -w * 0.02;
  const paneWidth = w * 0.58;
  const shadowAlpha = 0.2;
  // Everything outside the sunlit patch sits in the room's softer light.
  ctx.save();
  ctx.fillStyle = look.shade;
  ctx.globalAlpha = shadowAlpha;
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  const patch: [number, number][] = [
    [paneLeft, paneTop],
    [paneLeft + paneWidth, paneTop],
    [paneLeft + paneWidth + skew, h * 1.1],
    [paneLeft + skew, h * 1.1],
  ];
  ctx.moveTo(patch[0]![0], patch[0]![1]);
  for (let i = patch.length - 1; i >= 1; i--) ctx.lineTo(patch[i]![0], patch[i]![1]);
  ctx.closePath();
  ctx.fill('evenodd');
  ctx.restore();

  // The bars, soft-edged, slanting with the sun.
  const blurred = (draw: () => void, blur: number, alpha: number) => {
    ctx.save();
    ctx.shadowColor = `rgba(40, 30, 20, ${alpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = w * 2;
    ctx.translate(-w * 2, 0);
    ctx.fillStyle = '#000';
    draw();
    ctx.restore();
  };
  const bar = (fromX: number, width: number) => () => {
    ctx.beginPath();
    ctx.moveTo(fromX, paneTop);
    ctx.lineTo(fromX + width, paneTop);
    ctx.lineTo(fromX + width + skew, h * 1.1);
    ctx.lineTo(fromX + skew, h * 1.1);
    ctx.closePath();
    ctx.fill();
  };
  const mullion = layout.unit * 0.34;
  blurred(bar(paneLeft + paneWidth / 3, mullion), layout.unit * 0.22, 0.17);
  blurred(bar(paneLeft + (paneWidth * 2) / 3, mullion), layout.unit * 0.22, 0.17);
  const rail = (y: number) => () => {
    ctx.beginPath();
    const shift = ((y - paneTop) / (h * 1.1 - paneTop)) * skew;
    ctx.moveTo(paneLeft + shift, y);
    ctx.lineTo(paneLeft + paneWidth + shift, y);
    ctx.lineTo(paneLeft + paneWidth + shift + mullion * 0.4, y + mullion * 0.9);
    ctx.lineTo(paneLeft + shift + mullion * 0.4, y + mullion * 0.9);
    ctx.closePath();
    ctx.fill();
  };
  blurred(rail(h * 0.52), layout.unit * 0.22, 0.15);

  // A plant on the sill throws a few long leaves across the corner of the table.
  const leafBase = { x: -layout.unit * 0.6, y: h * 0.66 };
  blurred(
    () => {
      const leaves = 6;
      for (let i = 0; i < leaves; i++) {
        const angle = -0.75 + (i / (leaves - 1)) * 1.25 + rng.float(-0.08, 0.08);
        const reach = layout.unit * rng.float(3.0, 4.2);
        const stemEnd = {
          x: leafBase.x + Math.cos(angle) * reach * 0.45,
          y: leafBase.y + Math.sin(angle) * reach * 0.45,
        };
        const tip = {
          x: leafBase.x + Math.cos(angle) * reach,
          y: leafBase.y + Math.sin(angle) * reach,
        };
        ctx.lineWidth = layout.unit * 0.06;
        ctx.strokeStyle = '#000';
        ctx.beginPath();
        ctx.moveTo(leafBase.x, leafBase.y);
        ctx.lineTo(stemEnd.x, stemEnd.y);
        ctx.stroke();
        const length = Math.hypot(tip.x - stemEnd.x, tip.y - stemEnd.y);
        const nx = -(tip.y - stemEnd.y) / length;
        const ny = (tip.x - stemEnd.x) / length;
        const width = layout.unit * rng.float(0.42, 0.6);
        const mid = { x: (stemEnd.x + tip.x) / 2, y: (stemEnd.y + tip.y) / 2 };
        ctx.beginPath();
        ctx.moveTo(stemEnd.x, stemEnd.y);
        ctx.quadraticCurveTo(mid.x + nx * width, mid.y + ny * width, tip.x, tip.y);
        ctx.quadraticCurveTo(mid.x - nx * width, mid.y - ny * width, stemEnd.x, stemEnd.y);
        ctx.fill();
      }
    },
    layout.unit * 0.12,
    0.16,
  );
}

/** The study desk: walnut with long grain, and the leather blotter the board sits on. */
function paintDesk(
  ctx: Ctx,
  w: number,
  h: number,
  layout: BoardLayout,
  look: Look,
  rng: Rng,
): void {
  ctx.fillStyle = look.table.base;
  ctx.fillRect(0, 0, w, h);
  paintGrain(
    ctx,
    0,
    0,
    w,
    h,
    {
      direction: 'across',
      colour: look.table.grain,
      density: 16,
      wander: 9,
      figure: 1.6,
      pores: true,
    },
    rng,
  );
  // The blotter: oxblood leather with a stitched border, a little larger than the board.
  const { outer, unit } = layout;
  const margin = unit * 1.1;
  const x = outer.x - margin;
  const y = outer.y - margin * 0.7;
  const bw = outer.w + margin * 2;
  const bh = outer.h + margin * 1.4;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = unit * 0.6;
  ctx.shadowOffsetY = unit * 0.15;
  ctx.fillStyle = '#4a1a17';
  roundedRect(ctx, x, y, bw, bh, unit * 0.35);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundedRect(ctx, x, y, bw, bh, unit * 0.35);
  ctx.clip();
  const leather = ctx.createLinearGradient(x, y, x + bw, y + bh);
  leather.addColorStop(0, '#5c221d');
  leather.addColorStop(1, '#3a1310');
  ctx.fillStyle = leather;
  ctx.fillRect(x, y, bw, bh);
  for (let i = 0; i < (bw * bh) / 60; i++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 180, 150, 0.05)';
    ctx.fillRect(x + rng.float(0, bw), y + rng.float(0, bh), rng.float(1, 2.5), rng.float(1, 2.5));
  }
  ctx.restore();
  ctx.save();
  ctx.setLineDash([unit * 0.14, unit * 0.1]);
  ctx.strokeStyle = 'rgba(214, 160, 96, 0.55)';
  ctx.lineWidth = Math.max(1, unit * 0.03);
  roundedRect(
    ctx,
    x + unit * 0.22,
    y + unit * 0.22,
    bw - unit * 0.44,
    bh - unit * 0.44,
    unit * 0.2,
  );
  ctx.stroke();
  ctx.restore();

  paintInkwell(
    ctx,
    Math.max(unit * 1.5, x - unit * 0.6),
    outer.y + outer.h - unit * 1.2,
    unit,
    look,
  );
  paintPen(ctx, Math.max(unit * 1.2, x - unit * 0.4), layout.midY + unit * 1.2, unit, look);
}

/** A square glass inkwell with a brass cap set beside it. */
function paintInkwell(ctx: Ctx, x: number, y: number, unit: number, look: Look): void {
  const size = unit * 1.5;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = unit * 0.5;
  ctx.shadowOffsetX = -unit * 0.12;
  ctx.shadowOffsetY = unit * 0.22;
  ctx.fillStyle = 'rgba(70, 60, 54, 0.85)';
  roundedRect(ctx, x - size / 2, y - size / 2, size, size, unit * 0.22);
  ctx.fill();
  ctx.restore();
  const glass = ctx.createLinearGradient(x - size / 2, y - size / 2, x + size / 2, y + size / 2);
  glass.addColorStop(0, 'rgba(255, 230, 190, 0.45)');
  glass.addColorStop(0.4, 'rgba(90, 80, 72, 0.4)');
  glass.addColorStop(1, 'rgba(20, 16, 14, 0.6)');
  ctx.fillStyle = glass;
  roundedRect(ctx, x - size / 2, y - size / 2, size, size, unit * 0.22);
  ctx.fill();
  ctx.fillStyle = '#0b1424';
  ctx.beginPath();
  ctx.arc(x, y, size * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = look.board.metal;
  ctx.lineWidth = unit * 0.08;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 236, 200, 0.6)';
  ctx.lineWidth = unit * 0.04;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.4, y - size * 0.3);
  ctx.lineTo(x - size * 0.4, y + size * 0.1);
  ctx.stroke();
  const cap = ctx.createRadialGradient(
    x + size * 0.85,
    y - size * 0.45,
    0,
    x + size * 0.8,
    y - size * 0.4,
    size * 0.3,
  );
  cap.addColorStop(0, look.board.metalShine);
  cap.addColorStop(0.5, look.board.metal);
  cap.addColorStop(1, look.board.metalDeep);
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(x + size * 0.8, y - size * 0.42, size * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

function paintPen(ctx: Ctx, x: number, y: number, unit: number, look: Look): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = unit * 0.25;
  ctx.shadowOffsetY = unit * 0.12;
  const body = ctx.createLinearGradient(0, -unit * 0.16, 0, unit * 0.16);
  body.addColorStop(0, '#3a3a44');
  body.addColorStop(0.4, '#15151a');
  body.addColorStop(1, '#050507');
  ctx.fillStyle = body;
  roundedRect(ctx, -unit * 1.6, -unit * 0.14, unit * 2.6, unit * 0.28, unit * 0.14);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  ctx.fillStyle = look.board.metal;
  ctx.fillRect(unit * 0.25, -unit * 0.15, unit * 0.12, unit * 0.3);
  ctx.beginPath();
  ctx.moveTo(unit * 1.0, -unit * 0.11);
  ctx.lineTo(unit * 1.5, 0);
  ctx.lineTo(unit * 1.0, unit * 0.11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The lamp's pool: warm and bright over the board, falling away into the dark of the room. */
function paintLampFalloff(ctx: Ctx, w: number, h: number, layout: BoardLayout, look: Look): void {
  const cx = layout.outer.x + layout.outer.w * look.light.x;
  const cy = layout.outer.y + layout.outer.h * look.light.y;
  const reach = Math.max(w, h) * look.light.reach;
  const falloff = ctx.createRadialGradient(cx, cy, reach * 0.18, cx, cy, reach);
  falloff.addColorStop(0, 'rgba(0, 0, 0, 0)');
  falloff.addColorStop(0.45, 'rgba(6, 3, 2, 0.32)');
  falloff.addColorStop(0.75, 'rgba(6, 3, 2, 0.62)');
  falloff.addColorStop(1, look.vignette);
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, w, h);
}

/** The lamp's warmth added on top of the board: drawn with `lighter`, every frame is cheap. */
export function lampGlow(ctx: Ctx, layout: BoardLayout, look: Look, strength: number): void {
  if (!look.dark) return;
  const cx = layout.outer.x + layout.outer.w * look.light.x;
  const cy = layout.outer.y + layout.outer.h * look.light.y;
  const r = layout.outer.w * 0.5;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  glow.addColorStop(0, `rgba(255, 190, 110, ${0.3 * strength})`);
  glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}
