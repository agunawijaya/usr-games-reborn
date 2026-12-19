import type { Color } from 'three';
import {
  CircleGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  Vector3,
} from 'three';

/**
 * Footprints pressed into snow (or ash) behind whoever walks: shallow blue-shadowed hollows laid
 * one stride apart, left and right, that the oldest give way to as new ones are made.
 */
const STRIDE = 0.62;
const FEET_APART = 0.13;
const KEPT = 64;

export class Footprints {
  readonly mesh: InstancedMesh;
  private readonly last = new Vector3();
  private started = false;
  private next = 0;
  private left = true;
  private readonly dummy = new Object3D();

  constructor(
    colour: Color,
    private readonly groundAt: (x: number, z: number) => number,
  ) {
    // A boot's print: longer than wide, a little narrower at the heel.
    const print = new CircleGeometry(1, 14).rotateX(-Math.PI / 2);
    const material = new MeshLambertMaterial({
      color: colour,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.mesh = new InstancedMesh(print, material, KEPT);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  /** Called every frame with where the walker stands; a print is left at every stride. */
  update(at: Vector3): void {
    if (!this.started) {
      this.last.copy(at);
      this.started = true;
      return;
    }
    const dx = at.x - this.last.x;
    const dz = at.z - this.last.z;
    const moved = Math.hypot(dx, dz);
    // A jump (a new scene, a teleport) starts a fresh trail instead of a line of prints.
    if (moved > 4) {
      this.last.copy(at);
      return;
    }
    if (moved < STRIDE) return;
    const heading = Math.atan2(dx, dz);
    const side = this.left ? 1 : -1;
    const x = at.x + Math.cos(heading) * FEET_APART * side;
    const z = at.z - Math.sin(heading) * FEET_APART * side;
    this.dummy.position.set(x, this.groundAt(x, z) + 0.02, z);
    this.dummy.rotation.set(0, heading, 0);
    this.dummy.scale.set(0.075, 1, 0.14);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(this.next, this.dummy.matrix);
    this.next = (this.next + 1) % KEPT;
    this.mesh.count = Math.min(KEPT, this.mesh.count + 1);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.left = !this.left;
    this.last.copy(at);
  }
}
