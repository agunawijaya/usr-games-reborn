import { createRng } from '@usr-games/kit';
import type { Look } from './look';
import {
  type Ctx,
  fillVertical,
  groundShadow,
  mix,
  polygon,
  roundedRect,
  withAlpha,
} from './paint';

/**
 * The bigger props each mode brings into the yard: the feed trough the dice are thrown into
 * (boards, iron bands, feed in the corners), the chalkboard the scores are kept on, the
 * plank sign the Decode tiles sit on, the farmer's boots hidden in the hay, and the straw
 * confetti of a win.
 */

export interface TroughBox {
  /** The front face. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** How far the open top recedes behind the front edge. */
  depth: number;
}

/** The trough's back and floor: drawn before the dice. */
export function drawTroughBack(ctx: Ctx, look: Look, box: TroughBox): void {
  const { x, y, w, h, depth } = box;
  groundShadow(
    ctx,
    x + w / 2 + h * look.shadow.dx * 0.5,
    y + h,
    w * 0.62,
    h * 0.28,
    look.shadow.alpha * 1.3,
    look.shadow.colour,
  );
  // Legs at the ends, splayed a little.
  ctx.fillStyle = look.wood.deep;
  for (const lx of [x + 18, x + w - 42]) {
    polygon(ctx, [
      [lx, y + h - 6],
      [lx + 24, y + h - 6],
      [lx + 28, y + h + 26],
      [lx - 4, y + h + 26],
    ]);
    ctx.fill();
  }
  // The inside: back wall and floor, darker and stained.
  polygon(ctx, [
    [x + 14, y - depth],
    [x + w - 14, y - depth],
    [x + w - 6, y],
    [x + 6, y],
  ]);
  fillVertical(ctx, y - depth, y, [
    [0, mix(look.wood.mid, '#000000', 0.25)],
    [1, mix(look.wood.deep, '#000000', 0.15)],
  ]);
  ctx.save();
  ctx.clip();
  const rng = createRng('trough-feed');
  // Feed caught in the corners and along the back.
  for (let i = 0; i < 240; i++) {
    const corner = rng.chance(0.5) ? x + rng.float(10, 90) : x + w - rng.float(10, 90);
    const fx = rng.chance(0.6) ? corner : x + rng.float(20, w - 20);
    const fy = y - depth + rng.float(depth * 0.55, depth);
    ctx.fillStyle = rng.chance(0.5) ? look.hay.mid : mix(look.hay.deep, look.wood.deep, 0.3);
    ctx.beginPath();
    ctx.ellipse(fx, fy, rng.float(1.5, 3.5), rng.float(1, 2), rng.float(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The back rim, lit along its top edge.
  ctx.fillStyle = look.wood.mid;
  roundedRect(ctx, x + 6, y - depth - 14, w - 12, 16, 5);
  ctx.fill();
  ctx.fillStyle = withAlpha('#ffffff', look.dark ? 0.08 : 0.22);
  ctx.fillRect(x + 10, y - depth - 13, w - 20, 3);
}

/** The trough's front: drawn after the dice so they tumble inside it. */
export function drawTroughFront(ctx: Ctx, look: Look, box: TroughBox): void {
  const { x, y, w, h, depth } = box;
  const rng = createRng('trough-front');
  // End boards, seen at an angle.
  for (const side of [-1, 1] as const) {
    const ex = side === -1 ? x : x + w;
    polygon(ctx, [
      [ex, y],
      [ex - side * 14, y - depth - 6],
      [ex - side * 14, y - depth + 12],
      [ex, y + h],
    ]);
    ctx.fillStyle = mix(look.wood.mid, '#000000', side === -1 ? 0.1 : 0.3);
    ctx.fill();
  }
  // Three planks across the front.
  const plank = h / 3;
  for (let i = 0; i < 3; i++) {
    const py = y + i * plank;
    roundedRect(ctx, x, py, w, plank - 2, 6);
    fillVertical(ctx, py, py + plank, [
      [0, mix(look.wood.light, look.wood.mid, rng.float(0, 0.4))],
      [1, look.wood.mid],
    ]);
    ctx.save();
    roundedRect(ctx, x, py, w, plank - 2, 6);
    ctx.clip();
    ctx.strokeStyle = look.wood.grain;
    ctx.lineWidth = 1.3;
    for (let g = 0; g < 7; g++) {
      const gy = py + 6 + g * ((plank - 10) / 7) + rng.float(-2, 2);
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.bezierCurveTo(
        x + w * 0.3,
        gy + rng.float(-4, 4),
        x + w * 0.7,
        gy + rng.float(-4, 4),
        x + w,
        gy + rng.float(-2, 2),
      );
      ctx.stroke();
    }
    // A knot here and there.
    ctx.fillStyle = withAlpha(look.wood.deep, 0.6);
    ctx.beginPath();
    ctx.ellipse(x + rng.float(60, w - 60), py + plank / 2, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Iron bands near each end, with rivets.
  for (const bx of [x + 50, x + w - 74]) {
    ctx.fillStyle = look.metal.deep;
    ctx.fillRect(bx, y - 4, 24, h + 6);
    ctx.fillStyle = withAlpha(look.metal.light, 0.4);
    ctx.fillRect(bx + 3, y - 4, 4, h + 6);
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = look.metal.mid;
      ctx.beginPath();
      ctx.arc(bx + 12, y + 12 + r * plank, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The front rim, worn smooth and lighter on top.
  ctx.fillStyle = mix(look.wood.light, '#ffffff', look.dark ? 0 : 0.15);
  roundedRect(ctx, x - 6, y - 12, w + 12, 18, 6);
  ctx.fill();
  ctx.strokeStyle = look.wood.deep;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export interface ChalkRow {
  name: string;
  score: number;
  current: boolean;
}

/** The chalkboard leaning on the fence: names and scores in chalk, the target at the top. */
export function drawChalkboard(
  ctx: Ctx,
  look: Look,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  rows: readonly ChalkRow[],
): void {
  groundShadow(
    ctx,
    x + w / 2 + 30,
    y + h + 6,
    w * 0.6,
    18,
    look.shadow.alpha * 1.2,
    look.shadow.colour,
  );
  // Frame and slate.
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-0.025);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = look.wood.mid;
  roundedRect(ctx, 0, 0, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = look.wood.deep;
  ctx.lineWidth = 3;
  ctx.stroke();
  const slate = ctx.createLinearGradient(0, 0, w, h);
  slate.addColorStop(0, look.dark ? '#1f2a26' : '#2e3d36');
  slate.addColorStop(1, look.dark ? '#151d1a' : '#22302a');
  ctx.fillStyle = slate;
  roundedRect(ctx, 16, 16, w - 32, h - 32, 6);
  ctx.fill();
  // Old chalk smudges.
  const rng = createRng('chalk');
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${rng.float(0.02, 0.06)})`;
    ctx.beginPath();
    ctx.ellipse(
      rng.float(40, w - 40),
      rng.float(40, h - 40),
      rng.float(20, 60),
      rng.float(8, 20),
      rng.float(0, 3),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  const chalk = look.dark ? '#e9eadf' : '#f4f4ea';
  ctx.fillStyle = chalk;
  ctx.textBaseline = 'middle';
  ctx.font = '600 34px "Fredoka Variable", "Fredoka", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, w / 2, 52);
  ctx.strokeStyle = withAlpha(chalk, 0.7);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(40, 78);
  ctx.quadraticCurveTo(w / 2, 82, w - 40, 76);
  ctx.stroke();
  ctx.font = '500 32px "Fredoka Variable", "Fredoka", system-ui, sans-serif';
  rows.forEach((row, i) => {
    const ry = 118 + i * 48;
    ctx.textAlign = 'left';
    ctx.fillStyle = chalk;
    ctx.fillText(row.name, 44, ry);
    ctx.textAlign = 'right';
    ctx.fillText(String(row.score), w - 44, ry);
    if (row.current) {
      // A chalk circle round whoever is rolling.
      ctx.strokeStyle = look.dark ? '#ffe28a' : '#ffe9a0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(w / 2, ry, w / 2 - 22, 22, -0.01, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  // A stub of chalk on the ledge.
  ctx.fillStyle = look.wood.deep;
  ctx.fillRect(10, h - 14, w - 20, 10);
  ctx.fillStyle = chalk;
  roundedRect(ctx, w - 90, h - 22, 36, 10, 4);
  ctx.fill();
  ctx.restore();
}

/** The plank sign the Decode tiles rest on, hung from two posts. */
export function drawSign(ctx: Ctx, look: Look, x: number, y: number, w: number, h: number): void {
  const rng = createRng('sign');
  groundShadow(
    ctx,
    x + w / 2 + 60,
    y + h + 210,
    w * 0.55,
    26,
    look.shadow.alpha,
    look.shadow.colour,
  );
  // Posts.
  for (const px of [x + 40, x + w - 64]) {
    roundedRect(ctx, px, y - 30, 24, h + 260, 5);
    fillVertical(ctx, y, y + h + 230, [
      [0, look.wood.mid],
      [1, look.wood.deep],
    ]);
  }
  // Planks.
  const plank = h / 3;
  for (let i = 0; i < 3; i++) {
    const py = y + i * plank;
    roundedRect(ctx, x, py, w, plank - 3, 8);
    fillVertical(ctx, py, py + plank, [
      [0, mix(look.wood.light, '#ffffff', look.dark ? 0 : 0.12)],
      [1, look.wood.mid],
    ]);
    ctx.save();
    roundedRect(ctx, x, py, w, plank - 3, 8);
    ctx.clip();
    ctx.strokeStyle = look.wood.grain;
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 8; g++) {
      const gy = py + 5 + g * ((plank - 8) / 8);
      ctx.beginPath();
      ctx.moveTo(x, gy + rng.float(-2, 2));
      ctx.bezierCurveTo(
        x + w * 0.3,
        gy + rng.float(-4, 4),
        x + w * 0.7,
        gy + rng.float(-4, 4),
        x + w,
        gy + rng.float(-2, 2),
      );
      ctx.stroke();
    }
    ctx.restore();
    for (const nx of [x + 52, x + w - 52]) {
      ctx.fillStyle = look.metal.deep;
      ctx.beginPath();
      ctx.arc(nx, py + plank / 2 - 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * The farmer's green rubber boots, lying in the hay with their soles to us: the secret in the
 * story, hidden in plain sight.
 */
export function drawHiddenBoots(ctx: Ctx, look: Look, x: number, y: number): void {
  const rubber = look.dark ? '#2f5a34' : '#3f7d3c';
  const rubberDeep = look.dark ? '#1a3a1e' : '#25562a';
  const sole = look.dark ? '#1a1410' : '#2a2018';
  for (const [dx, angle] of [
    [0, -0.18],
    [52, 0.12],
  ] as const) {
    ctx.save();
    ctx.translate(x + dx, y);
    ctx.rotate(angle);
    // The shaft disappears into the hay behind; the foot and sole face us.
    roundedRect(ctx, -18, -54, 36, 46, 10);
    fillVertical(ctx, -54, -8, [
      [0, rubber],
      [1, rubberDeep],
    ]);
    ctx.strokeStyle = look.dark ? '#0e1e10' : '#163a1a';
    ctx.lineWidth = 2;
    ctx.stroke();
    // The sole: a tread of ridges, and the heel block.
    roundedRect(ctx, -20, -10, 40, 22, 9);
    ctx.fillStyle = sole;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      ctx.moveTo(-14, -5 + r * 4.5);
      ctx.lineTo(14, -5 + r * 4.5);
      ctx.stroke();
    }
    // A shine down the rubber.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    roundedRect(ctx, -11, -50, 6, 36, 3);
    ctx.fill();
    ctx.restore();
  }
  // Straw falling over them.
  ctx.strokeStyle = look.hay.light;
  ctx.lineWidth = 1.6;
  const rng = createRng('boots-straw');
  for (let i = 0; i < 26; i++) {
    const sx = x - 26 + rng.float(0, 104);
    ctx.beginPath();
    ctx.moveTo(sx, y - 64 + rng.float(0, 14));
    ctx.lineTo(sx + rng.float(-12, 12), y - 44 + rng.float(0, 16));
    ctx.stroke();
  }
}

/** A loose heap of hay against the fence: where the farmer's things end up. */
export function drawHayHeap(ctx: Ctx, look: Look, x: number, y: number): void {
  const rng = createRng('hay-heap');
  ctx.save();
  ctx.fillStyle = look.hay.deep;
  ctx.beginPath();
  ctx.ellipse(x, y, 120, 46, 0, Math.PI, 0);
  ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const a = rng.float(Math.PI, Math.PI * 2);
    const r = Math.sqrt(rng.next());
    const sx = x + Math.cos(a) * 118 * r;
    const sy = y + Math.sin(a) * 44 * r;
    ctx.strokeStyle = rng.chance(0.5) ? look.hay.light : look.hay.mid;
    ctx.lineWidth = rng.float(1, 2.2);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + rng.float(-16, 16), sy + rng.float(-8, 4));
    ctx.stroke();
  }
  ctx.restore();
}

/** Loose straws falling over whatever is hidden, so it sits in the heap rather than on it. */
function strawOver(ctx: Ctx, look: Look, x: number, y: number, width: number, seed: string): void {
  ctx.strokeStyle = look.hay.light;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  const rng = createRng(seed);
  for (let i = 0; i < 24; i++) {
    const sx = x + rng.float(0, width);
    ctx.beginPath();
    ctx.moveTo(sx, y + rng.float(0, 14));
    ctx.lineTo(sx + rng.float(-12, 12), y + 18 + rng.float(0, 14));
    ctx.stroke();
  }
}

/** The farmer's straw hat, tipped into the hay crown first. */
export function drawHiddenHat(ctx: Ctx, look: Look, x: number, y: number): void {
  const straw = look.dark ? ['#e8d49a', '#b8994e', '#7a6230'] : ['#fff2b8', '#f0cd6a', '#c99a38'];
  ctx.save();
  ctx.translate(x + 30, y - 30);
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 20, 0, 0, Math.PI * 2);
  fillVertical(ctx, -20, 20, [
    [0, straw[0]!],
    [0.6, straw[1]!],
    [1, straw[2]!],
  ]);
  ctx.strokeStyle = look.dark ? '#3a2a14' : '#7a5420';
  ctx.lineWidth = 2;
  ctx.stroke();
  // The crown's opening and its red band, seen from underneath.
  ctx.beginPath();
  ctx.ellipse(4, 2, 30, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = straw[2]!;
  ctx.fill();
  ctx.strokeStyle = look.dark ? '#a03a34' : '#c2412e';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  strawOver(ctx, look, x - 20, y - 46, 110, 'hat-straw');
}

/** A galvanised bucket lying on its side, its wire handle flopped over. */
export function drawHiddenBucket(ctx: Ctx, look: Look, x: number, y: number): void {
  ctx.save();
  ctx.translate(x + 26, y - 28);
  ctx.rotate(0.12);
  // The body, tapering from the open mouth towards the base.
  polygon(ctx, [
    [-46, -30],
    [30, -22],
    [30, 22],
    [-46, 30],
  ]);
  fillVertical(ctx, -30, 30, [
    [0, look.metal.light],
    [0.45, look.metal.mid],
    [1, look.metal.deep],
  ]);
  ctx.strokeStyle = look.dark ? '#1c2228' : '#4a5560';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Rolled ribs round the body.
  ctx.strokeStyle = withAlpha('#ffffff', 0.35);
  for (const bx of [-24, 6]) {
    ctx.beginPath();
    ctx.moveTo(bx, -27 + (bx + 46) * 0.1);
    ctx.lineTo(bx, 27 - (bx + 46) * 0.1);
    ctx.stroke();
  }
  // The open mouth, dark inside.
  ctx.beginPath();
  ctx.ellipse(-46, 0, 12, 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = look.dark ? '#14181c' : '#2e363e';
  ctx.fill();
  ctx.strokeStyle = look.metal.light;
  ctx.lineWidth = 3;
  ctx.stroke();
  // The wire handle.
  ctx.strokeStyle = look.metal.deep;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-40, -26);
  ctx.quadraticCurveTo(-8, -64, 22, -20);
  ctx.stroke();
  ctx.restore();
  strawOver(ctx, look, x - 20, y - 40, 100, 'bucket-straw');
}

/** The farmer's long knitted scarf, red and cream stripes, trailing out of the heap. */
export function drawHiddenScarf(ctx: Ctx, look: Look, x: number, y: number): void {
  const red = look.dark ? '#a03a34' : '#d04a36';
  const cream = look.dark ? '#d8ccb4' : '#fbf0dc';
  ctx.save();
  ctx.lineCap = 'butt';
  const path = (offset: number) => {
    ctx.beginPath();
    ctx.moveTo(x - 30, y - 44 + offset);
    ctx.bezierCurveTo(x + 10, y - 70 + offset, x + 50, y - 10 + offset, x + 100, y - 24 + offset);
  };
  // Stripes: draw the band thick in red, then cream dashes across it.
  path(0);
  ctx.strokeStyle = red;
  ctx.lineWidth = 26;
  ctx.stroke();
  ctx.setLineDash([12, 12]);
  path(0);
  ctx.strokeStyle = cream;
  ctx.lineWidth = 26;
  ctx.stroke();
  ctx.setLineDash([]);
  path(-13);
  ctx.strokeStyle = look.dark ? '#3a1410' : '#7a2418';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  path(13);
  ctx.stroke();
  // The fringe at the end.
  ctx.strokeStyle = red;
  ctx.lineWidth = 2.4;
  for (let i = -10; i <= 10; i += 4) {
    ctx.beginPath();
    ctx.moveTo(x + 100, y - 24 + i);
    ctx.lineTo(x + 116, y - 22 + i * 1.3);
    ctx.stroke();
  }
  ctx.restore();
  strawOver(ctx, look, x - 30, y - 60, 70, 'scarf-straw');
}

/** Straw confetti for a win: short golden strands tumbling down. */
export function drawStrawConfetti(ctx: Ctx, look: Look, time: number, strength: number): void {
  const rng = createRng('straw-confetti');
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = strength;
  for (let i = 0; i < 220; i++) {
    const startX = rng.float(-100, 2020);
    const speed = rng.float(160, 320);
    // Half the straw is already in the air when the cheer starts, so it rains at once.
    const y = ((rng.float(-700, 700) + time * speed) % 1400) - 120;
    const x = startX + Math.sin(time * rng.float(1, 3) + i) * 36;
    const angle = time * rng.float(-4, 4) + i;
    const length = rng.float(16, 34);
    const width = rng.float(3, 5);
    const dx = Math.cos(angle) * length * 0.5;
    const dy = Math.sin(angle) * length * 0.5;
    // A darker edge under each strand, so straw reads against a pale sky.
    ctx.strokeStyle = look.hay.deep;
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(x - dx, y - dy);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
    ctx.strokeStyle = [look.hay.light, look.hay.mid, '#fff2b0'][i % 3]!;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
}
