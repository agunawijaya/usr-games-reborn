import type { Ctx } from '../paint';
import { blush, eye, type Eyes, lid, shade, type Volume } from './toon';

/**
 * The two gossiping piglets, drawn sitting on their haunches in three-quarter view. **Pip** is
 * pale pink with floppy ears and a red neckerchief; **Truffle** is a spotted pig with perky ears
 * and a daisy tucked behind one. Both can whisper (a front trotter raised to the snout), lean in
 * to listen, giggle, gasp and blush. Coordinates are in hundredths of the piglet's height, from
 * the ground between its feet, facing right; the caller mirrors for facing left.
 */

export type PigletName = 'pip' | 'truffle';
export type Pose = 'sit' | 'whisper' | 'lean' | 'cheer';
export type Mouth = 'smile' | 'grin' | 'giggle' | 'o' | 'flat';

export interface PigletMood {
  pose: Pose;
  eyes: Eyes;
  /** 0 open … 0.6 half-lidded (sly). */
  lids: number;
  /** −1 looking back, 1 looking ahead. */
  look: number;
  mouth: Mouth;
  blush: number;
  brows: 'none' | 'up' | 'down' | 'worried';
  /** Head tilt in radians, positive tips the head forward. */
  tilt: number;
}

export const NEUTRAL: PigletMood = {
  pose: 'sit',
  eyes: 'open',
  lids: 0,
  look: 0.6,
  mouth: 'smile',
  blush: 0.3,
  brows: 'none',
  tilt: 0,
};

interface Palette {
  skin: Volume;
  belly: string;
  snout: Volume;
  nostril: string;
  inner: string;
  hoof: string;
  outline: string;
  ink: string;
  blush: string;
  spot: string;
}

const PALETTES: Record<PigletName, { day: Palette; night: Palette }> = {
  pip: {
    day: {
      skin: { light: '#ffe3e8', base: '#f7b3c0', deep: '#df8399' },
      belly: '#ffd6de',
      snout: { light: '#ffd0da', base: '#f39fb1', deep: '#d97890' },
      nostril: '#9c3a52',
      inner: '#e98aa0',
      hoof: '#6e4a52',
      outline: '#93485c',
      ink: '#2b1a20',
      blush: 'rgba(255, 92, 132, 1)',
      spot: '#000000',
    },
    night: {
      skin: { light: '#f0c9d6', base: '#cc8ea4', deep: '#8d5a74' },
      belly: '#e2b6c6',
      snout: { light: '#eab4c6', base: '#c47f99', deep: '#8a5470' },
      nostril: '#5a2236',
      inner: '#b06a86',
      hoof: '#3e2a34',
      outline: '#4e2638',
      ink: '#160c12',
      blush: 'rgba(255, 110, 150, 1)',
      spot: '#000000',
    },
  },
  truffle: {
    day: {
      skin: { light: '#ffe9df', base: '#f5c2b2', deep: '#d9937f' },
      belly: '#ffe0d4',
      snout: { light: '#ffd8cc', base: '#efa996', deep: '#d6826d' },
      nostril: '#8f3b2c',
      inner: '#e3907f',
      hoof: '#5e4038',
      outline: '#8a4a3c',
      ink: '#2a1812',
      blush: 'rgba(255, 110, 120, 1)',
      spot: '#4a3430',
    },
    night: {
      skin: { light: '#e6c7c2', base: '#c29a94', deep: '#80605e' },
      belly: '#dcbcb6',
      snout: { light: '#e2b4aa', base: '#bb8378', deep: '#7c5550' },
      nostril: '#4e2018',
      inner: '#a6706a',
      hoof: '#34241f',
      outline: '#46261f',
      ink: '#140b08',
      blush: 'rgba(255, 120, 130, 1)',
      spot: '#2a1c1a',
    },
  },
};

export interface PigletDraw {
  name: PigletName;
  x: number;
  y: number;
  size: number;
  facing: 1 | -1;
  mood: PigletMood;
  night: boolean;
  time: number;
  still: boolean;
}

export function drawPiglet(ctx: Ctx, options: PigletDraw): void {
  const palette = PALETTES[options.name][options.night ? 'night' : 'day'];
  const { mood } = options;
  const t = options.still ? 0 : options.time;
  const breath = 1 + Math.sin(t * 2.2 + (options.name === 'pip' ? 0 : 1.7)) * 0.012;
  const blink = !options.still && (t + (options.name === 'pip' ? 0 : 1.3)) % 4.1 < 0.12;
  const lean = mood.pose === 'whisper' ? 0.07 : mood.pose === 'lean' ? 0.1 : 0;

  ctx.save();
  ctx.translate(options.x, options.y);
  ctx.scale((options.facing * options.size) / 100, options.size / 100);
  const line = 2.2;

  ctx.save();
  ctx.scale(1, breath);
  drawTail(ctx, palette, line, t);
  ctx.save();
  ctx.translate(0, -40);
  ctx.rotate(lean);
  ctx.translate(0, 40);
  drawFarEar(ctx, options.name, palette, line, mood, t);
  drawBody(ctx, options.name, palette, line);
  drawHindLeg(ctx, palette, line);
  drawFrontLegs(ctx, palette, line, mood.pose);
  if (options.name === 'pip') drawNeckerchief(ctx, options.night, line);
  ctx.save();
  ctx.translate(8, -60);
  ctx.rotate(mood.tilt + (mood.pose === 'lean' ? 0.06 : 0));
  ctx.translate(-8, 60);
  drawHead(ctx, options.name, palette, line, mood, blink, t);
  ctx.restore();
  if (mood.pose === 'whisper') drawWhisperTrotter(ctx, palette, line);
  if (mood.pose === 'cheer') drawCheerTrotter(ctx, palette, line);
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

function drawTail(ctx: Ctx, palette: Palette, line: number, t: number): void {
  // A corkscrew curl out of the back, wagging very slightly.
  const wag = Math.sin(t * 6) * 0.08;
  ctx.save();
  ctx.translate(-30, -24);
  ctx.rotate(wag);
  ctx.strokeStyle = palette.outline;
  ctx.lineCap = 'round';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.bezierCurveTo(-6, -2, -12, -10, -6, -16);
  ctx.bezierCurveTo(0, -21, 6, -14, 0, -10);
  ctx.bezierCurveTo(-4, -7, -8, -11, -6, -13);
  ctx.stroke();
  ctx.strokeStyle = palette.skin.base;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.restore();
}

function earShape(ctx: Ctx, name: PigletName, near: boolean): void {
  if (name === 'truffle') {
    // Perky: a rounded triangle standing up and out.
    if (near) {
      ctx.moveTo(2, -100);
      ctx.quadraticCurveTo(12, -121, 31, -119);
      ctx.quadraticCurveTo(32, -106, 26, -95);
    } else {
      ctx.moveTo(-9, -97);
      ctx.quadraticCurveTo(-22, -116, -12, -120);
      ctx.quadraticCurveTo(2, -114, 8, -102);
    }
  } else if (near) {
    // Floppy: a soft leaf that rises from the crown and droops forward beside the eye.
    ctx.moveTo(8, -101);
    ctx.quadraticCurveTo(20, -116, 32, -106);
    ctx.quadraticCurveTo(40, -99, 41, -86);
    ctx.quadraticCurveTo(33, -92, 26, -96);
    ctx.quadraticCurveTo(18, -99, 12, -97);
  } else {
    ctx.moveTo(-8, -98);
    ctx.quadraticCurveTo(-18, -118, -6, -118);
    ctx.quadraticCurveTo(6, -112, 8, -100);
  }
  ctx.closePath();
}

function drawFarEar(
  ctx: Ctx,
  name: PigletName,
  palette: Palette,
  line: number,
  mood: PigletMood,
  t: number,
): void {
  ctx.save();
  const flick = Math.sin(t * 1.3) > 0.97 ? 0.15 : 0;
  ctx.translate(0, -100);
  ctx.rotate(-flick + (mood.pose === 'lean' ? -0.12 : 0));
  ctx.translate(0, 100);
  ctx.beginPath();
  earShape(ctx, name, false);
  shade(ctx, palette.skin, -6, -110, 14, palette.outline, line);
  ctx.beginPath();
  ctx.moveTo(-5, -101);
  ctx.quadraticCurveTo(-13, -113, -10, -116);
  ctx.quadraticCurveTo(-1, -111, 4, -102);
  ctx.closePath();
  ctx.fillStyle = palette.inner;
  ctx.fill();
  ctx.restore();
}

function drawBody(ctx: Ctx, name: PigletName, palette: Palette, line: number): void {
  ctx.beginPath();
  ctx.moveTo(-28, -7);
  ctx.bezierCurveTo(-40, -18, -38, -50, -22, -64);
  ctx.bezierCurveTo(-12, -72, 12, -72, 20, -62);
  ctx.bezierCurveTo(30, -50, 32, -20, 24, -6);
  ctx.bezierCurveTo(14, 0, -18, 1, -28, -7);
  ctx.closePath();
  shade(ctx, palette.skin, -4, -40, 42, palette.outline, line);
  // The rounder, paler belly.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = palette.belly;
  ctx.beginPath();
  ctx.ellipse(13, -26, 13, 19, -0.12, 0, Math.PI * 2);
  ctx.fill();
  if (name === 'truffle') {
    ctx.fillStyle = palette.spot;
    ctx.globalAlpha = 0.85;
    blob(ctx, -22, -40, 13, 10, 0.4);
    blob(ctx, -6, -12, 9, 7, -0.3);
    blob(ctx, 4, -60, 8, 6, 0.2);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** An irregular spot: a few overlapping ovals. */
function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, angle: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.ellipse(x + rx * 0.6, y - ry * 0.4, rx * 0.6, ry * 0.7, angle, 0, Math.PI * 2);
  ctx.ellipse(x - rx * 0.5, y + ry * 0.5, rx * 0.5, ry * 0.6, angle, 0, Math.PI * 2);
  ctx.fill();
}

function drawHindLeg(ctx: Ctx, palette: Palette, line: number): void {
  // The folded haunch, with the hoof poking forward.
  ctx.beginPath();
  ctx.ellipse(-14, -15, 17, 12.5, -0.25, 0, Math.PI * 2);
  shade(ctx, palette.skin, -18, -18, 18, palette.outline, line);
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.quadraticCurveTo(2, -10, 6, -6);
  ctx.lineTo(6, -1);
  ctx.quadraticCurveTo(-2, 1, -8, -2);
  ctx.closePath();
  shade(ctx, palette.skin, 0, -5, 8, palette.outline, line);
  hoof(ctx, 9, -3.5, 5.5, 4.2, palette, line);
}

function hoof(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  palette: Palette,
  line: number,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  const keratin = ctx.createLinearGradient(x, y - ry, x, y + ry);
  keratin.addColorStop(0, '#b08a86');
  keratin.addColorStop(1, palette.hoof);
  ctx.fillStyle = keratin;
  ctx.fill();
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = line * 0.8;
  ctx.stroke();
  // The cleft between the two toes.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = line * 0.6;
  ctx.beginPath();
  ctx.moveTo(x + rx * 0.1, y - ry);
  ctx.lineTo(x + rx * 0.1, y + ry * 0.6);
  ctx.stroke();
}

/**
 * A front leg growing out from under the chest: chubby, a little narrower at the ankle, with no
 * line across its top so it reads as part of the body.
 */
function leg(
  ctx: Ctx,
  x: number,
  top: number,
  width: number,
  volume: Volume,
  palette: Palette,
  line: number,
): void {
  const bottom = -1;
  const ankle = width * 0.62;
  // The foot sits a little ahead of the shoulder, as a sitting pig's does.
  const foot = x + width * 0.18;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, top);
  ctx.bezierCurveTo(
    x - width * 0.62,
    top + (bottom - top) * 0.5,
    foot - ankle / 2 - 1,
    bottom - 10,
    foot - ankle / 2,
    bottom - 4,
  );
  ctx.lineTo(foot + ankle / 2, bottom - 4);
  ctx.bezierCurveTo(
    foot + ankle / 2 + 1,
    bottom - 12,
    x + width * 0.6,
    top + (bottom - top) * 0.4,
    x + width / 2,
    top,
  );
  const gradient = ctx.createLinearGradient(x - width / 2, 0, x + width / 2, 0);
  gradient.addColorStop(0, volume.light);
  gradient.addColorStop(0.55, volume.base);
  gradient.addColorStop(1, volume.deep);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = line;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // A soft crease at the wrist.
  ctx.lineWidth = line * 0.55;
  ctx.beginPath();
  ctx.moveTo(foot - ankle * 0.35, bottom - 9);
  ctx.quadraticCurveTo(foot, bottom - 7.5, foot + ankle * 0.35, bottom - 9);
  ctx.stroke();
  hoof(ctx, foot, bottom - 3, ankle * 0.68, 3.6, palette, line);
}

function drawFrontLegs(ctx: Ctx, palette: Palette, line: number, pose: Pose): void {
  const far: Volume = {
    light: palette.skin.base,
    base: palette.skin.deep,
    deep: palette.skin.deep,
  };
  leg(ctx, 8, -22, 12, far, palette, line);
  if (pose === 'sit' || pose === 'lean') leg(ctx, 20, -27, 14, palette.skin, palette, line);
}

/** The near front trotter lifted to the side of the snout, shielding a whisper. */
function drawWhisperTrotter(ctx: Ctx, palette: Palette, line: number): void {
  ctx.beginPath();
  ctx.moveTo(18, -48);
  ctx.quadraticCurveTo(34, -52, 40, -64);
  ctx.lineTo(48, -60);
  ctx.quadraticCurveTo(40, -44, 22, -38);
  ctx.closePath();
  shade(ctx, palette.skin, 30, -52, 14, palette.outline, line);
  hoof(ctx, 45, -64, 4.5, 6, palette, line);
}

/** Cheering: the near trotter thrown out past the snout and up. */
function drawCheerTrotter(ctx: Ctx, palette: Palette, line: number): void {
  ctx.beginPath();
  ctx.moveTo(16, -50);
  ctx.bezierCurveTo(34, -50, 52, -54, 56, -80);
  ctx.lineTo(64, -78);
  ctx.bezierCurveTo(60, -46, 38, -38, 20, -38);
  ctx.closePath();
  shade(ctx, palette.skin, 40, -58, 18, palette.outline, line);
  hoof(ctx, 60.5, -82, 5.5, 4.2, palette, line);
}

function drawNeckerchief(ctx: Ctx, night: boolean, line: number): void {
  const red = night ? '#a5323a' : '#d8423e';
  const deep = night ? '#6c1c22' : '#9c2626';
  ctx.beginPath();
  ctx.moveTo(-12, -62);
  ctx.quadraticCurveTo(4, -56, 22, -60);
  ctx.lineTo(14, -44);
  ctx.quadraticCurveTo(8, -40, 4, -46);
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, -62, 0, -42);
  fill.addColorStop(0, red);
  fill.addColorStop(1, deep);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = night ? '#3a0e12' : '#6a1414';
  ctx.lineWidth = line * 0.8;
  ctx.stroke();
  // White polka dots.
  ctx.fillStyle = night ? '#d8ccd0' : '#fff6ee';
  for (const [x, y] of [
    [2, -56],
    [12, -55],
    [8, -48],
    [-6, -59],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHead(
  ctx: Ctx,
  name: PigletName,
  palette: Palette,
  line: number,
  mood: PigletMood,
  blink: boolean,
  t: number,
): void {
  // The head's soft shadow on the chest below it.
  const chin = ctx.createRadialGradient(8, -54, 2, 8, -54, 26);
  chin.addColorStop(0, 'rgba(90, 30, 50, 0.28)');
  chin.addColorStop(1, 'rgba(90, 30, 50, 0)');
  ctx.fillStyle = chin;
  ctx.beginPath();
  ctx.ellipse(8, -54, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(8, -80, 31, 27.5, 0, 0, Math.PI * 2);
  shade(ctx, palette.skin, 4, -86, 32, palette.outline, line);
  if (name === 'truffle') {
    // A dark patch round the far eye.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(8, -80, 30, 26.5, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = palette.spot;
    ctx.globalAlpha = 0.85;
    blob(ctx, -2, -88, 10, 9, 0.3);
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  drawSnout(ctx, palette, line);
  drawNearEar(ctx, name, palette, line, mood, t);
  const eyes: Eyes =
    blink && mood.eyes !== 'happy' && mood.eyes !== 'closed' ? 'closed' : mood.eyes;
  eye(ctx, 2, -86, 8.5, eyes, mood.look, palette.ink, palette.outline);
  eye(ctx, 20, -85, 10, eyes, mood.look, palette.ink, palette.outline);
  if (mood.lids > 0 && eyes !== 'closed' && eyes !== 'happy') {
    lid(ctx, 2, -86, 8.5, mood.lids, palette.skin.base, palette.outline);
    lid(ctx, 20, -85, 10, mood.lids, palette.skin.base, palette.outline);
  }
  drawBrows(ctx, palette, mood.brows);
  blush(ctx, 25, -71, 7.5, palette.blush, mood.blush);
  blush(ctx, -6, -73, 5.5, palette.blush, mood.blush * 0.8);
  if (mood.blush > 0.7) {
    // Three little lines of a proper blush.
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 1;
    for (const dx of [-3, 0, 3]) {
      ctx.beginPath();
      ctx.moveTo(25 + dx, -73);
      ctx.lineTo(23.5 + dx, -69);
      ctx.stroke();
    }
  }
  drawMouth(ctx, palette, mood.mouth, line);
  if (name === 'truffle') drawDaisy(ctx, t);
}

function drawSnout(ctx: Ctx, palette: Palette, line: number): void {
  // The snout stands out from the face: its side, then the round disc at the front.
  ctx.beginPath();
  ctx.moveTo(26, -84);
  ctx.quadraticCurveTo(33, -86, 38, -84);
  ctx.lineTo(40, -66);
  ctx.quadraticCurveTo(33, -63, 27, -66);
  ctx.closePath();
  shade(ctx, palette.snout, 30, -76, 12, palette.outline, line);
  ctx.beginPath();
  ctx.ellipse(37, -75, 7.5, 10, 0, 0, Math.PI * 2);
  shade(ctx, palette.snout, 35, -79, 10, palette.outline, line);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(35, -81, 2.6, 1.6, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.nostril;
  for (const y of [-79.5, -70.5]) {
    ctx.beginPath();
    ctx.ellipse(38.2, y, 2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNearEar(
  ctx: Ctx,
  name: PigletName,
  palette: Palette,
  line: number,
  mood: PigletMood,
  t: number,
): void {
  ctx.save();
  const flick = Math.sin(t * 1.1 + 2) > 0.97 ? 0.12 : 0;
  ctx.translate(8, -100);
  ctx.rotate(flick + (mood.pose === 'lean' ? 0.1 : 0));
  ctx.translate(-8, 100);
  ctx.beginPath();
  earShape(ctx, name, true);
  shade(ctx, palette.skin, 20, -112, 16, palette.outline, line);
  ctx.beginPath();
  if (name === 'truffle') {
    ctx.moveTo(8, -101);
    ctx.quadraticCurveTo(15, -115, 27, -115);
    ctx.quadraticCurveTo(27, -106, 23, -99);
  } else {
    // Only the underside shows where the ear folds over.
    ctx.moveTo(30, -103);
    ctx.quadraticCurveTo(37, -96, 39, -88);
    ctx.quadraticCurveTo(33, -93, 29, -97);
  }
  ctx.closePath();
  ctx.fillStyle = palette.inner;
  ctx.fill();
  if (name === 'pip') {
    // The fold line where the ear bends.
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = line * 0.6;
    ctx.beginPath();
    ctx.moveTo(22, -106);
    ctx.quadraticCurveTo(28, -106, 31, -102);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBrows(ctx: Ctx, palette: Palette, brows: PigletMood['brows']): void {
  if (brows === 'none') return;
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  const lift = brows === 'up' ? -4 : 0;
  for (const [x, size] of [
    [2, 7],
    [20, 8],
  ] as const) {
    ctx.beginPath();
    if (brows === 'worried') {
      ctx.moveTo(x - size / 2, -93);
      ctx.lineTo(x + size / 2, -96);
    } else if (brows === 'down') {
      ctx.moveTo(x - size / 2, -97);
      ctx.lineTo(x + size / 2, -94);
    } else {
      ctx.moveTo(x - size / 2, -94 + lift);
      ctx.quadraticCurveTo(x, -98 + lift, x + size / 2, -94 + lift);
    }
    ctx.stroke();
  }
}

function drawMouth(ctx: Ctx, palette: Palette, mouth: Mouth, line: number): void {
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = line * 0.9;
  ctx.lineCap = 'round';
  if (mouth === 'smile') {
    ctx.beginPath();
    ctx.moveTo(22, -62);
    ctx.quadraticCurveTo(27, -58, 32, -61);
    ctx.stroke();
  } else if (mouth === 'flat') {
    ctx.beginPath();
    ctx.moveTo(23, -61);
    ctx.lineTo(31, -61);
    ctx.stroke();
  } else if (mouth === 'o') {
    ctx.fillStyle = '#5a1e2a';
    ctx.beginPath();
    ctx.ellipse(28, -60, 3, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Open: a grin, or a giggle with the tongue showing, tucked under the snout.
    const depth = mouth === 'giggle' ? 11 : 8;
    ctx.beginPath();
    ctx.moveTo(15, -63);
    ctx.quadraticCurveTo(24, -61, 33, -64);
    ctx.quadraticCurveTo(31, -63 + depth, 23, -63 + depth);
    ctx.quadraticCurveTo(16, -63 + depth * 0.7, 15, -63);
    ctx.closePath();
    ctx.fillStyle = '#6a1f2e';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath();
    ctx.ellipse(24, -63 + depth, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.stroke();
  }
}

function drawDaisy(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.translate(28, -100);
  ctx.rotate(0.3 + Math.sin(t * 1.5) * 0.04);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#c9bfa8';
  ctx.lineWidth = 0.6;
  for (let p = 0; p < 10; p++) {
    const a = (p / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5, 4, 1.8, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#f2b51e';
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
