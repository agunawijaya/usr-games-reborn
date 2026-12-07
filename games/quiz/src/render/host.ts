import type { StudioLook } from './look';
import { alpha, linear, radial, roundedRect, type Ctx } from './paint';

/**
 * Ray, the host: a dapper figure whose head is an old video terminal, a nod to the program the
 * show grew from. Ray's face is drawn in phosphor on the screen, which makes the wry looks easy to
 * read from the back row: one eyebrow up, a sideways glance, a slow blink. The figure is built
 * around the collar point, so the swivel neck always sits inside the shirt collar and the arms
 * always start at the shoulders.
 */

export type Expression = 'wry' | 'surprised' | 'delighted' | 'deadpan' | 'warm';
export type HandPose = 'fist' | 'point' | 'open' | 'cards' | 'clap';

export interface ArmPose {
  /** Direction of the upper arm, in radians from straight down; positive swings it outwards. */
  readonly upper: number;
  /** Direction of the forearm, measured the same way. */
  readonly fore: number;
  readonly hand: HandPose;
  /** Turns the hand about the wrist, radians. */
  readonly twist?: number;
  /** How much of the forearm we see, 0–1: less when it points at the camera. */
  readonly reach?: number;
}

export interface HostPose {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly expression: Expression;
  /** 0 open, 1 shut. */
  readonly blink: number;
  /** Where the eyes look, −1 (Ray's right, our left) to 1. */
  readonly glance: number;
  /** Head tilt in radians. */
  readonly tilt: number;
  /** Ray's right arm (on our left) and left arm (on our right). */
  readonly right: ArmPose;
  readonly left: ArmPose;
  /** Which hand holds the microphone, if any. */
  readonly mic: 'right' | 'left' | null;
  /** Which hand holds the cue cards, if any. */
  readonly cards: 'right' | 'left' | null;
  /** 0–1, the breath that keeps Ray alive between lines. */
  readonly breath: number;
}

const UPPER_ARM = 92;
const FOREARM = 86;
const SHOULDER_X = 94;
const SHOULDER_Y = 36;

export function paintHost(ctx: Ctx, look: StudioLook, pose: HostPose): void {
  const lift = Math.sin(pose.breath * Math.PI * 2) * 1.6;
  ctx.save();
  ctx.translate(pose.x, pose.y + lift);
  ctx.scale(pose.scale, pose.scale);
  const arms = {
    right: armJoints(pose.right, -1),
    left: armJoints(pose.left, 1),
  };
  // Ray gestures in front of the jacket, so the torso goes down first and the arms over it.
  paintTorso(ctx, look);
  paintNeckAndCollar(ctx, look);
  paintHead(ctx, look, pose);
  for (const side of ['right', 'left'] as const) {
    const arm = arms[side];
    const armPose = side === 'right' ? pose.right : pose.left;
    if (pose.mic === side) paintMic(ctx, look, arm.wrist, arm.foreDirection, armPose);
    paintSleeve(ctx, look, arm);
    if (pose.cards === side) paintCards(ctx, look, arm.wrist, arm.foreDirection);
    paintGlove(ctx, look, arm.wrist, arm.foreDirection, armPose);
  }
  ctx.restore();
}

interface ArmJoints {
  readonly shoulder: { x: number; y: number };
  readonly elbow: { x: number; y: number };
  readonly wrist: { x: number; y: number };
  readonly foreDirection: number;
}

function armJoints(arm: ArmPose, side: -1 | 1): ArmJoints {
  const shoulder = { x: SHOULDER_X * side, y: SHOULDER_Y };
  const elbow = {
    x: shoulder.x + Math.sin(arm.upper) * UPPER_ARM * side,
    y: shoulder.y + Math.cos(arm.upper) * UPPER_ARM,
  };
  const forearm = FOREARM * (arm.reach ?? 1);
  const wrist = {
    x: elbow.x + Math.sin(arm.fore) * forearm * side,
    y: elbow.y + Math.cos(arm.fore) * forearm,
  };
  // The canvas angle of the forearm, so the glove can be drawn along it.
  const foreDirection = Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x);
  return { shoulder, elbow, wrist, foreDirection };
}

function torsoPath(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(-30, 2);
  ctx.bezierCurveTo(-64, 6, -100, 10, -112, 34);
  ctx.bezierCurveTo(-120, 62, -110, 120, -100, 220);
  ctx.lineTo(100, 220);
  ctx.bezierCurveTo(110, 120, 120, 62, 112, 34);
  ctx.bezierCurveTo(100, 10, 64, 6, 30, 2);
  ctx.closePath();
}

function paintTorso(ctx: Ctx, look: StudioLook): void {
  const h = look.host;
  ctx.save();
  torsoPath(ctx);
  ctx.fillStyle = linear(ctx, -116, 0, 116, 0, [
    [0, h.suitShade],
    [0.3, h.suit],
    [0.62, h.suitLight],
    [1, h.suitShade],
  ]);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = h.outline;
  ctx.stroke();
  ctx.clip();
  // The shirt and bow tie show in the V of the jacket.
  ctx.fillStyle = h.shirt;
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(0, 128);
  ctx.lineTo(30, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = h.shirtShade;
  ctx.beginPath();
  ctx.moveTo(-2, 30);
  ctx.lineTo(0, 128);
  ctx.lineTo(4, 30);
  ctx.closePath();
  ctx.fill();
  for (const y of [52, 78, 104]) {
    ctx.fillStyle = h.shirtShade;
    ctx.beginPath();
    ctx.arc(1, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  paintLapel(ctx, look, -1);
  paintLapel(ctx, look, 1);
  // A pocket square folded to two soft points, tucked behind the pocket's welt.
  ctx.fillStyle = h.pocket;
  ctx.strokeStyle = alpha(h.outline, 0.55);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(46, 84);
  ctx.quadraticCurveTo(47, 70, 53, 64);
  ctx.quadraticCurveTo(58, 72, 61, 74);
  ctx.quadraticCurveTo(65, 64, 70, 62);
  ctx.quadraticCurveTo(74, 72, 74, 84);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = h.suitShade;
  roundedRect(ctx, 40, 80, 40, 7, 2);
  ctx.fill();
  ctx.strokeStyle = alpha(h.outline, 0.4);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Jacket buttons and the seam that runs down from them.
  for (const y of [146, 184]) {
    ctx.fillStyle = h.lapel;
    ctx.beginPath();
    ctx.arc(-4, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alpha(h.outline, 0.5);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.strokeStyle = alpha(h.outline, 0.45);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(-6, 222);
  ctx.stroke();
  if (h.rim) {
    ctx.strokeStyle = h.rim;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(114, 40);
    ctx.bezierCurveTo(118, 80, 112, 140, 102, 220);
    ctx.stroke();
  }
  ctx.restore();
}

/** A peak lapel, satin-faced, from the collar to the jacket's top button. */
function paintLapel(ctx: Ctx, look: StudioLook, side: -1 | 1): void {
  const h = look.host;
  ctx.save();
  ctx.scale(side, 1);
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(58, 14);
  ctx.lineTo(66, 44);
  ctx.lineTo(80, 38);
  ctx.lineTo(70, 66);
  ctx.lineTo(8, 134);
  ctx.lineTo(0, 128);
  ctx.closePath();
  ctx.fillStyle = h.lapel;
  ctx.fill();
  ctx.strokeStyle = alpha(h.outline, 0.7);
  ctx.lineWidth = 2;
  ctx.stroke();
  // Satin sheen along the lapel's roll.
  ctx.strokeStyle = alpha('#ffffff', look.dark ? 0.22 : 0.3);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(34, 8);
  ctx.lineTo(58, 26);
  ctx.lineTo(16, 118);
  ctx.stroke();
  ctx.restore();
}

function paintNeckAndCollar(ctx: Ctx, look: StudioLook): void {
  const h = look.host;
  // The swivel stem that carries the terminal; it disappears into the shirt collar.
  ctx.fillStyle = linear(ctx, -18, 0, 18, 0, [
    [0, '#3b3d4d'],
    [0.5, '#6d7086'],
    [1, '#2c2e3c'],
  ]);
  roundedRect(ctx, -17, -26, 34, 34, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (const y of [-18, -10, -2]) {
    ctx.beginPath();
    ctx.moveTo(-16, y);
    ctx.lineTo(16, y);
    ctx.stroke();
  }
  // Shirt collar points either side of the stem.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(18 * side, -8);
    ctx.lineTo(32 * side, 0);
    ctx.lineTo(14 * side, 24);
    ctx.lineTo(2 * side, 12);
    ctx.closePath();
    ctx.fillStyle = h.shirt;
    ctx.fill();
    ctx.strokeStyle = alpha(h.outline, 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  paintBowTie(ctx, look);
}

function paintBowTie(ctx: Ctx, look: StudioLook): void {
  const h = look.host;
  ctx.save();
  ctx.translate(0, 18);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(14 * side, -16, 32 * side, -16, 34 * side, -8);
    ctx.lineTo(34 * side, 8);
    ctx.bezierCurveTo(32 * side, 16, 14 * side, 16, 0, 0);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 0, -14, 0, 14, [
      [0, h.tie],
      [1, h.tieShade],
    ]);
    ctx.fill();
    ctx.strokeStyle = alpha(h.outline, 0.75);
    ctx.lineWidth = 2;
    ctx.stroke();
    // Folds pinched in towards the knot.
    ctx.strokeStyle = alpha('#000000', 0.2);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8 * side, -2);
    ctx.lineTo(24 * side, -6);
    ctx.moveTo(8 * side, 2);
    ctx.lineTo(24 * side, 6);
    ctx.stroke();
  }
  ctx.fillStyle = h.tieShade;
  roundedRect(ctx, -8, -9, 16, 18, 5);
  ctx.fill();
  ctx.strokeStyle = alpha(h.outline, 0.75);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

const HEAD = { cx: 0, cy: -96, width: 176, height: 140 };

function paintHead(ctx: Ctx, look: StudioLook, pose: HostPose): void {
  const h = look.host;
  ctx.save();
  ctx.translate(HEAD.cx, -24);
  ctx.rotate(pose.tilt);
  ctx.translate(0, HEAD.cy + 24);
  const w = HEAD.width;
  const hh = HEAD.height;
  // The deep back of the cathode tube, seen past the right of the bezel.
  ctx.beginPath();
  ctx.moveTo(w / 2 - 20, -hh / 2 + 10);
  ctx.lineTo(w / 2 + 26, -hh / 2 + 26);
  ctx.quadraticCurveTo(w / 2 + 34, 0, w / 2 + 24, hh / 2 - 22);
  ctx.lineTo(w / 2 - 20, hh / 2 - 6);
  ctx.closePath();
  ctx.fillStyle = h.casingShade;
  ctx.fill();
  ctx.strokeStyle = h.outline;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Vents moulded into the back.
  ctx.strokeStyle = alpha(h.outline, 0.35);
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = -hh / 2 + 34 + i * 14;
    ctx.beginPath();
    ctx.moveTo(w / 2 + 2, y);
    ctx.lineTo(w / 2 + 20, y + 3);
    ctx.stroke();
  }
  // Bezel.
  roundedRect(ctx, -w / 2, -hh / 2, w, hh, 24);
  ctx.fillStyle = linear(ctx, 0, -hh / 2, 0, hh / 2, [
    [0, h.casingLight],
    [0.55, h.casing],
    [1, h.casingShade],
  ]);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = h.outline;
  ctx.stroke();
  if (h.rim) {
    ctx.save();
    roundedRect(ctx, -w / 2, -hh / 2, w, hh, 24);
    ctx.clip();
    ctx.strokeStyle = h.rim;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 2, -hh / 2 + 20);
    ctx.lineTo(w / 2 - 2, hh / 2 - 20);
    ctx.stroke();
    ctx.restore();
  }
  // Screen recess and the glass in it.
  const screen = { x: -w / 2 + 16, y: -hh / 2 + 14, width: w - 32, height: hh - 50 };
  roundedRect(ctx, screen.x - 5, screen.y - 5, screen.width + 10, screen.height + 10, 20);
  ctx.fillStyle = alpha(h.outline, 0.55);
  ctx.fill();
  roundedRect(ctx, screen.x, screen.y, screen.width, screen.height, 17);
  ctx.fillStyle = radial(ctx, 0, screen.y + screen.height / 2, 10, screen.width * 0.7, [
    [0, mixScreen(h.screen, h.phosphor, 0.12)],
    [1, h.screen],
  ]);
  ctx.fill();
  ctx.save();
  roundedRect(ctx, screen.x, screen.y, screen.width, screen.height, 17);
  ctx.clip();
  paintFace(ctx, look, pose, screen);
  // Scanlines, then a curved highlight on the glass.
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = screen.y; y < screen.y + screen.height; y += 4)
    ctx.fillRect(screen.x, y, screen.width, 1.5);
  ctx.fillStyle = linear(
    ctx,
    screen.x,
    screen.y,
    screen.x + screen.width * 0.6,
    screen.y + screen.height,
    [
      [0, 'rgba(255,255,255,0.28)'],
      [0.35, 'rgba(255,255,255,0.06)'],
      [0.36, 'rgba(255,255,255,0)'],
    ],
  );
  ctx.fillRect(screen.x, screen.y, screen.width, screen.height);
  ctx.restore();
  // The chin of the bezel: a badge, a power lamp and two knobs.
  const chinY = hh / 2 - 19;
  ctx.fillStyle = h.casingShade;
  roundedRect(ctx, -w / 2 + 18, chinY - 7, 46, 14, 7);
  ctx.fill();
  ctx.fillStyle = h.tie;
  ctx.font = '700 10px "Fredoka Variable", "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RAY-80', -w / 2 + 41, chinY + 0.5);
  ctx.fillStyle = h.phosphor;
  ctx.beginPath();
  ctx.arc(w / 2 - 72, chinY, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const kx of [w / 2 - 50, w / 2 - 28]) {
    ctx.fillStyle = radial(ctx, kx - 2, chinY - 2, 1, 9, [
      [0, h.casingLight],
      [1, h.casingShade],
    ]);
    ctx.beginPath();
    ctx.arc(kx, chinY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alpha(h.outline, 0.6);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(kx, chinY - 7);
    ctx.lineTo(kx, chinY - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function mixScreen(base: string, glow: string, t: number): string {
  const a = Number.parseInt(base.slice(1), 16);
  const b = Number.parseInt(glow.slice(1), 16);
  const c = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `rgb(${c(16)}, ${c(8)}, ${c(0)})`;
}

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Ray's face, in glowing strokes. Everything is drawn twice: a soft halo, then the bright line. */
function paintFace(ctx: Ctx, look: StudioLook, pose: HostPose, screen: Rect): void {
  const cx = screen.x + screen.width / 2;
  const cy = screen.y + screen.height / 2;
  const strokes = faceStrokes(pose, cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, colour] of [
    [16, alpha(look.host.phosphor, 0.12)],
    [10, alpha(look.host.phosphor, 0.25)],
    [5.5, look.host.phosphor],
  ] as const) {
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = width;
    for (const stroke of strokes) stroke(ctx, width);
  }
}

type FaceStroke = (ctx: Ctx, width: number) => void;

function faceStrokes(pose: HostPose, cx: number, cy: number): FaceStroke[] {
  return [...eyeStrokes(pose, cx, cy), ...browStrokes(pose, cx, cy), ...mouthStrokes(pose, cx, cy)];
}

function eyeStrokes(pose: HostPose, cx: number, cy: number): FaceStroke[] {
  const strokes: FaceStroke[] = [];
  const glanceX = pose.glance * 7;
  for (const side of [-1, 1] as const) {
    const ex = cx + side * 30 + glanceX;
    const ey = cy - 8;
    strokes.push((ctx, width) => {
      const open = 1 - pose.blink;
      const dash = (y: number, half: number, curve = 0) => {
        ctx.beginPath();
        ctx.moveTo(ex - half, y);
        ctx.quadraticCurveTo(ex, y + curve, ex + half, y);
        ctx.stroke();
      };
      const pill = (height: number) => {
        ctx.beginPath();
        ctx.moveTo(ex, ey - height / 2);
        ctx.lineTo(ex, ey + height / 2);
        ctx.stroke();
      };
      switch (pose.expression) {
        case 'delighted':
          // Happy crescents.
          ctx.beginPath();
          ctx.arc(ex, ey + 6, 11, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
          break;
        case 'surprised':
          ctx.beginPath();
          ctx.ellipse(ex, ey, 10, 13 * Math.max(open, 0.12), 0, 0, Math.PI * 2);
          ctx.stroke();
          if (open > 0.4) {
            ctx.beginPath();
            ctx.arc(ex + glanceX * 0.3, ey, Math.max(2.5, width * 0.45), 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        case 'wry':
          // One eye open under the raised brow, the other narrowed to a sceptical squint.
          if (side === 1) pill(18 * Math.max(open, 0.08));
          else dash(ey + 3, 10, -3);
          break;
        case 'deadpan':
          dash(ey + 3, 10);
          break;
        default:
          pill(17 * Math.max(open, 0.08));
      }
    });
  }
  return strokes;
}

function browStrokes(pose: HostPose, cx: number, cy: number): FaceStroke[] {
  const strokes: FaceStroke[] = [];
  for (const side of [-1, 1] as const) {
    strokes.push((ctx) => {
      const bx = cx + side * 30;
      let by = cy - 30;
      let slope = 0;
      switch (pose.expression) {
        case 'wry':
          // Ray's signature: the left brow (on our right) arched high, the other low and flat.
          if (side === 1) {
            by -= 9;
            slope = -0.35;
          } else {
            by += 3;
            slope = 0.08;
          }
          break;
        case 'surprised':
          by -= 10;
          slope = -0.15 * side;
          break;
        case 'delighted':
          by -= 6;
          slope = -0.2 * side;
          break;
        case 'deadpan':
          by += 4;
          slope = 0;
          break;
        case 'warm':
          by -= 3;
          slope = -0.1 * side;
      }
      ctx.beginPath();
      ctx.moveTo(bx - 12, by + slope * -12 * side);
      ctx.quadraticCurveTo(bx, by - 3, bx + 12, by + slope * 12 * side);
      ctx.stroke();
    });
  }
  return strokes;
}

function mouthStrokes(pose: HostPose, cx: number, cy: number): FaceStroke[] {
  const my = cy + 22;
  return [
    (ctx) => {
      ctx.beginPath();
      switch (pose.expression) {
        case 'wry':
          // A lopsided smirk, pulled up on our right.
          ctx.moveTo(cx - 20, my + 2);
          ctx.bezierCurveTo(cx - 6, my + 7, cx + 10, my + 4, cx + 22, my - 7);
          break;
        case 'surprised':
          ctx.ellipse(cx, my + 2, 9, 11, 0, 0, Math.PI * 2);
          break;
        case 'delighted':
          ctx.moveTo(cx - 24, my - 4);
          ctx.quadraticCurveTo(cx, my + 20, cx + 24, my - 4);
          ctx.closePath();
          break;
        case 'deadpan':
          ctx.moveTo(cx - 18, my + 3);
          ctx.lineTo(cx + 18, my + 3);
          break;
        default:
          ctx.moveTo(cx - 20, my);
          ctx.quadraticCurveTo(cx, my + 12, cx + 20, my);
      }
      ctx.stroke();
    },
  ];
}

function paintSleeve(ctx: Ctx, look: StudioLook, arm: ArmJoints): void {
  const h = look.host;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
    ctx.lineTo(arm.elbow.x, arm.elbow.y);
    ctx.lineTo(arm.wrist.x, arm.wrist.y);
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = h.outline;
  ctx.lineWidth = 46;
  ctx.stroke();
  path();
  ctx.strokeStyle = h.suit;
  ctx.lineWidth = 40;
  ctx.stroke();
  // Light along the top of the sleeve and a crease at the elbow.
  ctx.strokeStyle = alpha('#ffffff', look.dark ? 0.12 : 0.2);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(arm.shoulder.x, arm.shoulder.y - 8);
  ctx.lineTo(arm.elbow.x, arm.elbow.y - 8);
  ctx.stroke();
  ctx.strokeStyle = alpha(h.outline, 0.35);
  ctx.lineWidth = 2.5;
  const ex = arm.elbow.x;
  const ey = arm.elbow.y;
  const d = arm.foreDirection;
  ctx.beginPath();
  ctx.moveTo(ex + Math.cos(d + 1.9) * 8, ey + Math.sin(d + 1.9) * 8);
  ctx.quadraticCurveTo(
    ex + Math.cos(d) * 6,
    ey + Math.sin(d) * 6,
    ex + Math.cos(d - 1.9) * 9,
    ey + Math.sin(d - 1.9) * 9,
  );
  ctx.stroke();
  // Shirt cuff peeking out of the sleeve.
  ctx.translate(arm.wrist.x, arm.wrist.y);
  ctx.rotate(arm.foreDirection - Math.PI / 2);
  ctx.fillStyle = h.shirt;
  roundedRect(ctx, -17, -6, 34, 12, 4);
  ctx.fill();
  ctx.strokeStyle = alpha(h.outline, 0.6);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** A white cartoon glove, drawn in the wrist's frame with +y running out along the forearm. */
function paintGlove(
  ctx: Ctx,
  look: StudioLook,
  wrist: { x: number; y: number },
  direction: number,
  arm: ArmPose,
): void {
  const h = look.host;
  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(direction - Math.PI / 2 + (arm.twist ?? 0));
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = h.outline;
  const fill = (path: () => void) => {
    ctx.beginPath();
    path();
    ctx.fillStyle = h.glove;
    ctx.fill();
    ctx.stroke();
  };
  const finger = (x: number, y: number, angle: number, length: number, width = 11) => {
    fill(() => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      roundedRect(ctx, -width / 2, 0, width, length, width / 2);
      ctx.restore();
    });
  };
  // Flared cuff.
  fill(() => {
    ctx.moveTo(-15, 4);
    ctx.lineTo(15, 4);
    ctx.lineTo(18, 16);
    ctx.lineTo(-18, 16);
    ctx.closePath();
  });
  ctx.strokeStyle = alpha(h.outline, 0.4);
  ctx.beginPath();
  ctx.moveTo(-14, 10);
  ctx.lineTo(14, 10);
  ctx.stroke();
  ctx.strokeStyle = h.outline;
  switch (arm.hand) {
    case 'point':
      fill(() => ctx.ellipse(0, 30, 17, 16, 0, 0, Math.PI * 2));
      finger(-4, 36, 0, 38, 12);
      for (const x of [6, 14]) {
        fill(() => ctx.ellipse(x - 2, 44, 6.5, 8, 0, 0, Math.PI * 2));
      }
      finger(-14, 22, 0.9, 20, 11);
      break;
    case 'open':
      fill(() => ctx.ellipse(0, 30, 18, 17, 0, 0, Math.PI * 2));
      finger(-11, 38, 0.32, 26);
      finger(-3, 41, 0.08, 29);
      finger(6, 40, -0.12, 27);
      finger(13, 36, -0.36, 22);
      finger(-17, 24, 1.15, 20);
      break;
    case 'cards':
      fill(() => ctx.ellipse(0, 28, 17, 16, 0, 0, Math.PI * 2));
      finger(-15, 22, 1.0, 20, 11);
      break;
    case 'clap':
      fill(() => ctx.ellipse(0, 30, 16, 19, 0, 0, Math.PI * 2));
      finger(-5, 40, 0.04, 24, 11);
      finger(5, 40, -0.04, 24, 11);
      break;
    default:
      // A fist: four knuckles across the front, the thumb wrapped over them.
      fill(() => ctx.ellipse(0, 30, 18, 17, 0, 0, Math.PI * 2));
      for (const x of [-10, -3.5, 3.5, 10])
        fill(() => ctx.ellipse(x, 40, 5.5, 7, 0, 0, Math.PI * 2));
      finger(-16, 26, 1.35, 22, 11);
  }
  ctx.restore();
}

/** The classic stick microphone, held upright in a fist, its cord trailing down out of shot. */
function paintMic(
  ctx: Ctx,
  look: StudioLook,
  wrist: { x: number; y: number },
  direction: number,
  arm: ArmPose,
): void {
  const h = look.host;
  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(direction - Math.PI / 2 + (arm.twist ?? 0));
  // In the fist's frame the knuckles sit at y ≈ 40; the mic crosses them, its head pointing up
  // the screen, which is towards −x here once the fist faces Ray.
  ctx.translate(0, 34);
  ctx.rotate(-direction + Math.PI / 2 - (arm.twist ?? 0) - 0.18);
  // Cord.
  ctx.strokeStyle = '#1b1c26';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.bezierCurveTo(6, 110, -30, 160, -10, 250);
  ctx.stroke();
  // Shaft.
  ctx.fillStyle = linear(ctx, -7, 0, 7, 0, [
    [0, '#6b6f80'],
    [0.4, '#e9ecf4'],
    [1, '#595d6e'],
  ]);
  roundedRect(ctx, -7, -68, 14, 112, 6);
  ctx.fill();
  ctx.strokeStyle = h.outline;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Band and grille head.
  ctx.fillStyle = h.tie;
  roundedRect(ctx, -9, -74, 18, 12, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = radial(ctx, -5, -92, 2, 20, [
    [0, '#5c6070'],
    [1, '#16171f'],
  ]);
  ctx.beginPath();
  ctx.arc(0, -88, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -88, 16, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  for (let i = -20; i <= 20; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i - 20, -108);
    ctx.lineTo(i + 20, -68);
    ctx.moveTo(i + 20, -108);
    ctx.lineTo(i - 20, -68);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-6, -96, 5, 3, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Three cue cards fanned in the hand, the top one with the show's stripe and a few lines. */
function paintCards(
  ctx: Ctx,
  look: StudioLook,
  wrist: { x: number; y: number },
  direction: number,
): void {
  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(direction - Math.PI / 2);
  ctx.translate(0, 30);
  ctx.rotate(-direction + Math.PI / 2 + 0.12);
  for (const [dx, dy, turn] of [
    [8, -6, 0.14],
    [4, -3, 0.07],
    [0, 0, 0],
  ] as const) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(turn);
    roundedRect(ctx, -32, -82, 64, 90, 6);
    ctx.fillStyle = '#fbf6e8';
    ctx.fill();
    ctx.strokeStyle = look.host.outline;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = look.host.tie;
  ctx.beginPath();
  ctx.moveTo(-32, -68);
  ctx.lineTo(-32, -76);
  ctx.arcTo(-32, -82, -26, -82, 6);
  ctx.lineTo(26, -82);
  ctx.arcTo(32, -82, 32, -76, 6);
  ctx.lineTo(32, -68);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8c1ae';
  for (let i = 0; i < 4; i++) {
    roundedRect(ctx, -24, -58 + i * 13, 48 - (i % 2) * 16, 5, 2.5);
    ctx.fill();
  }
  ctx.restore();
}
