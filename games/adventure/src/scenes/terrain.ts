import { Group, type Vector2 } from 'three';
import { handCut, printed, rounded, v, type Outline } from '../paper/cut';
import { repeating, rockFace, strataFace } from '../paper/prints';
import type { PaperColour } from '../paper/palette';
import { place, type PlanPoint, type RoomBuilder } from './builder';
import { mistSheet } from './props';

/**
 * Ground that is not the page: ledges, banks and the lips of chasms. A pop-up book raises a floor
 * on a box of card; the reader sees its top and, where it ends at a drop, its cut face. Gaps
 * between raised floors are the fissures and chasms: the page far below them is left in the dark.
 */

export interface Bank {
  /** The floor's outline on the page, (x, z). */
  outline: readonly PlanPoint[];
  /** How high the floor stands above the page. */
  height: number;
  colour: PaperColour;
  /** Seconds after the room starts opening. */
  delay: number;
  line?: number;
  name: string;
}

/** A raised floor: one flat sheet on a hidden box, unfolding from its back edge at its height. */
export function raisedFloor(b: RoomBuilder, bank: Bank): void {
  b.flap(bank.colour, bank.outline, {
    delay: bank.delay,
    line: bank.line,
    lift: bank.height,
    face: rockFace(`${bank.name}-floor`, false),
    core: 0,
    duration: 0.45,
  });
}

/**
 * The face of a drop, seen from across it: rock bands stepped one in front of another, each with
 * its own broken top edge, from the lip down to the dark. `edge` runs left to right along the lip
 * in plan; the face stands just inside it and faces +z, towards the reader.
 */
export function cliffFace(
  b: RoomBuilder,
  edge: readonly PlanPoint[],
  height: number,
  colours: readonly PaperColour[],
  timing: { delay: number; line?: number },
  name: string,
): void {
  const rng = b.rng.split(name);
  const x0 = edge[0]![0];
  const x1 = edge[edge.length - 1]![0];
  const z = edge.reduce((sum, [, ez]) => sum + ez, 0) / edge.length;
  const face = repeating(strataFace(name));
  colours.forEach((colour, band) => {
    // Lower bands stand a little further forward and a little lower: a broken stair of rock.
    const top = height * (1 - band * 0.28);
    const points: Vector2[] = [v(x1 + 0.4, -0.2), v(x0 - 0.4, -0.2)];
    const steps = Math.max(8, Math.round((x1 - x0) / 0.7));
    for (let i = 0; i <= steps; i++) {
      const x = x0 - 0.4 + ((x1 - x0 + 0.8) * i) / steps;
      points.push(v(x, top + rng.float(-0.18, 0.12) * height * 0.3));
    }
    const piece = printed(b.stock, colour, handCut(points, rng, 0.03, 0.3), face, {
      thickness: 0.06,
      core: band === 0 ? 0.25 : 0,
      faceTile: 7,
    });
    b.stand(place(new Group().add(piece), 0, 0, 0), {
      at: [0, z + band * 0.22],
      delay: timing.delay + band * 0.05,
      duration: 0.45,
      line: timing.line,
    });
  });
}

/**
 * Mist rising out of a gap: sheets of tissue standing one behind another, each its own width and
 * height, swaying out of step. Returns the sway, to run in the room's animation.
 */
export function risingMist(
  b: RoomBuilder,
  area: { x0: number; x1: number; z0: number; z1: number; base: number },
  count: number,
  height: [number, number],
  timing: { delay: number; line?: number },
  name: string,
  opacity = 0.4,
  widths: [number, number] = [7, 12],
): (now: number) => void {
  const rng = b.rng.split(name);
  const sheets: { piece: Group; phase: number; speed: number; drift: number }[] = [];
  for (let i = 0; i < count; i++) {
    const width = rng.float(widths[0], widths[1]);
    const tall = rng.float(height[0], height[1]);
    const sheet = mistSheet(b, width, tall, `${name}-${i}`, opacity * rng.float(0.7, 1.15));
    const holder = new Group();
    holder.add(sheet);
    // Spread across the area in turn, so plumes leave clear gaps between them.
    const x = area.x0 + (area.x1 - area.x0) * ((i * 0.618) % 1) + rng.float(-0.6, 0.6);
    const z = area.z0 + ((area.z1 - area.z0) * (i + 0.5)) / count + rng.float(-0.2, 0.2);
    b.stand(holder, {
      at: [x, z],
      lift: area.base,
      yaw: rng.float(-0.25, 0.25),
      delay: timing.delay + i * 0.04,
      duration: 0.7,
      line: timing.line,
    });
    sheets.push({
      piece: holder,
      phase: rng.float(0, 6),
      speed: rng.float(0.25, 0.45),
      drift: rng.float(0.3, 0.7),
    });
  }
  return (now) => {
    for (const sheet of sheets) {
      // Swaying to and fro, almost as if alive: a slow lean and a sideways drift.
      sheet.piece.position.x = Math.sin(now * sheet.speed + sheet.phase) * sheet.drift;
      sheet.piece.rotation.z = Math.sin(now * sheet.speed * 0.7 + sheet.phase * 1.3) * 0.05;
      sheet.piece.scale.y = 1 + Math.sin(now * sheet.speed * 1.3 + sheet.phase) * 0.08;
    }
  };
}

/** An outline on the page from a lumpy loop, handy for floors and patches. */
export function patch(points: Outline): PlanPoint[] {
  return rounded(points, 3).map((p) => [p.x, p.y] as PlanPoint);
}
