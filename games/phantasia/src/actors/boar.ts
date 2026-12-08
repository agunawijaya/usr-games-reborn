import {
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import type { GroundPoint } from '../input/ground-cursor';
import { asGlow, onDetailLayer, softDiscTexture } from '../stage/layers';
import { FieldNoise } from '../world/noise';

const BARK = new Color(0x6b5240);
const BARK_DARK = new Color(0x2e221b);
const BARK_PALE = new Color(0x9a8470);
const MOSS = new Color(0x5f7a2c);
const MOSS_LIGHT = new Color(0x8aa03c);
const SNOUT = new Color(0x7a4c3e);
const IVORY = new Color(0xeee3c8);
const THORN = new Color(0x3a2a20);
const EMBER = new Color(0xff8a2a);

const bark = new FieldNoise('boar-bark');

/**
 * Paints and roughens a smooth body part into bark: plates split by dark cracks, paler on the
 * ridges, and moss creeping over everything that faces the sky.
 */
function barkSkin(geometry: BufferGeometry, mossLine: number, relief: number): BufferGeometry {
  const positions = geometry.attributes.position as BufferAttribute;
  const normals = geometry.attributes.normal as BufferAttribute;
  const colours = new Float32Array(positions.count * 3);
  const colour = new Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const plates = bark.at(x * 7 + z * 2, y * 9 + z * 5);
    const crack = Math.max(0, 0.18 - Math.abs(plates - 0.5)) / 0.18;
    const ny = normals.getY(i);
    const push = (1 - crack * 0.6) * relief;
    positions.setXYZ(i, x + normals.getX(i) * push, y + ny * push, z + normals.getZ(i) * push);
    colour
      .copy(BARK)
      .lerp(BARK_PALE, Math.max(0, plates - 0.55) * 1.6)
      .lerp(BARK_DARK, crack * 0.85);
    const moss = Math.max(0, ny - mossLine) * (0.6 + bark.at(x * 3 + 40, z * 3) * 0.8);
    if (moss > 0.1)
      colour.lerp(bark.at(x * 9, z * 9) > 0.5 ? MOSS : MOSS_LIGHT, Math.min(1, moss * 1.8));
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function mesh(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  const part = new Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  return part;
}

interface Leg {
  hip: Group;
  knee: Group;
  front: boolean;
  side: number;
}

/**
 * The thornback boar: a forest guardian of bark and moss, about a metre and a quarter at the
 * shoulder, with a ridge of thorns, ivory tusks, ember eyes and a fern growing on its back.
 * Slightly comic: it snorts, and its ears flick.
 */
export class Boar {
  readonly root = new Group();
  readonly position = new Vector3();
  facing = 0;
  speed = 0;
  /** 0 hidden in the dark, 1 eyes fully lit. */
  eyeGlow = 0;
  /** Lowers the head and thrusts forward: a charge or a gore. */
  lunge = 0;
  /** A flinch after a blow. */
  recoil = 0;
  private readonly body = new Group();
  private readonly head = new Group();
  private readonly ears: Group[] = [];
  private readonly legs: Leg[] = [];
  private readonly eyes: Sprite[] = [];
  private readonly eyeMaterial: MeshBasicMaterial;
  private walkPhase = 0;
  private snortStart = -10;

  constructor() {
    const skin = new MeshLambertMaterial({ vertexColors: true });
    this.root.add(this.body);

    // The barrel: high, heavy shoulders falling to a rounder rump.
    const barrel = new SphereGeometry(1, 40, 28);
    const positions = barrel.attributes.position as BufferAttribute;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      const shoulder = Math.max(0, z) * Math.max(0, y) * 0.35;
      const belly = Math.min(0, y) * 0.15;
      positions.setXYZ(i, x * (0.62 - z * 0.06), y * 0.6 + shoulder + belly, z * 1.08);
    }
    barrel.computeVertexNormals();
    const torso = mesh(barkSkin(barrel, 0.45, 0.035), skin, 0, 1.0, 0);
    this.body.add(torso);

    this.buildHead(skin);
    this.buildThorns();
    this.buildMossAndFern();
    for (const [front, side] of [
      [true, -1],
      [true, 1],
      [false, -1],
      [false, 1],
    ] as const) {
      this.legs.push(this.buildLeg(skin, front, side));
    }
    const tail = new TubeGeometry(
      new CatmullRomCurve3([
        new Vector3(0, 1.05, -1.05),
        new Vector3(0, 1.15, -1.2),
        new Vector3(0.08, 1.05, -1.28),
        new Vector3(0.02, 0.98, -1.2),
      ]),
      12,
      0.025,
      5,
    );
    this.body.add(mesh(tail, new MeshLambertMaterial({ color: THORN })));

    // Ember eyes cut through the mist: no fog on them.
    this.eyeMaterial = new MeshBasicMaterial({ color: EMBER, fog: false });
    this.buildEyes();
    onDetailLayer(this.root);
  }

  private buildHead(skin: Material): void {
    this.head.position.set(0, 1.12, 0.95);
    this.body.add(this.head);
    // A long wedge of a head, sloping down to the snout.
    const skull = new SphereGeometry(1, 30, 20);
    const positions = skull.attributes.position as BufferAttribute;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      const forward = (z + 1) / 2;
      const taper = 1 - forward * 0.55;
      positions.setXYZ(i, x * 0.38 * taper, y * 0.36 * taper - forward * 0.28, z * 0.55 + 0.35);
    }
    skull.computeVertexNormals();
    this.head.add(mesh(barkSkin(skull, 0.55, 0.02), skin));

    const snoutMaterial = new MeshLambertMaterial({ color: SNOUT });
    const snout = mesh(new CylinderGeometry(0.13, 0.15, 0.12, 18), snoutMaterial, 0, -0.27, 0.9);
    snout.rotation.x = Math.PI / 2 - 0.25;
    this.head.add(snout);
    const nostril = new MeshLambertMaterial({ color: 0x2a1712 });
    for (const side of [-1, 1]) {
      const hole = mesh(new SphereGeometry(0.028, 8, 6), nostril, side * 0.05, -0.25, 0.965);
      hole.scale.z = 0.4;
      this.head.add(hole);
    }

    const ivory = new MeshLambertMaterial({ color: IVORY });
    for (const side of [-1, 1]) {
      // Tusks curve out from the jaw, then up and back.
      const curve = new CatmullRomCurve3([
        new Vector3(side * 0.12, -0.34, 0.72),
        new Vector3(side * 0.22, -0.32, 0.86),
        new Vector3(side * 0.27, -0.16, 0.9),
        new Vector3(side * 0.24, -0.02, 0.82),
      ]);
      const tusk = new TubeGeometry(curve, 16, 0.032, 8);
      const tuskPositions = tusk.attributes.position as BufferAttribute;
      const tuskNormals = tusk.attributes.normal as BufferAttribute;
      // Taper each tusk to a blunt point.
      for (let i = 0; i < tuskPositions.count; i++) {
        const along = Math.floor(i / 9) / 16;
        const shrink = -0.032 * along * 0.85;
        tuskPositions.setXYZ(
          i,
          tuskPositions.getX(i) + tuskNormals.getX(i) * shrink,
          tuskPositions.getY(i) + tuskNormals.getY(i) * shrink,
          tuskPositions.getZ(i) + tuskNormals.getZ(i) * shrink,
        );
      }
      tusk.computeVertexNormals();
      this.head.add(mesh(tusk, ivory));

      // Ears like curled bark leaves, swept back.
      const ear = new Group();
      ear.position.set(side * 0.2, 0.18, 0.25);
      const leaf = mesh(
        new ConeGeometry(0.09, 0.26, 6),
        new MeshLambertMaterial({ color: BARK }),
        0,
        0.12,
        0,
      );
      leaf.scale.z = 0.35;
      ear.add(leaf);
      ear.rotation.set(-0.7, side * 0.4, side * 0.5);
      this.ears.push(ear);
      this.head.add(ear);
    }
  }

  private buildThorns(): void {
    const material = new MeshLambertMaterial({ color: THORN });
    const count = 17;
    for (let k = 0; k < count; k++) {
      const t = k / (count - 1);
      const z = 0.95 - t * 1.9;
      // Tallest over the shoulders, shrinking towards the rump.
      const height = 0.12 + Math.sin(Math.min(1, (1 - t) * 1.3) * Math.PI * 0.9) * 0.22;
      const surface =
        1.0 + 0.6 * Math.sqrt(Math.max(0, 1 - Math.pow(z / 1.08, 2))) + Math.max(0, z) * 0.32;
      for (const offset of k % 3 === 0 ? [0] : [-0.07, 0.07]) {
        const thorn = mesh(
          new ConeGeometry(0.035, height, 6),
          material,
          offset,
          surface + height * 0.35,
          z,
        );
        thorn.rotation.x = -0.55;
        thorn.rotation.z = offset * 3;
        this.body.add(thorn);
      }
    }
  }

  private buildMossAndFern(): void {
    const moss = new MeshLambertMaterial({ color: MOSS_LIGHT });
    for (const [x, y, z, size] of [
      [0.22, 1.5, 0.3, 0.16],
      [-0.25, 1.45, -0.2, 0.14],
      [0.1, 1.42, -0.6, 0.12],
      [-0.12, 1.55, 0.55, 0.1],
    ] as const) {
      const tuft = mesh(new IcosahedronGeometry(size, 1), moss, x, y, z);
      tuft.scale.y = 0.5;
      this.body.add(tuft);
    }
    // A small fern growing from its back, and two mushrooms: it has stood still for a long time.
    const frond = new MeshLambertMaterial({ color: 0x6d8f2f });
    for (let k = 0; k < 5; k++) {
      const leaf = mesh(new ConeGeometry(0.04, 0.42, 4), frond, 0.18, 1.62, -0.25);
      leaf.geometry.translate(0, 0.21, 0);
      leaf.scale.z = 0.25;
      leaf.rotation.set(-0.5 + k * 0.25, k * 1.3, 0.3 - k * 0.15);
      this.body.add(leaf);
    }
    const cap = new MeshLambertMaterial({ color: 0xc8582f });
    const stem = new MeshLambertMaterial({ color: 0xe9dcc0 });
    for (const [x, z, size] of [
      [-0.3, -0.45, 1],
      [-0.22, -0.55, 0.7],
    ] as const) {
      this.body.add(
        mesh(
          new CylinderGeometry(0.018 * size, 0.022 * size, 0.09 * size, 6),
          stem,
          x,
          1.43 + 0.04 * size,
          z,
        ),
      );
      const top = mesh(
        new SphereGeometry(0.055 * size, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        cap,
        x,
        1.47 + 0.07 * size,
        z,
      );
      top.scale.y = 0.7;
      this.body.add(top);
    }
  }

  private buildLeg(skin: Material, front: boolean, side: number): Leg {
    const hip = new Group();
    hip.position.set(side * 0.36, 0.85, front ? 0.62 : -0.62);
    this.body.add(hip);
    const thighShape = new CylinderGeometry(0.16, 0.11, 0.48, 14, 4);
    hip.add(mesh(barkSkin(thighShape, 0.9, 0.012), skin, 0, -0.2, 0));
    const knee = new Group();
    knee.position.y = -0.44;
    hip.add(knee);
    const shin = new CylinderGeometry(0.1, 0.075, 0.34, 12, 3);
    knee.add(mesh(barkSkin(shin, 0.95, 0.008), skin, 0, -0.16, 0));
    // Cloven hooves: two dark toes.
    const hoof = new MeshLambertMaterial({ color: 0x1f1714 });
    for (const toe of [-1, 1]) {
      const part = mesh(new ConeGeometry(0.05, 0.1, 6), hoof, toe * 0.04, -0.36, 0.03);
      part.rotation.x = Math.PI;
      knee.add(part);
    }
    return { hip, knee, front, side };
  }

  private buildEyes(): void {
    const glowTexture = asGlow(
      new SpriteMaterial({ color: EMBER, map: softDiscTexture(), fog: false }),
    );
    for (const side of [-1, 1]) {
      this.head.add(
        mesh(new SphereGeometry(0.035, 10, 8), this.eyeMaterial, side * 0.17, 0.05, 0.6),
      );
      const glow = new Sprite(glowTexture);
      glow.position.set(side * 0.17, 0.05, 0.62);
      glow.scale.setScalar(0.18);
      this.eyes.push(glow);
      this.head.add(glow);
    }
  }

  place(at: GroundPoint, groundHeight: number): void {
    this.position.set(at.x, groundHeight, at.z);
  }

  /** Starts a snort: a toss of the head and two flicks of the ears. */
  snort(now: number): void {
    this.snortStart = now;
  }

  /** The end of the snout in world space, where breath comes out. */
  snout(out: Vector3): Vector3 {
    return out.set(0, -0.27, 0.98).applyMatrix4(this.head.matrixWorld);
  }

  /** The middle of the boar's flank, where blows land. */
  flank(out: Vector3): Vector3 {
    return out.set(0, 1.1, 0.4).applyMatrix4(this.root.matrixWorld);
  }

  update(now: number, delta: number): void {
    this.walkPhase += delta * this.speed * 3.2;
    const moving = Math.min(1, this.speed / 1.2);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.facing;

    const breathe = Math.sin(now * 1.4) * 0.015;
    const sinceSnort = now - this.snortStart;
    const snorting =
      sinceSnort >= 0 && sinceSnort < 0.9 ? Math.sin((sinceSnort / 0.9) * Math.PI) : 0;
    this.body.position.set(
      0,
      Math.abs(Math.sin(this.walkPhase)) * 0.04 * moving - this.lunge * 0.1,
      this.lunge * 0.55 - this.recoil * 0.35,
    );
    this.body.rotation.x = this.lunge * 0.12 - this.recoil * 0.1;
    this.body.rotation.z = Math.sin(now * 37) * this.recoil * 0.04;
    this.body.scale.set(1 + breathe, 1 + breathe, 1);
    this.head.rotation.x = this.lunge * 0.45 - snorting * 0.35 + Math.sin(now * 0.9) * 0.03;
    this.head.rotation.y = Math.sin(now * 0.5) * 0.06 * (1 - moving);
    for (const [index, ear] of this.ears.entries()) {
      const flick = sinceSnort > 0.2 && sinceSnort < 0.7 ? Math.sin(sinceSnort * 30) * 0.3 : 0;
      ear.rotation.z = (index === 0 ? -0.5 : 0.5) + flick;
    }
    for (const leg of this.legs) {
      // Diagonal pairs move together, as four-legged animals trot.
      const pairPhase = leg.front === leg.side > 0 ? 0 : Math.PI;
      const stride = Math.sin(this.walkPhase + pairPhase);
      leg.hip.rotation.x =
        stride * 0.5 * moving + (leg.front ? -this.lunge * 0.4 : this.lunge * 0.3);
      leg.knee.rotation.x =
        Math.max(0, Math.sin(this.walkPhase + pairPhase - 1)) * 0.7 * moving * (leg.front ? 1 : -1);
    }
    const glow = this.eyeGlow * (0.85 + Math.sin(now * 2.3) * 0.15);
    this.eyeMaterial.color.copy(EMBER).multiplyScalar(0.4 + glow * 2.2);
    for (const eye of this.eyes) {
      (eye.material as SpriteMaterial).opacity = glow * 0.9;
      eye.scale.setScalar(0.14 + glow * 0.12);
    }
  }
}
