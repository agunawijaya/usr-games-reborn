import type { StudioLook } from './look';
import { alpha, glowDot, linear, mix, radial, roundedRect, type Ctx } from './paint';
import type { Box, StageLayout } from './sheet';
import { neonStroke } from './studio';

/**
 * The furniture on the stage floor: Ray's lectern, the curved answer desk and the contestants'
 * podiums. Text on them (names, scores) is painted here in the shared faces the Hall loads.
 */

const DISPLAY_FONT = '"Fredoka Variable", "Fredoka", "Atkinson Hyperlegible Next", sans-serif';
const LED_FONT = '"VT323", "IBM Plex Mono", monospace';

/** The show's mark: two arrows chasing each other round a ring, one each way. */
export function paintEmblem(
  ctx: Ctx,
  cx: number,
  cy: number,
  radius: number,
  ink: string,
  accent: string,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = radius * 0.16;
  for (const [start, colour] of [
    [-Math.PI * 0.92, ink],
    [Math.PI * 0.08, accent],
  ] as const) {
    const end = start + Math.PI * 0.78;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, end);
    ctx.stroke();
    const tipX = cx + Math.cos(end) * radius;
    const tipY = cy + Math.sin(end) * radius;
    const heading = end + Math.PI / 2;
    const size = radius * 0.34;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(tipX + Math.cos(heading) * size, tipY + Math.sin(heading) * size);
    ctx.lineTo(tipX + Math.cos(heading + 2.4) * size, tipY + Math.sin(heading + 2.4) * size);
    ctx.lineTo(tipX + Math.cos(heading - 2.4) * size, tipY + Math.sin(heading - 2.4) * size);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function paintLectern(ctx: Ctx, look: StudioLook, box: Box): void {
  const l = look.lectern;
  const { x, y, width, height } = box;
  const inset = width * 0.1;
  ctx.save();
  // Body: a tapered column, lit from the front.
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 22);
  ctx.lineTo(x + width - 10, y + 22);
  ctx.lineTo(x + width - inset, y + height);
  ctx.lineTo(x + inset, y + height);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, x, 0, x + width, 0, [
    [0, l.shade],
    [0.5, l.body],
    [1, l.shade],
  ]);
  ctx.fill();
  // The sloping top the cue cards rest on.
  ctx.fillStyle = l.top;
  roundedRect(ctx, x - 6, y, width + 12, 28, 10);
  ctx.fill();
  ctx.fillStyle = alpha('#000000', 0.18);
  ctx.fillRect(x + 4, y + 26, width - 8, 6);
  // Trim lights along the top and down both edges.
  if (look.dark) {
    neonStroke(
      ctx,
      () => {
        ctx.moveTo(x + 14, y + 44);
        ctx.lineTo(x + width - 14, y + 44);
      },
      l.trim,
      3,
    );
  } else {
    ctx.fillStyle = l.trim;
    roundedRect(ctx, x + 14, y + 40, width - 28, 7, 3.5);
    ctx.fill();
  }
  ctx.strokeStyle = alpha(l.trim, look.dark ? 0.7 : 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 58);
  ctx.lineTo(x + inset + 8, y + height - 16);
  ctx.moveTo(x + width - 16, y + 58);
  ctx.lineTo(x + width - inset - 8, y + height - 16);
  ctx.stroke();
  // The emblem and the show's name on the front.
  const cx = x + width / 2;
  const cy = y + 150;
  ctx.fillStyle = alpha(l.emblem, 0.12);
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fill();
  paintEmblem(ctx, cx, cy, 42, l.emblem, l.trim);
  ctx.fillStyle = l.emblem;
  ctx.font = `600 26px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EITHER WAY', cx, cy + 92);
  ctx.restore();
}

export interface PodiumState {
  readonly name: string;
  readonly colour: string;
  /** The big number in the score window. */
  readonly score: string;
  /** A small caption under the score, such as "7 of 20". */
  readonly caption?: string;
  /** Lit while it is this player's turn. */
  readonly active: boolean;
  /** Five lamps that fill with the current streak. */
  readonly streak?: number;
  /** 0–1 flash when the buzzer was just hit. */
  readonly buzz?: number;
  /** Words on the lit tag over the podium whose turn it is, so the turn never rests on colour alone. */
  readonly turnTag?: string;
}

function paintTurnTag(
  ctx: Ctx,
  cx: number,
  cy: number,
  text: string,
  colour: string,
  look: StudioLook,
  time: number,
): void {
  ctx.save();
  ctx.font = `700 22px ${DISPLAY_FONT}`;
  const width = ctx.measureText(text).width + 64;
  const bob = Math.sin(time * 3) * 2;
  glowDot(ctx, cx, cy + bob, width * 0.7, alpha(colour, look.dark ? 0.4 : 0.3));
  ctx.fillStyle = look.dark ? '#05071c' : '#ffffff';
  roundedRect(ctx, cx - width / 2, cy - 20 + bob, width, 40, 20);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4;
  ctx.stroke();
  // A small pointer under the tag, aimed at the podium.
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy + 20 + bob);
  ctx.lineTo(cx + 10, cy + 20 + bob);
  ctx.lineTo(cx, cy + 32 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = look.dark ? mix(colour, '#ffffff', 0.5) : '#151a42';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1 + bob);
  ctx.restore();
}

export function paintPodium(
  ctx: Ctx,
  look: StudioLook,
  box: Box,
  state: PodiumState,
  time: number,
): void {
  const { x, y, width, height } = box;
  const glow = state.active ? 1 : 0.25;
  const cx = x + width / 2;
  ctx.save();
  // A pool of the player's colour on the floor.
  ctx.fillStyle = radial(ctx, cx, y + height, 10, width * 0.75, [
    [0, alpha(state.colour, 0.45 * glow + (look.dark ? 0.1 : 0))],
    [1, alpha(state.colour, 0)],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx, y + height + 2, width * 0.75, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  const bodyTop = y + 54;
  const taper = 18;
  // Body.
  ctx.beginPath();
  ctx.moveTo(x, bodyTop);
  ctx.lineTo(x + width, bodyTop);
  ctx.lineTo(x + width - taper, y + height);
  ctx.lineTo(x + taper, y + height);
  ctx.closePath();
  const body = look.dark ? '#151b4e' : '#2e3874';
  ctx.fillStyle = linear(ctx, x, 0, x + width, 0, [
    [0, mix(body, '#000000', 0.35)],
    [0.5, body],
    [1, mix(body, '#000000', 0.35)],
  ]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Chevron stripes in the player's colour down the front.
  for (let i = 0; i < 4; i++) {
    const sy = y + height - 30 - i * 26;
    ctx.strokeStyle = alpha(state.colour, 0.85 - i * 0.18);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x - 10, sy + 34);
    ctx.lineTo(cx, sy);
    ctx.lineTo(x + width + 10, sy + 34);
    ctx.stroke();
  }
  ctx.restore();
  // Desk top with the buzzer.
  ctx.fillStyle = look.dark ? '#262e74' : '#fbf7ff';
  ctx.beginPath();
  ctx.moveTo(x - 14, bodyTop);
  ctx.lineTo(x + 10, y + 16);
  ctx.lineTo(x + width - 10, y + 16);
  ctx.lineTo(x + width + 14, bodyTop);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = alpha('#000000', 0.2);
  ctx.fillRect(x - 14, bodyTop, width + 28, 6);
  paintBuzzer(ctx, cx, y + 30, state, look);
  if (state.active && state.turnTag)
    paintTurnTag(ctx, cx, y - 26, state.turnTag, state.colour, look, time);
  // Name light.
  const plate = { x: x + 16, y: bodyTop + 16, width: width - 32, height: 66 };
  ctx.fillStyle = look.dark ? '#05071c' : '#151a42';
  roundedRect(ctx, plate.x, plate.y, plate.width, plate.height, 16);
  ctx.fill();
  ctx.strokeStyle = alpha(state.colour, 0.5 + 0.5 * glow);
  ctx.lineWidth = 4;
  ctx.stroke();
  if (state.active)
    glowDot(
      ctx,
      cx,
      plate.y + plate.height / 2,
      width * 0.55,
      alpha(state.colour, look.dark ? 0.45 : 0.3),
    );
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${fitFont(ctx, state.name, plate.width - 24, 42)}px ${DISPLAY_FONT}`;
  ctx.fillStyle = state.active
    ? mix(state.colour, '#ffffff', 0.6)
    : mix(state.colour, look.dark ? '#05071c' : '#151a42', 0.3);
  ctx.fillText(state.name, cx, plate.y + plate.height / 2 + 2);
  // Score window.
  const windowBox = { x: x + 34, y: plate.y + plate.height + 14, width: width - 68, height: 76 };
  ctx.fillStyle = '#04050f';
  roundedRect(ctx, windowBox.x, windowBox.y, windowBox.width, windowBox.height, 10);
  ctx.fill();
  ctx.strokeStyle = alpha('#ffffff', 0.12);
  ctx.lineWidth = 2;
  ctx.stroke();
  const ledColour = look.dark ? '#7ff7ff' : '#ffcf5a';
  ctx.font = `400 64px ${LED_FONT}`;
  ctx.fillStyle = alpha(ledColour, 0.16);
  ctx.fillText('888', cx, windowBox.y + windowBox.height / 2 + 2);
  ctx.fillStyle = ledColour;
  ctx.fillText(state.score, cx, windowBox.y + windowBox.height / 2 + 2);
  if (state.caption) {
    ctx.font = `600 22px ${DISPLAY_FONT}`;
    ctx.fillStyle = mix(state.colour, '#ffffff', 0.75);
    ctx.fillText(state.caption, cx, windowBox.y + windowBox.height + 22);
  }
  if (state.streak !== undefined)
    paintStreakLamps(
      ctx,
      cx,
      windowBox.y + windowBox.height + (state.caption ? 56 : 26),
      state,
      time,
    );
  ctx.restore();
}

function paintBuzzer(ctx: Ctx, cx: number, cy: number, state: PodiumState, look: StudioLook): void {
  const pressed = state.buzz ?? 0;
  ctx.fillStyle = look.dark ? '#0c1036' : '#c9c3db';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10, 46, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = radial(ctx, cx - 10, cy - 8 + pressed * 4, 2, 44, [
    [0, mix(state.colour, '#ffffff', 0.6)],
    [0.55, state.colour],
    [1, mix(state.colour, '#000000', 0.35)],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx, cy + pressed * 4, 36, 20 - pressed * 4, 0, Math.PI, Math.PI * 2);
  ctx.ellipse(cx, cy + pressed * 4, 36, 8, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - 12, cy - 9 + pressed * 4, 10, 4, -0.3, 0, Math.PI * 2);
  ctx.fill();
  if (state.active) glowDot(ctx, cx, cy, 60, alpha(state.colour, 0.3));
}

function paintStreakLamps(
  ctx: Ctx,
  cx: number,
  cy: number,
  state: PodiumState,
  time: number,
): void {
  const lit = Math.min(5, state.streak ?? 0);
  for (let i = 0; i < 5; i++) {
    const lx = cx + (i - 2) * 30;
    const on = i < lit;
    const pulse = on && lit === 5 ? 0.75 + 0.25 * Math.sin(time * 10 + i) : 1;
    if (on) glowDot(ctx, lx, cy, 20 * pulse, alpha(state.colour, 0.55));
    ctx.fillStyle = on ? mix(state.colour, '#ffffff', 0.35) : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(lx, cy, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function fitFont(ctx: Ctx, text: string, maxWidth: number, size: number): number {
  let fitted = size;
  ctx.font = `600 ${fitted}px ${DISPLAY_FONT}`;
  while (fitted > 18 && ctx.measureText(text).width > maxWidth) {
    fitted -= 2;
    ctx.font = `600 ${fitted}px ${DISPLAY_FONT}`;
  }
  return fitted;
}

/**
 * The curved answer desk at the front of the stage. Its top is a shallow crescent; the front is a
 * band that follows the curve, with a recessed screen in the middle where the answer appears.
 */
export function paintDesk(ctx: Ctx, look: StudioLook, layout: StageLayout): void {
  const desk = layout.desk;
  if (!desk) return;
  const d = look.desk;
  const left = desk.cx - desk.rx;
  const right = desk.cx + desk.rx;
  const frontY = desk.top;
  const sag = desk.ry;
  ctx.save();
  // Shadow on the floor.
  ctx.fillStyle = alpha('#000000', look.dark ? 0.45 : 0.14);
  ctx.beginPath();
  ctx.ellipse(desk.cx, frontY + desk.depth + sag - 6, desk.rx * 1.02, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Front band.
  ctx.beginPath();
  ctx.moveTo(left, frontY);
  ctx.quadraticCurveTo(desk.cx, frontY + sag * 2, right, frontY);
  ctx.lineTo(right - 16, frontY + desk.depth);
  ctx.quadraticCurveTo(desk.cx, frontY + desk.depth + sag * 2, left + 16, frontY + desk.depth);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, left, 0, right, 0, [
    [0, d.bodyShade],
    [0.5, d.body],
    [1, d.bodyShade],
  ]);
  ctx.fill();
  // Panel seams that follow the curve.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = alpha('#000000', 0.25);
  ctx.lineWidth = 3;
  for (const fraction of [0.16, 0.84]) {
    const sx = left + (right - left) * fraction;
    ctx.beginPath();
    ctx.moveTo(sx, frontY - 10);
    ctx.lineTo(sx + (fraction < 0.5 ? 10 : -10), frontY + desk.depth + sag * 2);
    ctx.stroke();
  }
  // LED strip along the foot.
  ctx.strokeStyle = d.strip;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(left + 16, frontY + desk.depth - 14);
  ctx.quadraticCurveTo(
    desk.cx,
    frontY + desk.depth + sag * 2 - 14,
    right - 16,
    frontY + desk.depth - 14,
  );
  ctx.stroke();
  ctx.strokeStyle = alpha(d.strip, 0.3);
  ctx.lineWidth = 18;
  ctx.stroke();
  ctx.restore();
  // Top surface: a lighter crescent with a bright front lip.
  ctx.beginPath();
  ctx.moveTo(left - 8, frontY);
  ctx.quadraticCurveTo(desk.cx, frontY + sag * 2, right + 8, frontY);
  ctx.lineTo(right - 30, frontY - 26);
  ctx.quadraticCurveTo(desk.cx, frontY + sag * 2 - 40, left + 30, frontY - 26);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, frontY - 30, 0, frontY + sag, [
    [0, d.topEdge],
    [1, d.top],
  ]);
  ctx.fill();
  ctx.strokeStyle = look.dark ? d.topEdge : alpha('#ffffff', 0.9);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(left - 8, frontY);
  ctx.quadraticCurveTo(desk.cx, frontY + sag * 2, right + 8, frontY);
  ctx.stroke();
  // Side lamps either end of the desk, the logo's emblem in each.
  for (const ex of [left + 74, right - 74]) {
    const ey = frontY + desk.depth / 2 + 12;
    ctx.fillStyle = alpha(d.strip, look.dark ? 0.16 : 0.12);
    ctx.beginPath();
    ctx.arc(ex, ey, 44, 0, Math.PI * 2);
    ctx.fill();
    paintEmblem(ctx, ex, ey, 26, look.dark ? '#f4f6ff' : '#fff8e6', d.strip);
  }
  ctx.restore();
  if (layout.deskScreen) paintScreenRecess(ctx, look, layout.deskScreen);
}

/** The bezel round the desk's answer screen; the screen's contents are live text above it. */
function paintScreenRecess(ctx: Ctx, look: StudioLook, box: Box): void {
  const d = look.desk;
  ctx.save();
  ctx.fillStyle = alpha('#000000', 0.4);
  roundedRect(ctx, box.x - 12, box.y - 10, box.width + 24, box.height + 22, 22);
  ctx.fill();
  ctx.fillStyle = d.screenEdge;
  roundedRect(ctx, box.x - 8, box.y - 8, box.width + 16, box.height + 16, 20);
  ctx.fill();
  ctx.fillStyle = d.screen;
  roundedRect(ctx, box.x, box.y, box.width, box.height, 14);
  ctx.fill();
  ctx.restore();
}
