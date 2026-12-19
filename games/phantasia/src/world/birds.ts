import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { createRng } from '@usr-games/kit';

/**
 * A few birds wheeling over the meadow: they beat their wings, glide, and swing round in wide
 * loose loops, each a little out of step with the others. Three draw calls for the whole flock:
 * bodies, left wings and right wings, the wings hinged at the shoulder every frame.
 */

const BODY_COLOUR = new Color(0x3b3a3f);
const WING_COLOUR = new Color(0x2f2e33);

/** A slim body tapering to a forked tail; +z is the way it flies. */
function bodyGeometry(): BufferGeometry {
  // A diamond section swept from beak to tail, then a little forked tail behind.
  const sections: [number, number, number][] = [
    [0.34, 0.0, 0.0],
    [0.22, 0.06, 0.05],
    [0.02, 0.085, 0.07],
    [-0.2, 0.06, 0.045],
    [-0.36, 0.02, 0.015],
  ];
  const positions: number[] = [];
  const index: number[] = [];
  for (const [z, width, height] of sections) {
    positions.push(0, height, z, width, 0, z, 0, -height * 0.8, z, -width, 0, z);
  }
  for (let k = 0; k < sections.length - 1; k++) {
    for (let side = 0; side < 4; side++) {
      const a = k * 4 + side;
      const b = k * 4 + ((side + 1) % 4);
      index.push(a, a + 4, b, b, a + 4, b + 4);
    }
  }
  const tail = positions.length / 3;
  positions.push(0, 0.01, -0.34, 0.13, 0.0, -0.58, 0.0, 0.0, -0.46, -0.13, 0.0, -0.58);
  index.push(tail, tail + 1, tail + 2, tail, tail + 2, tail + 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** One wing reaching out along +x from the shoulder: a broad inner part and a swept-back tip. */
function wingGeometry(): BufferGeometry {
  const positions = [
    0, 0, 0.1, 0, 0, -0.12, 0.32, 0.02, 0.08, 0.3, 0.02, -0.14, 0.62, 0.0, -0.02, 0.6, 0.0, -0.2,
  ];
  const index = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

interface Bird {
  /** Centre of its loop, its radius and height, and where along the loop it starts. */
  centre: Vector3;
  radius: number;
  height: number;
  phase: number;
  speed: number;
  /** Flapping is in bouts: this sets when this bird beats and when it glides. */
  rhythm: number;
}

export class Flock {
  readonly group = new Group();
  private readonly birds: Bird[] = [];
  private readonly bodies: InstancedMesh;
  private readonly leftWings: InstancedMesh;
  private readonly rightWings: InstancedMesh;
  private readonly matrix = new Matrix4();
  private readonly wing = new Matrix4();
  private readonly hinge = new Matrix4();
  private readonly mirror = new Matrix4().makeScale(-1, 1, 1);
  private readonly turn = new Quaternion();
  private readonly flap = new Quaternion();
  private readonly position = new Vector3();
  private readonly scale = new Vector3(1, 1, 1);
  private readonly axisY = new Vector3(0, 1, 0);
  private readonly axisZ = new Vector3(0, 0, 1);

  constructor(
    seed: string,
    centre: Vector3,
    count: number,
    colours: { body: Color; wing: Color } = { body: BODY_COLOUR, wing: WING_COLOUR },
  ) {
    const rng = createRng(`${seed}-birds`);
    for (let k = 0; k < count; k++) {
      this.birds.push({
        centre: centre.clone().add(new Vector3(rng.float(-14, 14), 0, rng.float(-10, 10))),
        radius: rng.float(16, 30),
        height: rng.float(16, 26),
        phase: rng.float(0, Math.PI * 2),
        speed: rng.float(0.16, 0.24) * (rng.chance(0.5) ? 1 : -1),
        rhythm: rng.float(0, 10),
      });
    }
    const body = new MeshLambertMaterial({ color: colours.body });
    const wing = new MeshLambertMaterial({ color: colours.wing, side: DoubleSide });
    this.bodies = new InstancedMesh(bodyGeometry(), body, count);
    this.leftWings = new InstancedMesh(wingGeometry(), wing, count);
    this.rightWings = new InstancedMesh(wingGeometry(), wing, count);
    for (const mesh of [this.bodies, this.leftWings, this.rightWings]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.update(0);
  }

  update(now: number): void {
    this.birds.forEach((bird, k) => {
      const angle = bird.phase + now * bird.speed;
      this.position.set(
        bird.centre.x + Math.cos(angle) * bird.radius,
        bird.centre.y + bird.height + Math.sin(angle * 2.3 + bird.rhythm) * 1.4,
        bird.centre.z + Math.sin(angle) * bird.radius * 0.7,
      );
      // Heading along the loop, banked into the turn.
      const heading = Math.atan2(
        -Math.sin(angle) * Math.sign(bird.speed),
        Math.cos(angle) * 0.7 * Math.sign(bird.speed),
      );
      this.turn.setFromAxisAngle(this.axisY, heading);
      this.flap.setFromAxisAngle(this.axisZ, -0.35 * Math.sign(bird.speed));
      this.turn.multiply(this.flap);
      this.matrix.compose(this.position, this.turn, this.scale);
      this.bodies.setMatrixAt(k, this.matrix);

      // Bouts of beating, then a glide with the wings held a little raised.
      const beating = Math.sin(now * 0.45 + bird.rhythm) > -0.2;
      const beat = beating ? Math.sin(now * 11 + bird.rhythm * 3) * 0.75 : 0.18;
      this.hinge.makeRotationZ(beat);
      this.leftWings.setMatrixAt(k, this.wing.multiplyMatrices(this.matrix, this.hinge));
      // The right wing is the left one mirrored through the body.
      this.wing.multiplyMatrices(this.matrix, this.mirror).multiply(this.hinge);
      this.rightWings.setMatrixAt(k, this.wing);
    });
    this.bodies.instanceMatrix.needsUpdate = true;
    this.leftWings.instanceMatrix.needsUpdate = true;
    this.rightWings.instanceMatrix.needsUpdate = true;
  }
}
