import type { StudioLook } from './look';
import { alpha, glowDot, linear, radial, roundedRect, type Ctx } from './paint';
import { SHEET, type StageLayout } from './sheet';

/**
 * The set itself: the back wall with its sunburst, the arch of marquee bulbs, the two light
 * towers, the lighting truss, the board's posts and the floor with its round stage. The still
 * parts are painted once into a layer (`paintBackdrop`); the bulbs, beams and haze move every
 * frame (`paintLights`).
 */

export interface VisibleRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const BURST_CENTRE = { x: 960, y: 360 };
const ARCH = { left: 330, right: 1590, top: 30, foot: 646, band: 44 };

export function paintBackdrop(
  ctx: Ctx,
  look: StudioLook,
  layout: StageLayout,
  view: VisibleRect,
): void {
  paintWall(ctx, look, layout, view);
  paintBurst(ctx, look, layout);
  paintTowers(ctx, look, layout);
  paintArch(ctx, look);
  paintFloor(ctx, look, layout, view);
  paintTruss(ctx, look, view);
  paintPosts(ctx, look, layout);
}

function paintWall(ctx: Ctx, look: StudioLook, layout: StageLayout, view: VisibleRect): void {
  ctx.fillStyle = linear(ctx, 0, view.y, 0, layout.horizon, [
    [0, look.wall.top],
    [1, look.wall.bottom],
  ]);
  ctx.fillRect(view.x, view.y, view.width, layout.horizon - view.y);
  // A broad wash of light behind the board pulls the eye to the middle of the set.
  ctx.fillStyle = radial(ctx, BURST_CENTRE.x, BURST_CENTRE.y + 40, 60, 900, [
    [0, alpha(look.wall.glow, look.dark ? 0.55 : 0.9)],
    [1, alpha(look.wall.glow, 0)],
  ]);
  ctx.fillRect(view.x, view.y, view.width, layout.horizon - view.y);
  if (look.dark) paintStudioStars(ctx, layout, view);
}

/** Pin lights in the dark ceiling, the late show's sky. */
function paintStudioStars(ctx: Ctx, layout: StageLayout, view: VisibleRect): void {
  let seed = 9173;
  const next = () => {
    seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 140; i++) {
    const x = view.x + next() * view.width;
    const y = view.y + next() * (layout.horizon - 120 - view.y);
    const r = 0.8 + next() * 1.6;
    ctx.fillStyle = `rgba(200, 210, 255, ${0.25 + next() * 0.45})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintBurst(ctx: Ctx, look: StudioLook, layout: StageLayout): void {
  const rays = 32;
  const reach = 1500;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARCH.left + ARCH.band, 0, ARCH.right - ARCH.left - 2 * ARCH.band, layout.horizon);
  ctx.clip();
  for (let i = 0; i < rays; i++) {
    const a0 = (i / rays) * Math.PI * 2;
    const a1 = ((i + 1) / rays) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(BURST_CENTRE.x, BURST_CENTRE.y);
    ctx.lineTo(BURST_CENTRE.x + Math.cos(a0) * reach, BURST_CENTRE.y + Math.sin(a0) * reach);
    ctx.lineTo(BURST_CENTRE.x + Math.cos(a1) * reach, BURST_CENTRE.y + Math.sin(a1) * reach);
    ctx.closePath();
    if (look.dark) {
      ctx.fillStyle = i % 2 === 0 ? look.burst.a : look.burst.b;
      ctx.fill();
      ctx.strokeStyle = look.burst.line;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = i % 2 === 0 ? look.burst.a : look.burst.b;
      ctx.fill();
    }
  }
  // The rays fade into the wall towards the arch so the burst reads as light, not stripes.
  ctx.fillStyle = radial(ctx, BURST_CENTRE.x, BURST_CENTRE.y, 200, 760, [
    [0, 'rgba(0,0,0,0)'],
    [1, alpha(look.wall.bottom, look.dark ? 0.7 : 0.55)],
  ]);
  ctx.fillRect(0, 0, SHEET.width, layout.horizon);
  ctx.restore();
}

function archPath(ctx: Ctx, inset: number): void {
  const left = ARCH.left + inset;
  const right = ARCH.right - inset;
  const radius = (right - left) / 2;
  const cx = (left + right) / 2;
  const springY = ARCH.top + inset + radius * 0.42;
  ctx.moveTo(left, ARCH.foot);
  ctx.lineTo(left, springY);
  ctx.ellipse(cx, springY, radius, radius * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(right, ARCH.foot);
}

function paintArch(ctx: Ctx, look: StudioLook): void {
  ctx.save();
  ctx.lineJoin = 'round';
  // Body of the arch: a thick lacquered band with a lit top edge and a shaded underside.
  ctx.beginPath();
  archPath(ctx, ARCH.band / 2);
  ctx.strokeStyle = look.arch.shade;
  ctx.lineWidth = ARCH.band + 8;
  ctx.stroke();
  ctx.beginPath();
  archPath(ctx, ARCH.band / 2);
  ctx.strokeStyle = look.arch.body;
  ctx.lineWidth = ARCH.band;
  ctx.stroke();
  ctx.beginPath();
  archPath(ctx, 6);
  ctx.strokeStyle = look.arch.light;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  archPath(ctx, ARCH.band - 4);
  ctx.strokeStyle = look.arch.inner;
  ctx.lineWidth = 4;
  ctx.stroke();
  if (look.arch.neon && look.arch.neonInner) {
    neonStroke(ctx, () => archPath(ctx, 2), look.arch.neon, 4);
    neonStroke(ctx, () => archPath(ctx, ARCH.band + 6), look.arch.neonInner, 3);
  }
  // Feet: square plinths where the arch meets the floor.
  for (const x of [ARCH.left - 6, ARCH.right - ARCH.band - 2]) {
    ctx.fillStyle = look.arch.shade;
    roundedRect(ctx, x, ARCH.foot - 70, ARCH.band + 8, 76, 6);
    ctx.fill();
    ctx.fillStyle = look.arch.body;
    roundedRect(ctx, x + 4, ARCH.foot - 66, ARCH.band, 60, 4);
    ctx.fill();
  }
  ctx.restore();
}

/** A neon tube: a wide soft halo, a coloured tube and a pale hot core. */
export function neonStroke(ctx: Ctx, path: () => void, colour: string, width: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, a] of [
    [width * 7, 0.08],
    [width * 4, 0.16],
    [width * 2.2, 0.35],
  ] as const) {
    ctx.beginPath();
    path();
    ctx.strokeStyle = colour;
    ctx.globalAlpha = a;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  path();
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.beginPath();
  path();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1, width * 0.35);
  ctx.stroke();
  ctx.restore();
}

/** Positions of the marquee bulbs along the arch, in sheet pixels, in order from left foot to right. */
export function archBulbs(): { x: number; y: number }[] {
  const bulbs: { x: number; y: number }[] = [];
  const inset = ARCH.band / 2;
  const left = ARCH.left + inset;
  const right = ARCH.right - inset;
  const radius = (right - left) / 2;
  const cx = (left + right) / 2;
  const springY = ARCH.top + inset + radius * 0.42;
  const step = 46;
  for (let y = ARCH.foot - 90; y > springY; y -= step) bulbs.push({ x: left, y });
  const arcSteps = Math.round((Math.PI * radius * 0.75) / step);
  for (let i = 0; i <= arcSteps; i++) {
    const a = Math.PI + (i / arcSteps) * Math.PI;
    bulbs.push({ x: cx + Math.cos(a) * radius, y: springY + Math.sin(a) * radius * 0.42 });
  }
  for (let y = springY + step; y < ARCH.foot - 80; y += step) bulbs.push({ x: right, y });
  return bulbs;
}

function paintTowers(ctx: Ctx, look: StudioLook, layout: StageLayout): void {
  for (const x of [56, 1676]) {
    const width = 188;
    const top = 120;
    const height = layout.horizon - top - 4;
    ctx.fillStyle = look.tower.edge;
    roundedRect(ctx, x - 6, top - 6, width + 12, height + 12, 30);
    ctx.fill();
    ctx.fillStyle = look.tower.body;
    roundedRect(ctx, x, top, width, height, 26);
    ctx.fill();
    // Light slats: rounded lozenges stacked up the tower, each with its own glow.
    const slats = 9;
    for (let i = 0; i < slats; i++) {
      const sy = top + 26 + i * ((height - 40) / slats);
      const sh = (height - 40) / slats - 14;
      glowDot(ctx, x + width / 2, sy + sh / 2, width * 0.75, look.tower.slatGlow);
      ctx.globalAlpha = look.dark ? 0.62 : 1;
      ctx.fillStyle = look.tower.slat;
      roundedRect(ctx, x + 22, sy, width - 44, sh, sh / 2);
      ctx.fill();
      if (!look.dark) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        roundedRect(ctx, x + 30, sy + 4, width - 60, sh * 0.32, sh * 0.16);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}

function paintFloor(ctx: Ctx, look: StudioLook, layout: StageLayout, view: VisibleRect): void {
  const bottom = view.y + view.height;
  ctx.fillStyle = linear(ctx, 0, layout.horizon, 0, bottom, [
    [0, look.floor.top],
    [1, look.floor.bottom],
  ]);
  ctx.fillRect(view.x, layout.horizon, view.width, bottom - layout.horizon);
  // Skirting light where the wall meets the floor.
  ctx.fillStyle = look.floor.skirting;
  ctx.fillRect(view.x, layout.horizon - 4, view.width, 5);
  ctx.fillStyle = linear(ctx, 0, layout.horizon, 0, layout.horizon + 40, [
    [0, alpha(look.floor.skirting, look.dark ? 0.35 : 0.25)],
    [1, alpha(look.floor.skirting, 0)],
  ]);
  ctx.fillRect(view.x, layout.horizon, view.width, 40);
  // Floor boards in perspective, converging on the board.
  ctx.save();
  ctx.strokeStyle = look.dark ? 'rgba(90, 110, 220, 0.12)' : 'rgba(150, 110, 190, 0.12)';
  ctx.lineWidth = 2;
  for (let i = -16; i <= 16; i++) {
    ctx.beginPath();
    ctx.moveTo(960 + i * 60, layout.horizon);
    ctx.lineTo(960 + i * 260, bottom + 80);
    ctx.stroke();
  }
  ctx.restore();
  paintStageDisc(ctx, look);
}

function paintStageDisc(ctx: Ctx, look: StudioLook): void {
  const cx = 960;
  const cy = 880;
  ctx.save();
  ctx.fillStyle = alpha(look.floor.discRing, look.dark ? 0.35 : 0.5);
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10, 900, 190, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = linear(ctx, 0, cy - 180, 0, cy + 180, [
    [0, look.floor.discLight],
    [1, look.floor.disc],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 890, 180, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [rx, ry, a] of [
    [760, 150, 0.6],
    [600, 118, 0.45],
    [420, 82, 0.35],
  ] as const) {
    ctx.strokeStyle = alpha(look.floor.discRing, a);
    ctx.lineWidth = look.dark ? 3 : 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (look.dark) {
    neonStroke(
      ctx,
      () => {
        ctx.ellipse(cx, cy, 890, 180, 0, Math.PI * 1.02, Math.PI * 1.98);
      },
      look.floor.discRing,
      3,
    );
  }
  ctx.restore();
}

const LAMP_XS = [150, 420, 1500, 1770];

function paintTruss(ctx: Ctx, look: StudioLook, view: VisibleRect): void {
  const top = 10;
  const bottom = 46;
  ctx.save();
  ctx.fillStyle = look.truss.shade;
  ctx.fillRect(view.x, top - 3, view.width, 7);
  ctx.fillRect(view.x, bottom - 3, view.width, 7);
  ctx.fillStyle = look.truss.metal;
  ctx.fillRect(view.x, top - 2, view.width, 4);
  ctx.fillRect(view.x, bottom - 2, view.width, 4);
  ctx.strokeStyle = look.truss.metal;
  ctx.lineWidth = 3;
  ctx.beginPath();
  const start = Math.floor(view.x / 36) * 36;
  for (let x = start; x < view.x + view.width + 36; x += 36) {
    ctx.moveTo(x, top);
    ctx.lineTo(x + 18, bottom);
    ctx.lineTo(x + 36, top);
  }
  ctx.stroke();
  ctx.restore();
  for (const x of LAMP_XS) paintLampBody(ctx, look, x, bottom);
}

/** A stage lantern hanging from the truss, angled down at the set. */
function paintLampBody(ctx: Ctx, look: StudioLook, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y + 6);
  ctx.fillStyle = look.truss.shade;
  ctx.fillRect(-3, -6, 6, 14);
  ctx.fillStyle = look.truss.lamp;
  roundedRect(ctx, -22, 6, 44, 34, 9);
  ctx.fill();
  // Barn doors either side of the lens.
  ctx.fillStyle = look.truss.shade;
  ctx.beginPath();
  ctx.moveTo(-24, 36);
  ctx.lineTo(-34, 50);
  ctx.lineTo(-20, 50);
  ctx.closePath();
  ctx.moveTo(24, 36);
  ctx.lineTo(34, 50);
  ctx.lineTo(20, 50);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = look.truss.lampFace;
  ctx.beginPath();
  ctx.ellipse(0, 42, 17, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintPosts(ctx: Ctx, look: StudioLook, layout: StageLayout): void {
  const { board } = layout;
  const hubY = board.y + board.height / 2;
  for (const x of [board.x - 22, board.x + board.width + 22]) {
    // The upright, from the hub down to a weighted foot on the floor.
    ctx.fillStyle = linear(ctx, x - 14, 0, x + 14, 0, [
      [0, look.board.postShade],
      [0.45, look.board.post],
      [1, look.board.postShade],
    ]);
    ctx.fillRect(x - 13, hubY, 26, layout.horizon + 30 - hubY);
    ctx.fillStyle = look.board.postShade;
    roundedRect(ctx, x - 34, layout.horizon + 18, 68, 20, 8);
    ctx.fill();
    // The hub the board turns on.
    ctx.fillStyle = radial(ctx, x - 6, hubY - 6, 2, 34, [
      [0, look.board.post],
      [1, look.board.postShade],
    ]);
    ctx.beginPath();
    ctx.arc(x, hubY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = look.board.edge;
    ctx.beginPath();
    ctx.arc(x, hubY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(x - 4, hubY - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export interface LightState {
  readonly time: number;
  /** 0 calm, 1 the full chase of a streak of five. */
  readonly chase: number;
  /** Where the beams point; each lamp picks the nearest. */
  readonly targets: readonly { x: number; y: number }[];
  readonly reducedMotion: boolean;
}

/** The moving light: marquee bulbs, beams from the truss and, late at night, drifting haze. */
export function paintLights(
  ctx: Ctx,
  look: StudioLook,
  layout: StageLayout,
  state: LightState,
): void {
  paintBeams(ctx, look, layout, state);
  paintBulbs(ctx, look, state);
}

function paintBulbs(ctx: Ctx, look: StudioLook, state: LightState): void {
  const bulbs = archBulbs();
  const t = state.reducedMotion ? 0 : state.time;
  bulbs.forEach((bulb, i) => {
    // Calm: a slow shimmer. Chase: a fast run of lit bulbs around the arch.
    const shimmer = 0.75 + 0.25 * Math.sin(t * 1.4 + i * 0.9);
    const run = (((i - t * 22) % 6) + 6) % 6 < 2 ? 1 : 0.18;
    const level = shimmer * (1 - state.chase) + run * state.chase;
    if (level > 0.3) glowDot(ctx, bulb.x, bulb.y, 26 * level, look.bulb.glow);
    ctx.fillStyle = level > 0.4 ? look.bulb.on : look.bulb.off;
    ctx.beginPath();
    ctx.arc(bulb.x, bulb.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
}

function paintBeams(ctx: Ctx, look: StudioLook, layout: StageLayout, state: LightState): void {
  if (state.targets.length === 0) return;
  const t = state.reducedMotion ? 0 : state.time;
  ctx.save();
  ctx.globalCompositeOperation = look.dark ? 'lighter' : 'source-over';
  LAMP_XS.forEach((x, i) => {
    const target = nearest(state.targets, x);
    const sway = Math.sin(t * 0.5 + i * 1.7) * 18 * (1 + state.chase * 3);
    const tx = target.x + sway;
    const ty = target.y;
    const sx = x;
    const sy = 92;
    const spread = 70 + Math.abs(tx - sx) * 0.05;
    const beamAlpha = look.beam.alpha * (0.8 + 0.2 * Math.sin(t * 0.9 + i));
    ctx.fillStyle = linear(ctx, sx, sy, tx, ty, [
      [0, `rgba(${look.beam.colour}, ${beamAlpha})`],
      [1, `rgba(${look.beam.colour}, 0)`],
    ]);
    const angle = Math.atan2(ty - sy, tx - sx) + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(sx - Math.cos(angle) * 14, sy - Math.sin(angle) * 14);
    ctx.lineTo(sx + Math.cos(angle) * 14, sy + Math.sin(angle) * 14);
    ctx.lineTo(tx + Math.cos(angle) * spread, ty + Math.sin(angle) * spread);
    ctx.lineTo(tx - Math.cos(angle) * spread, ty - Math.sin(angle) * spread);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = radial(ctx, tx, Math.max(ty, layout.horizon + 40), 0, 150, [
      [0, `rgba(${look.beam.colour}, ${look.beam.pool * 0.5})`],
      [1, `rgba(${look.beam.colour}, 0)`],
    ]);
    ctx.beginPath();
    ctx.ellipse(tx, Math.max(ty, layout.horizon + 40), 150, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  if (look.beam.haze > 0) paintHaze(ctx, look, t);
  ctx.restore();
}

function paintHaze(ctx: Ctx, look: StudioLook, t: number): void {
  const blobs = [
    { x: 520, y: 260, r: 420, speed: 0.05 },
    { x: 1380, y: 220, r: 460, speed: -0.04 },
    { x: 960, y: 520, r: 520, speed: 0.03 },
  ];
  for (const blob of blobs) {
    const x = blob.x + Math.sin(t * blob.speed * 6) * 80;
    ctx.fillStyle = radial(ctx, x, blob.y, 0, blob.r, [
      [0, `rgba(${look.beam.colour}, ${look.beam.haze * 0.5})`],
      [1, `rgba(${look.beam.colour}, 0)`],
    ]);
    ctx.fillRect(x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2);
  }
}

function nearest(
  targets: readonly { x: number; y: number }[],
  x: number,
): { x: number; y: number } {
  let best = targets[0]!;
  for (const target of targets) if (Math.abs(target.x - x) < Math.abs(best.x - x)) best = target;
  return best;
}

/** The glossy floor catches a soft, stretched copy of the board's lights below the horizon. */
export function paintBoardReflection(ctx: Ctx, look: StudioLook, layout: StageLayout): void {
  const { board } = layout;
  const top = layout.horizon + 2;
  ctx.save();
  ctx.globalAlpha = look.floor.reflection;
  ctx.fillStyle = linear(ctx, 0, top, 0, top + 120, [
    [0, look.board.bezel],
    [1, alpha(look.board.bezel, 0)],
  ]);
  ctx.fillRect(board.x + 30, top, board.width - 60, 120);
  // The bulbs along the board's foot, smeared into short soft streaks by the gloss.
  for (let x = board.x + 52; x < board.x + board.width - 40; x += 42) {
    ctx.fillStyle = linear(ctx, 0, top + 4, 0, top + 46, [
      [0, alpha(look.bulb.on, 0.45)],
      [1, alpha(look.bulb.on, 0)],
    ]);
    ctx.fillRect(x - 2, top + 4, 4, 42);
  }
  ctx.restore();
}

/**
 * Motion arcs round the board's axle while it turns over: curved streaks above and below the
 * panel, sweeping the way the top edge travels.
 */
export function paintSwoosh(
  ctx: Ctx,
  look: StudioLook,
  layout: StageLayout,
  strength: number,
): void {
  const { board } = layout;
  const cx = board.x + board.width / 2;
  const cy = board.y + board.height / 2;
  const colour = look.dark ? look.board.accent : look.board.bezelShade;
  ctx.save();
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const rx = board.width / 2 - 60 - i * 70;
      const ry = board.height / 2 + 40 + i * 18;
      ctx.strokeStyle = alpha(colour, (0.55 - i * 0.14) * strength);
      ctx.lineWidth = 10 - i * 2.5;
      ctx.beginPath();
      const start = side < 0 ? Math.PI * 1.18 : Math.PI * 0.18;
      ctx.ellipse(cx, cy, rx, ry, 0, start, start + Math.PI * 0.64);
      ctx.stroke();
    }
  }
  ctx.restore();
}
