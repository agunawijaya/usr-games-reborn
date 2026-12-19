import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  Vector2,
  Vector3,
} from 'three';
import { createRng } from '@usr-games/kit';
import { LightShafts } from './atmosphere';
import { ShapeBuilder } from './builder';
import { GlowMotes } from './particles';
import { stoneMesh, stonePainter, type StonePaint } from './props';

/**
 * The Grail where it rests: a plain gold cup on a worn drum of stone inside a broken ring of
 * kerb stones, a little light pooled in the bowl and motes rising from it. Nothing grand; the
 * Farglass is how a hero finds it, and the cup only shows its strength when it is touched.
 */
const PLINTH_TOP = 1.02;
const CUP_SCALE = 1.25;

const STONE: StonePaint = {
  stone: new Color(0x9c968a),
  stoneDark: new Color(0x5e5a52),
  lichen: new Color(0xc9c29a),
  moss: new Color(0x5d6b34),
};

/** The cup's silhouette, foot to lip and back down the inside of the bowl, for a lathe. */
function cupProfile(): Vector2[] {
  const outside: [number, number][] = [
    [0.0, 0.0],
    [0.105, 0.0],
    [0.112, 0.008],
    [0.104, 0.018],
    [0.07, 0.03],
    [0.03, 0.05],
    [0.018, 0.075],
    // The knop: a ring to hold the stem by, beaded below and above.
    [0.026, 0.092],
    [0.038, 0.105],
    [0.026, 0.118],
    [0.017, 0.13],
    [0.017, 0.15],
    [0.024, 0.162],
    [0.05, 0.172],
    [0.072, 0.19],
    [0.084, 0.215],
    [0.088, 0.245],
    [0.087, 0.27],
    // A lip turned a little out, then down inside the bowl.
    [0.092, 0.285],
    [0.088, 0.289],
    [0.079, 0.272],
    [0.078, 0.245],
    [0.07, 0.21],
    [0.045, 0.188],
    [0.0, 0.182],
  ];
  return outside.map(([r, y]) => new Vector2(r * CUP_SCALE, y * CUP_SCALE));
}

export class Grail {
  readonly group = new Group();
  /** Where the bowl's light sits, for the camera and the moment's flare. */
  readonly cupAt: Vector3;
  private readonly gold: MeshStandardMaterial;
  private readonly pool: MeshBasicMaterial;
  private readonly light: PointLight;
  private readonly shafts: LightShafts;
  private readonly motes: GlowMotes;
  private night = false;
  private flareAmount = 0;

  constructor(at: Vector3, groundAt: (x: number, z: number) => number, seed: string) {
    const rng = createRng(`grail:${seed}`);
    const base = at.y;
    this.group.add(stoneMesh(this.plinth(at, groundAt, rng)));

    this.gold = new MeshStandardMaterial({
      color: 0xd9b45a,
      metalness: 0.55,
      roughness: 0.32,
      emissive: 0x7a5414,
      emissiveIntensity: 0.35,
      side: DoubleSide,
    });
    const cup = new Mesh(new LatheGeometry(cupProfile(), 40), this.gold);
    cup.position.set(at.x, base + PLINTH_TOP, at.z);
    cup.castShadow = true;
    this.group.add(cup);
    // Six small stones set round the knop, alternating red and blue.
    for (let k = 0; k < 6; k++) {
      const angle = (k / 6) * Math.PI * 2;
      const gem = new Mesh(
        new IcosahedronGeometry(0.011 * CUP_SCALE, 0),
        new MeshStandardMaterial({
          color: k % 2 ? 0x2f5fb8 : 0xb8283a,
          roughness: 0.15,
          emissive: k % 2 ? 0x10224a : 0x4a0c14,
        }),
      );
      gem.position.set(
        at.x + Math.cos(angle) * 0.038 * CUP_SCALE,
        base + PLINTH_TOP + 0.105 * CUP_SCALE,
        at.z + Math.sin(angle) * 0.038 * CUP_SCALE,
      );
      this.group.add(gem);
    }
    // The light pooled in the bowl: a disc just under the lip.
    this.pool = new MeshBasicMaterial({
      color: 0xffe6a8,
      transparent: true,
      opacity: 0.85,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const pool = new Mesh(new CircleGeometry(0.074 * CUP_SCALE, 28).rotateX(-Math.PI / 2), this.pool);
    this.cupAt = new Vector3(at.x, base + PLINTH_TOP + 0.255 * CUP_SCALE, at.z);
    pool.position.copy(this.cupAt);
    this.group.add(pool);

    this.light = new PointLight(0xffd68a, 0, 9, 1.6);
    this.light.position.copy(this.cupAt).add(new Vector3(0, 0.25, 0));
    this.light.layers.enableAll();
    this.group.add(this.light);
    this.shafts = new LightShafts(
      [new Vector3(at.x, base, at.z)],
      new Vector3(0.12, 1, 0.08),
      new Color(0xffe4b0),
      0.3,
      rng,
    );
    this.group.add(this.shafts.group);
    const spots = Array.from({ length: 46 }, () => this.cupAt.clone());
    this.motes = new GlowMotes(spots, new Vector3(0.9, 2.6, 0.9), new Color(0xffe2a0), 7, 0.22, `grail-motes:${seed}`);
    this.group.add(this.motes.points);
    this.paint();
  }

  /** A worn drum of three courses, a broken kerb round it, two stones fallen in the grass. */
  private plinth(at: Vector3, groundAt: (x: number, z: number) => number, rng: ReturnType<typeof createRng>): ShapeBuilder {
    const builder = new ShapeBuilder();
    const paint = stonePainter(STONE, 0.7);
    const courses = [
      { y: 0.18, r: 0.62, h: 0.24 },
      { y: 0.5, r: 0.48, h: 0.22 },
      { y: 0.82, r: 0.4, h: 0.2 },
    ];
    for (const [k, course] of courses.entries()) {
      builder.stone(
        new Vector3(at.x, at.y + course.y, at.z),
        new Vector3(course.r, course.h, course.r),
        `grail-course-${k}`,
        paint,
        // A drum of cut stone with worn, rounded edges: the sides pushed out to the course's
        // radius and the top and bottom flattened, the noise left in as chips and weathering.
        (outward, point) => {
          const across = Math.hypot(outward.x, outward.z);
          const bump = point.length() / Math.max(0.001, Math.hypot(outward.x * course.r, outward.y * course.h, outward.z * course.r));
          const side = course.r * Math.min(1, across / 0.42) * (0.94 + 0.06 * bump);
          if (across > 0.001) {
            point.x = (outward.x / across) * side;
            point.z = (outward.z / across) * side;
          }
          point.y = course.h * Math.max(-1, Math.min(1, outward.y / 0.62)) * 0.82;
        },
        2,
      );
    }
    const kerbs = 11;
    for (let k = 0; k < kerbs; k++) {
      // Two gaps in the ring where stones have gone.
      if (k === 3 || k === 8) continue;
      const angle = (k / kerbs) * Math.PI * 2 + rng.float(-0.08, 0.08);
      const radius = 2.3 + rng.float(-0.12, 0.12);
      const x = at.x + Math.cos(angle) * radius;
      const z = at.z + Math.sin(angle) * radius;
      const height = rng.float(0.22, 0.42);
      builder.stone(
        new Vector3(x, groundAt(x, z) + height * 0.35, z),
        new Vector3(rng.float(0.22, 0.32), height, rng.float(0.16, 0.24)),
        `grail-kerb-${k}`,
        paint,
        undefined,
        1,
      );
    }
    for (const [k, angle] of [0.9, 3.7].entries()) {
      const x = at.x + Math.cos(angle) * 3.1;
      const z = at.z + Math.sin(angle) * 3.1;
      builder.stone(
        new Vector3(x, groundAt(x, z) + 0.06, z),
        new Vector3(0.34, 0.14, 0.2),
        `grail-fallen-${k}`,
        paint,
        undefined,
        1,
      );
    }
    return builder;
  }

  setNight(night: boolean): void {
    this.night = night;
    this.paint();
  }

  /** The cup answering a touch: 0 resting, 1 at its brightest. */
  flare(amount: number): void {
    this.flareAmount = amount;
    this.paint();
  }

  private paint(): void {
    const rest = this.night ? 1 : 0.55;
    const flare = this.flareAmount;
    this.light.intensity = (this.night ? 3.2 : 1.6) + flare * 40;
    this.light.distance = 9 + flare * 20;
    this.gold.emissiveIntensity = rest * 0.5 + flare * 1.6;
    this.pool.opacity = 0.55 * rest + flare * 0.45;
    this.shafts.repaint(new Color(this.night ? 0xffe0a0 : 0xffecc4), (this.night ? 0.28 : 0.16) + flare * 0.6);
    this.motes.strength = (this.night ? 1 : 0.55) + flare * 2;
  }
}
