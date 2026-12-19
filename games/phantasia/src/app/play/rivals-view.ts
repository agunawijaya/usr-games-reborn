import { Vector3 } from 'three';
import { AdventurerFigure } from '../../actors/adventurer/figure';
import { lookFromData } from '../../actors/adventurer/look';
import type { AdventurerLookData } from '../../engine/types';
import type { RivalHere, RivalNear } from '../../engine/rivals';
import type { Ring } from '../../rings/ring';
import { toScene } from '../../scenes/layouts';

/**
 * The rivals the hero can see: those standing in the scene, walking in and out as the realm turns,
 * and one figure far off on the skyline when a rival is a cell or two away: it stops, watches the
 * hero for a while, and walks on.
 */

interface Walker {
  figure: AdventurerFigure;
  goal: Vector3 | null;
  leaving: boolean;
}

/** Where a rival seen far off appears: the skyline in its compass direction. */
const RIDGE_DISTANCE = 44;
const COMPASS: Record<string, [number, number]> = {
  north: [0, -1],
  south: [0, 1],
  east: [1, 0],
  west: [-1, 0],
  'north-east': [0.7, -0.7],
  'north-west': [-0.7, -0.7],
  'south-east': [0.7, 0.7],
  'south-west': [-0.7, 0.7],
};

export class RivalsInScene {
  readonly walkers = new Map<string, Walker>();
  private ridge: { figure: AdventurerFigure; id: string; across: Vector3; centre: Vector3; started: number } | null = null;
  private readonly lookPoint = new Vector3();

  constructor(private readonly ring: Ring) {}

  /** Brings the scene's rivals in line with the engine: new ones walk in, gone ones walk off. */
  sync(rivals: readonly RivalHere[], arriving: boolean): void {
    const present = new Set(rivals.map((rival) => rival.id));
    for (const rival of rivals) {
      if (this.walkers.has(rival.id)) continue;
      const figure = new AdventurerFigure(lookFromData(rival.look));
      const spot = toScene(rival.u, rival.v);
      // A newcomer walks in from the nearest edge; those already here simply stand.
      const start = arriving ? this.edgeNear(spot.x, spot.z) : new Vector3(spot.x, 0, spot.z);
      figure.placeAt(start.x, this.ring.groundAt(start.x, start.z), start.z, Math.atan2(spot.x - start.x, spot.z - start.z) || Math.PI);
      this.ring.scene.add(figure.root);
      this.walkers.set(rival.id, { figure, goal: arriving ? new Vector3(spot.x, 0, spot.z) : null, leaving: false });
    }
    for (const [id, walker] of this.walkers) {
      if (present.has(id) || walker.leaving) continue;
      walker.leaving = true;
      walker.goal = this.edgeNear(walker.figure.position.x, walker.figure.position.z);
    }
  }

  /** A rival on the skyline, or none. */
  setRidge(near: RivalNear | null, look: AdventurerLookData | null, now: number): void {
    if (this.ridge && (!near || near.id !== this.ridge.id)) {
      this.ridge.figure.root.removeFromParent();
      this.ridge = null;
    }
    if (!near || !look || this.ridge) return;
    const [dx, dz] = COMPASS[near.direction] ?? [0, -1];
    const centre = new Vector3(dx * RIDGE_DISTANCE, 0, dz * RIDGE_DISTANCE - 8);
    const across = new Vector3(-dz, 0, dx).normalize();
    const figure = new AdventurerFigure(lookFromData(look));
    this.ring.scene.add(figure.root);
    this.ridge = { figure, id: near.id, across, centre, started: now };
  }

  /** A rival met on the road comes over to stand at `to`, unless already leaving. */
  approach(id: string, to: Vector3): void {
    const walker = this.walkers.get(id);
    if (walker && !walker.leaving) walker.goal = to.clone();
  }

  figureOf(id: string): AdventurerFigure | null {
    return this.walkers.get(id)?.figure ?? null;
  }

  /** The rival standing nearest a point of the ground, within reach. */
  nearest(x: number, z: number, reach: number): string | null {
    let best: { id: string; d: number } | null = null;
    for (const [id, walker] of this.walkers) {
      if (walker.leaving) continue;
      const d = Math.hypot(walker.figure.position.x - x, walker.figure.position.z - z);
      if (d < reach && (!best || d < best.d)) best = { id, d };
    }
    return best?.id ?? null;
  }

  update(now: number, delta: number, hero: Vector3): void {
    for (const [id, walker] of this.walkers) {
      const figure = walker.figure;
      if (walker.goal) {
        const dx = walker.goal.x - figure.position.x;
        const dz = walker.goal.z - figure.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 0.15) {
          walker.goal = null;
          figure.speed = 0;
          if (walker.leaving) {
            figure.root.removeFromParent();
            this.walkers.delete(id);
            continue;
          }
        } else {
          const step = Math.min(distance, 1.25 * delta);
          figure.facing = Math.atan2(dx, dz);
          figure.position.x += (dx / distance) * step;
          figure.position.z += (dz / distance) * step;
          figure.position.y = this.ring.groundAt(figure.position.x, figure.position.z);
          figure.speed = 1.25;
        }
      }
      // A rival looks at a hero who comes within a few paces.
      const near = figure.position.distanceTo(hero) < 8;
      figure.lookAt(near ? this.lookPoint.copy(hero).setY(hero.y + 1.6) : null);
      figure.update(now, delta);
    }
    this.walkRidge(now, delta, hero);
  }

  /** The skyline walker: across, a pause to watch the hero, then on, back and forth. */
  private walkRidge(now: number, delta: number, hero: Vector3): void {
    const ridge = this.ridge;
    if (!ridge) return;
    const t = now - ridge.started;
    const span = 40;
    const pace = 1.05;
    const pause = 5;
    const leg = span / pace;
    const cycle = t % (leg * 2 + pause * 2);
    let along: number;
    let watching = false;
    if (cycle < leg / 2) along = -span / 2 + cycle * pace;
    else if (cycle < leg / 2 + pause) {
      along = 0;
      watching = true;
    } else if (cycle < leg + pause) along = (cycle - leg / 2 - pause) * pace;
    else if (cycle < leg * 2 + pause) along = span / 2 - (cycle - leg - pause) * pace;
    else along = -span / 2;
    const at = ridge.centre.clone().addScaledVector(ridge.across, along);
    const figure = ridge.figure;
    figure.position.set(at.x, this.ring.groundAt(at.x, at.z), at.z);
    const outward = cycle < leg + pause ? 1 : -1;
    figure.facing = watching ? Math.atan2(hero.x - at.x, hero.z - at.z) : Math.atan2(ridge.across.x * outward, ridge.across.z * outward);
    figure.speed = watching ? 0 : pace;
    figure.lookAt(watching ? this.lookPoint.copy(hero).setY(hero.y + 1.6) : null);
    figure.update(now, delta);
  }

  setNight(night: boolean): void {
    for (const walker of this.walkers.values()) walker.figure.setNight(night);
    this.ridge?.figure.setNight(night);
  }

  dispose(): void {
    for (const walker of this.walkers.values()) walker.figure.root.removeFromParent();
    this.walkers.clear();
    this.ridge?.figure.root.removeFromParent();
    this.ridge = null;
  }

  private edgeNear(x: number, z: number): Vector3 {
    const edges = [new Vector3(-27, 0, z), new Vector3(27, 0, z), new Vector3(x, 0, -38), new Vector3(x, 0, 16)];
    return edges.reduce((best, edge) => (Math.hypot(edge.x - x, edge.z - z) < Math.hypot(best.x - x, best.z - z) ? edge : best));
  }
}
