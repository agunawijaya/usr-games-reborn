import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import type { FogExp2 } from 'three';
import { createRng } from '@usr-games/kit';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { blob, line, sweep } from '../actors/rig/sculpt';
import type { GroundPoint, PointOfInterest, WalkableArea } from '../input/ground-cursor';
import {
  hex,
  Ring,
  type Appearance,
  type Danger,
  type LightPlan,
  type Opening,
  type RingContext,
} from '../rings/ring';
import { onDetailLayer } from '../stage/layers';
import { FieldNoise, GLSL_NOISE } from '../world/noise';
import { Terrain, type LandShape } from '../world/terrain';
import { wind } from '../world/wind';

/** The rings of the world as drawn on the map: outer radius and the palette of each. */
export interface MapRing {
  id: string;
  name: string;
  outer: number;
  ground: Color;
  groundNight: Color;
}

/**
 * Marks laid over the painted map as a map-maker inks them: drawn after the land and never
 * hidden by a tree crown, so a route through the Ember Wood still reads.
 */
function inkedOver<T extends Mesh>(mesh: T): T {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const material of materials) material.depthTest = false;
  mesh.renderOrder = 10;
  onDetailLayer(mesh);
  return mesh;
}

export const MAP_RINGS: MapRing[] = [
  {
    id: 'heartland',
    name: 'The Heartland',
    outer: 15,
    ground: hex(0x7ea449),
    groundNight: hex(0x2d4a33),
  },
  {
    id: 'ember-wood',
    name: 'The Ember Wood',
    outer: 27,
    ground: hex(0xa7582a),
    groundNight: hex(0x4a2a24),
  },
  {
    id: 'stonefold',
    name: 'The Stonefold',
    outer: 39,
    ground: hex(0x7d8c68),
    groundNight: hex(0x2e3a3a),
  },
  {
    id: 'saltreach',
    name: 'The Saltreach',
    outer: 51,
    ground: hex(0x86906a),
    groundNight: hex(0x2b3a40),
  },
  {
    id: 'frostwall',
    name: 'The Frostwall',
    outer: 63,
    ground: hex(0xc8d2dc),
    groundNight: hex(0x5a6a88),
  },
  {
    id: 'cinder-barrens',
    name: 'The Cinder Barrens',
    outer: 75,
    ground: hex(0x4a3c38),
    groundNight: hex(0x1e1618),
  },
  {
    id: 'last-mile',
    name: 'The Last Mile',
    outer: 85,
    ground: hex(0x9a9484),
    groundNight: hex(0x3a3a40),
  },
  {
    id: 'beyond',
    name: 'Beyond the Mist',
    outer: 104,
    ground: hex(0xd8c8e8),
    groundNight: hex(0x40355a),
  },
];

const noise = new FieldNoise('painted-map');

function ringAt(r: number): number {
  return Math.max(
    0,
    MAP_RINGS.findIndex((ring) => r < ring.outer),
  );
}

/** The relief of the world: each ring its own lie of the land, the throne hill at the centre. */
/** How far the dawn's sheet lies above the land, enough to clear the brush without floating. */
const DAWN_LIFT = 0.25;

function mapHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const n = noise.fbm(x * 0.05 + 3, z * 0.05, 4);
  const fine = noise.fbm(x * 0.16, z * 0.16 + 7, 3);
  const ring = ringAt(r);
  const throneHill = 3.2 * Math.exp(-(r * r) / 18);
  const shapes = [
    0.6 * n + throneHill,
    1.2 + 1.6 * n,
    2 + 6 * Math.pow(n, 1.6) + fine,
    -0.4 + 0.9 * n,
    3 + 15 * Math.pow(Math.max(0, n - 0.25), 1.4) + 2 * fine,
    0.8 + 3.5 * Math.pow(fine, 2),
    0.6 + 0.4 * n,
    0.5 + 1.5 * n,
  ];
  const own = shapes[ring]!;
  const outer = MAP_RINGS[ring]!.outer;
  const next = shapes[Math.min(shapes.length - 1, ring + 1)]!;
  // Blend across each boundary so rings meet as land, not as steps.
  const blend = Math.max(0, 1 - (outer - r) / 2.5) * 0.5;
  // Past the rim the land eases down a little into the haze; a deep drop stretched the faces of
  // the map's edge into streaks.
  const edge = r > 100 ? Math.min(5, Math.pow(r - 100, 2) * 0.04) : 0;
  return own * (1 - blend) + next * blend - edge;
}

function paintLand(appearance: Appearance): LandShape {
  return {
    height: mapHeight,
    paint(x, z, height, out) {
      const r = Math.hypot(x, z);
      const ring = ringAt(r);
      const day = appearance === 'light';
      if (r > 102) {
        // Past the edge of the world the land falls away into the map's own haze.
        out.copy(day ? hex(0xe9dfca) : hex(0x101830));
        return;
      }
      const own = day ? MAP_RINGS[ring]!.ground : MAP_RINGS[ring]!.groundNight;
      out.copy(own).multiplyScalar(0.85 + noise.fbm(x * 0.12, z * 0.12, 3) * 0.3);
      if (ring === 4 && height > 6)
        out.lerp(day ? hex(0xf4f7fa) : hex(0x9aaad0), Math.min(1, (height - 6) / 4));
      if (ring === 2 && height > 5) out.lerp(day ? hex(0x9a9a8a) : hex(0x4a5050), 0.5);
      if (ring === 3 && height < 0.1) out.copy(day ? hex(0x4d8a8a) : hex(0x1f3a4a));
      // The Heartland's road from the throne outwards, a pale line through each ring.
      const road = Math.abs(x + Math.sin(z * 0.08) * 2) < 0.7 && z > 0 && r < 60;
      if (road) out.lerp(day ? hex(0xd9c79a) : hex(0x6a6248), 0.6);
    },
  };
}

/** A small tree for the map: trunk and two or three stacked clumps, coloured per instance. */
function mapTreeGeometry(builder: MeshBuilder): void {
  builder.add(new CylinderGeometry(0.12, 0.16, 1.2, 5).translate(0, 0.6, 0), hex(0x4a3324));
  builder.add(blob(new Vector3(0, 1.6, 0), new Vector3(0.8, 0.75, 0.8), [7, 5]), (info, out) =>
    out.setScalar(0.75 + Math.max(0, info.normal.y) * 0.35),
  );
  builder.add(
    blob(new Vector3(0.25, 2.2, 0.1), new Vector3(0.55, 0.5, 0.55), [7, 5]),
    (info, out) => out.setScalar(0.85 + Math.max(0, info.normal.y) * 0.3),
  );
}

function pine(builder: MeshBuilder): void {
  builder.add(new CylinderGeometry(0.1, 0.13, 0.8, 5).translate(0, 0.4, 0), hex(0x3a2a20));
  for (let k = 0; k < 3; k++) {
    builder.add(
      new CylinderGeometry(0.05, 0.75 - k * 0.18, 0.9, 7).translate(0, 0.9 + k * 0.55, 0),
      (info, out) => out.setScalar(0.7 + Math.max(0, info.normal.y) * 0.5),
    );
  }
}

/**
 * The world map as a painted miniature of the world itself, seen from high above at a slant and
 * painted with the same brush as every scene. Unexplored rings lie under painted cloud.
 */
export class PaintedMap extends Ring {
  readonly id = 'map' as const;
  readonly title = 'The map';
  readonly area: WalkableArea = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
  readonly points: PointOfInterest[] = [];
  readonly opening: Opening = {
    at: { x: 0, z: 0 },
    facing: 0,
    framing: { yaw: 0, pitch: 0.7, distance: 150, lookHeight: 0 },
  };
  readonly terrain: Terrain;
  override readonly windStrength = 0.3;
  private readonly forests: InstancedMesh[] = [];
  private readonly cloud: Mesh<RingGeometry, ShaderMaterial>;
  private readonly mistWall: Mesh<CylinderGeometry, ShaderMaterial>;
  private readonly vents: InstancedMesh<RingGeometry, MeshBasicMaterial>;
  readonly pins = new Group();

  constructor(context: RingContext, explored: number) {
    super(context);
    this.terrain = new Terrain(paintLand(context.appearance), 220, 260);
    this.scene.add(this.terrain.mesh);
    this.installSky();
    this.plantForests();
    this.vents = this.placeVents();
    this.scene.add(this.vents);
    this.mistWall = this.buildMistWall();
    this.scene.add(this.mistWall);
    this.cloud = this.buildCloud(MAP_RINGS[explored - 1]!.outer + 1);
    this.scene.add(this.cloud);
    this.scene.add(this.buildThroneHill());
    this.scene.add(this.pins);
    this.setAppearance(context.appearance);
  }

  private plantForests(): void {
    const rng = createRng('map-forests');
    const kinds: {
      ring: number;
      count: number;
      colours: Color[];
      shape: (b: MeshBuilder) => void;
      size: [number, number];
    }[] = [
      {
        ring: 0,
        count: 90,
        colours: [hex(0x4f7d2a), hex(0x6a922f)],
        shape: mapTreeGeometry,
        size: [0.9, 1.3],
      },
      {
        ring: 1,
        count: 900,
        colours: [hex(0xd8892a), hex(0xb64f24), hex(0xe6b43c), hex(0x9b3a20)],
        shape: mapTreeGeometry,
        size: [1.0, 1.5],
      },
      { ring: 2, count: 60, colours: [hex(0x5d6e46)], shape: pine, size: [0.9, 1.3] },
      {
        ring: 4,
        count: 500,
        colours: [hex(0x3d5a4a), hex(0x4f6a58)],
        shape: pine,
        size: [1.0, 1.6],
      },
      {
        ring: 7,
        count: 160,
        colours: [hex(0xc8a8e0), hex(0xf0d8a8)],
        shape: mapTreeGeometry,
        size: [1.0, 1.4],
      },
    ];
    const dummy = new Object3D();
    for (const kind of kinds) {
      const builder = new MeshBuilder();
      kind.shape(builder);
      const mesh = new InstancedMesh(
        builder.build(),
        new MeshLambertMaterial({ vertexColors: true }),
        kind.count,
      );
      const inner = kind.ring === 0 ? 5 : MAP_RINGS[kind.ring - 1]!.outer + 0.8;
      const outer = MAP_RINGS[kind.ring]!.outer - 0.8;
      let placed = 0;
      for (let attempt = 0; attempt < kind.count * 4 && placed < kind.count; attempt++) {
        const a = rng.float(0, Math.PI * 2);
        const r = Math.sqrt(rng.float(inner * inner, outer * outer));
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (kind.ring === 4 && mapHeight(x, z) > 7) continue;
        if (kind.ring !== 1 && noise.at(x * 0.15 + kind.ring, z * 0.15) < 0.45) continue;
        dummy.position.set(x, mapHeight(x, z) - 0.1, z);
        dummy.rotation.y = rng.float(0, Math.PI * 2);
        dummy.scale.setScalar(rng.float(kind.size[0], kind.size[1]));
        dummy.updateMatrix();
        mesh.setMatrixAt(placed, dummy.matrix);
        mesh.setColorAt(
          placed,
          rng.pick(kind.colours).clone().multiplyScalar(rng.float(0.85, 1.1)),
        );
        placed++;
      }
      mesh.count = placed;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.forests.push(mesh);
      this.scene.add(mesh);
    }
  }

  /** Glowing vents among the cinders, the only light in the Barrens by night. */
  private placeVents(): InstancedMesh<RingGeometry, MeshBasicMaterial> {
    const rng = createRng('map-vents');
    const geometry = new RingGeometry(0, 0.7, 10).rotateX(-Math.PI / 2);
    const mesh = new InstancedMesh(
      geometry,
      new MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.9 }),
      70,
    );
    const matrix = new Matrix4();
    for (let k = 0; k < 70; k++) {
      const a = rng.float(0, Math.PI * 2);
      const r = rng.float(MAP_RINGS[4]!.outer + 1, MAP_RINGS[5]!.outer - 1);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      matrix.makeTranslation(x, mapHeight(x, z) + 0.08, z);
      mesh.setMatrixAt(
        k,
        matrix.multiply(new Matrix4().makeScale(rng.float(0.5, 1.4), 1, rng.float(0.5, 1.4))),
      );
    }
    return mesh;
  }

  /** The wall of mist at the point of no return: a ring of churning, faintly lit vapour. */
  private buildMistWall(): Mesh<CylinderGeometry, ShaderMaterial> {
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { uTime: wind.uTime, uColour: { value: hex(0xdfe8ff) }, uStrength: { value: 0.7 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColour;
        uniform float uStrength;
        varying vec2 vUv;
        ${GLSL_NOISE}
        void main() {
          // The same scale round the wall as up it (about 534 by 9 units), so the mist billows
          // instead of hanging in vertical streaks.
          float churn = phFbm(vec2(vUv.x * 187.0 + uTime * 0.05, vUv.y * 3.2 - uTime * 0.08));
          float body = smoothstep(1.0, 0.0, vUv.y) * (0.4 + 0.8 * churn);
          gl_FragColor = vec4(uColour * body * uStrength, 1.0);
        }`,
    });
    const radius = MAP_RINGS[6]!.outer + 0.6;
    const wall = new Mesh(
      new CylinderGeometry(radius, radius, 9, 160, 1, true).translate(0, 4.5, 0),
      material,
    );
    wall.renderOrder = 4;
    return wall;
  }

  /** Painted cloud over every ring not yet walked: soft heaps, lit on top. */
  private buildCloud(explored: number): Mesh<RingGeometry, ShaderMaterial> {
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: wind.uTime,
        uLight: { value: hex(0xfaf6ee) },
        uShade: { value: hex(0xc8c4bc) },
        uInner: { value: explored },
        // Where the Grail's dawn has burnt the cloud away: a centre and a radius (none at first).
        uClearAt: { value: new Vector2() },
        uClearRadius: { value: -10 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uLight;
        uniform vec3 uShade;
        uniform float uInner;
        uniform vec2 uClearAt;
        uniform float uClearRadius;
        varying vec3 vWorld;
        ${GLSL_NOISE}
        void main() {
          float r = length(vWorld.xz);
          vec2 p = vWorld.xz * 0.045 + vec2(uTime * 0.01, 0.0);
          float heap = phFbm(p) * 0.7 + phFbm(p * 2.7 + 4.0) * 0.3;
          float edge = smoothstep(uInner - 3.0, uInner + 6.0 + heap * 6.0, r);
          float alpha = smoothstep(0.25, 0.55, heap * edge + edge * 0.35) * edge;
          alpha *= smoothstep(uClearRadius - 2.0, uClearRadius + 5.0 + heap * 4.0, distance(vWorld.xz, uClearAt));
          vec3 colour = mix(uShade, uLight, smoothstep(0.35, 0.75, heap));
          gl_FragColor = vec4(colour, alpha * 0.96);
        }`,
    });
    const cloud = new Mesh(
      new RingGeometry(explored - 4, 112, 128, 8).rotateX(-Math.PI / 2),
      material,
    );
    cloud.position.y = 15;
    cloud.renderOrder = 5;
    return cloud;
  }

  /** The Throne Hill in small: the dais, a ring of stones and the throne itself. */
  private buildThroneHill(): Group {
    const group = new Group();
    const top = mapHeight(0, 0);
    const builder = new MeshBuilder();
    builder.add(new CylinderGeometry(2.2, 2.4, 0.3, 24).translate(0, top + 0.1, 0), hex(0xc8c0ac));
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      builder.add(
        new CylinderGeometry(0.18, 0.24, 0.9, 5).translate(
          Math.cos(a) * 2.7,
          top + 0.4,
          Math.sin(a) * 2.7,
        ),
        hex(0xb0a894),
      );
    }
    builder.add(
      new CylinderGeometry(0.35, 0.4, 1.2, 6).translate(0, top + 0.85, -0.3),
      hex(0xe0d6c0),
    );
    builder.add(
      blob(new Vector3(0, top + 1.55, -0.3), new Vector3(0.22, 0.22, 0.22), [8, 6]),
      hex(0xe0b24a),
    );
    const mesh = new Mesh(builder.build(), new MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = true;
    group.add(mesh);
    return group;
  }

  /** A map pin: a pole with a small flag in someone's colours, a ring of light at its foot. */
  addPin(at: GroundPoint, colour: Color, height: number, hero: boolean): Group {
    const pin = new Group();
    const builder = new MeshBuilder();
    builder.add(
      sweep(line(new Vector3(0, 0, 0), new Vector3(0, height, 0), 3), {
        sides: 6,
        radius: () => 0.12,
      }),
      hex(0x3a2a1e),
    );
    builder.add(
      sweep(
        [
          new Vector3(0, height - 0.2, 0),
          new Vector3(1.4, height - 0.45, 0.1),
          new Vector3(0, height - 1.1, 0),
        ],
        {
          sides: 3,
          radius: (t) => 0.5 * Math.sin(t * Math.PI) + 0.05,
          front: new Vector3(0, 0, 1),
        },
      ),
      colour,
    );
    builder.add(
      blob(new Vector3(0, height + 0.2, 0), new Vector3(0.3, 0.3, 0.3), [8, 6]),
      hero ? hex(0xf0c860) : hex(0xd8d0c0),
    );
    pin.add(new Mesh(builder.build(), new MeshLambertMaterial({ vertexColors: true })));
    const glow = new Mesh(
      new RingGeometry(0.6, hero ? 2.2 : 1.4, 32).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        color: hero ? 0xfff0b0 : colour,
        transparent: true,
        opacity: hero ? 0.55 : 0.35,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.y = 0.15;
    pin.add(glow);
    pin.position.set(at.x, mapHeight(at.x, at.z), at.z);
    onDetailLayer(pin);
    this.pins.add(pin);
    return pin;
  }

  /** A planned journey: a dashed line of footsteps over the land between two points. */
  addJourney(from: GroundPoint, to: GroundPoint): void {
    const builder = new MeshBuilder();
    const steps = 46;
    for (let k = 0; k < steps; k++) {
      if (k % 2 === 1) continue;
      const t0 = k / steps;
      const t1 = (k + 1) / steps;
      const bend = (t: number) => Math.sin(t * Math.PI) * 4;
      const point = (t: number) => {
        const x = from.x + (to.x - from.x) * t + bend(t);
        const z = from.z + (to.z - from.z) * t;
        return new Vector3(x, mapHeight(x, z) + 0.35, z);
      };
      builder.add(
        sweep(line(point(t0), point(t1), 1), { sides: 5, radius: () => 0.32 }),
        hex(0xfff2c8),
      );
    }
    this.pins.add(
      inkedOver(new Mesh(builder.build(), new MeshBasicMaterial({ vertexColors: true }))),
    );
  }

  /** The way the hero has come: a line of small inked dots through the places walked. */
  addTrail(points: GroundPoint[]): void {
    if (points.length < 2) return;
    const builder = new MeshBuilder();
    const ink = this.appearance === 'light' ? hex(0x6b4a2e) : hex(0xd9c9a3);
    for (let k = 0; k < points.length - 1; k++) {
      const a = points[k]!;
      const b = points[k + 1]!;
      const dots = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 1.1));
      for (let d = 0; d < dots; d++) {
        const t = d / dots;
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        builder.add(
          blob(new Vector3(x, mapHeight(x, z) + 0.25, z), new Vector3(0.22, 0.12, 0.22), [6, 4]),
          ink,
        );
      }
    }
    this.pins.add(
      inkedOver(new Mesh(builder.build(), new MeshBasicMaterial({ vertexColors: true }))),
    );
  }

  /** Where the cloud-rise will set the hero down: a ring of soft cloud puffs round a bright mark. */
  addLanding(at: GroundPoint): void {
    const builder = new MeshBuilder();
    const ground = mapHeight(at.x, at.z);
    const puffs = 7;
    for (let k = 0; k < puffs; k++) {
      const angle = (k / puffs) * Math.PI * 2;
      const size = 0.75 + (k % 3) * 0.18;
      builder.add(
        blob(
          new Vector3(
            at.x + Math.cos(angle) * 2.1,
            ground + 0.6 + (k % 2) * 0.25,
            at.z + Math.sin(angle) * 2.1,
          ),
          new Vector3(size, size * 0.7, size),
          [8, 6],
        ),
        hex(0xfbf6ea),
      );
    }
    this.pins.add(
      inkedOver(new Mesh(builder.build(), new MeshLambertMaterial({ vertexColors: true }))),
    );
    const mark = new Mesh(
      new RingGeometry(0.4, 1.3, 32).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        color: 0xfff2c8,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    mark.position.set(at.x, ground + 0.2, at.z);
    this.pins.add(inkedOver(mark));
  }

  /**
   * The Grail's dawn: a band of gold light that runs out from where the Grail was found across the
   * map's own surface, ring by ring. It is a sheet laid on the land's relief and cut at the map's
   * edge, drawn with the land so hills hide it, and the land it has crossed is lifted toward a
   * dawn light, each ring brightening in its own colour. `progress` 0 to 1 carries the front to
   * the far side of the map.
   */
  addDawn(at: GroundPoint): (progress: number) => void {
    const edge = MAP_RINGS.at(-1)!.outer;
    const sheet = new PlaneGeometry(edge * 2, edge * 2, 180, 180).rotateX(-Math.PI / 2);
    const position = sheet.attributes.position!;
    for (let k = 0; k < position.count; k++) {
      position.setY(k, mapHeight(position.getX(k), position.getZ(k)) + DAWN_LIFT);
    }
    sheet.computeVertexNormals();
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: wind.uTime,
        uCentre: { value: new Vector2(at.x, at.z) },
        uRadius: { value: 0 },
        uEdge: { value: edge },
        uFade: { value: 1 },
        uLine: { value: hex(0xf2b13a) },
        uWarm: { value: hex(0xfff0c8) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec2 uCentre;
        uniform float uRadius;
        uniform float uEdge;
        uniform float uFade;
        uniform vec3 uLine;
        uniform vec3 uWarm;
        varying vec2 vWorld;
        ${GLSL_NOISE}
        void main() {
          // Cut at the map's rim, softly, so the light never runs off the edge of the world.
          float rim = 1.0 - smoothstep(uEdge - 2.0, uEdge, length(vWorld));
          vec2 away = vWorld - uCentre;
          float angle = atan(away.y, away.x);
          // The front is brushed, not ruled: it wanders a little with the angle and the time.
          float wobble = (phFbm(vec2(angle * 3.0, uTime * 0.2)) - 0.5) * 3.0;
          float behind = uRadius - length(away) + wobble;
          // A broad, soft band of light rather than a stroke, the land behind it held in warmth.
          float front = exp(-pow((behind - 5.0) / 6.5, 2.0));
          float crossed = smoothstep(0.0, 14.0, behind) * 0.36;
          float alpha = max(front * 0.62, crossed) * rim * uFade * smoothstep(-10.0, 0.0, behind);
          vec3 colour = mix(uWarm, uLine, smoothstep(0.15, 0.7, front));
          gl_FragColor = vec4(colour, alpha);
        }`,
    });
    const dawn = new Mesh(sheet, material);
    dawn.renderOrder = 5;
    this.pins.add(dawn);
    const cloud = this.cloud.material.uniforms;
    (cloud.uClearAt!.value as Vector2).set(at.x, at.z);
    // Far enough to cross the whole map from a Grail found anywhere on it, even at its rim.
    const reach = edge * 2.1;
    return (progress) => {
      const radius = progress * reach;
      material.uniforms.uRadius!.value = radius;
      material.uniforms.uFade!.value = 1 - progress * 0.25;
      cloud.uClearRadius!.value = radius;
    };
  }

  danger(_point: GroundPoint): Danger {
    return 'calm';
  }

  /**
   * The haze is tuned for a look at the middle rings; pulled back to show the whole realm it would
   * bury the outer rings, so it thins with the distance the map is seen from.
   */
  setViewDistance(distance: number): void {
    const fog = this.scene.fog as FogExp2;
    fog.density = this.designLight(this.appearance).fogDensity * Math.min(1, 120 / distance);
  }

  protected designLight(appearance: Appearance): LightPlan {
    if (appearance === 'light') {
      const sun = new Vector3(-0.6, 0.7, 0.35);
      return {
        sunColour: hex(0xfff1d8),
        sunIntensity: 2.4,
        sunDirection: sun,
        skyLight: hex(0xdce6f0),
        groundLight: hex(0x8a7a5a),
        ambientIntensity: 1.1,
        fog: hex(0xe9dfca),
        fogDensity: 0.0022,
        exposure: 1.0,
        sky: {
          zenith: hex(0xeadfc6),
          horizon: hex(0xf2e8d2),
          lightDirection: sun,
          disc: hex(0xffffff),
          discSize: 0,
          glow: hex(0xfff0c4),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xd8ccb4),
          cloudCover: 0.2,
          stars: 0,
          aurora: 0,
          auroraColour: new Color(),
        },
        grade: {
          tint: new Color(1.03, 1.0, 0.94),
          saturation: 1.1,
          vignette: 0.5,
          outlineTint: new Color(0.42, 0.36, 0.3),
          cloudLight: hex(0xffffff),
          cloudShade: hex(0xd8ccb4),
          flashColor: new Color(1, 0.92, 0.75),
        },
      };
    }
    const moon = new Vector3(-0.5, 0.75, 0.4);
    return {
      sunColour: hex(0xaabcf0),
      sunIntensity: 1.3,
      sunDirection: moon,
      skyLight: hex(0x34466e),
      groundLight: hex(0x1a1a24),
      ambientIntensity: 1.0,
      fog: hex(0x101830),
      fogDensity: 0.003,
      exposure: 1.2,
      sky: {
        zenith: hex(0x0c1228),
        horizon: hex(0x1c2848),
        lightDirection: moon,
        disc: hex(0xf6f1dc),
        discSize: 0,
        glow: hex(0x4a5a8a),
        cloudLight: hex(0x5d70a0),
        cloudShade: hex(0x1a2440),
        cloudCover: 0.1,
        stars: 0.6,
        aurora: 0,
        auroraColour: new Color(),
      },
      grade: {
        tint: new Color(0.97, 0.98, 1.06),
        saturation: 1.05,
        vignette: 0.55,
        outlineTint: new Color(0.3, 0.32, 0.45),
        cloudLight: hex(0x5a6c98),
        cloudShade: hex(0x1d2845),
        flashColor: new Color(0.8, 0.9, 1.0),
      },
    };
  }

  protected paint(appearance: Appearance): void {
    const night = appearance === 'dark';
    this.terrain.repaint(paintLand(appearance));
    wind.uCloudShadow.value = 0;
    this.vents.material.opacity = night ? 1 : 0.55;
    this.mistWall.material.uniforms.uStrength!.value = night ? 1.0 : 0.65;
    const cloud = this.cloud.material.uniforms;
    (cloud.uLight!.value as Color).copy(night ? hex(0x5a6a96) : hex(0xfaf6ee));
    (cloud.uShade!.value as Color).copy(night ? hex(0x232c4a) : hex(0xc8c0b0));
  }

  protected animate(): void {
    // The map holds still; only its clouds and mist move with the shared clock.
  }
}
