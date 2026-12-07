import { createRng, type Rng } from '@usr-games/kit';
import { type BoardLayout, pointGeometry, type Rect } from './layout';
import type { Look } from './look';
import { layer, paintGrain, paintSheen, roundedRect } from './wood';

/**
 * The board itself, painted once per size and look into a cached layer: a mitred frame with
 * its grain running along each rail, the field a shade lower than the frame, the twenty-four
 * points inlaid in two woods with a fine seam round each, the bar with two brass hinges (it is
 * a folding board), the tray for borne-off checkers, and the point numbers engraved in the
 * frame from your seat.
 */

type Ctx = CanvasRenderingContext2D;

export interface BoardLayer {
  readonly canvas: HTMLCanvasElement;
  /** Screen position of the layer's top-left corner. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export function paintBoard(
  layout: BoardLayout,
  look: Look,
  scale: number,
  numerals: boolean,
): BoardLayer {
  const margin = layout.unit * 0.9;
  const { outer } = layout;
  const canvas = layer((outer.w + margin * 2) * scale, (outer.h + margin * 2) * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(margin - outer.x, margin - outer.y);
  const rng = createRng(`homeward-board-${look.id}`);
  castShadow(ctx, layout, look);
  paintFrame(ctx, layout, look, rng);
  for (const field of [layout.leftField, layout.rightField])
    paintField(ctx, field, layout, look, rng);
  for (let point = 1; point <= 24; point++) paintPoint(ctx, layout, look, point, rng);
  paintFieldDepth(ctx, layout, look);
  paintBar(ctx, layout, look, rng);
  paintTray(ctx, layout, look, rng);
  if (numerals) paintNumerals(ctx, layout, look);
  return { canvas, x: outer.x - margin, y: outer.y - margin, scale };
}

function castShadow(ctx: Ctx, layout: BoardLayout, look: Look): void {
  const { outer, unit } = layout;
  ctx.save();
  ctx.shadowColor = `rgba(0, 0, 0, ${look.castShadow.alpha})`;
  ctx.shadowBlur = look.castShadow.blur * 2.2;
  ctx.shadowOffsetX = look.castShadow.dx * 1.4;
  ctx.shadowOffsetY = look.castShadow.dy * 1.4;
  ctx.fillStyle = look.board.frameDeep;
  roundedRect(ctx, outer.x, outer.y, outer.w, outer.h, unit * 0.28);
  ctx.fill();
  ctx.restore();
}

/** Four rails mitred at the corners, each with grain along its length. */
function paintFrame(ctx: Ctx, layout: BoardLayout, look: Look, rng: Rng): void {
  const { outer, unit, field, tray } = layout;
  const inner = { x: field.x, y: field.y, w: tray.x + tray.w - field.x, h: field.h };
  const radius = unit * 0.28;
  ctx.save();
  roundedRect(ctx, outer.x, outer.y, outer.w, outer.h, radius);
  ctx.clip();
  ctx.fillStyle = look.board.frame;
  ctx.fillRect(outer.x, outer.y, outer.w, outer.h);

  const rails: { shape: [number, number][]; direction: 'across' | 'down' }[] = [
    {
      shape: [
        [outer.x, outer.y],
        [outer.x + outer.w, outer.y],
        [inner.x + inner.w, inner.y],
        [inner.x, inner.y],
      ],
      direction: 'across',
    },
    {
      shape: [
        [outer.x, outer.y + outer.h],
        [outer.x + outer.w, outer.y + outer.h],
        [inner.x + inner.w, inner.y + inner.h],
        [inner.x, inner.y + inner.h],
      ],
      direction: 'across',
    },
    {
      shape: [
        [outer.x, outer.y],
        [inner.x, inner.y],
        [inner.x, inner.y + inner.h],
        [outer.x, outer.y + outer.h],
      ],
      direction: 'down',
    },
    {
      shape: [
        [outer.x + outer.w, outer.y],
        [inner.x + inner.w, inner.y],
        [inner.x + inner.w, inner.y + inner.h],
        [outer.x + outer.w, outer.y + outer.h],
      ],
      direction: 'down',
    },
  ];
  for (const rail of rails) {
    ctx.save();
    ctx.beginPath();
    rail.shape.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.clip();
    paintGrain(
      ctx,
      outer.x,
      outer.y,
      outer.w,
      outer.h,
      {
        direction: rail.direction,
        colour: look.board.frameGrain,
        density: 34,
        wander: 3.5,
        figure: 2.5,
        pores: true,
      },
      rng,
    );
    ctx.restore();
    // The mitre seam, a hair darker.
    ctx.strokeStyle = look.board.inlayLine;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rail.shape[0]![0], rail.shape[0]![1]);
    ctx.lineTo(rail.shape[3]![0], rail.shape[3]![1]);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // The divider between the right half and the tray is frame wood too.
  const divider = {
    x: layout.rightField.x + layout.rightField.w,
    y: field.y,
    w: tray.x - (layout.rightField.x + layout.rightField.w),
    h: field.h,
  };
  ctx.fillStyle = look.board.frame;
  ctx.fillRect(divider.x, divider.y, divider.w, divider.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(divider.x, divider.y, divider.w, divider.h);
  ctx.clip();
  paintGrain(
    ctx,
    divider.x,
    divider.y,
    divider.w,
    divider.h,
    { direction: 'down', colour: look.board.frameGrain, density: 40, wander: 1.5 },
    rng,
  );
  ctx.restore();

  paintSheen(ctx, outer.x, outer.y, outer.w, outer.h, look.board.frameLight, 'rgba(0, 0, 0, 0.22)');
  ctx.restore();

  // A rounded edge: light along the top and left, shade along the bottom and right.
  ctx.save();
  roundedRect(ctx, outer.x + 1.5, outer.y + 1.5, outer.w - 3, outer.h - 3, radius);
  ctx.lineWidth = 3;
  const edge = ctx.createLinearGradient(outer.x, outer.y, outer.x + outer.w, outer.y + outer.h);
  edge.addColorStop(0, look.board.frameLight);
  edge.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  edge.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.restore();
}

function paintField(ctx: Ctx, field: Rect, _layout: BoardLayout, look: Look, rng: Rng): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(field.x, field.y, field.w, field.h);
  ctx.clip();
  const base = ctx.createLinearGradient(field.x, field.y, field.x, field.y + field.h);
  base.addColorStop(0, look.board.field);
  base.addColorStop(0.5, look.board.fieldDeep);
  base.addColorStop(1, look.board.field);
  ctx.fillStyle = base;
  ctx.fillRect(field.x, field.y, field.w, field.h);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = look.board.field;
  ctx.fillRect(field.x, field.y, field.w, field.h);
  ctx.globalAlpha = 1;
  paintGrain(
    ctx,
    field.x,
    field.y,
    field.w,
    field.h,
    {
      direction: 'down',
      colour: look.board.fieldGrain,
      density: 30,
      wander: 2.5,
      figure: 1.2,
      pores: true,
    },
    rng,
  );
  ctx.restore();
}

/** One inlaid point: its own wood with the grain running to the tip, and a seam all round. */
function paintPoint(ctx: Ctx, layout: BoardLayout, look: Look, point: number, rng: Rng): void {
  const geometry = pointGeometry(layout, point);
  const warm = point % 2 === 1;
  const { base, tip, halfWidth } = geometry;
  const inset = layout.unit * 0.05;
  const left = base.x - halfWidth + inset;
  const right = base.x + halfWidth - inset;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left, base.y);
  ctx.lineTo(right, base.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.closePath();
  const fill = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
  fill.addColorStop(0, warm ? look.board.pointWarm : look.board.pointPale);
  fill.addColorStop(1, warm ? look.board.pointWarmDeep : look.board.pointPaleDeep);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const top = Math.min(base.y, tip.y);
  paintGrain(
    ctx,
    left,
    top,
    right - left,
    layout.pointLength,
    {
      direction: 'down',
      colour: warm ? 'rgba(40, 14, 4, 0.22)' : 'rgba(150, 110, 60, 0.11)',
      density: 60,
      wander: 1.2,
      pores: true,
    },
    rng,
  );
  // The light from the window or the lamp picks out a soft sheen along each inlay.
  const sheen = ctx.createLinearGradient(left, 0, right, 0);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.10)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, right - left, layout.pointLength);
  ctx.restore();
  ctx.strokeStyle = look.board.inlayLine;
  ctx.lineWidth = Math.max(1, layout.unit * 0.022);
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/** The field sits a little below the frame: shade along its top and left inner edges. */
function paintFieldDepth(ctx: Ctx, layout: BoardLayout, look: Look): void {
  const depth = layout.unit * 0.22;
  for (const field of [layout.leftField, layout.rightField, layout.tray]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(field.x, field.y, field.w, field.h);
    ctx.clip();
    const strength = look.dark ? 0.55 : 0.32;
    const topShade = ctx.createLinearGradient(0, field.y, 0, field.y + depth);
    topShade.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    topShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topShade;
    ctx.fillRect(field.x, field.y, field.w, depth);
    const leftShade = ctx.createLinearGradient(field.x, 0, field.x + depth, 0);
    leftShade.addColorStop(0, `rgba(0, 0, 0, ${strength * 0.8})`);
    leftShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = leftShade;
    ctx.fillRect(field.x, field.y, depth, field.h);
    const lip = ctx.createLinearGradient(0, field.y + field.h - depth * 0.4, 0, field.y + field.h);
    lip.addColorStop(0, 'rgba(255, 255, 255, 0)');
    lip.addColorStop(1, look.dark ? 'rgba(255, 190, 120, 0.12)' : 'rgba(255, 250, 235, 0.35)');
    ctx.fillStyle = lip;
    ctx.fillRect(field.x, field.y + field.h - depth * 0.4, field.w, depth * 0.4);
    ctx.restore();
  }
}

/** The raised bar down the middle, with a brass hinge near each end. */
function paintBar(ctx: Ctx, layout: BoardLayout, look: Look, rng: Rng): void {
  const { bar, unit } = layout;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = unit * 0.25;
  ctx.fillStyle = look.board.bar;
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(bar.x, bar.y, bar.w, bar.h);
  ctx.clip();
  paintGrain(
    ctx,
    bar.x,
    bar.y,
    bar.w,
    bar.h,
    {
      direction: 'down',
      colour: look.board.frameGrain,
      density: 36,
      wander: 2,
      figure: 3,
      pores: true,
    },
    rng,
  );
  const round = ctx.createLinearGradient(bar.x, 0, bar.x + bar.w, 0);
  round.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
  round.addColorStop(0.18, look.board.frameLight);
  round.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  round.addColorStop(0.85, 'rgba(0, 0, 0, 0.12)');
  round.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = round;
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.globalAlpha = 1;
  // The fold down the middle of the bar.
  ctx.strokeStyle = look.board.barDeep;
  ctx.lineWidth = Math.max(1, unit * 0.03);
  ctx.beginPath();
  ctx.moveTo(bar.x + bar.w / 2, bar.y);
  ctx.lineTo(bar.x + bar.w / 2, bar.y + bar.h);
  ctx.stroke();
  ctx.restore();
  for (const y of [bar.y + unit * 1.2, bar.y + bar.h - unit * 1.2])
    paintHinge(ctx, bar.x + bar.w / 2, y, unit, look);
}

function paintHinge(ctx: Ctx, cx: number, cy: number, unit: number, look: Look): void {
  const w = unit * 0.62;
  const h = unit * 0.95;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = unit * 0.12;
  ctx.shadowOffsetY = unit * 0.04;
  const plate = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
  plate.addColorStop(0, look.board.metalShine);
  plate.addColorStop(0.3, look.board.metal);
  plate.addColorStop(1, look.board.metalDeep);
  ctx.fillStyle = plate;
  roundedRect(ctx, cx - w / 2, cy - h / 2, w, h, unit * 0.08);
  ctx.fill();
  ctx.restore();
  // The knuckle down the middle and four screws.
  ctx.fillStyle = look.board.metalDeep;
  ctx.fillRect(cx - unit * 0.05, cy - h / 2, unit * 0.1, h);
  ctx.fillStyle = look.board.metalShine;
  ctx.globalAlpha = 0.6;
  ctx.fillRect(cx - unit * 0.02, cy - h / 2, unit * 0.03, h);
  ctx.globalAlpha = 1;
  for (const dx of [-w * 0.28, w * 0.28]) {
    for (const dy of [-h * 0.3, h * 0.3]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, unit * 0.065, 0, Math.PI * 2);
      ctx.fillStyle = look.board.metalDeep;
      ctx.fill();
      ctx.strokeStyle = look.board.metalShine;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + dx - unit * 0.04, cy + dy);
      ctx.lineTo(cx + dx + unit * 0.04, cy + dy);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

/** The tray: a recess of darker wood, split in two, yours below and the rival's above. */
function paintTray(ctx: Ctx, layout: BoardLayout, look: Look, rng: Rng): void {
  const { tray, unit } = layout;
  ctx.save();
  ctx.beginPath();
  ctx.rect(tray.x, tray.y, tray.w, tray.h);
  ctx.clip();
  const fill = ctx.createLinearGradient(tray.x, 0, tray.x + tray.w, 0);
  fill.addColorStop(0, look.board.trayDeep);
  fill.addColorStop(0.4, look.board.tray);
  fill.addColorStop(1, look.board.trayDeep);
  ctx.fillStyle = fill;
  ctx.fillRect(tray.x, tray.y, tray.w, tray.h);
  paintGrain(
    ctx,
    tray.x,
    tray.y,
    tray.w,
    tray.h,
    { direction: 'down', colour: look.board.frameGrain, density: 40, wander: 1.5, pores: true },
    rng,
  );
  ctx.restore();
  // A thin rail across the middle separates the two stacks.
  const railY = layout.midY;
  ctx.fillStyle = look.board.frame;
  ctx.fillRect(tray.x, railY - unit * 0.07, tray.w, unit * 0.14);
  ctx.fillStyle = look.board.frameLight;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(tray.x, railY - unit * 0.07, tray.w, unit * 0.03);
  ctx.globalAlpha = 1;
}

/** Point numbers from your seat, engraved small in the rails above and below the points. */
function paintNumerals(ctx: Ctx, layout: BoardLayout, look: Look): void {
  const { unit, outer, field } = layout;
  const size = Math.max(9, unit * 0.24);
  ctx.save();
  ctx.font = `600 ${size}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let point = 1; point <= 24; point++) {
    const geometry = pointGeometry(layout, point);
    const y =
      geometry.direction === 1
        ? (field.y + field.h + outer.y + outer.h) / 2
        : (outer.y + field.y) / 2;
    // Engraved: a dark cut with a light lower lip.
    ctx.fillStyle = look.dark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(255, 240, 210, 0.35)';
    ctx.fillText(String(point), geometry.base.x, y + 1);
    ctx.fillStyle = look.board.numerals;
    ctx.globalAlpha = look.dark ? 0.8 : 0.92;
    ctx.fillText(String(point), geometry.base.x, y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
