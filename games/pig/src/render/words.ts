import { createRng } from '@usr-games/kit';
import type { Look } from './look';
import { type Ctx, groundShadow, roundedRect, withAlpha } from './paint';

/**
 * Words drawn on the farm: the gossips' speech bubbles (a whisper has the dashed outline comics
 * use, and its letters wobble as if said under the breath) and the wooden letter tiles that hop
 * about to show a Pig Latin rule at work.
 */

export interface Bubble {
  text: string;
  /** Where the bubble's tail points: the speaker's mouth. */
  tail: { x: number; y: number };
  /** The bubble's centre and the widest line it may have. */
  x: number;
  y: number;
  maxWidth: number;
  whisper: boolean;
  /** 0–1: how much of the line has been said so far. */
  reveal: number;
  /** Who is speaking, on a tab at the bubble's top edge. */
  label?: string;
  /** 0–1, for fading a bubble in and out. */
  opacity?: number;
}

const BUBBLE_FONT = 46;

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines;
}

export function drawBubble(
  ctx: Ctx,
  look: Look,
  bubble: Bubble,
  time: number,
  still: boolean,
): void {
  ctx.save();
  ctx.globalAlpha = bubble.opacity ?? 1;
  ctx.font = `600 ${BUBBLE_FONT}px "Fredoka Variable", "Fredoka", system-ui, sans-serif`;
  const lines = wrap(ctx, bubble.text, bubble.maxWidth);
  const lineHeight = BUBBLE_FONT * 1.22;
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width)) + 84;
  const height = lines.length * lineHeight + 58;
  const left = bubble.x - width / 2;
  const top = bubble.y - height / 2;
  const paper = look.dark ? '#fbf3e2' : '#ffffff';
  const ink = '#3a2418';
  const edge = look.dark ? '#c9a46a' : '#5a3a26';

  // The body: a soft rounded cloud with a tail curving to the speaker.
  ctx.shadowColor = look.dark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(60, 40, 20, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = paper;
  roundedRect(ctx, left, top, width, height, Math.min(48, height / 2));
  ctx.fill();
  const baseX = Math.max(
    left + 50,
    Math.min(left + width - 50, bubble.tail.x + (bubble.x - bubble.tail.x) * 0.35),
  );
  ctx.beginPath();
  ctx.moveTo(baseX - 26, top + height - 4);
  ctx.quadraticCurveTo(baseX - 6, top + height + 30, bubble.tail.x, bubble.tail.y);
  ctx.quadraticCurveTo(baseX + 10, top + height + 18, baseX + 22, top + height - 4);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = edge;
  ctx.lineWidth = 4;
  if (bubble.whisper) ctx.setLineDash([14, 10]);
  roundedRect(ctx, left, top, width, height, Math.min(48, height / 2));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(baseX - 26, top + height + 1);
  ctx.quadraticCurveTo(baseX - 6, top + height + 30, bubble.tail.x, bubble.tail.y);
  ctx.quadraticCurveTo(baseX + 10, top + height + 18, baseX + 22, top + height + 1);
  ctx.stroke();
  ctx.setLineDash([]);
  // Cover the seam where the tail meets the body.
  ctx.fillStyle = paper;
  ctx.fillRect(baseX - 22, top + height - 8, 42, 9);

  if (bubble.label) drawLabel(ctx, look, bubble.label, left + 46, top);

  // The words, letter by letter: unsaid letters faint, said ones wobbling gently.
  const total = lines.reduce((sum, line) => sum + line.length, 0);
  const shown = Math.floor(total * bubble.reveal);
  let index = 0;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  lines.forEach((line, row) => {
    let x = bubble.x - ctx.measureText(line).width / 2;
    const y = top + 30 + lineHeight * (row + 0.5);
    for (const letter of line) {
      const said = index < shown;
      const wobble =
        bubble.whisper && !still
          ? Math.sin(time * 6 + index * 0.7) * 2.4
          : bubble.whisper
            ? Math.sin(index * 0.7) * 2.4
            : 0;
      ctx.fillStyle = said ? ink : withAlpha('#3a2418', 0.18);
      ctx.fillText(letter, x, y + wobble);
      x += ctx.measureText(letter).width;
      index++;
    }
  });
  ctx.restore();
}

/** The speaker's name on a little tab sitting on the bubble's top edge. */
function drawLabel(ctx: Ctx, look: Look, text: string, x: number, top: number): void {
  ctx.save();
  ctx.font = `700 26px "Fredoka Variable", "Fredoka", system-ui, sans-serif`;
  const width = ctx.measureText(text).width + 30;
  roundedRect(ctx, x, top - 20, width, 40, 20);
  ctx.fillStyle = look.dark ? '#ffb454' : '#c2412e';
  ctx.fill();
  ctx.fillStyle = look.dark ? '#2a1a08' : '#fff8ef';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + 15, top + 1);
  ctx.restore();
}

/** One wooden letter tile, flying or resting. */
export interface Tile {
  letter: string;
  x: number;
  y: number;
  /** Height above its resting place, for the hop's shadow. */
  lift: number;
  spin: number;
  /** Letters leaving the word (the "ay") are dimmed as they fall away. */
  fading: number;
  highlight: 'none' | 'moved' | 'suffix' | 'stays';
}

export const TILE_SIZE = 112;

export function drawTile(ctx: Ctx, look: Look, tile: Tile, size = TILE_SIZE): void {
  const rng = createRng(`tile-${tile.letter}-${Math.round(tile.x)}`);
  const restY = tile.y + tile.lift;
  groundShadow(
    ctx,
    tile.x + 6 + tile.lift * 0.15,
    restY + size * 0.48,
    size * (0.55 - tile.lift / 900),
    size * 0.14,
    (look.dark ? 0.45 : 0.3) * (1 - tile.lift / 500),
  );
  ctx.save();
  ctx.globalAlpha = 1 - tile.fading;
  ctx.translate(tile.x, tile.y);
  ctx.rotate(tile.spin);
  const half = size / 2;
  // The block's side, then its face of pale wood with grain.
  ctx.fillStyle = look.dark ? '#7a5a38' : '#b98a52';
  roundedRect(ctx, -half, -half + 8, size, size, 18);
  ctx.fill();
  const face = ctx.createLinearGradient(-half, -half, half, half);
  face.addColorStop(0, look.dark ? '#e8cfa0' : '#fbe7bf');
  face.addColorStop(1, look.dark ? '#c9a873' : '#e6c58e');
  ctx.fillStyle = face;
  roundedRect(ctx, -half, -half, size, size, 18);
  ctx.fill();
  ctx.save();
  roundedRect(ctx, -half, -half, size, size, 18);
  ctx.clip();
  ctx.strokeStyle = 'rgba(140, 96, 48, 0.22)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    const y = -half + 8 + i * (size / 9) + rng.float(-3, 3);
    ctx.beginPath();
    ctx.moveTo(-half, y);
    ctx.bezierCurveTo(
      -half / 3,
      y + rng.float(-5, 5),
      half / 3,
      y + rng.float(-5, 5),
      half,
      y + rng.float(-3, 3),
    );
    ctx.stroke();
  }
  ctx.restore();
  if (tile.highlight !== 'none') {
    ctx.strokeStyle =
      tile.highlight === 'moved'
        ? '#e0612e'
        : tile.highlight === 'suffix'
          ? '#2f8fc2'
          : 'rgba(0, 0, 0, 0)';
    ctx.lineWidth = 6;
    roundedRect(ctx, -half + 3, -half + 3, size - 6, size - 6, 15);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90, 58, 26, 0.55)';
  ctx.lineWidth = 2;
  roundedRect(ctx, -half, -half, size, size, 18);
  ctx.stroke();
  // The letter, burned into the wood: a dark cut with a lighter lip below.
  ctx.font = `700 ${size * 0.64}px "Fredoka Variable", "Fredoka", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 240, 210, 0.7)';
  ctx.fillText(tile.letter, 0, size * 0.05);
  ctx.fillStyle = '#4a2a14';
  ctx.fillText(tile.letter, 0, size * 0.02);
  ctx.restore();
}

/** Little speed lines trailing a hopping tile. */
export function drawHopTrail(
  ctx: Ctx,
  from: { x: number; y: number },
  to: { x: number; y: number },
  colour: string,
): void {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.setLineDash([2, 14]);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 160, to.x, to.y);
  ctx.stroke();
  ctx.restore();
}
