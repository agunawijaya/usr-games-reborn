import type { ObjectId } from '../../engine/gossip/types';
import type { Look } from '../look';
import { type Ctx, roundedRect, withAlpha } from '../paint';
import { blush, eye, lid, shade, type Volume } from './toon';

/**
 * The farmer, peeking out of the barn round the edge of the left door leaf, trying to follow
 * the piglets' gossip. Only what pokes out of the doorway is drawn: his head in a straw hat, a
 * hand curled round the door's edge, the other cupped to his ear, a shoulder in a checked shirt
 * and denim, and a foot in a darned sock (his boots, after all, are in the hay). Whatever went
 * missing in the story is missing from him too: no hat means a bald head with three hairs.
 *
 * `lean` runs from 0 (one eye and the hat brim round the edge) to 1 (head and shoulder well out);
 * Eavesdrop leans him further each time the player catches a round.
 */

export type FarmerMood = 'sneaky' | 'straining' | 'gasp' | 'delighted';

export interface FarmerPose {
  /** The free edge of the left door leaf he hides behind, and the doorway's floor. */
  edgeX: number;
  floorY: number;
  /** How wide the doorway stands open: his body shows only in that slot. */
  gap: number;
  lean: number;
  mood: FarmerMood;
  missing: ObjectId | null;
  time: number;
  still: boolean;
}

interface Palette {
  skin: Volume;
  nose: Volume;
  cheek: string;
  hair: Volume;
  straw: Volume;
  band: string;
  shirt: string;
  check: string;
  denim: Volume;
  sock: string;
  sockBand: string;
  boot: Volume;
  outline: string;
  ink: string;
}

const DAY: Palette = {
  skin: { light: '#ffe0c4', base: '#f2b98e', deep: '#d18c62' },
  nose: { light: '#ffc2a8', base: '#ec8f74', deep: '#c4624c' },
  cheek: 'rgba(240, 96, 80, 1)',
  hair: { light: '#f0d6b8', base: '#cfa47a', deep: '#9a7048' },
  straw: { light: '#fff2b8', base: '#f0cd6a', deep: '#c99a38' },
  band: '#c2412e',
  shirt: '#e4563f',
  check: 'rgba(255, 240, 225, 0.75)',
  denim: { light: '#7fa8d8', base: '#4f7cb4', deep: '#2f5688' },
  sock: '#b4a68e',
  sockBand: '#c2412e',
  boot: { light: '#9a6a44', base: '#734a2c', deep: '#4a2e1a' },
  outline: '#5a321e',
  ink: '#24140c',
};

// By night he is lit from behind by the barn's lanterns, so his front falls into blue shade.
const NIGHT: Palette = {
  skin: { light: '#d8b29c', base: '#a87e6e', deep: '#6a4a48' },
  nose: { light: '#d89a8c', base: '#b06a62', deep: '#704044' },
  cheek: 'rgba(240, 110, 110, 1)',
  hair: { light: '#c8b4a0', base: '#9a8270', deep: '#5e4c44' },
  straw: { light: '#e8d49a', base: '#b8994e', deep: '#7a6230' },
  band: '#a03a34',
  shirt: '#a8443e',
  check: 'rgba(240, 220, 210, 0.55)',
  denim: { light: '#5a7aa8', base: '#3a5684', deep: '#22385e' },
  sock: '#857a6c',
  sockBand: '#a03a34',
  boot: { light: '#6e4c38', base: '#4e3424', deep: '#2e1e14' },
  outline: '#1e1218',
  ink: '#120a0c',
};

/** The head's size in sheet pixels: big enough to read from across the yard. */
const HEAD = 33;

export function drawFarmerPeek(ctx: Ctx, look: Look, pose: FarmerPose): void {
  const palette = look.dark ? NIGHT : DAY;
  const lean = Math.max(0, Math.min(1, pose.lean));
  const bob = pose.still ? 0 : Math.sin(pose.time * 1.7) * 1.6;
  const headX = pose.edgeX + 12 - lean * 40;
  const headY = pose.floorY - 92 + bob - (pose.mood === 'gasp' ? 4 : 0);

  drawFoot(ctx, palette, pose);
  // Everything below the head stays behind the left leaf, seen only through the open slot.
  ctx.save();
  ctx.beginPath();
  ctx.rect(pose.edgeX, pose.floorY - 200, pose.gap, 200);
  ctx.clip();
  drawShoulder(ctx, palette, pose, headX, headY);
  ctx.restore();
  drawGrippingHand(ctx, palette, pose.edgeX, pose.floorY - 64 + bob * 0.5);
  drawHead(ctx, look, palette, pose, headX, headY);
  drawCuppedHand(ctx, palette, pose, headX, headY);
  if (pose.mood === 'delighted') {
    drawPointingArm(ctx, palette, pose, headX, headY);
    drawExclaims(ctx, look, headX, headY, pose.still ? 0 : pose.time);
  }
}

/** "It was you!": an arm thrust out of the doorway, one finger pointing at the gossips. */
function drawPointingArm(
  ctx: Ctx,
  palette: Palette,
  pose: FarmerPose,
  hx: number,
  hy: number,
): void {
  const shoulder = { x: pose.edgeX + 14, y: hy + HEAD * 1.15 };
  const hand = { x: pose.edgeX - 78, y: hy + HEAD * 0.7 };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 19;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.quadraticCurveTo(pose.edgeX - 30, shoulder.y + 6, hand.x + 10, hand.y);
  ctx.stroke();
  ctx.strokeStyle = palette.shirt;
  ctx.lineWidth = 15;
  ctx.stroke();
  // The cuff, then the fist with its pointing finger.
  ctx.beginPath();
  ctx.arc(hand.x + 2, hand.y, 9.5, 0, Math.PI * 2);
  shade(ctx, palette.skin, hand.x, hand.y - 3, 10, palette.outline, 1.8);
  roundedRect(ctx, hand.x - 24, hand.y - 6, 22, 8, 4);
  shade(ctx, palette.skin, hand.x - 14, hand.y - 4, 12, palette.outline, 1.6);
  ctx.restore();
}

/** Three little strokes of surprise bursting round his hat. */
function drawExclaims(ctx: Ctx, look: Look, hx: number, hy: number, time: number): void {
  const pop = 1 + Math.sin(time * 9) * 0.08;
  ctx.save();
  ctx.strokeStyle = look.dark ? '#ffd27a' : '#c2412e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const [angle, length] of [
    [-2.4, 18],
    [-1.9, 22],
    [-1.4, 18],
  ] as const) {
    const r0 = HEAD * 1.55;
    const r1 = r0 + length * pop;
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(angle) * r0, hy - HEAD * 0.3 + Math.sin(angle) * r0);
    ctx.lineTo(hx + Math.cos(angle) * r1, hy - HEAD * 0.3 + Math.sin(angle) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

/** A foot sneaking out along the floor: a darned sock with a toe through it, or a boot toe. */
function drawFoot(ctx: Ctx, palette: Palette, pose: FarmerPose): void {
  const x = pose.edgeX + 10 - pose.lean * 12;
  const y = pose.floorY - 3;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  // The trouser hem, coming down from inside the barn.
  roundedRect(ctx, 3, -44, 26, 20, 4);
  shade(ctx, palette.denim, 15, -36, 16, palette.outline, 1.8);
  if (pose.missing === 'boots') {
    // A rag-wool sock: ribbed at the ankle, the foot pointing out, its red toe worn through.
    const sock = new Path2D();
    sock.moveTo(26, -27);
    sock.lineTo(26, 2);
    sock.lineTo(-22, 2);
    sock.bezierCurveTo(-34, 2, -38, -5, -34, -10);
    sock.bezierCurveTo(-28, -16, -10, -14, 6, -18);
    sock.lineTo(6, -27);
    sock.closePath();
    ctx.fillStyle = palette.sock;
    ctx.fill(sock);
    ctx.save();
    ctx.clip(sock);
    ctx.fillStyle = palette.sockBand;
    ctx.fillRect(-40, -20, 14, 26);
    ctx.fillRect(14, -6, 14, 10);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 1.2;
    for (let i = 8; i < 26; i += 3.5) {
      ctx.beginPath();
      ctx.moveTo(i, -28);
      ctx.lineTo(i, -12);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 2;
    ctx.stroke(sock);
    // The hole's ragged rim, and the big toe through it.
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.ellipse(-31, -6, 5.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-33, -6, 6, 5, -0.2, 0, Math.PI * 2);
    shade(ctx, palette.skin, -34, -8, 6, palette.outline, 1.6);
    ctx.fillStyle = 'rgba(255, 236, 224, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-36, -8, 2.2, 1.8, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // A muddy work boot's toe cap.
    ctx.beginPath();
    ctx.moveTo(26, -16);
    ctx.bezierCurveTo(4, -18, -26, -14, -30, -4);
    ctx.lineTo(-30, 3);
    ctx.lineTo(26, 3);
    ctx.closePath();
    shade(ctx, palette.boot, -12, -10, 26, palette.outline, 2);
    ctx.fillStyle = palette.ink;
    ctx.fillRect(-31, 0, 57, 4);
  }
  ctx.restore();
}

/** His shoulder and chest in the gap: a red checked shirt under a denim overall strap. */
function drawShoulder(ctx: Ctx, palette: Palette, pose: FarmerPose, hx: number, hy: number): void {
  ctx.save();
  const x = hx + HEAD * 0.55;
  const y = hy + HEAD * 1.05;
  ctx.beginPath();
  ctx.moveTo(x - HEAD * 0.9, y - HEAD * 0.15);
  ctx.bezierCurveTo(x - HEAD * 0.5, y - HEAD * 0.5, x + HEAD * 0.6, y - HEAD * 0.55, x + HEAD, y);
  ctx.lineTo(x + HEAD * 0.95, pose.floorY - 18);
  ctx.lineTo(x - HEAD * 0.7, pose.floorY - 18);
  ctx.closePath();
  ctx.fillStyle = palette.shirt;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // The check: pale stripes both ways.
  ctx.fillStyle = palette.check;
  for (let i = -3; i < 6; i++) {
    ctx.fillRect(x - HEAD + i * 11, y - HEAD, 3.5, HEAD * 4);
    ctx.fillRect(x - HEAD, y - HEAD * 0.6 + i * 11, HEAD * 3, 3.5);
  }
  // The overall bib and its strap with a brass button.
  ctx.beginPath();
  ctx.moveTo(x - HEAD * 0.2, y + HEAD * 0.15);
  ctx.lineTo(x + HEAD * 0.15, y - HEAD * 0.4);
  ctx.lineTo(x + HEAD * 0.48, y - HEAD * 0.36);
  ctx.lineTo(x + HEAD * 0.3, y + HEAD * 0.3);
  ctx.closePath();
  shade(ctx, palette.denim, x, y, HEAD * 0.5, palette.outline, 0);
  roundedRect(ctx, x - HEAD * 0.7, y + HEAD * 0.3, HEAD * 1.6, HEAD * 2, 6);
  shade(ctx, palette.denim, x, y + HEAD * 0.8, HEAD, palette.outline, 0);
  ctx.restore();
  ctx.fillStyle = '#e0b04a';
  ctx.beginPath();
  ctx.arc(x + HEAD * 0.22, y + HEAD * 0.38, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/** Four fingertips curled round the leaf's edge, the classic peek. */
function drawGrippingHand(ctx: Ctx, palette: Palette, edgeX: number, y: number): void {
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const fy = y + i * 8.5;
    const reach = i === 0 || i === 3 ? 9 : 11;
    roundedRect(ctx, edgeX - reach, fy, reach + 6, 8, 4);
    shade(ctx, palette.skin, edgeX - reach / 2, fy + 2, 8, palette.outline, 1.6);
    // The fingernail.
    ctx.fillStyle = 'rgba(255, 236, 224, 0.75)';
    roundedRect(ctx, edgeX - reach + 1.5, fy + 2, 3.5, 4, 1.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawHead(
  ctx: Ctx,
  look: Look,
  palette: Palette,
  pose: FarmerPose,
  x: number,
  y: number,
): void {
  const r = HEAD;
  const hatless = pose.missing === 'hat';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // The ear, on the far side of the face as he looks left.
  ctx.beginPath();
  ctx.ellipse(x + r * 0.78, y + r * 0.05, r * 0.2, r * 0.3, 0.2, 0, Math.PI * 2);
  shade(ctx, palette.skin, x + r * 0.78, y, r * 0.3, palette.outline, 2);
  ctx.strokeStyle = withAlpha(palette.outline, 0.6);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x + r * 0.76, y + r * 0.05, r * 0.11, -1.2, 1.4);
  ctx.stroke();

  // The face: a broad, friendly shape, fuller at the jaw.
  ctx.beginPath();
  ctx.moveTo(x - r * 0.1, y - r * 0.82);
  ctx.bezierCurveTo(
    x + r * 0.55,
    y - r * 0.86,
    x + r * 0.85,
    y - r * 0.4,
    x + r * 0.82,
    y + r * 0.2,
  );
  ctx.bezierCurveTo(
    x + r * 0.8,
    y + r * 0.75,
    x + r * 0.3,
    y + r * 0.95,
    x - r * 0.15,
    y + r * 0.92,
  );
  ctx.bezierCurveTo(x - r * 0.6, y + r * 0.9, x - r * 0.8, y + r * 0.5, x - r * 0.78, y);
  ctx.bezierCurveTo(
    x - r * 0.78,
    y - r * 0.5,
    x - r * 0.55,
    y - r * 0.8,
    x - r * 0.1,
    y - r * 0.82,
  );
  ctx.closePath();
  shade(ctx, palette.skin, x, y, r, palette.outline, 2.4);
  if (look.dark) {
    // Lamplight from the barn behind him catches the back of his head.
    ctx.save();
    ctx.clip();
    const rim = ctx.createLinearGradient(x + r * 0.4, 0, x + r * 0.9, 0);
    rim.addColorStop(0, withAlpha(look.glow.window, 0));
    rim.addColorStop(1, withAlpha(look.glow.window, 0.55));
    ctx.fillStyle = rim;
    ctx.fillRect(x, y - r, r, r * 2);
    ctx.restore();
  }

  // Sideburns and the hair at the back, grey-ginger.
  ctx.beginPath();
  ctx.moveTo(x + r * 0.36, y - r * 0.5);
  ctx.quadraticCurveTo(x + r * 0.9, y - r * 0.45, x + r * 0.8, y + r * 0.25);
  ctx.quadraticCurveTo(x + r * 0.6, y + r * 0.05, x + r * 0.5, y + r * 0.3);
  ctx.quadraticCurveTo(x + r * 0.45, y - r * 0.15, x + r * 0.36, y - r * 0.5);
  shade(ctx, palette.hair, x + r * 0.6, y - r * 0.1, r * 0.5, palette.outline, 1.6);

  blush(
    ctx,
    x - r * 0.45,
    y + r * 0.32,
    r * 0.3,
    palette.cheek,
    pose.mood === 'delighted' ? 0.9 : 0.55,
  );

  drawEyes(ctx, palette, pose.mood, x, y, r);
  drawMoustacheAndMouth(ctx, palette, pose, x, y, r);

  // The nose: big, round and rosy, pointing the way he is listening.
  ctx.beginPath();
  ctx.ellipse(x - r * 0.62, y + r * 0.12, r * 0.28, r * 0.24, -0.2, 0, Math.PI * 2);
  shade(ctx, palette.nose, x - r * 0.66, y + r * 0.06, r * 0.28, palette.outline, 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.72, y + r * 0.02, r * 0.07, r * 0.05, -0.4, 0, Math.PI * 2);
  ctx.fill();

  if (hatless) drawBaldTop(ctx, palette, x, y, r);
  else drawHat(ctx, palette, pose, x, y, r);
  ctx.restore();
}

function drawEyes(
  ctx: Ctx,
  palette: Palette,
  mood: FarmerMood,
  x: number,
  y: number,
  r: number,
): void {
  const eyeMood = mood === 'gasp' ? 'wide' : mood === 'delighted' ? 'happy' : 'open';
  const size = r * 0.36;
  // The far eye sits near the nose and is a touch smaller, which turns the face to the left.
  eye(ctx, x - r * 0.3, y - r * 0.18, size * 0.9, eyeMood, -1, palette.ink, palette.outline);
  eye(ctx, x + r * 0.1, y - r * 0.2, size, eyeMood, -1, palette.ink, palette.outline);
  if (mood === 'sneaky' || mood === 'straining') {
    const cover = mood === 'sneaky' ? 0.42 : 0.3;
    lid(ctx, x - r * 0.3, y - r * 0.18, size * 0.9, cover, palette.skin.base, palette.outline);
    lid(ctx, x + r * 0.1, y - r * 0.2, size, cover, palette.skin.base, palette.outline);
  }
  // Bushy brows: low and serious while he listens, shot up when he hears it.
  const lift = mood === 'gasp' ? -r * 0.2 : mood === 'delighted' ? -r * 0.1 : 0;
  const slope = mood === 'sneaky' ? 0.12 : mood === 'straining' ? -0.1 : -0.04;
  for (const [bx, w] of [
    [x - r * 0.32, r * 0.3],
    [x + r * 0.12, r * 0.36],
  ] as const) {
    ctx.save();
    ctx.translate(bx, y - r * 0.5 + lift);
    ctx.rotate(slope);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.6, r * 0.09, 0, 0, Math.PI * 2);
    shade(ctx, palette.hair, 0, -2, w * 0.6, palette.outline, 1.4);
    ctx.restore();
  }
}

function drawMoustacheAndMouth(
  ctx: Ctx,
  palette: Palette,
  pose: FarmerPose,
  x: number,
  y: number,
  r: number,
): void {
  const mouthX = x - r * 0.28;
  const mouthY = y + r * 0.58;
  ctx.fillStyle = palette.ink;
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 2;
  if (pose.mood === 'gasp') {
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY + r * 0.06, r * 0.13, r * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose.mood === 'delighted') {
    ctx.beginPath();
    ctx.moveTo(mouthX - r * 0.3, mouthY - r * 0.04);
    ctx.quadraticCurveTo(mouthX, mouthY + r * 0.36, mouthX + r * 0.28, mouthY - r * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mouthX - r * 0.22, mouthY - r * 0.03, r * 0.42, r * 0.07);
  } else if (pose.mood === 'straining') {
    // Concentrating so hard the tip of his tongue comes out at the corner.
    ctx.beginPath();
    ctx.moveTo(mouthX - r * 0.16, mouthY);
    ctx.lineTo(mouthX + r * 0.14, mouthY + r * 0.02);
    ctx.stroke();
    ctx.fillStyle = '#e06a78';
    ctx.beginPath();
    ctx.ellipse(mouthX - r * 0.18, mouthY + r * 0.06, r * 0.07, r * 0.06, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(mouthX - r * 0.14, mouthY + r * 0.02);
    ctx.quadraticCurveTo(mouthX, mouthY - r * 0.04, mouthX + r * 0.14, mouthY);
    ctx.stroke();
  }
  // The moustache: two bushy lobes under the nose, a few strands at the ends.
  for (const [mx, w, tilt] of [
    [x - r * 0.48, r * 0.3, 0.35],
    [x - r * 0.12, r * 0.34, -0.3],
  ] as const) {
    ctx.save();
    ctx.translate(mx, y + r * 0.38);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.7, r * 0.13, 0, 0, Math.PI * 2);
    shade(ctx, palette.hair, -2, -3, w * 0.7, palette.outline, 1.6);
    ctx.restore();
  }
  ctx.strokeStyle = palette.hair.deep;
  ctx.lineWidth = 1.2;
  for (const dx of [-0.04, 0.04, 0.12]) {
    ctx.beginPath();
    ctx.moveTo(x + r * (0.06 + dx), y + r * 0.38);
    ctx.lineTo(x + r * (0.12 + dx), y + r * 0.46);
    ctx.stroke();
  }
}

/** A straw hat: a wide, slightly drooping brim with a frayed edge, a dented crown, a red band. */
function drawHat(
  ctx: Ctx,
  palette: Palette,
  pose: FarmerPose,
  x: number,
  y: number,
  r: number,
): void {
  const lift = pose.mood === 'gasp' ? -r * 0.28 : pose.mood === 'delighted' ? -r * 0.55 : 0;
  const tilt = -0.12 + (pose.mood === 'gasp' ? -0.1 : pose.mood === 'delighted' ? 0.25 : 0);
  ctx.save();
  ctx.translate(x + r * 0.05, y - r * 0.62 + lift);
  ctx.rotate(tilt);
  // The crown.
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, 0);
  ctx.bezierCurveTo(-r * 0.66, -r * 0.6, -r * 0.4, -r * 0.82, 0, -r * 0.7);
  ctx.quadraticCurveTo(r * 0.1, -r * 0.62, r * 0.2, -r * 0.74);
  ctx.bezierCurveTo(r * 0.55, -r * 0.84, r * 0.66, -r * 0.5, r * 0.62, 0);
  ctx.closePath();
  shade(ctx, palette.straw, -r * 0.1, -r * 0.4, r * 0.7, palette.outline, 2);
  weave(ctx, palette, -r * 0.62, -r * 0.84, r * 1.3, r * 0.84);
  // The band.
  ctx.beginPath();
  ctx.moveTo(-r * 0.63, -r * 0.04);
  ctx.lineTo(r * 0.63, -r * 0.04);
  ctx.lineTo(r * 0.64, -r * 0.24);
  ctx.lineTo(-r * 0.64, -r * 0.24);
  ctx.closePath();
  ctx.fillStyle = palette.band;
  ctx.fill();
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // The brim, drooping a little at the front.
  ctx.beginPath();
  ctx.moveTo(-r * 1.45, r * 0.12);
  ctx.bezierCurveTo(-r * 1.2, -r * 0.18, r * 1.1, -r * 0.24, r * 1.4, r * 0.02);
  ctx.bezierCurveTo(r * 1.2, r * 0.24, -r * 1.0, r * 0.34, -r * 1.45, r * 0.12);
  ctx.closePath();
  shade(ctx, palette.straw, -r * 0.3, -r * 0.1, r * 1.4, palette.outline, 2);
  weave(ctx, palette, -r * 1.45, -r * 0.24, r * 2.9, r * 0.6);
  // A few straws sticking out of the frayed edge.
  ctx.strokeStyle = palette.straw.deep;
  ctx.lineWidth = 1.4;
  for (const [sx, sy, dx, dy] of [
    [-1.4, 0.12, -0.16, 0.08],
    [-1.1, 0.24, -0.06, 0.14],
    [1.35, 0.04, 0.16, 0.04],
    [0.9, 0.18, 0.08, 0.14],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(r * sx, r * sy);
    ctx.lineTo(r * (sx + dx), r * (sy + dy));
    ctx.stroke();
  }
  ctx.restore();
}

/** Woven straw: a diagonal criss-cross clipped to the shape just drawn. */
function weave(ctx: Ctx, palette: Palette, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = withAlpha(palette.straw.deep, 0.55);
  ctx.lineWidth = 1;
  for (let i = -h; i < w; i += 5) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i + h, y + h);
    ctx.moveTo(x + i + h, y);
    ctx.lineTo(x + i, y + h);
    ctx.stroke();
  }
  ctx.restore();
}

/** No hat: a shiny bald crown, a fringe of hair round the back and three brave hairs on top. */
function drawBaldTop(ctx: Ctx, palette: Palette, x: number, y: number, r: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.15, y - r * 0.62, r * 0.22, r * 0.08, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.hair.deep;
  ctx.lineWidth = 1.6;
  for (const [sx, cx, ex] of [
    [0.0, 0.1, -0.05],
    [0.1, 0.25, 0.18],
    [0.2, 0.38, 0.4],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x + r * sx, y - r * 0.8);
    ctx.quadraticCurveTo(x + r * cx, y - r * 1.1, x + r * ex, y - r * 1.04);
    ctx.stroke();
  }
}

/** The other hand cupped behind his ear: listening as hard as he can. */
function drawCuppedHand(ctx: Ctx, palette: Palette, pose: FarmerPose, x: number, y: number): void {
  if (pose.mood === 'delighted') return;
  const r = HEAD;
  ctx.save();
  ctx.translate(x + r * 0.92, y + r * 0.02);
  ctx.rotate(-0.15);
  // The sleeve, a narrow strip coming up from inside the barn.
  ctx.beginPath();
  ctx.moveTo(r * 0.08, r * 0.3);
  ctx.quadraticCurveTo(r * 0.36, r * 0.7, r * 0.34, r * 1.3);
  ctx.lineTo(r * 0.08, r * 1.3);
  ctx.quadraticCurveTo(r * 0.08, r * 0.8, -r * 0.08, r * 0.42);
  ctx.closePath();
  ctx.fillStyle = palette.shirt;
  ctx.fill();
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // The hand behind the ear, fingers up and curled forward like a shell to catch the words.
  ctx.beginPath();
  ctx.moveTo(-r * 0.02, r * 0.42);
  ctx.bezierCurveTo(r * 0.3, r * 0.4, r * 0.36, -r * 0.1, r * 0.22, -r * 0.42);
  ctx.bezierCurveTo(r * 0.14, -r * 0.6, -r * 0.08, -r * 0.62, -r * 0.2, -r * 0.48);
  ctx.bezierCurveTo(-r * 0.3, -r * 0.36, -r * 0.24, -r * 0.24, -r * 0.14, -r * 0.24);
  ctx.bezierCurveTo(-r * 0.04, -r * 0.1, -r * 0.08, r * 0.2, -r * 0.02, r * 0.42);
  ctx.closePath();
  shade(ctx, palette.skin, r * 0.04, -r * 0.1, r * 0.45, palette.outline, 1.8);
  // Finger creases.
  ctx.strokeStyle = withAlpha(palette.outline, 0.55);
  ctx.lineWidth = 1.2;
  for (const t of [-0.36, -0.22, -0.08]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, r * t);
    ctx.quadraticCurveTo(r * 0.02, r * (t - 0.04), r * 0.16, r * (t + 0.02));
    ctx.stroke();
  }
  ctx.restore();
}
