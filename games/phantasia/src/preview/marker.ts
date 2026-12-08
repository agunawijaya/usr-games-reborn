import type { Vector3 } from 'three';
import {
  CircleGeometry,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
} from 'three';
import type { GroundPoint } from '../input/ground-cursor';
import type { Danger } from '../rings/ring';
import { onOverlayLayer } from '../stage/layers';

const DOT_SPACING = 0.55;
const MAX_DOTS = 120;

/** Chalk colours for the path; the danger word and icon carry the meaning, colour only helps. */
const PATH_COLOURS: Record<Danger, Color> = {
  calm: new Color(0xfff4dc),
  uneasy: new Color(0xffd27a),
  dangerous: new Color(0xff9c72),
};

/**
 * The walk preview on the ground: a dotted line from the hero to the chosen spot, a ring that
 * breathes at the end of it, and a smaller ring for the keyboard cursor.
 */
export class PathMarker {
  readonly group = new Group();
  private readonly dots: InstancedMesh;
  private readonly target: Mesh;
  private readonly cursor: Mesh;
  private readonly dotMaterial = new MeshBasicMaterial({
    color: 0xfff4dc,
    transparent: true,
    opacity: 0.85,
  });
  private readonly dummy = new Object3D();
  private showing = false;
  enabled = true;

  constructor() {
    this.dots = new InstancedMesh(
      new CircleGeometry(0.07, 10).rotateX(-Math.PI / 2),
      this.dotMaterial,
      MAX_DOTS,
    );
    this.dots.frustumCulled = false;
    this.dots.count = 0;
    const ringMaterial = new MeshBasicMaterial({
      color: 0xfff4dc,
      transparent: true,
      opacity: 0.9,
    });
    this.target = new Mesh(new RingGeometry(0.42, 0.55, 36).rotateX(-Math.PI / 2), ringMaterial);
    this.cursor = new Mesh(
      new RingGeometry(0.28, 0.36, 28).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }),
    );
    this.group.add(this.dots, this.target, this.cursor);
    this.target.visible = false;
    this.cursor.visible = false;
    onOverlayLayer(this.group);
  }

  /** Draws the dotted path from `from` to `to`, following the ground. */
  show(
    from: GroundPoint,
    to: GroundPoint,
    danger: Danger,
    groundAt: (x: number, z: number) => number,
  ): void {
    if (!this.enabled) return this.hide();
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const count = Math.min(MAX_DOTS, Math.floor(length / DOT_SPACING));
    for (let k = 1; k <= count; k++) {
      const t = (k * DOT_SPACING) / length;
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      this.dummy.position.set(x, groundAt(x, z) + 0.06, z);
      this.dummy.scale.setScalar(1 - (k / count) * 0.3);
      this.dummy.updateMatrix();
      this.dots.setMatrixAt(k - 1, this.dummy.matrix);
    }
    this.dots.count = count;
    this.dots.instanceMatrix.needsUpdate = true;
    const colour = PATH_COLOURS[danger];
    this.dotMaterial.color.copy(colour);
    (this.target.material as MeshBasicMaterial).color.copy(colour);
    this.target.position.set(to.x, groundAt(to.x, to.z) + 0.07, to.z);
    this.target.visible = true;
    this.showing = true;
  }

  hide(): void {
    this.dots.count = 0;
    this.target.visible = false;
    this.showing = false;
  }

  showCursor(at: GroundPoint | null, groundAt: (x: number, z: number) => number): void {
    this.cursor.visible = at !== null && this.enabled;
    if (at) this.cursor.position.set(at.x, groundAt(at.x, at.z) + 0.07, at.z);
  }

  /** Where the label should hang: just above the target ring. */
  labelAnchor(out: Vector3): Vector3 {
    return out.copy(this.target.position).setY(this.target.position.y + 0.9);
  }

  get visible(): boolean {
    return this.showing;
  }

  update(now: number): void {
    const breathe = 1 + Math.sin(now * 3) * 0.08;
    this.target.scale.setScalar(breathe);
    this.cursor.rotation.y = now * 0.8;
  }
}
