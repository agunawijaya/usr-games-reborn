import type { Material, Mesh, Object3D, Texture } from 'three';
import { idleOf, type Idle, type IdleClock } from '../actors/idle';
import type { CueName } from '../audio/cues';

/**
 * Runs the life of the page standing in front of the reader: every puppet's idle loops, water and
 * lava faces that flow (`flowing` in paper/prints.ts), and glows that pulse (`PaperOptions.pulse`). It looks over the room a
 * couple of times a second rather than every frame, so things set down or taken away join in or
 * drop out without any bookkeeping elsewhere. Reduced motion puts everything at rest.
 */

interface Flow {
  texture: Texture;
  u: number;
  v: number;
}

interface Pulse {
  material: Material & { emissiveIntensity: number };
  depth: number;
  period: number;
}

const LOOK_AGAIN = 0.5;

export class Idles {
  private room: Object3D | null = null;
  private arrived = 0;
  private lookedAt = -Infinity;
  private idles: Idle[] = [];
  private flows: Flow[] = [];
  private pulses: Pulse[] = [];
  private resting = false;

  constructor(private readonly cue: (name: CueName) => void) {}

  run(room: Object3D | null, now: number, reducedMotion: boolean): void {
    if (room !== this.room) {
      this.room = room;
      this.arrived = now;
      this.lookedAt = -Infinity;
    }
    if (!room) return;
    if (now - this.lookedAt > LOOK_AGAIN || now < this.lookedAt) this.lookOver(room, now);
    if (reducedMotion) {
      if (!this.resting) this.rest();
      this.resting = true;
      return;
    }
    this.resting = false;
    const clock: IdleClock = { now, since: now - this.arrived, cue: this.cue };
    for (const idle of this.idles) idle.run(clock);
    for (const { texture, u, v } of this.flows) {
      texture.offset.set((u * now) % 1, (v * now) % 1);
    }
    for (const { material, depth, period } of this.pulses) {
      const base = (material.userData.glowStrength as number | undefined) ?? 1;
      const swell =
        0.65 * Math.sin((now * Math.PI * 2) / period) +
        0.35 * Math.sin((now * Math.PI * 2) / (period * 2.7) + 1.3);
      material.emissiveIntensity = base * (1 + depth * swell);
    }
  }

  private rest(): void {
    for (const idle of this.idles) idle.rest();
    for (const { texture } of this.flows) texture.offset.set(0, 0);
    for (const { material } of this.pulses) {
      material.emissiveIntensity = (material.userData.glowStrength as number | undefined) ?? 1;
    }
  }

  private lookOver(room: Object3D, now: number): void {
    this.lookedAt = now;
    const idles: Idle[] = [];
    const textures = new Set<Texture>();
    const materials = new Set<Material>();
    room.traverseVisible((object) => {
      const idle = idleOf(object);
      if (idle) idles.push(idle);
      const material = (object as Mesh).material as Material | Material[] | undefined;
      if (!material || Array.isArray(material)) return;
      const map = (material as Material & { map?: Texture | null }).map;
      if (map?.userData.flow) textures.add(map);
      if (material.userData.pulse) materials.add(material);
    });
    this.idles = idles;
    this.flows = [...textures].map((texture) => ({
      texture,
      ...(texture.userData.flow as { u: number; v: number }),
    }));
    this.pulses = [...materials].map((material) => ({
      material: material as Pulse['material'],
      ...(material.userData.pulse as { depth: number; period: number }),
    }));
    // Pieces that left the page are no longer driven; anything joining starts at its own rest.
    this.resting = false;
  }
}
