import { BAR, OFF, type Side } from '../engine/board';

/**
 * Where everything sits on the board, measured in the width of one point (`unit`). The board
 * is laid out the way a player sees it from the bottom seat: your home board bottom right
 * (points 1–6 from right to left), your outer board bottom left (7–12), the rival's outer
 * board top left (13–18) and home top right (19–24), the bar between the halves and the tray
 * for borne-off checkers at the right. You travel 24 → 1, round the board anticlockwise.
 */

export interface Point2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Proportions, in units. */
const FRAME = 0.42;
const PAD = 0.12;
const BAR_WIDTH = 1.04;
const DIVIDER = 0.3;
const TRAY = 1.3;
const POINT_LENGTH = 5.0;
const GAP = 1.5;
const CHECKER = 0.94;

export const BOARD_ASPECT =
  (2 * FRAME + 12 + 4 * PAD + BAR_WIDTH + DIVIDER + TRAY) /
  (2 * FRAME + 2 * PAD + 2 * POINT_LENGTH + GAP);

export interface BoardLayout {
  readonly outer: Rect;
  readonly unit: number;
  readonly checker: number;
  readonly leftField: Rect;
  readonly rightField: Rect;
  readonly bar: Rect;
  readonly tray: Rect;
  /** The whole playing surface inside the frame, both halves and the bar. */
  readonly field: Rect;
  readonly pointLength: number;
  readonly midY: number;
}

/** The largest board of the right shape that fits the area, centred in it. */
export function fitBoard(area: Rect): BoardLayout {
  let w = area.w;
  let h = w / BOARD_ASPECT;
  if (h > area.h) {
    h = area.h;
    w = h * BOARD_ASPECT;
  }
  const outer = { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
  return layoutFor(outer);
}

export function layoutFor(outer: Rect): BoardLayout {
  const unit = outer.h / (2 * FRAME + 2 * PAD + 2 * POINT_LENGTH + GAP);
  const top = outer.y + FRAME * unit;
  const fieldHeight = (2 * PAD + 2 * POINT_LENGTH + GAP) * unit;
  const halfWidth = (6 + 2 * PAD) * unit;
  const leftField = { x: outer.x + FRAME * unit, y: top, w: halfWidth, h: fieldHeight };
  const bar = { x: leftField.x + halfWidth, y: top, w: BAR_WIDTH * unit, h: fieldHeight };
  const rightField = { x: bar.x + bar.w, y: top, w: halfWidth, h: fieldHeight };
  const tray = {
    x: rightField.x + halfWidth + DIVIDER * unit,
    y: top,
    w: TRAY * unit,
    h: fieldHeight,
  };
  return {
    outer,
    unit,
    checker: CHECKER * unit,
    leftField,
    rightField,
    bar,
    tray,
    field: { x: leftField.x, y: top, w: rightField.x + halfWidth - leftField.x, h: fieldHeight },
    pointLength: POINT_LENGTH * unit,
    midY: top + fieldHeight / 2,
  };
}

/** A point's triangle: its base centre on the edge, its tip, and which way it points. */
export interface PointGeometry {
  readonly base: Point2;
  readonly tip: Point2;
  /** +1 for a point rising from the bottom edge, −1 for one hanging from the top. */
  readonly direction: 1 | -1;
  readonly halfWidth: number;
}

/** Geometry of a point, numbered from the bottom seat (side 0). */
export function pointGeometry(layout: BoardLayout, point: number): PointGeometry {
  const { unit, leftField, rightField } = layout;
  const pad = PAD * unit;
  let column: number;
  let field: Rect;
  let bottom: boolean;
  if (point <= 6) {
    field = rightField;
    column = 6 - point;
    bottom = true;
  } else if (point <= 12) {
    field = leftField;
    column = 12 - point;
    bottom = true;
  } else if (point <= 18) {
    field = leftField;
    column = point - 13;
    bottom = false;
  } else {
    field = rightField;
    column = point - 19;
    bottom = false;
  }
  const x = field.x + pad + (column + 0.5) * unit;
  const edge = bottom ? field.y + field.h - pad : field.y + pad;
  const direction = bottom ? 1 : -1;
  return {
    base: { x, y: edge },
    tip: { x, y: edge - direction * layout.pointLength },
    direction,
    halfWidth: unit / 2,
  };
}

/** Our point number for a side's own point: side 1 counts from the top seat. */
export function boardPoint(side: Side, point: number): number {
  return side === 0 ? point : 25 - point;
}

/** The step between stacked checkers: full size up to five, then squeezed to fit. */
function stackStep(layout: BoardLayout, count: number, room: number): number {
  const d = layout.checker;
  if (count <= 5) return d;
  return Math.max(d * 0.28, (room - d) / (count - 1));
}

/**
 * Where the `index`-th checker (0 nearest the edge) of a stack of `count` sits, for a side's
 * own point number (1–24), the bar (25) or the tray (0).
 */
export function checkerSpot(
  layout: BoardLayout,
  side: Side,
  point: number,
  index: number,
  count: number,
): Point2 {
  const d = layout.checker;
  if (point === BAR) {
    // Your checkers wait on the upper half of the bar, beside the rival's home where they
    // must come back in; the rival's on the lower half.
    const step = stackStep(layout, count, layout.pointLength - d * 0.6);
    const x = layout.bar.x + layout.bar.w / 2;
    const offset = d * 0.85 + index * step;
    return { x, y: side === 0 ? layout.midY - offset : layout.midY + offset };
  }
  if (point === OFF) {
    const slab = trayStep(layout);
    const x = layout.tray.x + layout.tray.w / 2;
    const bottom = layout.tray.y + layout.tray.h - layout.unit * 0.22;
    const topEdge = layout.tray.y + layout.unit * 0.22;
    return { x, y: side === 0 ? bottom - (index + 0.5) * slab : topEdge + (index + 0.5) * slab };
  }
  const geometry = pointGeometry(layout, boardPoint(side, point));
  const step = stackStep(layout, count, layout.pointLength * 1.04);
  return {
    x: geometry.base.x,
    y: geometry.base.y - geometry.direction * (d / 2 + index * step),
  };
}

/** The thickness of one borne-off checker standing on edge in the tray. */
export function trayStep(layout: BoardLayout): number {
  return Math.min(layout.unit * 0.3, (layout.tray.h / 2 - layout.unit * 0.4) / 15);
}

/** Where a side's dice come to rest: the middle band of the half it plays from. */
export function diceArea(layout: BoardLayout, side: Side): Rect {
  const field = side === 0 ? layout.rightField : layout.leftField;
  const band = layout.unit * 1.5;
  return {
    x: field.x + layout.unit * 0.5,
    y: layout.midY - band,
    w: field.w - layout.unit,
    h: band * 2,
  };
}

/** The point (1–24 from the bottom seat), bar or tray under a screen position, if any. */
export function hitTest(
  layout: BoardLayout,
  at: Point2,
): { kind: 'point'; point: number } | { kind: 'bar' } | { kind: 'tray' } | null {
  const { field, bar, tray } = layout;
  if (at.x >= tray.x && at.x <= tray.x + tray.w && at.y >= tray.y && at.y <= tray.y + tray.h) {
    return { kind: 'tray' };
  }
  if (at.y < field.y || at.y > field.y + field.h) return null;
  if (at.x >= bar.x && at.x <= bar.x + bar.w) return { kind: 'bar' };
  for (let point = 1; point <= 24; point++) {
    const geometry = pointGeometry(layout, point);
    if (Math.abs(at.x - geometry.base.x) > geometry.halfWidth) continue;
    const upper = geometry.direction === -1;
    if (upper ? at.y <= layout.midY : at.y > layout.midY) return { kind: 'point', point };
  }
  return null;
}
