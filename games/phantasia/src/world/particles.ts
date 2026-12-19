import type { InstancedBufferAttribute } from 'three';
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  OneFactor,
  Points,
  ShaderMaterial,
  Vector3,
  ZeroFactor,
  AddEquation,
} from 'three';
import { createRng, type Rng } from '@usr-games/kit';
import { onDetailLayer } from '../stage/layers';
import { wind } from './wind';

/**
 * A leaf: a pointed oval with a stalk and a centre fold, so its halves catch the light
 * differently as it tumbles.
 */
function leafGeometry(): BufferGeometry {
  const positions: number[] = [0, -0.006, 0];
  const index: number[] = [];
  const outline = 12;
  for (let k = 0; k < outline; k++) {
    const angle = (k / outline) * Math.PI * 2;
    const along = Math.cos(angle);
    // Wider near the stalk end, pointed at the tip, gently lobed.
    const width = Math.sin(angle) * (0.05 + 0.012 * Math.cos(angle * 3)) * (1 - along * 0.25);
    const fold = Math.abs(Math.sin(angle)) * 0.012;
    positions.push(width, fold, along * 0.085);
  }
  for (let k = 0; k < outline; k++) index.push(0, 1 + k, 1 + ((k + 1) % outline));
  positions.push(0, 0, -0.085, 0.004, 0, -0.12, -0.004, 0, -0.12);
  const stalk = positions.length / 3 - 3;
  index.push(stalk, stalk + 1, stalk + 2);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

interface Leaf {
  position: Vector3;
  velocity: Vector3;
  spin: Vector3;
  rotation: Vector3;
  phase: number;
  /** Seconds left for a burst leaf; falling leaves live for ever. */
  life: number;
}

/**
 * Leaves in the air: a steady fall that drifts with the wind and flutters, plus bursts thrown
 * from a hit. They live on the detail layer, so each leaf stays a crisp shape over the painting.
 */
export class LeafFall {
  readonly mesh: InstancedMesh;
  private readonly leaves: Leaf[] = [];
  private readonly bursts: Leaf[] = [];
  private readonly rng: Rng;
  private readonly dummy = new Object3D();
  private readonly centre = new Vector3();
  private readonly falling: number;
  private readonly burstCapacity = 48;
  /** Leaves per second that fall in the current weather; 0 stops new ones. */
  rate = 1;
  /** Turns on the leaves dropping at all; the Heartland has none by day. */
  enabled = true;
  /** Reduced motion: a still few leaves, drifting slowly. */
  calm = false;

  constructor(
    count: number,
    colours: Color[],
    private readonly extent = 16,
    private readonly ceiling = 9,
    seed = 'falling-leaves',
  ) {
    this.rng = createRng(seed);
    this.falling = count;
    const material = new MeshLambertMaterial({ side: DoubleSide });
    this.mesh = new InstancedMesh(leafGeometry(), material, count + this.burstCapacity);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    for (let i = 0; i < count; i++) this.leaves.push(this.spawn(true));
    const colour = new Color();
    for (let i = 0; i < count + this.burstCapacity; i++) {
      colour.copy(this.rng.pick(colours)).multiplyScalar(this.rng.float(0.8, 1.15));
      this.mesh.setColorAt(i, colour);
    }
    (this.mesh.instanceColor as InstancedBufferAttribute).needsUpdate = true;
    onDetailLayer(this.mesh);
  }

  private spawn(anywhere: boolean): Leaf {
    const r = this.rng;
    return {
      position: new Vector3(
        this.centre.x + r.float(-this.extent, this.extent),
        anywhere ? r.float(0, this.ceiling) : this.ceiling + r.float(0, 2),
        this.centre.z + r.float(-this.extent, this.extent),
      ),
      velocity: new Vector3(0, -r.float(0.45, 0.9), 0),
      spin: new Vector3(r.float(-2.5, 2.5), r.float(-1.5, 1.5), r.float(-3, 3)),
      rotation: new Vector3(r.float(0, 6), r.float(0, 6), r.float(0, 6)),
      phase: r.float(0, 100),
      life: Infinity,
    };
  }

  /** Throws a handful of leaves out from a point: the impact of a blow. */
  burst(at: Vector3, count: number): void {
    for (let k = 0; k < count; k++) {
      if (this.bursts.length >= this.burstCapacity) this.bursts.shift();
      const leaf = this.spawn(false);
      leaf.position.copy(at);
      const angle = this.rng.float(0, Math.PI * 2);
      const speed = this.rng.float(1.5, 4.2);
      leaf.velocity.set(Math.cos(angle) * speed, this.rng.float(1.8, 4.5), Math.sin(angle) * speed);
      leaf.spin.multiplyScalar(3);
      leaf.life = this.rng.float(1.6, 2.6);
      this.bursts.push(leaf);
    }
  }

  private readonly eye = new Vector3(0, -1000, 0);

  /** Keeps the fall round the camera's focus as the hero walks, and clear of the lens. */
  follow(point: Vector3, camera: Vector3): void {
    this.centre.copy(point);
    this.eye.copy(camera);
  }

  update(now: number, delta: number, groundAt: (x: number, z: number) => number): void {
    const windX = wind.uWindDir.value.x * wind.uWindStrength.value;
    const windZ = wind.uWindDir.value.y * wind.uWindStrength.value;
    let slot = 0;
    const pace = this.calm ? 0.3 : 1;
    delta *= pace;
    for (const [index, leaf] of this.leaves.entries()) {
      if (this.calm && index >= 24) {
        this.place(slot++, leaf, false);
        continue;
      }
      const p = leaf.position;
      const flutter = Math.sin(now * 2.1 + leaf.phase);
      p.x += (windX * 0.7 + flutter * 0.45) * delta;
      p.z += (windZ * 0.7 + Math.cos(now * 1.7 + leaf.phase) * 0.35) * delta;
      p.y += leaf.velocity.y * (0.75 + 0.35 * Math.abs(flutter)) * delta;
      leaf.rotation.addScaledVector(leaf.spin, delta);
      const ground = groundAt(p.x, p.z);
      const strayed =
        Math.abs(p.x - this.centre.x) > this.extent || Math.abs(p.z - this.centre.z) > this.extent;
      if (p.y < ground + 0.03 || strayed) {
        if (this.enabled && this.rng.next() < this.rate) Object.assign(leaf, this.spawn(strayed));
        else p.y = -50;
      }
      // A leaf brushing the lens would fill the frame as a dark blot.
      const nearLens = p.distanceToSquared(this.eye) < 16;
      this.place(slot++, leaf, (this.enabled || p.y > ground) && !nearLens);
    }
    for (const leaf of this.bursts) {
      leaf.life -= delta;
      leaf.velocity.y -= 7 * delta;
      leaf.velocity.multiplyScalar(1 - 1.4 * delta);
      leaf.position.addScaledVector(leaf.velocity, delta);
      leaf.rotation.addScaledVector(leaf.spin, delta);
      const ground = groundAt(leaf.position.x, leaf.position.z);
      if (leaf.position.y < ground + 0.03) {
        leaf.position.y = ground + 0.03;
        leaf.velocity.set(0, 0, 0);
        leaf.spin.set(0, 0, 0);
      }
      this.place(slot++, leaf, leaf.life > 0);
    }
    this.mesh.count = slot;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private place(slot: number, leaf: Leaf, visible: boolean): void {
    this.dummy.position.copy(leaf.position);
    this.dummy.rotation.set(leaf.rotation.x, leaf.rotation.y, leaf.rotation.z);
    this.dummy.scale.setScalar(visible ? 0.95 : 0);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(slot, this.dummy.matrix);
  }

  get count(): number {
    return this.falling;
  }
}

const GLOW_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uRise;
  uniform vec3 uDrift;
  attribute float seed;
  varying float vFlicker;
  void main() {
    vec3 p = position;
    // Blown along the ground by the wind, each mote coming round again at the far side.
    vec2 blown = uDrift.xy * (uTime + seed * 30.0);
    float travelled = length(blown);
    if (travelled > 0.0) {
      vec2 along = blown / travelled;
      p.xz += along * (mod(travelled, uDrift.z) - uDrift.z * 0.5);
    }
    // Each mote wanders on its own slow loop; embers also climb and start again.
    p.x += sin(uTime * 0.6 + seed * 7.0) * 0.6;
    p.z += cos(uTime * 0.5 + seed * 5.0) * 0.6;
    p.y += sin(uTime * 0.9 + seed * 3.0) * 0.25 + mod(uTime * uRise + seed * 4.0, 4.0);
    vFlicker = 0.5 + 0.5 * sin(uTime * (1.5 + seed) + seed * 40.0);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (0.6 + 0.4 * vFlicker) * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const GLOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColour;
  uniform float uStrength;
  varying float vFlicker;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float core = smoothstep(1.0, 0.0, d);
    float glow = core * core * (0.35 + 0.65 * vFlicker) * uStrength;
    gl_FragColor = vec4(uColour * glow, 0.0);
  }
`;

/**
 * Glowing motes: fireflies over the stream, embers in the leaves, dust in a sunbeam. They are
 * added to the picture without covering it (alpha stays 0), so the composite never outlines them.
 */
export class GlowMotes {
  readonly points: Points<BufferGeometry, ShaderMaterial>;

  constructor(
    spots: Vector3[],
    spread: Vector3,
    colour: Color,
    size: number,
    rise: number,
    seed: string,
    /** Carried along the ground by the wind (metres a second on x and z), wrapping over `span`. */
    drift: { x: number; z: number; span: number } = { x: 0, z: 0, span: 1 },
  ) {
    const rng = createRng(seed);
    const positions: number[] = [];
    const seeds: number[] = [];
    for (const spot of spots) {
      positions.push(
        spot.x + rng.float(-spread.x, spread.x),
        spot.y + rng.float(0, spread.y),
        spot.z + rng.float(-spread.z, spread.z),
      );
      seeds.push(rng.next());
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('seed', new Float32BufferAttribute(seeds, 1));
    const material = new ShaderMaterial({
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      uniforms: {
        uTime: wind.uTime,
        uSize: { value: size },
        uRise: { value: rise },
        uDrift: { value: new Vector3(drift.x, drift.z, drift.span) },
        uColour: { value: colour.clone() },
        uStrength: { value: 1 },
      },
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    onDetailLayer(this.points);
  }

  set strength(amount: number) {
    this.points.material.uniforms.uStrength!.value = amount;
    this.points.visible = amount > 0;
  }
}

/** Puffs of breath in cold air: soft white spheres that swell and fade. */
export class BreathPuffs {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly puffs: { position: Vector3; velocity: Vector3; age: number }[] = [];
  private readonly capacity = 24;

  constructor(colour: Color) {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new Float32BufferAttribute(new Float32Array(this.capacity * 3), 3),
    );
    geometry.setAttribute('age', new Float32BufferAttribute(new Float32Array(this.capacity), 1));
    const material = new ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float age;
        varying float vAge;
        void main() {
          vAge = age;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (30.0 + age * 110.0) * (12.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        varying float vAge;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float alpha = smoothstep(1.0, 0.2, d) * (1.0 - vAge) * 0.45;
          if (vAge >= 1.0) discard;
          gl_FragColor = vec4(uColour * alpha, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uColour: { value: colour.clone() } },
    });
    material.blending = CustomBlending;
    material.blendSrc = OneFactor;
    material.blendDst = OneFactor;
    material.blendSrcAlpha = ZeroFactor;
    material.blendDstAlpha = OneFactor;
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    onDetailLayer(this.points);
  }

  /** One exhale from `at`, drifting along `direction`. */
  exhale(at: Vector3, direction: Vector3, count = 5): void {
    for (let k = 0; k < count; k++) {
      if (this.puffs.length >= this.capacity) this.puffs.shift();
      const spread = new Vector3((k - count / 2) * 0.08, k * 0.03, (k % 2) * 0.06);
      this.puffs.push({
        position: at.clone().add(spread),
        velocity: direction
          .clone()
          .multiplyScalar(0.8 + k * 0.12)
          .add(new Vector3(0, 0.15, 0)),
        age: -k * 0.05,
      });
    }
  }

  update(delta: number): void {
    const positions = this.points.geometry.attributes.position!;
    const ages = this.points.geometry.attributes.age!;
    for (let i = 0; i < this.capacity; i++) {
      const puff = this.puffs[i];
      if (!puff) {
        ages.setX(i, 1);
        continue;
      }
      puff.age += delta / 1.4;
      puff.velocity.multiplyScalar(1 - 1.5 * delta);
      puff.position.addScaledVector(puff.velocity, delta);
      positions.setXYZ(i, puff.position.x, puff.position.y, puff.position.z);
      ages.setX(i, Math.min(1, Math.max(0, puff.age)));
    }
    positions.needsUpdate = true;
    ages.needsUpdate = true;
  }
}
