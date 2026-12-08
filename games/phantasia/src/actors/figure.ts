import {
  BufferAttribute,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PointLight,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  BoxGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { asGlow, onDetailLayer } from '../stage/layers';
import { FieldNoise } from '../world/noise';
import { applySway } from '../world/wind';

export interface FigureLook {
  cloak: Color;
  lining: Color;
  tunic: Color;
  leather: Color;
  skin: Color;
  hair: Color;
  metal: Color;
  /** A pointed hood and a walking staff mark the rival's silhouette. */
  pointedHood: boolean;
  staff: boolean;
  seed: string;
}

/** Fight poses the encounter blends in; all 0 is walking or standing. */
export interface Pose {
  /** 0 sword raised, 1 sword brought down through the blow. */
  swing: number;
  /** Raises the left arm behind the ward. */
  guard: number;
  /** A step towards (positive) or away from (negative) the foe, in metres. */
  lunge: number;
  /** A flinch after taking a hit. */
  recoil: number;
}

function lambert(colour: Color, extra: Partial<MeshLambertMaterial> = {}): MeshLambertMaterial {
  return Object.assign(new MeshLambertMaterial({ color: colour }), extra);
}

function part(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

/** A cloak's outline: a lathe that hangs from the neck and flares to a ragged hem. */
function cloakGeometry(seed: string, openFront: number): BufferGeometry {
  const profile = [
    new Vector2(0.12, 1.5),
    new Vector2(0.2, 1.44),
    new Vector2(0.26, 1.34),
    new Vector2(0.27, 1.15),
    new Vector2(0.3, 0.9),
    new Vector2(0.35, 0.6),
    new Vector2(0.4, 0.34),
    new Vector2(0.42, 0.26),
  ];
  // The opening faces forward (+z); the lathe starts at +z, so leave a gap there.
  const geometry = new LatheGeometry(profile, 28, openFront / 2, Math.PI * 2 - openFront);
  const positions = geometry.attributes.position as BufferAttribute;
  const sway = new Float32Array(positions.count);
  const ragged = new FieldNoise(seed);
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const hang = Math.min(1, Math.max(0, (1.45 - y) / 1.15));
    sway[i] = hang;
    if (y < 0.3) {
      const angle = Math.atan2(positions.getX(i), positions.getZ(i));
      positions.setY(i, y + (ragged.at(angle * 3 + 10, 0) - 0.5) * 0.09);
    }
    // Soft folds hanging down the back.
    const angle = Math.atan2(positions.getX(i), positions.getZ(i));
    const fold = 1 + Math.sin(angle * 9) * 0.035 * hang;
    positions.setX(i, positions.getX(i) * fold);
    positions.setZ(i, positions.getZ(i) * fold);
  }
  geometry.setAttribute('sway', new BufferAttribute(sway, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/** The hood: a shell round the head, open at the face, its peak falling back or pointing up. */
function hoodGeometry(pointed: boolean): BufferGeometry {
  const geometry = new SphereGeometry(
    0.165,
    22,
    16,
    Math.PI * 0.8,
    Math.PI * 1.4,
    0,
    Math.PI * 0.8,
  );
  const positions = geometry.attributes.position as BufferAttribute;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    // Draw the crown up and back into a peak.
    const crown = Math.max(0, y / 0.15);
    const back = Math.max(0, -z / 0.15);
    const peak = pointed ? crown * back * 0.16 : crown * back * 0.06;
    positions.setXYZ(i, x * (1 - peak), y + peak * 0.9, z - peak * 0.9);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A jointed limb: an upper and lower part on two pivots. */
interface Limb {
  upper: Group;
  lower: Group;
}

export class Figure {
  readonly root = new Group();
  readonly pose: Pose = { swing: 0, guard: 0, lunge: 0, recoil: 0 };
  /** Where the figure stands; the root follows it, offset by the pose's lunge. */
  readonly position = new Vector3();
  facing = 0;
  speed = 0;
  /** True while the sword is out, in the right hand. */
  armed = false;
  private readonly body = new Group();
  private readonly torso = new Group();
  private readonly head = new Group();
  private readonly legs: [Limb, Limb];
  private readonly arms: [Limb, Limb];
  private readonly sheathedSword = new Group();
  private readonly drawnSword = new Group();
  private readonly lantern = new Group();
  private readonly lanternLight = new PointLight(0xffb469, 0, 11, 1.6);
  private readonly ward: Mesh;
  private readonly cloakDrag = new Vector3();
  private readonly materials: { cloak: MeshLambertMaterial; mantle: MeshLambertMaterial };
  private walkPhase = 0;
  private lookYaw = 0;
  private lookTarget: Vector3 | null = null;

  constructor(private readonly look: FigureLook) {
    const leather = lambert(look.leather);
    const darkLeather = lambert(look.leather.clone().multiplyScalar(0.6));
    const tunic = lambert(look.tunic);
    // A faint glow in the skin keeps the face readable inside the hood's shadow.
    const skin = lambert(look.skin, { emissive: look.skin.clone().multiplyScalar(0.1) });
    const metal = new MeshPhongMaterial({ color: look.metal, shininess: 60, specular: 0x666666 });
    const cloak = applySway(
      lambert(look.cloak, { side: DoubleSide }),
      'cloth',
      this.cloakDrag,
    ) as MeshLambertMaterial;
    const mantle = lambert(look.cloak.clone().multiplyScalar(0.92), { side: DoubleSide });
    this.materials = { cloak, mantle };

    this.root.add(this.body);
    this.legs = [
      this.buildLeg(-1, tunic, leather, darkLeather),
      this.buildLeg(1, tunic, leather, darkLeather),
    ];

    this.torso.position.y = 0.95;
    this.body.add(this.torso);
    const chest = new LatheGeometry(
      [
        new Vector2(0.15, -0.02),
        new Vector2(0.17, 0.12),
        new Vector2(0.19, 0.36),
        new Vector2(0.16, 0.5),
        new Vector2(0.08, 0.57),
      ],
      16,
    );
    this.torso.add(part(chest, tunic));
    this.addBelt(leather, darkLeather, metal);

    const cloakMesh = part(cloakGeometry(look.seed, look.staff ? 0.9 : 1.15), cloak, 0, -0.95, 0);
    this.torso.add(cloakMesh);
    const mantleShape = new LatheGeometry(
      [
        new Vector2(0.11, 0.6),
        new Vector2(0.22, 0.53),
        new Vector2(0.3, 0.42),
        new Vector2(0.32, 0.33),
      ],
      22,
      0.35,
      Math.PI * 2 - 0.7,
    );
    this.torso.add(part(mantleShape, mantle));

    this.arms = [this.buildArm(-1, tunic, leather), this.buildArm(1, tunic, leather)];
    this.buildHead(skin, mantle, look);
    this.buildSwords(metal, leather, darkLeather);
    this.buildLantern(metal);
    if (look.staff) this.buildStaff(darkLeather, metal);

    this.ward = new Mesh(
      new RingGeometry(0.28, 0.62, 6, 2),
      asGlow(new MeshBasicMaterial({ color: 0x9fe8ff, opacity: 0, side: DoubleSide })),
    );
    this.ward.position.set(-0.1, 1.15, 0.55);
    this.ward.visible = false;
    this.body.add(this.ward);
    onDetailLayer(this.root);
  }

  private buildLeg(side: number, tunic: Material, leather: Material, darkLeather: Material): Limb {
    const upper = new Group();
    upper.position.set(side * 0.1, 0.92, 0);
    this.body.add(upper);
    upper.add(part(new CapsuleGeometry(0.075, 0.3, 4, 10), tunic, 0, -0.2, 0));
    const lower = new Group();
    lower.position.y = -0.42;
    upper.add(lower);
    // Tall boots with a turned-down cuff.
    lower.add(part(new CapsuleGeometry(0.068, 0.26, 4, 10), leather, 0, -0.2, 0));
    lower.add(part(new CylinderGeometry(0.085, 0.078, 0.07, 12), darkLeather, 0, -0.06, 0));
    const foot = part(new CapsuleGeometry(0.05, 0.1, 4, 8), leather, 0, -0.43, 0.05);
    foot.rotation.x = Math.PI / 2;
    lower.add(foot);
    lower.add(part(new BoxGeometry(0.095, 0.02, 0.2), darkLeather, 0, -0.475, 0.05));
    return { upper, lower };
  }

  private buildArm(side: number, tunic: Material, leather: Material): Limb {
    const upper = new Group();
    upper.position.set(side * 0.23, 0.48, 0);
    this.torso.add(upper);
    upper.add(part(new CapsuleGeometry(0.06, 0.22, 4, 10), tunic, 0, -0.15, 0));
    const lower = new Group();
    lower.position.y = -0.3;
    upper.add(lower);
    lower.add(part(new CapsuleGeometry(0.052, 0.18, 4, 10), tunic, 0, -0.12, 0));
    lower.add(part(new CylinderGeometry(0.062, 0.056, 0.09, 10), leather, 0, -0.2, 0));
    lower.add(part(new SphereGeometry(0.055, 10, 8), leather, 0, -0.29, 0.01));
    return { upper, lower };
  }

  private addBelt(leather: Material, darkLeather: Material, metal: Material): void {
    this.torso.add(
      part(new TorusGeometry(0.175, 0.024, 6, 24).rotateX(Math.PI / 2), darkLeather, 0, 0.05, 0),
    );
    this.torso.add(part(new BoxGeometry(0.06, 0.05, 0.02), metal, 0, 0.05, 0.18));
    // Two pouches on the right hip, each with a flap and a toggle.
    for (const [x, z, size] of [
      [0.15, 0.08, 1],
      [0.18, -0.04, 0.8],
    ] as const) {
      const pouch = new Group();
      pouch.position.set(x, -0.02, z);
      pouch.rotation.y = Math.atan2(x, z);
      pouch.add(part(new BoxGeometry(0.09 * size, 0.1 * size, 0.05), leather));
      pouch.add(
        part(new BoxGeometry(0.095 * size, 0.04 * size, 0.055), darkLeather, 0, 0.04 * size, 0.003),
      );
      pouch.add(part(new SphereGeometry(0.01, 6, 4), metal, 0, 0.02 * size, 0.03));
      this.torso.add(pouch);
    }
  }

  private buildHead(skin: Material, hoodMaterial: Material, look: FigureLook): void {
    this.head.position.y = 0.6;
    this.torso.add(this.head);
    this.head.add(part(new CylinderGeometry(0.045, 0.055, 0.08, 10), skin, 0, 0.02, 0));
    const face = part(new SphereGeometry(0.1, 18, 14), skin, 0, 0.12, 0.01);
    face.scale.set(0.92, 1.06, 0.95);
    this.head.add(face);
    const dark = lambert(new Color(0x1d1410));
    for (const side of [-1, 1]) {
      this.head.add(part(new SphereGeometry(0.013, 8, 6), dark, side * 0.034, 0.135, 0.092));
      const brow = part(
        new BoxGeometry(0.036, 0.009, 0.01),
        lambert(look.hair),
        side * 0.036,
        0.162,
        0.093,
      );
      brow.rotation.z = side * -0.15;
      this.head.add(brow);
    }
    const nose = part(new ConeGeometry(0.014, 0.04, 6), skin, 0, 0.115, 0.1);
    nose.rotation.x = Math.PI / 2;
    this.head.add(nose);
    this.head.add(
      part(
        new BoxGeometry(0.035, 0.007, 0.01),
        lambert(look.skin.clone().multiplyScalar(0.6)),
        0,
        0.078,
        0.092,
      ),
    );
    const fringe = part(
      new SphereGeometry(0.104, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.38),
      lambert(look.hair),
      0,
      0.13,
      0.0,
    );
    fringe.rotation.x = 0.35;
    this.head.add(fringe);
    const hood = part(hoodGeometry(look.pointedHood), hoodMaterial, 0, 0.13, -0.01);
    this.head.add(hood);
  }

  private buildSwords(metal: Material, leather: Material, darkLeather: Material): void {
    // Sheathed: a scabbard hanging from the left hip, hilt forward.
    const scabbard = part(new CylinderGeometry(0.03, 0.022, 0.78, 8), darkLeather, 0, -0.39, 0);
    const chape = part(new CylinderGeometry(0.024, 0.012, 0.06, 8), metal, 0, -0.8, 0);
    this.sheathedSword.add(scabbard, chape, this.hilt(metal, leather));
    this.sheathedSword.position.set(-0.2, 0.02, 0.05);
    this.sheathedSword.rotation.set(-0.55, 0, 0.2);
    this.torso.add(this.sheathedSword);

    const blade = part(new BoxGeometry(0.045, 0.78, 0.012), metal, 0, -0.42, 0);
    const fuller = part(
      new BoxGeometry(0.012, 0.6, 0.014),
      lambert(new Color(0x7d8794)),
      0,
      -0.36,
      0,
    );
    const tip = part(new ConeGeometry(0.032, 0.09, 4), metal, 0, -0.85, 0);
    tip.rotation.z = Math.PI;
    tip.rotation.y = Math.PI / 4;
    tip.scale.z = 0.3;
    this.drawnSword.add(blade, fuller, tip, this.hilt(metal, leather));
    // Gripped mid-hilt, the blade at a right angle to the forearm, as a real grip holds it.
    this.drawnSword.rotation.set(-Math.PI / 2, 0, 0);
    this.drawnSword.position.set(0, -0.29, 0.09);
    this.drawnSword.visible = false;
    this.arms[1].lower.add(this.drawnSword);
  }

  private hilt(metal: Material, leather: Material): Group {
    const hilt = new Group();
    hilt.add(part(new BoxGeometry(0.17, 0.025, 0.035), metal, 0, 0.01, 0));
    hilt.add(part(new CylinderGeometry(0.018, 0.018, 0.13, 8), leather, 0, 0.09, 0));
    hilt.add(part(new SphereGeometry(0.03, 10, 8), metal, 0, 0.17, 0));
    return hilt;
  }

  private buildLantern(metal: Material): void {
    const glass = new MeshBasicMaterial({ color: 0xffd28a });
    this.lantern.add(part(new CylinderGeometry(0.045, 0.05, 0.12, 8), glass, 0, -0.1, 0));
    for (let k = 0; k < 4; k++) {
      const angle = (k / 4) * Math.PI * 2 + Math.PI / 4;
      this.lantern.add(
        part(
          new BoxGeometry(0.008, 0.14, 0.008),
          metal,
          Math.cos(angle) * 0.055,
          -0.1,
          Math.sin(angle) * 0.055,
        ),
      );
    }
    this.lantern.add(part(new ConeGeometry(0.075, 0.06, 8), metal, 0, -0.01, 0));
    this.lantern.add(part(new CylinderGeometry(0.06, 0.06, 0.015, 8), metal, 0, -0.17, 0));
    this.lantern.add(part(new TorusGeometry(0.03, 0.005, 4, 12), metal, 0, 0.03, 0));
    this.lanternLight.position.y = -0.1;
    this.lanternLight.layers.enableAll();
    this.lantern.add(this.lanternLight);
    this.lantern.position.set(0, -0.3, 0.06);
    this.lantern.visible = false;
    this.arms[0].lower.add(this.lantern);
  }

  private buildStaff(wood: Material, metal: Material): void {
    const staff = new Group();
    staff.add(part(new CylinderGeometry(0.02, 0.026, 1.75, 8), wood, 0, -0.35, 0));
    staff.add(part(new TorusGeometry(0.035, 0.008, 4, 10), metal, 0, 0.45, 0));
    staff.position.set(0, -0.28, 0.03);
    this.arms[1].lower.add(staff);
  }

  setLantern(lit: boolean): void {
    this.lantern.visible = lit;
    this.lanternLight.intensity = lit ? 7 : 0;
  }

  setCloak(colour: Color): void {
    this.materials.cloak.color.copy(colour);
    this.materials.mantle.color.copy(colour).multiplyScalar(0.92);
  }

  draw(armed: boolean): void {
    this.armed = armed;
    this.drawnSword.visible = armed;
    this.sheathedSword.children[2]!.visible = !armed;
  }

  /** Turns the head towards a point (clamped to what a neck can do), or back to straight ahead. */
  lookAt(point: Vector3 | null): void {
    this.lookTarget = point;
  }

  /** The point the ward shield glows at, for the fight's effects. */
  wardStrength(amount: number): void {
    (this.ward.material as MeshBasicMaterial).opacity = amount * 0.75;
    this.ward.visible = amount > 0.01;
  }

  /** The figure's chest in world space: where blows land and leaves burst from. */
  chest(out: Vector3): Vector3 {
    return this.torso.getWorldPosition(out).setY(this.position.y + 1.2);
  }

  update(now: number, delta: number, velocity: Vector3): void {
    const moving = Math.min(1, this.speed / 1.3);
    this.walkPhase += delta * this.speed * 4.4;
    const phase = this.walkPhase;

    const forward = new Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
    this.root.position.copy(this.position).addScaledVector(forward, this.pose.lunge);
    this.root.rotation.y = this.facing;

    const breathe = Math.sin(now * 1.7) * 0.012;
    this.body.position.y =
      Math.abs(Math.sin(phase)) * 0.045 * moving + breathe * 0.3 - this.pose.recoil * 0.05;
    this.torso.rotation.y = Math.sin(phase) * 0.12 * moving;
    this.torso.rotation.x = moving * 0.08 + this.pose.lunge * 0.12 - this.pose.recoil * 0.2;
    this.torso.scale.set(1 + breathe, 1, 1 + breathe);

    for (const [index, leg] of this.legs.entries()) {
      const stride = Math.sin(phase + index * Math.PI);
      leg.upper.rotation.x = stride * 0.55 * moving;
      leg.lower.rotation.x = Math.max(0, -Math.sin(phase + index * Math.PI - 0.9)) * 0.85 * moving;
    }

    const [left, right] = this.arms;
    const armSwing = Math.sin(phase) * 0.45 * moving;
    left.upper.rotation.set(-armSwing - this.pose.guard * 1.4, 0, 0.12 + this.pose.guard * 0.3);
    left.lower.rotation.x = -0.25 - moving * 0.2 - this.pose.guard * 0.9;
    if (this.lantern.visible) {
      // Holding the lantern out a little, steady despite the stride.
      left.upper.rotation.x = -0.35 - armSwing * 0.3;
      left.lower.rotation.x = -0.75;
    }
    // A lantern hangs plumb whatever the arm does.
    this.lantern.rotation.x = -(
      left.upper.rotation.x +
      left.lower.rotation.x +
      this.torso.rotation.x
    );
    if (this.armed) {
      // Sword raised high at swing 0, brought down and through at swing 1.
      const raise = -2.5 + this.pose.swing * 3.1;
      right.upper.rotation.set(raise, 0, -0.18);
      right.lower.rotation.x = -0.5 + this.pose.swing * 0.35;
    } else {
      right.upper.rotation.set(armSwing, 0, -0.12);
      right.lower.rotation.x = -0.25 - moving * 0.2;
    }

    this.updateHead(delta);

    // The cloak trails behind the stride and lifts in a gust.
    this.cloakDrag.copy(velocity).multiplyScalar(-0.16);
    this.cloakDrag.y = this.speed * 0.03;
    this.lanternLight.intensity = this.lantern.visible
      ? 6.5 + Math.sin(now * 13) * 0.4 + Math.sin(now * 7.3) * 0.5
      : 0;
  }

  private updateHead(delta: number): void {
    let wanted = 0;
    if (this.lookTarget) {
      const dx = this.lookTarget.x - this.position.x;
      const dz = this.lookTarget.z - this.position.z;
      let relative = Math.atan2(dx, dz) - this.facing;
      relative = Math.atan2(Math.sin(relative), Math.cos(relative));
      wanted = Math.max(-1.1, Math.min(1.1, relative));
    }
    this.lookYaw += (wanted - this.lookYaw) * (1 - Math.exp(-4 * delta));
    this.head.rotation.y = this.lookYaw - this.torso.rotation.y;
  }
}
