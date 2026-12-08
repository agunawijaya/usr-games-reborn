import { MathUtils, Vector3, type PerspectiveCamera } from 'three';

/** Where the camera sits relative to what it follows. Yaw 0 puts it south (+z), looking north. */
export interface Framing {
  yaw: number;
  pitch: number;
  distance: number;
  /** Height above the followed point that the camera looks at. */
  lookHeight: number;
}

/** Exponential damping that behaves the same at any frame rate. */
function damp(current: number, goal: number, rate: number, delta: number): number {
  return current + (goal - current) * (1 - Math.exp(-rate * delta));
}

/**
 * A camera that trails the hero slightly behind and above, with a slow hand-held sway. Scenes and
 * the fight change its framing; the rig eases between framings so a cut never happens by accident.
 */
export class CameraRig {
  /** The point followed, normally the hero's feet. */
  readonly focus = new Vector3();
  readonly framing: Framing = { yaw: 0, pitch: 0.38, distance: 11, lookHeight: 1.4 };
  goal: Framing = { ...this.framing };
  /** Extra height for the travel transition, in world units. */
  rise = 0;
  /** Seconds of shake left; set by hits. */
  shakeLeft = 0;
  sway = true;
  /** How quickly the rig catches up with the goal framing. */
  followRate = 2.4;
  private readonly smoothedFocus = new Vector3();
  private readonly offset = new Vector3();
  private readonly lookAt = new Vector3();

  constructor(private readonly camera: PerspectiveCamera) {}

  setGoal(framing: Partial<Framing>): void {
    this.goal = { ...this.goal, ...framing };
  }

  /** Jumps straight to the goal: used when a scene opens. */
  snap(): void {
    Object.assign(this.framing, this.goal);
    this.smoothedFocus.copy(this.focus);
  }

  shake(seconds: number): void {
    this.shakeLeft = Math.max(this.shakeLeft, seconds);
  }

  update(now: number, delta: number): void {
    const f = this.framing;
    f.yaw = damp(f.yaw, this.goal.yaw, this.followRate, delta);
    f.pitch = damp(f.pitch, this.goal.pitch, this.followRate, delta);
    f.distance = damp(f.distance, this.goal.distance, this.followRate, delta);
    f.lookHeight = damp(f.lookHeight, this.goal.lookHeight, this.followRate, delta);
    this.smoothedFocus.x = damp(this.smoothedFocus.x, this.focus.x, 3.2, delta);
    this.smoothedFocus.y = damp(this.smoothedFocus.y, this.focus.y, 3.2, delta);
    this.smoothedFocus.z = damp(this.smoothedFocus.z, this.focus.z, 3.2, delta);

    this.offset.set(
      Math.sin(f.yaw) * Math.cos(f.pitch),
      Math.sin(f.pitch),
      Math.cos(f.yaw) * Math.cos(f.pitch),
    );
    this.offset.multiplyScalar(f.distance);
    this.camera.position.copy(this.smoothedFocus).add(this.offset);
    this.camera.position.y += this.rise;
    this.lookAt.copy(this.smoothedFocus);
    this.lookAt.y += f.lookHeight + this.rise * 1.05;

    if (this.sway) {
      // Two slow, unrelated sines: a held camera, not a seasick one.
      this.camera.position.x += Math.sin(now * 0.31) * 0.12;
      this.camera.position.y += Math.sin(now * 0.47 + 1.3) * 0.07;
      this.lookAt.x += Math.sin(now * 0.23 + 0.4) * 0.05;
    }
    if (this.shakeLeft > 0) {
      this.shakeLeft = Math.max(0, this.shakeLeft - delta);
      const strength = MathUtils.smoothstep(this.shakeLeft, 0, 0.35) * 0.16;
      this.camera.position.x += Math.sin(now * 61) * strength;
      this.camera.position.y += Math.sin(now * 47 + 2) * strength;
    }
    this.camera.lookAt(this.lookAt);
  }
}
