import { BAR, OFF, type Position, type Side } from '../engine/board';
import { lampGlow, paintRoom, type RoomLayers } from './backdrop';
import { type BoardLayer, paintBoard } from './board';
import { CheckerSprites } from './checkers';
import { drawDie, drawDieShadow, type DieFrame, poseAt, type Throw } from './dice';
import {
  boardPoint,
  type BoardLayout,
  checkerSpot,
  fitBoard,
  type Point2,
  pointGeometry,
  type Rect,
  trayStep,
} from './layout';
import type { Look } from './look';
import { roundedRect } from './wood';

/**
 * One frame of the table, described as data (`Scene`) and drawn by `TableView`. The game's
 * director builds a scene every frame from the engine's state and its own animations; the hero
 * frames and the demo build theirs by hand. Static checkers come from the position; checkers
 * in flight or in the hand are `movers`, taken out of their stacks with `lifted`.
 */

type Ctx = CanvasRenderingContext2D;

export interface Mover {
  readonly side: Side;
  readonly x: number;
  readonly y: number;
  readonly lift: number;
  readonly variant?: number;
  /** Where it was a moment ago, oldest first: drawn as fading copies along its path. */
  readonly trail?: readonly Point2[];
}

/** A place a picked-up checker may go, with the die (or dice) that take it there. */
export interface TargetMark {
  /** Board point 1–24 from the bottom seat, or 0 for the tray (bearing off). */
  readonly point: number;
  readonly label: string;
  readonly hits?: boolean;
}

export interface Arrow {
  readonly from: Point2;
  readonly to: Point2;
}

export interface DiceView {
  readonly roll: Throw;
  readonly side: Side;
  /** Seconds since the throw; past its end the dice rest. */
  readonly time: number;
  /** Dice already used this turn are drawn faded. */
  readonly used: readonly boolean[];
}

export interface CubeView {
  readonly value: number;
  readonly owner: Side | null;
  /** 0–1 while an offer is on the table: the cube lifts and glows. */
  readonly offer: number;
}

export interface Scene {
  readonly look: Look;
  readonly time: number;
  readonly position: Position;
  /** Checkers taken out of their stacks because a mover is drawing them. */
  readonly lifted: readonly { side: Side; point: number; count: number }[];
  readonly movers: readonly Mover[];
  readonly selected: { side: Side; point: number } | null;
  readonly targets: readonly TargetMark[];
  readonly arrows: readonly Arrow[];
  readonly dice: DiceView | null;
  readonly cube: CubeView | null;
  /** The home wave, 0–1: the points light up from the far end to home. */
  readonly wave: number | null;
  /** The loser's stacks shiver (a gammon). */
  readonly wobble: number;
  /** 0–1 as the last borne-off checkers settle in the tray, bouncing on the ones below. */
  readonly cascade: number;
  /** A keyboard cursor over a point, drawn as a ring. */
  readonly cursor: number | null;
  readonly reducedMotion: boolean;
}

export function emptyScene(look: Look, position: Position): Scene {
  return {
    look,
    time: 0,
    position,
    lifted: [],
    movers: [],
    selected: null,
    targets: [],
    arrows: [],
    dice: null,
    cube: { value: 1, owner: null, offer: 0 },
    wave: null,
    wobble: 0,
    cascade: 0,
    cursor: null,
    reducedMotion: false,
  };
}

/**
 * The design sheet: everything is laid out on a 1920 × 1080 sheet, scaled to fit the window and
 * centred. The panels (HTML) use the same transform as the board, so they always line up.
 */
export const SHEET = { width: 1920, height: 1080 };

/** Where the board may sit on the sheet; the panels keep to the sides. */
export const BOARD_AREA: Rect = { x: 300, y: 50, w: 1220, h: 980 };

export interface SheetTransform {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

export function sheetTransform(width: number, height: number): SheetTransform {
  const scale = Math.min(width / SHEET.width, height / SHEET.height);
  return { scale, x: (width - SHEET.width * scale) / 2, y: (height - SHEET.height * scale) / 2 };
}

export class TableView {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: Ctx;
  private width = 0;
  private height = 0;
  private scale = 1;
  private layoutCache: BoardLayout | null = null;
  private room: RoomLayers | null = null;
  private board: BoardLayer | null = null;
  private sprites: CheckerSprites | null = null;
  private cachedLook: Look | null = null;
  /** A size fixed by the caller (posters), instead of the canvas's place on the page. */
  private fixed: { width: number; height: number; scale: number } | null = null;

  constructor(host: HTMLElement | null) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'hw-table';
    this.canvas.setAttribute('aria-hidden', 'true');
    host?.prepend(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
  }

  /** A table drawn off the page at a set size, for key art. */
  static offscreen(width: number, height: number, scale: number): TableView {
    const view = new TableView(null);
    view.fixed = { width, height, scale };
    return view;
  }

  /** The sheet's place in the window, for the panels to follow. */
  get sheet(): SheetTransform {
    this.ensureSize();
    return sheetTransform(this.width, this.height);
  }

  get layout(): BoardLayout {
    this.ensureSize();
    return this.layoutCache!;
  }

  /** Forget cached layers (a resize or a new look). */
  invalidate(): void {
    this.layoutCache = null;
    this.room = null;
    this.board = null;
    this.sprites = null;
  }

  private ensureSize(): void {
    const rect = this.fixed ?? this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const scale = this.fixed?.scale ?? Math.min(2, window.devicePixelRatio || 1);
    if (width !== this.width || height !== this.height || scale !== this.scale) {
      this.width = width;
      this.height = height;
      this.scale = scale;
      this.canvas.width = Math.round(width * scale);
      this.canvas.height = Math.round(height * scale);
      this.invalidate();
    }
    if (!this.layoutCache) {
      const sheet = sheetTransform(width, height);
      this.layoutCache = fitBoard({
        x: sheet.x + BOARD_AREA.x * sheet.scale,
        y: sheet.y + BOARD_AREA.y * sheet.scale,
        w: BOARD_AREA.w * sheet.scale,
        h: BOARD_AREA.h * sheet.scale,
      });
    }
  }

  private ensureLayers(look: Look): void {
    if (this.cachedLook !== look) {
      this.room = null;
      this.board = null;
      this.sprites = null;
      this.cachedLook = look;
    }
    const layout = this.layoutCache!;
    this.room ??= paintRoom(this.width, this.height, layout, look, this.scale);
    this.board ??= paintBoard(layout, look, this.scale, true);
    if (!this.sprites || !this.sprites.matches(look, layout.checker, this.scale)) {
      this.sprites = new CheckerSprites(look, layout.checker, this.scale);
    }
  }

  render(scene: Scene): void {
    this.ensureSize();
    this.ensureLayers(scene.look);
    const ctx = this.ctx;
    const layout = this.layoutCache!;
    const sprites = this.sprites!;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.drawImage(this.room!.table, 0, 0, this.width, this.height);
    const board = this.board!;
    ctx.drawImage(
      board.canvas,
      board.x,
      board.y,
      board.canvas.width / board.scale,
      board.canvas.height / board.scale,
    );
    if (scene.cube) drawCube(ctx, layout, scene.look, scene.cube, scene.time);
    if (scene.wave !== null) drawWave(ctx, layout, scene.look, scene.wave);
    drawTargets(ctx, layout, scene, false);
    drawCheckers(ctx, layout, sprites, scene);
    drawTargets(ctx, layout, scene, true);
    if (scene.dice) drawDice(ctx, scene.look, scene.dice);
    for (const mover of scene.movers) {
      if (mover.trail && mover.trail.length > 0) drawStreak(ctx, layout, scene, mover);
      if (mover.lift >= 0.9 && scene.selected) drawHandGlow(ctx, layout, scene, mover);
      sprites.draw(ctx, mover.side, mover.variant ?? 2, mover.x, mover.y, mover.lift);
    }
    lampGlow(ctx, layout, scene.look, 1);
    ctx.drawImage(this.room!.light, 0, 0, this.width, this.height);
    drawArrows(ctx, layout, scene);
    drawBadges(ctx, layout, scene);
    if (scene.cursor !== null) drawCursor(ctx, layout, scene.look, scene.cursor, scene.time);
  }
}

/** A checker in flight leaves a soft, tapering streak along the path it came by. */
function drawStreak(ctx: Ctx, layout: BoardLayout, scene: Scene, mover: Mover): void {
  const path = [...mover.trail!, { x: mover.x, y: mover.y }];
  const width = layout.checker * 0.42;
  // One filled ribbon, narrow at the tail and checker-wide at the head, so nothing overlaps.
  const left: Point2[] = [];
  const right: Point2[] = [];
  path.forEach((at, i) => {
    const before = path[Math.max(0, i - 1)]!;
    const after = path[Math.min(path.length - 1, i + 1)]!;
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const nx = -(after.y - before.y) / length;
    const ny = (after.x - before.x) / length;
    const half = width * (i / (path.length - 1)) ** 0.8;
    left.push({ x: at.x + nx * half, y: at.y + ny * half });
    right.push({ x: at.x - nx * half, y: at.y - ny * half });
  });
  const tail = path[0]!;
  const gradient = ctx.createLinearGradient(tail.x, tail.y, mover.x, mover.y);
  gradient.addColorStop(0, withAlpha(scene.look.glow.wave, 0));
  gradient.addColorStop(1, withAlpha(scene.look.glow.wave, scene.look.dark ? 0.45 : 0.6));
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.beginPath();
  left.forEach((at, i) => (i === 0 ? ctx.moveTo(at.x, at.y) : ctx.lineTo(at.x, at.y)));
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i]!.x, right[i]!.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A checker in the hand gets a soft ring of the selection light beneath it. */
function drawHandGlow(ctx: Ctx, layout: BoardLayout, scene: Scene, mover: Mover): void {
  const r = layout.checker * 0.62;
  const glow = ctx.createRadialGradient(mover.x, mover.y, r * 0.6, mover.x, mover.y, r * 1.35);
  glow.addColorStop(0, withAlpha(scene.look.glow.selected, 0.55));
  glow.addColorStop(1, withAlpha(scene.look.glow.selected, 0));
  ctx.save();
  ctx.globalCompositeOperation = scene.look.dark ? 'lighter' : 'source-over';
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(mover.x, mover.y, r * 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function liftedCount(scene: Scene, side: Side, point: number): number {
  let count = 0;
  for (const entry of scene.lifted)
    if (entry.side === side && entry.point === point) count += entry.count;
  return count;
}

function drawCheckers(ctx: Ctx, layout: BoardLayout, sprites: CheckerSprites, scene: Scene): void {
  const order: Side[] = [1, 0];
  for (const side of order) {
    const points = scene.position.sides[side];
    for (let point = 1; point <= BAR; point++) {
      const count = points[point]! - liftedCount(scene, side, point);
      for (let index = 0; index < count; index++) {
        const at = checkerSpot(layout, side, point, index, count);
        const shiver =
          side === 1 && scene.wobble > 0 && point <= 24
            ? wobbleOffset(scene, layout, point, index)
            : 0;
        sprites.draw(ctx, side, point * 3 + index, at.x + shiver, at.y, 0);
      }
      if (side === 1 && scene.wobble > 0 && count >= 2 && point <= 24) {
        drawWobbleMarks(ctx, layout, scene, checkerSpot(layout, side, point, count - 1, count));
      }
    }
  }
  drawTray(ctx, layout, sprites, scene);
}

/** A gammon: the loser's stacks shiver, the top checkers most, like a table bumped in glee. */
function wobbleOffset(scene: Scene, layout: BoardLayout, point: number, index: number): number {
  const phase = scene.reducedMotion ? 1 : Math.sin(scene.time * 31 + point * 1.7 + index * 0.6);
  return phase * scene.wobble * layout.unit * 0.05 * (0.3 + index * 0.35);
}

/** Two small curved strokes beside the top of a shivering stack. */
function drawWobbleMarks(ctx: Ctx, layout: BoardLayout, scene: Scene, top: Point2): void {
  const r = layout.checker / 2;
  ctx.save();
  ctx.strokeStyle = scene.look.dark ? 'rgba(255, 220, 160, 0.75)' : 'rgba(60, 36, 16, 0.6)';
  ctx.lineWidth = Math.max(1.5, layout.unit * 0.035);
  ctx.lineCap = 'round';
  for (const sign of [-1, 1]) {
    for (const reach of [1.22, 1.42]) {
      ctx.beginPath();
      ctx.arc(
        top.x,
        top.y,
        r * reach,
        sign < 0 ? Math.PI * 0.85 : -Math.PI * 0.15,
        sign < 0 ? Math.PI * 1.15 : Math.PI * 0.15,
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Borne-off checkers stand on edge in the tray; a gammon makes the loser's stack shiver. */
function drawTray(ctx: Ctx, layout: BoardLayout, sprites: CheckerSprites, scene: Scene): void {
  const slab = trayStep(layout);
  const width = layout.tray.w * 0.78;
  for (const side of [0, 1] as const) {
    const count = scene.position.sides[side][OFF]! - liftedCount(scene, side, OFF);
    for (let index = 0; index < count; index++) {
      const at = checkerSpot(layout, side, OFF, index, count);
      // The newest slabs are still landing: they hang a little apart and slightly askew.
      const fromTop = count - 1 - index;
      const settle = scene.cascade > 0 && fromTop < 4 ? scene.cascade * (4 - fromTop) * 0.18 : 0;
      const away = side === 0 ? -1 : 1;
      ctx.save();
      ctx.translate(at.x + settle * slab * 0.8, at.y + away * settle * slab * 1.6);
      ctx.rotate(settle * 0.12 * (fromTop % 2 === 0 ? 1 : -1));
      sprites.drawSlab(ctx, side, 0, 0, width, slab);
      ctx.restore();
    }
  }
}

/** Legal targets: the point glows and a ghost checker shows where it would land. */
function drawTargets(ctx: Ctx, layout: BoardLayout, scene: Scene, ghosts: boolean): void {
  if (scene.targets.length === 0 && !scene.selected) return;
  const pulse = scene.reducedMotion ? 0.75 : 0.65 + 0.35 * Math.sin(scene.time * 4.2);
  const look = scene.look;
  if (!ghosts) {
    if (scene.selected && scene.selected.point !== BAR) {
      const geometry = pointGeometry(layout, boardPoint(scene.selected.side, scene.selected.point));
      glowPoint(ctx, layout, geometry, look.glow.selected, 0.45);
    }
    for (const target of scene.targets) {
      if (target.point === 0) {
        glowRect(ctx, layout.tray, look.glow.target, 0.55 * pulse);
        continue;
      }
      glowPoint(ctx, layout, pointGeometry(layout, target.point), look.glow.target, 0.75 * pulse);
    }
    return;
  }
  if (!scene.selected) return;
  const side = scene.selected.side;
  for (const target of scene.targets) {
    if (target.point === 0) continue;
    const own = side === 0 ? target.point : 25 - target.point;
    const count = target.hits ? 0 : scene.position.sides[side][own]!;
    const at = checkerSpot(layout, side, own, count, count + 1);
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.3 * pulse;
    ctx.strokeStyle = look.glow.targetCore;
    ctx.lineWidth = Math.max(2, layout.unit * 0.06);
    ctx.setLineDash([layout.unit * 0.12, layout.unit * 0.09]);
    ctx.beginPath();
    ctx.arc(at.x, at.y, layout.checker * 0.46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function glowPoint(
  ctx: Ctx,
  layout: BoardLayout,
  geometry: ReturnType<typeof pointGeometry>,
  colour: string,
  strength: number,
): void {
  const { base, tip, halfWidth } = geometry;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gradient = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
  gradient.addColorStop(0, withAlpha(colour, 0.55 * strength));
  gradient.addColorStop(0.7, withAlpha(colour, 0.22 * strength));
  gradient.addColorStop(1, withAlpha(colour, 0));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(base.x - halfWidth * 1.02, base.y);
  ctx.lineTo(base.x + halfWidth * 1.02, base.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = withAlpha(colour, Math.min(1, strength * 1.1));
  ctx.lineWidth = Math.max(2, layout.unit * 0.05);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(base.x - halfWidth * 0.94, base.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(base.x + halfWidth * 0.94, base.y);
  ctx.stroke();
  ctx.restore();
}

function glowRect(ctx: Ctx, rect: Rect, colour: string, strength: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = withAlpha(colour, 0.35 * strength);
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
  ctx.strokeStyle = withAlpha(colour, strength);
  ctx.lineWidth = 3;
  ctx.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3);
}

/** The die badges sit above the light layer so they always read. */
function drawBadges(ctx: Ctx, layout: BoardLayout, scene: Scene): void {
  if (!scene.selected) return;
  const look = scene.look;
  const size = Math.max(14, layout.unit * 0.3);
  for (const target of scene.targets) {
    let x: number;
    let y: number;
    if (target.point === 0) {
      x = layout.tray.x + layout.tray.w / 2;
      y =
        scene.selected.side === 0
          ? layout.midY + layout.unit * 0.8
          : layout.midY - layout.unit * 0.8;
    } else {
      const geometry = pointGeometry(layout, target.point);
      x = geometry.tip.x;
      y =
        geometry.tip.y +
        geometry.direction * layout.unit * -0.05 -
        geometry.direction * layout.unit * 0.42;
    }
    ctx.save();
    ctx.font = `700 ${size}px "Atkinson Hyperlegible Next", system-ui, sans-serif`;
    const text = target.label;
    const w = ctx.measureText(text).width + size * 1.1;
    const h = size * 1.55;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = target.hits ? '#b8321e' : look.dark ? '#ffd889' : '#fff4cf';
    roundedRect(ctx, x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = look.dark ? 'rgba(60, 30, 5, 0.7)' : 'rgba(110, 60, 20, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = target.hits ? '#fff6ec' : '#3b2208';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + size * 0.04);
    ctx.restore();
  }
}

function drawDice(ctx: Ctx, look: Look, dice: DiceView): void {
  const colours = dice.side === 0 ? look.dice.you : look.dice.rival;
  const poses: DieFrame[] = [0, 1].map((die) => poseAt(dice.roll, die, dice.time));
  drawImpacts(ctx, look, dice);
  // While a die flies fast, a few faint copies trail behind it: the eye's own motion blur.
  for (let die = 0; die < 2; die++) {
    for (const lag of [0.06, 0.045, 0.03, 0.015]) {
      const earlier = poseAt(dice.roll, die, dice.time - lag);
      const travel = Math.hypot(
        earlier.x - poses[die]!.x,
        earlier.y - poses[die]!.y,
        earlier.z - poses[die]!.z,
      );
      if (travel < dice.roll.size * 0.25 || dice.time - lag < 0) continue;
      ctx.save();
      ctx.globalAlpha = 0.24 * (1 - lag / 0.075);
      drawDie(ctx, earlier, dice.roll.labelTurn[die]!, dice.roll.size, colours);
      ctx.restore();
    }
  }
  for (const pose of poses) drawDieShadow(ctx, pose, dice.roll.size, look);
  // The higher die is drawn last so it passes over the other.
  const order = poses[0]!.z > poses[1]!.z ? [1, 0] : [0, 1];
  for (const die of order)
    drawDie(
      ctx,
      poses[die]!,
      dice.roll.labelTurn[die]!,
      dice.roll.size,
      colours,
      dice.used[die] ?? false,
    );
}

/** Where a die strikes the wood, a soft ring spreads and fades in a quarter of a second. */
function drawImpacts(ctx: Ctx, look: Look, dice: DiceView): void {
  for (const impact of dice.roll.impacts) {
    const age = dice.time - impact.time;
    if (age < 0 || age > 0.3) continue;
    const t = age / 0.3;
    const radius = dice.roll.size * (0.5 + t * 1.1);
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.55 * impact.strength;
    ctx.strokeStyle = look.dark ? 'rgba(255, 214, 150, 1)' : 'rgba(255, 252, 240, 1)';
    ctx.lineWidth = Math.max(1.5, dice.roll.size * 0.08 * (1 - t));
    ctx.beginPath();
    ctx.ellipse(impact.x, impact.y, radius, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** The cube rests on the table beside the board: in the middle until someone owns it. */
function drawCube(ctx: Ctx, layout: BoardLayout, look: Look, cube: CubeView, time: number): void {
  const size = layout.unit * 0.82;
  const x = layout.outer.x - size * 0.95;
  const travel = layout.outer.h * 0.25;
  const y = layout.midY + (cube.owner === null ? 0 : cube.owner === 0 ? travel : -travel);
  const lift = cube.offer * size * 0.4 * (0.85 + 0.15 * Math.sin(time * 5));
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${look.castShadow.alpha})`;
  ctx.beginPath();
  ctx.ellipse(
    x + look.castShadow.dx * 0.4 + lift * 0.3,
    y + look.castShadow.dy * 0.4 + lift * 0.2,
    size * 0.62,
    size * 0.55,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();
  const top = y - lift;
  const depth = size * 0.22;
  ctx.save();
  if (cube.offer > 0) {
    ctx.shadowColor = look.glow.selected;
    ctx.shadowBlur = 18 * cube.offer;
  }
  ctx.fillStyle = look.cube.bodyDeep;
  roundedRect(ctx, x - size / 2, top - size / 2 + depth, size, size, size * 0.16);
  ctx.fill();
  ctx.restore();
  const face = ctx.createLinearGradient(x - size / 2, top - size / 2, x + size / 2, top + size / 2);
  face.addColorStop(0, look.cube.edge);
  face.addColorStop(1, look.cube.body);
  ctx.fillStyle = face;
  roundedRect(ctx, x - size / 2, top - size / 2, size, size, size * 0.16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const shown = cube.owner === null && cube.value === 1 ? 64 : cube.value;
  ctx.fillStyle = look.cube.pip;
  ctx.font = `700 ${size * (shown >= 10 ? 0.44 : 0.56)}px "Fraunces Variable", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(shown), x, top + size * 0.04);
}

/** The home wave: a band of light runs down the points from 24 to 1 as the last checker lands. */
function drawWave(ctx: Ctx, layout: BoardLayout, look: Look, wave: number): void {
  for (let point = 24; point >= 1; point--) {
    const at = (24 - point) / 23;
    const distance = wave * 1.3 - at;
    if (distance < 0) continue;
    // A bright front, and a warm trail that stays lit behind it all the way from 24.
    const strength = Math.max(0, 1 - distance * 3) + 0.38;
    glowPoint(ctx, layout, pointGeometry(layout, point), look.glow.wave, Math.min(1, strength));
  }
}

/** The Coach's suggestion: a soft curved arrow from each checker's start to its stop. */
function drawArrows(ctx: Ctx, layout: BoardLayout, scene: Scene): void {
  if (scene.arrows.length === 0) return;
  ctx.save();
  ctx.strokeStyle = scene.look.glow.hint;
  ctx.fillStyle = scene.look.glow.hint;
  ctx.lineWidth = Math.max(3, layout.unit * 0.08);
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 6;
  for (const arrow of scene.arrows) {
    const mid = {
      x: (arrow.from.x + arrow.to.x) / 2,
      y: (arrow.from.y + arrow.to.y) / 2 - layout.unit * 1.1,
    };
    ctx.beginPath();
    ctx.moveTo(arrow.from.x, arrow.from.y);
    ctx.quadraticCurveTo(mid.x, mid.y, arrow.to.x, arrow.to.y);
    ctx.stroke();
    const angle = Math.atan2(arrow.to.y - mid.y, arrow.to.x - mid.x);
    const head = layout.unit * 0.3;
    ctx.beginPath();
    ctx.moveTo(arrow.to.x, arrow.to.y);
    ctx.lineTo(
      arrow.to.x - Math.cos(angle - 0.45) * head,
      arrow.to.y - Math.sin(angle - 0.45) * head,
    );
    ctx.lineTo(
      arrow.to.x - Math.cos(angle + 0.45) * head,
      arrow.to.y - Math.sin(angle + 0.45) * head,
    );
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCursor(ctx: Ctx, layout: BoardLayout, look: Look, point: number, time: number): void {
  if (point === BAR) return;
  const geometry = pointGeometry(layout, point);
  ctx.save();
  ctx.strokeStyle = look.glow.selected;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -time * 20;
  const top = Math.min(geometry.base.y, geometry.tip.y) - 4;
  roundedRect(
    ctx,
    geometry.base.x - geometry.halfWidth - 2,
    top,
    geometry.halfWidth * 2 + 4,
    layout.pointLength + 8,
    8,
  );
  ctx.stroke();
  ctx.restore();
}

function withAlpha(colour: string, alpha: number): string {
  if (colour.startsWith('rgba')) return colour.replace(/[\d.]+\)$/, `${alpha})`);
  const value = parseInt(colour.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}
