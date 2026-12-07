import { Vector3, type PerspectiveCamera } from 'three';

/**
 * Where the reader's eye is. A move between rooms is a glide from one framing to the next; a
 * shake is a short decaying tremble added on top (the axe striking the arch, or the reader).
 */
export interface Framing {
  eye: Vector3;
  look: Vector3;
}

export const framing = (eye: Vector3, look: Vector3): Framing => ({
  eye: eye.clone(),
  look: look.clone(),
});

export function blendFraming(from: Framing, to: Framing, u: number): Framing {
  return {
    eye: from.eye.clone().lerp(to.eye, u),
    look: from.look.clone().lerp(to.look, u),
  };
}

const COMPOSED_ASPECT = 1.45;

interface Shake {
  start: number;
  length: number;
  strength: number;
}

export class CameraRig {
  current: Framing = framing(new Vector3(0, 11, 14), new Vector3(0, 1, -1));
  private shake: Shake | null = null;

  constructor(private readonly camera: PerspectiveCamera) {}

  shakeAt(start: number, strength: number, length: number): void {
    this.shake = { start, strength, length };
  }

  apply(now: number): void {
    // Framings are composed for a stage about 1.45 wide to 1 high; on narrower stages the eye
    // backs away along its line of sight so the room still fits side to side.
    const fit = Math.max(1, COMPOSED_ASPECT / this.camera.aspect);
    const eye = this.current.look.clone().lerp(this.current.eye, fit);
    const look = this.current.look.clone();
    const tremble = this.tremble(now);
    eye.add(tremble);
    look.addScaledVector(tremble, 0.4);
    this.camera.position.copy(eye);
    this.camera.lookAt(look);
  }

  /** Summed sines rather than random numbers, so a held capture frame is always the same. */
  private tremble(now: number): Vector3 {
    if (!this.shake) return new Vector3();
    const t = now - this.shake.start;
    if (t < 0 || t > this.shake.length) return new Vector3();
    const fade = (1 - t / this.shake.length) ** 2 * this.shake.strength;
    return new Vector3(
      Math.sin(t * 71) * 0.6 + Math.sin(t * 43) * 0.4,
      Math.sin(t * 59 + 1.3) * 0.7 + Math.sin(t * 31) * 0.3,
      Math.sin(t * 37 + 2.1) * 0.3,
    ).multiplyScalar(fade);
  }
}
