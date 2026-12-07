import type { Ctx } from '../paint';
import { blush, eye, type Eyes, lid, shade, type Volume } from './toon';

/**
 * The dice players and the farmyard's bystander: **Henrietta** the cautious hen, **Gruff** the
 * reckless goat, **Clover** the steady cow and **Rusty** the clever fox. Same style as the
 * piglets: lit volumes, a warm outline, the shared glossy eyes. Each is drawn facing right from
 * its feet (or from where the trough hides it), in hundredths of its height; the caller mirrors
 * for facing left.
 */

export type AnimalName = 'hen' | 'goat' | 'cow' | 'fox';
export type AnimalMood = 'calm' | 'excited' | 'worried' | 'smug';

export interface AnimalDraw {
  name: AnimalName;
  x: number;
  y: number;
  size: number;
  facing: 1 | -1;
  mood: AnimalMood;
  night: boolean;
  time: number;
  still: boolean;
}

export function drawAnimal(ctx: Ctx, options: AnimalDraw): void {
  const t = options.still ? 0 : options.time;
  ctx.save();
  ctx.translate(options.x, options.y);
  ctx.scale((options.facing * options.size) / 100, options.size / 100);
  const blink = !options.still && (t + options.name.length) % 3.7 < 0.12;
  const eyes: Eyes = blink ? 'closed' : options.mood === 'excited' ? 'wide' : 'open';
  if (options.name === 'hen') drawHen(ctx, options.night, options.mood, eyes, t);
  else if (options.name === 'goat') drawGoat(ctx, options.night, options.mood, eyes, t);
  else if (options.name === 'cow') drawCow(ctx, options.night, options.mood, eyes, t);
  else drawFox(ctx, options.night, options.mood, eyes, t);
  ctx.restore();
}

const LINE = 2.2;

function pick<T>(night: boolean, day: T, dark: T): T {
  return night ? dark : day;
}

// ——— The hen ———

function drawHen(ctx: Ctx, night: boolean, mood: AnimalMood, eyes: Eyes, t: number): void {
  const outline = pick(night, '#7a3a14', '#3e1c0a');
  const body: Volume = pick(
    night,
    { light: '#e9a46a', base: '#c4692e', deep: '#8e4319' },
    { light: '#b8784e', base: '#8a4a26', deep: '#552a12' },
  );
  const tail: Volume = pick(
    night,
    { light: '#7a4a2c', base: '#4e2c18', deep: '#2a160a' },
    { light: '#4e3424', base: '#30200f', deep: '#180e06' },
  );
  const red = pick(night, '#e0352e', '#a8231e');
  const yellow = pick(night, '#f2b23a', '#b8822a');
  const peck = mood === 'excited' ? Math.sin(t * 9) * 0.06 : 0;

  // Legs and feet, three toes forward and one back.
  ctx.strokeStyle = yellow;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.4;
  for (const x of [-4, 8]) {
    ctx.beginPath();
    ctx.moveTo(x, -26);
    ctx.lineTo(x + 2, -3);
    ctx.stroke();
    for (const toe of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(x + 2, -3);
      ctx.lineTo(x + 2 + 9 * Math.cos(toe), -3 + 9 * Math.sin(toe) * 0.25 + 1);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x + 2, -3);
    ctx.lineTo(x - 4, -2);
    ctx.stroke();
  }
  // Tail feathers sweeping up behind.
  for (const [angle, length] of [
    [-2.3, 34],
    [-2.0, 38],
    [-1.75, 32],
  ] as const) {
    ctx.save();
    ctx.translate(-26, -44);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(length / 2, 0, length / 2, 7, 0, 0, Math.PI * 2);
    shade(ctx, tail, length / 2, -2, length / 2, outline, LINE * 0.8);
    ctx.restore();
  }
  // The plump body.
  ctx.beginPath();
  ctx.moveTo(-30, -44);
  ctx.bezierCurveTo(-30, -66, 6, -70, 18, -58);
  ctx.bezierCurveTo(34, -46, 30, -22, 14, -20);
  ctx.bezierCurveTo(0, -18, -26, -22, -30, -44);
  ctx.closePath();
  shade(ctx, body, -2, -46, 32, outline, LINE);
  // The wing, its flight feathers drawn as a row of scallops.
  ctx.beginPath();
  ctx.moveTo(-16, -48);
  ctx.bezierCurveTo(-4, -56, 12, -52, 14, -40);
  ctx.bezierCurveTo(8, -30, -10, -30, -20, -36);
  ctx.closePath();
  shade(
    ctx,
    { light: body.base, base: body.deep, deep: body.deep },
    -2,
    -44,
    18,
    outline,
    LINE * 0.8,
  );
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.arc(-14 + k * 7, -34, 3.6, 0, Math.PI);
    ctx.stroke();
  }
  // Neck and head, bobbing when she is excited.
  ctx.save();
  ctx.translate(18, -60);
  ctx.rotate(peck);
  ctx.translate(-18, 60);
  ctx.beginPath();
  ctx.ellipse(20, -70, 13, 14, 0, 0, Math.PI * 2);
  shade(ctx, body, 16, -74, 14, outline, LINE);
  // Comb: three red lobes along the crown.
  ctx.beginPath();
  ctx.moveTo(10, -80);
  for (const [cx, cy] of [
    [12, -88],
    [18, -91],
    [24, -88],
  ] as const) {
    ctx.quadraticCurveTo(cx - 3, cy - 4, cx + 2, cy);
  }
  ctx.lineTo(26, -81);
  ctx.closePath();
  ctx.fillStyle = red;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = LINE * 0.8;
  ctx.stroke();
  // Beak and wattle.
  ctx.beginPath();
  ctx.moveTo(31, -73);
  ctx.lineTo(40, -69);
  ctx.lineTo(31, -66);
  ctx.closePath();
  ctx.fillStyle = yellow;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(31, -61, 3.2, 5, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = red;
  ctx.fill();
  ctx.stroke();
  eye(ctx, 24, -74, 7, eyes, 0.6, '#1c0e06', outline);
  if (mood === 'worried') lid(ctx, 24, -74, 7, 0.25, body.base, outline);
  ctx.restore();
}

// ——— The goat ———

function drawGoat(ctx: Ctx, night: boolean, mood: AnimalMood, eyes: Eyes, t: number): void {
  const outline = pick(night, '#5a5048', '#24201c');
  const coat: Volume = pick(
    night,
    { light: '#ffffff', base: '#ece7df', deep: '#c2b9ac' },
    { light: '#d8d4ce', base: '#aaa49c', deep: '#6e6860' },
  );
  const horn: Volume = pick(
    night,
    { light: '#efe4c8', base: '#bfa97c', deep: '#7c6a48' },
    { light: '#a89a80', base: '#7a6c52', deep: '#4a4030' },
  );
  const nose = pick(night, '#d2aaa2', '#8a6e6a');
  const chew = Math.sin(t * 5);

  // Chest and shoulders, with a ruff of longer hair where the neck meets them.
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.bezierCurveTo(-34, -24, -22, -40, -4, -44);
  ctx.bezierCurveTo(14, -46, 28, -34, 28, 0);
  ctx.closePath();
  shade(ctx, coat, -4, -26, 34, outline, LINE);
  // A thick neck rising forward to the head.
  ctx.beginPath();
  ctx.moveTo(-10, -36);
  ctx.bezierCurveTo(-12, -58, -2, -70, 10, -76);
  ctx.lineTo(26, -70);
  ctx.bezierCurveTo(22, -58, 22, -44, 22, -34);
  ctx.closePath();
  shade(ctx, coat, 4, -56, 20, outline, LINE);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.1;
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.moveTo(-6 + k * 5, -42 + (k % 2) * 2);
    ctx.lineTo(-4 + k * 5, -36 + (k % 2) * 2);
    ctx.stroke();
  }
  // Horns: two scimitars sweeping back from the crown, ridged along their length.
  for (const [dx, scale] of [
    [-4, 0.88],
    [3, 1],
  ] as const) {
    ctx.save();
    ctx.translate(14 + dx, -94);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(-3, 2);
    ctx.bezierCurveTo(-4, -14, -18, -24, -34, -16);
    ctx.bezierCurveTo(-26, -16, -14, -10, 6, 4);
    ctx.closePath();
    shade(ctx, horn, -14, -10, 16, outline, LINE * 0.9);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.9;
    for (let k = 1; k < 6; k++) {
      ctx.beginPath();
      ctx.moveTo(-k * 5, -12 + k * 0.4);
      ctx.lineTo(-k * 5 + 2.5, -6 + k * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }
  // The long head: a high brow, a straight bridge down to a soft muzzle, a narrow jaw.
  ctx.beginPath();
  ctx.moveTo(4, -86);
  ctx.bezierCurveTo(6, -98, 22, -100, 28, -92);
  ctx.bezierCurveTo(34, -84, 42, -74, 44, -66);
  ctx.bezierCurveTo(44, -60, 38, -57, 32, -58);
  ctx.bezierCurveTo(22, -60, 12, -66, 6, -72);
  ctx.bezierCurveTo(2, -76, 2, -82, 4, -86);
  ctx.closePath();
  shade(ctx, coat, 18, -84, 24, outline, LINE);
  // Ears: short and level, set behind the eye, one tipping down.
  for (const [x, y, angle, length] of [
    [6, -86, Math.PI * 1.12, 10],
    [14, -84, Math.PI * 0.94, 13],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.sin(t * 2 + x) * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.quadraticCurveTo(length * 0.7, -5, length, 0);
    ctx.quadraticCurveTo(length * 0.7, 4, 0, 3.5);
    ctx.closePath();
    shade(ctx, coat, length * 0.5, -1, length * 0.6, outline, LINE * 0.8);
    ctx.restore();
  }
  // Muzzle, nostril and the smirk, chewing slowly.
  ctx.beginPath();
  ctx.ellipse(41, -65, 5.5, 4.4, 0.5, 0, Math.PI * 2);
  ctx.fillStyle = nose;
  ctx.fill();
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.ellipse(42.5, -66.5, 1.8, 1, 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = LINE * 0.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(31, -60 + chew * 0.4);
  ctx.quadraticCurveTo(37, mood === 'smug' ? -62.5 : -59.5, 41.5, -61);
  ctx.stroke();
  // The beard: a tuft of pointed strands under the chin.
  ctx.beginPath();
  ctx.moveTo(24, -61);
  ctx.lineTo(23, -52);
  ctx.lineTo(25.5, -55);
  ctx.lineTo(26, -46);
  ctx.lineTo(28.5, -53);
  ctx.lineTo(30, -47);
  ctx.lineTo(31, -58);
  ctx.closePath();
  shade(ctx, coat, 27, -54, 8, outline, LINE * 0.8);
  // Goat eyes: an amber almond with a sideways bar of a pupil, under a cocky brow.
  const iris = pick(night, '#e8b23a', '#a6802a');
  ctx.beginPath();
  ctx.moveTo(18.5, -81);
  ctx.quadraticCurveTo(23.5, -86.5, 29, -81.5);
  ctx.quadraticCurveTo(23.5, -77, 18.5, -81);
  ctx.closePath();
  ctx.fillStyle = eyes === 'closed' ? coat.base : iris;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = LINE * 0.75;
  ctx.stroke();
  if (eyes !== 'closed') {
    ctx.fillStyle = '#16120c';
    ctx.beginPath();
    ctx.ellipse(24, -81.5, 3.4, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(22, -83, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  if (mood === 'smug') {
    ctx.moveTo(17, -85);
    ctx.quadraticCurveTo(23, -90, 30, -86);
  } else {
    ctx.moveTo(18, -87);
    ctx.quadraticCurveTo(23, -90, 29, -88);
  }
  ctx.stroke();
  // A cheeky tuft on the crown, between the horns.
  ctx.lineWidth = 1.2;
  for (const dx of [0, 3, 6]) {
    ctx.beginPath();
    ctx.moveTo(14 + dx, -97);
    ctx.quadraticCurveTo(12 + dx, -103, 16 + dx, -105);
    ctx.stroke();
  }
}

// ——— The cow ———

function drawCow(ctx: Ctx, night: boolean, mood: AnimalMood, eyes: Eyes, t: number): void {
  const outline = pick(night, '#3a302c', '#14100e');
  const coat: Volume = pick(
    night,
    { light: '#ffffff', base: '#f1ede6', deep: '#c9c2b6' },
    { light: '#c9c6c0', base: '#a09c94', deep: '#66625a' },
  );
  const patch = pick(night, '#2a2624', '#121010');
  const muzzle: Volume = pick(
    night,
    { light: '#ffd8d4', base: '#f2b0aa', deep: '#c98078' },
    { light: '#c79a98', base: '#9a706e', deep: '#664644' },
  );
  const horn = pick(night, '#efe2c4', '#a89c84');
  const sway = Math.sin(t * 0.9) * 0.03;
  ctx.save();
  ctx.rotate(sway);
  // Shoulders (the fence hides the rest).
  ctx.beginPath();
  ctx.moveTo(-46, 0);
  ctx.bezierCurveTo(-46, -34, -24, -50, 4, -50);
  ctx.bezierCurveTo(30, -50, 44, -32, 44, 0);
  ctx.closePath();
  shade(ctx, coat, -2, -28, 46, outline, LINE);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = patch;
  ctx.beginPath();
  ctx.ellipse(-26, -24, 16, 13, 0.4, 0, Math.PI * 2);
  ctx.ellipse(-18, -12, 10, 8, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(26, -16, 12, 16, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Collar and bell.
  ctx.strokeStyle = pick(night, '#8a4a22', '#4e2a14');
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, -46);
  ctx.quadraticCurveTo(6, -36, 26, -46);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.quadraticCurveTo(-6, -24, 2, -20);
  ctx.lineTo(10, -20);
  ctx.quadraticCurveTo(16, -24, 10, -38);
  ctx.closePath();
  shade(
    ctx,
    pick(
      night,
      { light: '#fff0b0', base: '#e2b84a', deep: '#9a7420' },
      { light: '#b8a060', base: '#8a7030', deep: '#5a4618' },
    ),
    5,
    -30,
    9,
    outline,
    LINE * 0.8,
  );
  // Head: broad, with a white blaze, horns and sideways ears.
  ctx.beginPath();
  ctx.moveTo(-14, -78);
  ctx.bezierCurveTo(-14, -98, 22, -100, 24, -80);
  ctx.bezierCurveTo(26, -66, 22, -54, 18, -50);
  ctx.lineTo(-8, -50);
  ctx.bezierCurveTo(-14, -56, -16, -66, -14, -78);
  ctx.closePath();
  shade(ctx, coat, 2, -80, 26, outline, LINE);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = patch;
  ctx.beginPath();
  ctx.ellipse(-12, -86, 12, 14, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  for (const [x, angle] of [
    [-12, Math.PI * 1.08],
    [22, Math.PI * 1.92],
  ] as const) {
    ctx.save();
    ctx.translate(x, -82);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(12, 0, 13, 6, 0, 0, Math.PI * 2);
    shade(ctx, coat, 10, -2, 12, outline, LINE * 0.8);
    ctx.beginPath();
    ctx.ellipse(13, 0, 8, 3, 0, 0, Math.PI * 2);
    ctx.fillStyle = muzzle.base;
    ctx.fill();
    ctx.restore();
  }
  for (const [x, dir] of [
    [-6, -1],
    [16, 1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x - 3, -94);
    ctx.quadraticCurveTo(x + dir * 6, -104, x + dir * 10, -102);
    ctx.quadraticCurveTo(x + dir * 5, -98, x + 3, -94);
    ctx.closePath();
    ctx.fillStyle = horn;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = LINE * 0.7;
    ctx.stroke();
  }
  // The big pink muzzle with its nostrils.
  ctx.beginPath();
  ctx.ellipse(6, -56, 17, 11, 0, 0, Math.PI * 2);
  shade(ctx, muzzle, 4, -59, 16, outline, LINE);
  ctx.fillStyle = muzzle.deep;
  for (const x of [-1, 13]) {
    ctx.beginPath();
    ctx.ellipse(x, -57, 3.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = outline;
  ctx.lineWidth = LINE * 0.7;
  ctx.beginPath();
  ctx.moveTo(-2, -50);
  ctx.quadraticCurveTo(6, mood === 'excited' ? -46 : -48, 14, -50);
  ctx.stroke();
  eye(ctx, -2, -78, 8, eyes, 0.5, '#1a1210', outline);
  eye(ctx, 15, -78, 8, eyes, 0.5, '#1a1210', outline);
  if (mood === 'calm') {
    lid(ctx, -2, -78, 8, 0.3, coat.base, outline);
    lid(ctx, 15, -78, 8, 0.3, coat.base, outline);
  }
  blush(ctx, 18, -66, 5, 'rgba(255, 120, 140, 1)', 0.4);
  ctx.restore();
}

// ——— The fox ———

function drawFox(ctx: Ctx, night: boolean, mood: AnimalMood, eyes: Eyes, t: number): void {
  const outline = pick(night, '#6a2a0e', '#2a1006');
  const fur: Volume = pick(
    night,
    { light: '#ffb36a', base: '#ea7a2c', deep: '#b04e14' },
    { light: '#b8784a', base: '#94542a', deep: '#5e3214' },
  );
  const cream: Volume = pick(
    night,
    { light: '#ffffff', base: '#fbf1e2', deep: '#dccab0' },
    { light: '#cfc8bc', base: '#a8a094', deep: '#6e685e' },
  );
  const dark = pick(night, '#3a2218', '#160c08');
  const swish = Math.sin(t * 1.6) * 0.06;

  // The brush of a tail curling round from behind, white at the tip.
  ctx.save();
  ctx.translate(-22, -10);
  ctx.rotate(swish);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-30, -2, -44, -24, -34, -40);
  ctx.bezierCurveTo(-26, -50, -12, -44, -16, -32);
  ctx.bezierCurveTo(-20, -20, -10, -10, 6, -10);
  ctx.closePath();
  shade(ctx, fur, -24, -24, 22, outline, LINE);
  ctx.beginPath();
  ctx.moveTo(-34, -40);
  ctx.bezierCurveTo(-26, -50, -12, -44, -16, -32);
  ctx.bezierCurveTo(-22, -34, -30, -34, -34, -40);
  ctx.closePath();
  ctx.fillStyle = cream.base;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Sitting body, the cream chest down the front.
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.bezierCurveTo(-30, -26, -22, -54, -2, -58);
  ctx.bezierCurveTo(14, -60, 24, -44, 22, -4);
  ctx.closePath();
  shade(ctx, fur, -4, -30, 30, outline, LINE);
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(10, -32, 11, 24, -0.1, 0, Math.PI * 2);
  ctx.fillStyle = cream.base;
  ctx.fill();
  ctx.restore();
  // Front legs narrowing to neat paws, in dark stockings.
  for (const x of [2, 14]) {
    ctx.beginPath();
    ctx.moveTo(x - 4.5, -26);
    ctx.bezierCurveTo(x - 4.5, -14, x - 2.5, -8, x - 3, -4);
    ctx.quadraticCurveTo(x - 4, -0.5, x + 1, -0.5);
    ctx.quadraticCurveTo(x + 6, -0.5, x + 4, -4);
    ctx.bezierCurveTo(x + 3, -8, x + 4.5, -14, x + 4.5, -26);
    const stocking = ctx.createLinearGradient(0, -26, 0, 0);
    stocking.addColorStop(0, fur.base);
    stocking.addColorStop(0.5, dark);
    stocking.addColorStop(1, dark);
    ctx.fillStyle = stocking;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = LINE * 0.8;
    ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 0.5, -3);
    ctx.lineTo(x - 0.5, -0.8);
    ctx.moveTo(x + 2.5, -3);
    ctx.lineTo(x + 2.5, -0.8);
    ctx.stroke();
  }
  // Head: a broad skull narrowing to a long snout.
  ctx.beginPath();
  ctx.moveTo(-14, -74);
  ctx.bezierCurveTo(-14, -92, 12, -96, 20, -82);
  ctx.bezierCurveTo(28, -76, 40, -72, 42, -66);
  ctx.bezierCurveTo(36, -60, 20, -58, 10, -58);
  ctx.bezierCurveTo(-6, -58, -14, -64, -14, -74);
  ctx.closePath();
  shade(ctx, fur, 4, -78, 26, outline, LINE);
  // White cheeks and muzzle.
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(4, -70);
  ctx.bezierCurveTo(16, -72, 30, -70, 44, -66);
  ctx.lineTo(44, -56);
  ctx.lineTo(0, -56);
  ctx.closePath();
  ctx.fillStyle = cream.base;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(41, -67, 3.4, 2.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = dark;
  ctx.fill();
  // Tall ears with dark backs.
  for (const [x, lean] of [
    [-10, -0.25],
    [6, 0.1],
  ] as const) {
    ctx.save();
    ctx.translate(x, -88);
    ctx.rotate(lean + Math.sin(t * 1.4 + x) * 0.03);
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.quadraticCurveTo(-4, -18, 1, -24);
    ctx.quadraticCurveTo(6, -18, 8, 2);
    ctx.closePath();
    shade(ctx, fur, 0, -10, 12, outline, LINE * 0.9);
    ctx.beginPath();
    ctx.moveTo(-3, -12);
    ctx.quadraticCurveTo(0, -20, 1, -24);
    ctx.quadraticCurveTo(4, -18, 5, -12);
    ctx.closePath();
    ctx.fillStyle = dark;
    ctx.fill();
    ctx.restore();
  }
  // A narrow, clever eye and the knowing smile.
  eye(ctx, 12, -76, 7, eyes, 0.7, '#20120a', outline);
  if (eyes !== 'closed') lid(ctx, 12, -76, 7, mood === 'smug' ? 0.48 : 0.32, fur.base, outline);
  eye(ctx, -2, -77, 6, eyes, 0.7, '#20120a', outline);
  if (eyes !== 'closed') lid(ctx, -2, -77, 6, mood === 'smug' ? 0.48 : 0.32, fur.base, outline);
  ctx.strokeStyle = outline;
  ctx.lineWidth = LINE * 0.8;
  ctx.beginPath();
  ctx.moveTo(24, -61);
  ctx.quadraticCurveTo(30, mood === 'worried' ? -59 : -63, 36, -62);
  ctx.stroke();
  // Whisker dots.
  ctx.fillStyle = outline;
  for (const [x, y] of [
    [30, -65],
    [33, -64],
    [31, -62.5],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}
