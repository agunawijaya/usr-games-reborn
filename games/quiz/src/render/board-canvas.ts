import type { StudioLook } from './look';
import { roundedRect } from './paint';
import type { Box } from './sheet';

/**
 * The flip board painted on a canvas, for the key art, where there is no live layer: the same
 * bezel, chaser bulbs and enamel face as the 3D board, turned on its axle by `degrees` and seen
 * in perspective. The face is painted flat into a scratch canvas and then laid onto the turned
 * panel strip by strip, each strip narrowed or widened by its distance from the eye.
 */

export interface CanvasFace {
  readonly subject: string;
  readonly counter: string;
  readonly askLabel: string;
  readonly prompt: string;
  readonly answerLabel: string;
}

const PERSPECTIVE = 2600;
const THICKNESS = 28;
const BULB_SPACING = 40;

function paintFlatFace(
  look: StudioLook,
  width: number,
  height: number,
  face: CanvasFace,
  bulbsOn: (i: number) => boolean,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const b = look.board;
  // The bezel.
  const bezel = ctx.createLinearGradient(0, 0, 0, height);
  bezel.addColorStop(0, b.bezelLight);
  bezel.addColorStop(0.22, b.bezel);
  bezel.addColorStop(0.74, b.bezel);
  bezel.addColorStop(1, b.bezelShade);
  ctx.fillStyle = bezel;
  roundedRect(ctx, 0, 0, width, height, 34);
  ctx.fill();
  // The bulbs round the frame.
  const inset = 11;
  const across = Math.floor((width - 2 * inset) / BULB_SPACING);
  const down = Math.floor((height - 2 * inset) / BULB_SPACING);
  const points: [number, number][] = [];
  for (let i = 0; i < across; i++) points.push([inset + (i * (width - 2 * inset)) / across, inset]);
  for (let i = 0; i < down; i++)
    points.push([width - inset, inset + (i * (height - 2 * inset)) / down]);
  for (let i = 0; i < across; i++)
    points.push([width - inset - (i * (width - 2 * inset)) / across, height - inset]);
  for (let i = 0; i < down; i++)
    points.push([inset, height - inset - (i * (height - 2 * inset)) / down]);
  points.forEach(([x, y], i) => {
    const on = bulbsOn(i);
    if (on) {
      ctx.fillStyle = look.bulb.glow;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = on ? look.bulb.on : look.bulb.off;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    if (on) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - 1.5, y - 1.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // The enamel face.
  const fx = 22;
  const fw = width - 44;
  const fh = height - 44;
  const enamel = ctx.createRadialGradient(width / 2, fx, 10, width / 2, fx, fw * 0.7);
  enamel.addColorStop(0.55, b.face);
  enamel.addColorStop(1, b.faceDeep);
  ctx.fillStyle = enamel;
  roundedRect(ctx, fx, fx, fw, fh, 20);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = look.dark ? '#2a3488' : '#f1d9c8';
  roundedRect(ctx, fx + 1.5, fx + 1.5, fw - 3, fh - 3, 19);
  ctx.stroke();
  // The words.
  ctx.textBaseline = 'middle';
  ctx.fillStyle = b.inkSoft;
  ctx.font = '600 24px "Fredoka Variable", Fredoka, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(face.subject.toUpperCase(), fx + 34, fx + 34);
  ctx.textAlign = 'right';
  ctx.fillText(face.counter, fx + fw - 34, fx + 34);
  ctx.textAlign = 'center';
  ctx.fillStyle = b.accent;
  ctx.font = '700 26px "Fredoka Variable", Fredoka, sans-serif';
  ctx.fillText(face.askLabel.toUpperCase(), width / 2, height * 0.3);
  ctx.fillStyle = b.ink;
  ctx.font = '750 120px "Bricolage Grotesque Variable", "Bricolage Grotesque", sans-serif';
  ctx.fillText(face.prompt, width / 2, height * 0.5);
  // The "which …?" pill.
  ctx.font = '600 30px "Fredoka Variable", Fredoka, sans-serif';
  const label = `which ${face.answerLabel.toUpperCase()}?`;
  const pillWidth = ctx.measureText(label).width + 110;
  ctx.fillStyle = look.dark ? '#5ff0ff' : '#1c2252';
  roundedRect(ctx, width / 2 - pillWidth / 2, height - fx - 92, pillWidth, 56, 28);
  ctx.fill();
  ctx.fillStyle = look.dark ? '#071034' : '#fff6dc';
  ctx.fillText(`→  ${label}`, width / 2, height - fx - 64);
  return canvas;
}

/** Paints the board turned by `degrees` (0 shows the front, 180 the back). */
export function paintBoardOnCanvas(
  ctx: CanvasRenderingContext2D,
  look: StudioLook,
  box: Box,
  degrees: number,
  front: CanvasFace,
  back: CanvasFace,
  bulbPhase: number,
): void {
  const theta = (degrees * Math.PI) / 180;
  const showingBack = Math.cos(theta) < 0;
  const face = paintFlatFace(
    look,
    box.width,
    box.height,
    showingBack ? back : front,
    (i) => (((i - bulbPhase) % 5) + 5) % 5 < 2,
  );
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const half = box.height / 2;
  // Each face sits half the thickness in front of the axle, as the 3D board's faces do.
  const project = (v: number, depth: number) => {
    // v runs from −half (the face's own top) to +half; the back face is upside down on the panel.
    const local = showingBack ? -v : v;
    const y = local * Math.cos(theta) - depth * Math.sin(theta);
    const z = local * Math.sin(theta) + depth * Math.cos(theta);
    const scale = PERSPECTIVE / (PERSPECTIVE - (showingBack ? -z : z));
    return { y: cy + y * scale, scale };
  };
  const depth = (showingBack ? -1 : 1) * (THICKNESS / 2);
  const top = project(-half, depth);
  const bottom = project(half, depth);
  // The edge of the panel shows below (or above) the face while it turns.
  const edgeFar = project(showingBack ? -half : half, -depth);
  const edgeNear = showingBack ? top : bottom;
  ctx.save();
  const edge = ctx.createLinearGradient(box.x, 0, box.x + box.width, 0);
  edge.addColorStop(0, look.dark ? '#7a1f5c' : '#8f3a2b');
  edge.addColorStop(0.5, look.board.edge);
  edge.addColorStop(1, look.dark ? '#7a1f5c' : '#8f3a2b');
  ctx.fillStyle = edge;
  const nearHalf = (box.width / 2) * edgeNear.scale;
  const farHalf = (box.width / 2) * edgeFar.scale;
  ctx.beginPath();
  ctx.moveTo(cx - nearHalf + 20, edgeNear.y);
  ctx.lineTo(cx + nearHalf - 20, edgeNear.y);
  ctx.lineTo(cx + farHalf - 20, edgeFar.y);
  ctx.lineTo(cx - farHalf + 20, edgeFar.y);
  ctx.closePath();
  ctx.fill();
  // The face, strip by strip.
  const strips = 120;
  const sourceStep = box.height / strips;
  for (let i = 0; i < strips; i++) {
    const v0 = -half + i * sourceStep;
    const a = project(v0, depth);
    const b = project(v0 + sourceStep, depth);
    const width = box.width * ((a.scale + b.scale) / 2);
    const y0 = Math.min(a.y, b.y);
    const height = Math.abs(b.y - a.y) + 0.6;
    ctx.drawImage(
      face,
      0,
      i * sourceStep,
      box.width,
      sourceStep,
      cx - width / 2,
      y0,
      width,
      height,
    );
  }
  // A shadow across the face as it tips away from the lights, on the face's own outline.
  const topHalf = (box.width / 2) * top.scale;
  const bottomHalf = (box.width / 2) * bottom.scale;
  ctx.globalAlpha = 0.22 * Math.abs(Math.sin(theta));
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.moveTo(cx - topHalf, top.y);
  ctx.lineTo(cx + topHalf, top.y);
  ctx.lineTo(cx + bottomHalf, bottom.y);
  ctx.lineTo(cx - bottomHalf, bottom.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
