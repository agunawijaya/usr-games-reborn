import * as THREE from 'three';
import { carvedStone, sanctumFloor } from '../textures/surfaces';
import { glowHalo } from './hollow-props';
import { envSurface, mesh } from './materials';

/**
 * The Wizard's sanctum, built to the engine's plan: a chamber two tiles wide and one deep, a ring of
 * wall one tile thick around it, and a moat around that, crossed by a causeway on the east in the
 * modes that have one. The origin is the middle of the chamber; +z faces the camera.
 *
 * - The walls are carved basalt: a tall north wall with an arched niche, pillars at the corners, a
 *   doorway arch on the east and a low parapet on the camera's side so the chamber can be seen.
 * - Over the chamber hangs its light: a captive star, a white-violet core inside slowly turning
 *   rings, motes circling it and a beam rising from it into the dark. Runes glow along the frieze,
 *   round the pillars and in a circle on the floor; the moat holds the light's reflection.
 * - `quench(t)` (0 to 1) kills it: the runes go out in a wave from the middle, the core gutters and
 *   shrinks, the rings stop and fall to the floor, the beam drains away and the moat goes black.
 *   Only the lantern is left.
 */
export interface Sanctum {
  group: THREE.Group;
  /** The glowing parts, which have no memory shading: shown once the moat has been seen. */
  beacon: THREE.Group;
  light: THREE.PointLight;
  /** The leaf of the causeway door, for the floor view to swing open. */
  doorLeaf: THREE.Object3D | null;
  quench(t: number): void;
  tick(time: number): void;
}

const VIOLET = new THREE.Color(0xa47aff);

/** Shared by every glowing rune surface: strokes of a made-up script, fading in a wave. */
function runeMaterial(
  uniforms: RuneUniforms,
  density: number,
  polar: boolean,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uDensity: { value: density } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv; varying vec3 vLocal; varying vec3 vWorld;
      void main() {
        vUv = uv; vLocal = position;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uQuench; uniform vec3 uCentre; uniform float uDensity;
      uniform vec3 uColour;
      varying vec2 vUv; varying vec3 vLocal; varying vec3 vWorld;
      float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      float segment(vec2 p, vec2 a, vec2 b) {
        vec2 pa = p - a; vec2 ba = b - a;
        return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
      }
      // One glyph: four strokes picked from a small alphabet of bars and slants.
      float glyph(vec2 p, float seed) {
        float d = 1.0;
        for (int i = 0; i < 4; i++) {
          float h = hash(seed * 7.13 + float(i) * 3.7);
          float k = floor(hash(seed + float(i) * 11.1) * 3.0);
          vec2 a; vec2 b;
          if (h < 0.35) { float x = 0.22 + k * 0.28; a = vec2(x, 0.12); b = vec2(x, 0.88); }
          else if (h < 0.6) { float y = 0.2 + k * 0.3; a = vec2(0.18, y); b = vec2(0.82, y); }
          else if (h < 0.8) { a = vec2(0.2, 0.12); b = vec2(0.8, 0.88 - k * 0.2); }
          else { a = vec2(0.8, 0.12); b = vec2(0.2, 0.88 - k * 0.2); }
          d = min(d, segment(p, a, b));
        }
        return smoothstep(0.09, 0.035, d);
      }
      void main() {
        ${
          polar
            ? `float angle = atan(vLocal.z, vLocal.x) / 6.2831853 + 0.5;
               vec2 cellUv = vec2(angle * uDensity, clamp((length(vLocal.xz) - 0.62) / 0.2, 0.0, 1.0));`
            : `vec2 cellUv = vec2(vUv.x * uDensity, vUv.y);`
        }
        float cell = floor(cellUv.x);
        float rune = glyph(vec2(fract(cellUv.x) * 1.25 - 0.12, cellUv.y), cell + ${polar ? '40.0' : '0.0'});
        float shimmer = 0.75 + 0.25 * sin(uTime * 2.0 + cell * 1.7);
        // The light dies outward from the middle: a rune goes dark once the wave has passed it.
        float reach = distance(vWorld.xz, uCentre.xz);
        float alive = smoothstep(uQuench * 4.0 - 0.6, uQuench * 4.0, reach + 0.6 * uQuench);
        alive *= 1.0 - smoothstep(0.85, 1.0, uQuench);
        gl_FragColor = vec4(uColour * rune * shimmer * alive * 1.05, 1.0);
      }`,
  });
}

interface RuneUniforms {
  uTime: { value: number };
  uQuench: { value: number };
  uCentre: { value: THREE.Vector3 };
  uColour: { value: THREE.Color };
}

/** A pointed arch outline, `width` wide and `height` to its point, standing on y = 0. */
function pointedArch(width: number, height: number): THREE.Path {
  const half = width / 2;
  const spring = height - half * 1.15;
  const path = new THREE.Path();
  path.moveTo(-half, 0);
  path.lineTo(-half, spring);
  path.quadraticCurveTo(-half, height - half * 0.25, 0, height);
  path.quadraticCurveTo(half, height - half * 0.25, half, spring);
  path.lineTo(half, 0);
  path.lineTo(-half, 0);
  return path;
}

/** A wall panel with an arch cut through it (an opening) or sunk into it (a niche). */
function archedPanel(
  width: number,
  height: number,
  arch: { width: number; height: number },
  depth: number,
  material: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.lineTo(-width / 2, 0);
  shape.holes.push(pointedArch(arch.width, arch.height));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 12,
  });
  // Extruded shapes carry UVs in shape units; at a metre a tile that maps the stone well enough.
  return mesh(geometry, material);
}

/** An eight-sided pillar with a base, a band of runes, a capital and a crystal finial. */
function pillar(
  height: number,
  stone: THREE.Material,
  trim: THREE.Material,
  runes: THREE.Material,
  bronze: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.14, 8), trim, [0, 0.07, 0]));
  g.add(
    mesh(new THREE.CylinderGeometry(0.19, 0.21, height - 0.3, 8), stone, [
      0,
      0.14 + (height - 0.3) / 2,
      0,
    ]),
  );
  g.add(mesh(new THREE.CylinderGeometry(0.27, 0.2, 0.16, 8), trim, [0, height - 0.08, 0]));
  const band = mesh(
    new THREE.CylinderGeometry(0.196, 0.196, 0.18, 16, 1, true),
    runes,
    [0, height * 0.62, 0],
    [0, 0, 0],
    { cast: false, receive: false },
  );
  g.add(band);
  // A bronze orb on a stepped collar crowns each pillar.
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.08, 8), trim, [0, height + 0.04, 0]));
  g.add(mesh(new THREE.SphereGeometry(0.09, 16, 12), bronze, [0, height + 0.16, 0]));
  return g;
}

export function sanctumChamber(options: { causeway: boolean; walls: boolean }): Sanctum {
  const group = new THREE.Group();
  group.userData.dynamic = true;
  const beacon = new THREE.Group();
  group.add(beacon);

  const basalt = envSurface({
    maps: carvedStone(),
    colour: 0x4a4458,
    roughness: 0.55,
    normalScale: 1.2,
  });
  const obsidian = envSurface({ colour: 0x1c1826, roughness: 0.22, metalness: 0.35 });
  const bronze = envSurface({ colour: 0x8a6a3a, roughness: 0.35, metalness: 0.85 });
  const floorStone = envSurface({ maps: sanctumFloor(), roughness: 0.18 });
  const runeUniforms: RuneUniforms = {
    uTime: { value: 0 },
    uQuench: { value: 0 },
    uCentre: { value: new THREE.Vector3() },
    uColour: { value: VIOLET.clone() },
  };
  const frieze = runeMaterial(runeUniforms, 20, false);
  const pillarRunes = runeMaterial(runeUniforms, 9, false);
  const parapetRunes = runeMaterial(runeUniforms, 16, false);
  const sigilRunes = runeMaterial(runeUniforms, 22, true);
  const crystal = new THREE.MeshStandardMaterial({
    color: 0x3a2e58,
    emissive: VIOLET,
    emissiveIntensity: 1.6,
    roughness: 0.1,
  });

  // The chamber floor: polished black stone, and the sigil around the Amulet's place.
  group.add(
    mesh(new THREE.BoxGeometry(2, 0.02, 1), floorStone, [0, 0.0, 0], [0, 0, 0], { cast: false }),
  );
  const sigil = mesh(
    new THREE.RingGeometry(0.62, 0.82, 96, 1).rotateX(-Math.PI / 2),
    sigilRunes,
    [0, 0.016, 0],
    [0, 0, 0],
    {
      cast: false,
      receive: false,
    },
  );
  sigil.scale.z = 0.56;
  beacon.add(sigil);
  for (const r of [0.6, 0.84]) {
    const line = mesh(
      new THREE.RingGeometry(r, r + 0.012, 96).rotateX(-Math.PI / 2),
      crystal,
      [0, 0.014, 0],
      [0, 0, 0],
      {
        cast: false,
        receive: false,
      },
    );
    line.scale.z = 0.56;
    beacon.add(line);
  }

  let doorLeaf: THREE.Object3D | null = null;
  if (options.walls) {
    // North: the tall wall, an arched niche in the middle, a frieze of runes along its top.
    const north = archedPanel(4, 2.05, { width: 0.8, height: 1.55 }, 0.22, basalt);
    north.position.set(0, 0, -0.72);
    group.add(north);
    group.add(mesh(new THREE.BoxGeometry(4, 2.05, 0.78), basalt, [0, 1.025, -1.11]));
    // The niche's back, dark glass, with a slit of light down it.
    group.add(mesh(new THREE.BoxGeometry(0.8, 1.55, 0.02), obsidian, [0, 0.775, -0.71]));
    const slit = mesh(
      new THREE.BoxGeometry(0.03, 1.0, 0.01),
      crystal,
      [0, 0.72, -0.695],
      [0, 0, 0],
      {
        cast: false,
      },
    );
    beacon.add(slit);
    group.add(mesh(new THREE.BoxGeometry(4.08, 0.12, 0.34), obsidian, [0, 2.1, -0.82]));
    const band = mesh(new THREE.PlaneGeometry(3.2, 0.16), frieze, [0, 1.84, -0.47], [0, 0, 0], {
      cast: false,
      receive: false,
    });
    beacon.add(band);

    // West: a shorter wall with a blind arch.
    const west = archedPanel(1, 1.3, { width: 0.5, height: 1.0 }, 0.16, basalt);
    west.rotation.y = Math.PI / 2;
    west.position.set(-1.0 - 0.18, 0, 0);
    group.add(west);
    group.add(mesh(new THREE.BoxGeometry(0.82, 1.3, 1), basalt, [-1.59, 0.65, 0]));
    group.add(mesh(new THREE.BoxGeometry(0.4, 1.0, 0.5), obsidian, [-1.34, 0.5, 0]));

    // East: the causeway's doorway arch, its stone leaf on a pivot at the north jamb.
    // Two arched faces with the passage vaulted between them, so the doorway has depth.
    for (const x of [1.26, 2.0]) {
      const face = archedPanel(1, 1.45, { width: 0.62, height: 1.2 }, 0.24, basalt);
      face.rotation.y = -Math.PI / 2;
      face.position.set(x, 0, 0);
      group.add(face);
    }
    group.add(mesh(new THREE.BoxGeometry(0.5, 0.25, 1), basalt, [1.51, 1.33, 0]));
    for (const z of [-0.405, 0.405])
      group.add(mesh(new THREE.BoxGeometry(0.5, 1.45, 0.19), basalt, [1.51, 0.725, z]));
    if (options.causeway) {
      const pivot = new THREE.Group();
      pivot.name = 'door-leaf';
      pivot.position.set(1.5, 0, -0.3);
      const leaf = mesh(new THREE.BoxGeometry(0.08, 1.12, 0.6), obsidian, [0, 0.56, 0.3]);
      leaf.add(
        mesh(new THREE.BoxGeometry(0.01, 0.6, 0.012), crystal, [0.045, 0.1, 0], [0, 0, 0], {
          cast: false,
        }),
      );
      pivot.add(leaf);
      group.add(pivot);
      doorLeaf = pivot;
    } else {
      group.add(mesh(new THREE.BoxGeometry(0.2, 1.2, 0.62), basalt, [1.5, 0.6, 0]));
    }

    // South, the camera's side: a low parapet with a carved rail, so the chamber is in view.
    group.add(mesh(new THREE.BoxGeometry(2.4, 0.36, 0.3), basalt, [0, 0.18, 0.68]));
    group.add(mesh(new THREE.BoxGeometry(2.52, 0.07, 0.4), obsidian, [0, 0.395, 0.68]));
    beacon.add(
      mesh(new THREE.PlaneGeometry(2.2, 0.12), parapetRunes, [0, 0.2, 0.832], [0, 0, 0], {
        cast: false,
        receive: false,
      }),
    );

    // The plinth the walls stand on, where the moat laps.
    const plinth = new THREE.Shape();
    plinth.moveTo(-2, -1.5);
    plinth.lineTo(2, -1.5);
    plinth.lineTo(2, 1.5);
    plinth.lineTo(-2, 1.5);
    plinth.lineTo(-2, -1.5);
    plinth.holes.push(
      new THREE.Path([
        new THREE.Vector2(-1, -0.5),
        new THREE.Vector2(-1, 0.5),
        new THREE.Vector2(1, 0.5),
        new THREE.Vector2(1, -0.5),
      ]),
    );
    const plinthGeometry = new THREE.ExtrudeGeometry(plinth, { depth: 0.1, bevelEnabled: false });
    plinthGeometry.rotateX(Math.PI / 2).translate(0, 0.1, 0);
    group.add(mesh(plinthGeometry, obsidian));

    // The corner pillars: tall at the back, low at the front.
    for (const [x, z, h] of [
      [-1.5, -0.62, 2.35],
      [1.5, -0.62, 2.35],
      [-1.5, 1.0, 0.75],
      [1.5, 1.0, 0.75],
    ] as const) {
      const p = pillar(h, basalt, obsidian, pillarRunes, bronze);
      p.position.set(x, 0, z);
      group.add(p);
    }

    group.add(moat(options.causeway, runeUniforms, beacon, bronze));
  }

  // The light: a captive star over the chamber.
  const star = new THREE.Group();
  star.position.set(0, 1.55, -0.05);
  beacon.add(star);
  const coreUniforms = { uTime: { value: 0 }, uStrength: { value: 1 } };
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: coreUniforms,
      vertexShader: `
        varying vec3 vNormal; varying vec3 vView; varying vec3 vPos;
        void main() {
          vPos = position;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-view.xyz);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform float uTime; uniform float uStrength;
        varying vec3 vNormal; varying vec3 vView; varying vec3 vPos;
        void main() {
          float facing = max(dot(vNormal, vView), 0.0);
          float swirl = sin(vPos.y * 40.0 + sin(vPos.x * 30.0 + uTime * 1.3) * 2.0 + uTime * 0.8) * 0.5 + 0.5;
          vec3 hot = mix(vec3(0.66, 0.48, 1.0), vec3(1.0, 0.96, 1.0), pow(facing, 2.0));
          hot = mix(hot, vec3(0.48, 0.9, 1.0), swirl * (1.0 - facing) * 0.6);
          gl_FragColor = vec4(hot * (0.4 + 1.8 * uStrength), 1.0);
        }`,
    }),
  );
  star.add(core);
  const halo = glowHalo(0xb08aff, 2.6, 0.55);
  star.add(halo);
  const inner = glowHalo(0xffffff, 0.7, 0.6);
  star.add(inner);

  const ringMaterial = new THREE.MeshStandardMaterial({
    color: 0x9a7a4a,
    roughness: 0.3,
    metalness: 0.9,
    emissive: VIOLET,
    emissiveIntensity: 0.25,
  });
  const rings: THREE.Mesh[] = [0.3, 0.4, 0.5].map((r, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 8, 72), ringMaterial);
    ring.rotation.set(Math.PI / 2 + i * 0.7, i * 1.1, 0);
    for (let b = 0; b < 6 + i * 2; b += 1) {
      const a = (b / (6 + i * 2)) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.018), crystal);
      bead.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      ring.add(bead);
    }
    star.add(ring);
    return ring;
  });

  const motes = Array.from({ length: 7 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), crystal);
    m.userData.phase = i * 0.9;
    m.userData.radius = 0.55 + (i % 3) * 0.12;
    star.add(m);
    return m;
  });

  const beamUniforms = { uStrength: { value: 1 }, uTime: { value: 0 } };
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.06, 3.2, 32, 1, true).translate(0, 1.6, 0),
    new THREE.ShaderMaterial({
      uniforms: beamUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uStrength; uniform float uTime; varying vec2 vUv;
        void main() {
          float fade = pow(1.0 - vUv.y, 1.6) * (0.75 + 0.25 * sin(vUv.x * 37.7 + uTime * 0.7));
          gl_FragColor = vec4(vec3(0.55, 0.42, 1.0) * fade * 0.5 * uStrength, 1.0);
        }`,
    }),
  );
  beam.renderOrder = 4;
  star.add(beam);

  const light = new THREE.PointLight(0xa888ff, 9, 8.5, 1.6);
  light.position.set(0, 1.5, 0);
  group.add(light);
  const fill = new THREE.PointLight(0x7ad8ff, 0, 3.5, 2);
  fill.position.set(0, 0.3, 0.6);
  group.add(fill);

  let strength = 1;
  let quenchT = 0;
  const ringFall = rings.map((r) => ({ y: 0, tilt: r.rotation.x }));
  return {
    group,
    beacon,
    light,
    doorLeaf,
    quench(t) {
      quenchT = t;
      runeUniforms.uQuench.value = t;
      // The core gutters as it dies: a stutter, a last swell, then dark.
      const gutter =
        t < 0.75 ? 1 - t * 0.9 + Math.sin(t * 90) * 0.12 * t : Math.max(0, (1 - t) * 1.2);
      strength = Math.max(0, Math.min(1, gutter)) * (1 - THREE.MathUtils.smoothstep(t, 0.92, 1));
      coreUniforms.uStrength.value = strength;
      core.scale.setScalar(0.3 + 0.7 * Math.max(strength, 1 - t));
      core.visible = t < 0.98;
      halo.material.opacity = 0.55 * strength;
      inner.material.opacity = 0.6 * strength;
      beamUniforms.uStrength.value = strength;
      beam.scale.y = Math.max(0.01, 1 - t);
      crystal.emissiveIntensity = 1.6 * strength;
      ringMaterial.emissiveIntensity = 0.25 * strength;
      light.intensity = 9 * strength;
      fill.intensity = t > 0 && t < 1 ? Math.sin(t * Math.PI) * 1.5 : 0;
      // The rings drop when the star can no longer hold them, landing flat round the Amulet.
      const fall = THREE.MathUtils.smoothstep(t, 0.4, 0.78);
      rings.forEach((ring, i) => {
        const landed = 0.03 + i * 0.012 - star.position.y;
        ring.position.y = fall * fall * landed;
        ring.rotation.x = ringFall[i]!.tilt + (Math.PI / 2 - ringFall[i]!.tilt) * fall;
        ring.rotation.y = ring.rotation.y * (1 - fall);
      });
      for (const m of motes) {
        m.position.y = -fall * (star.position.y - 0.02);
        m.visible = t < 0.95;
      }
    },
    tick(time) {
      runeUniforms.uTime.value = time;
      coreUniforms.uTime.value = time;
      beamUniforms.uTime.value = time;
      runeUniforms.uCentre.value.setFromMatrixPosition(group.matrixWorld);
      if (quenchT >= 0.4) return;
      const spin = strength;
      rings.forEach((ring, i) => {
        ring.rotation.z = time * (0.35 + i * 0.18) * (i % 2 ? -1 : 1) * spin;
      });
      motes.forEach((m) => {
        const a = time * 0.6 + (m.userData.phase as number);
        const r = m.userData.radius as number;
        m.position.set(Math.cos(a) * r, Math.sin(a * 1.7) * 0.12, Math.sin(a) * r * 0.6);
      });
      core.scale.setScalar(1 + Math.sin(time * 2.3) * 0.05);
    },
  };
}

/**
 * The moat: black water in a stone channel all round the walls, a kerb at its outer edge and, with
 * a causeway, a slab across it on the east. The water holds the star's light in slow ripples.
 */
function moat(
  causeway: boolean,
  runes: RuneUniforms,
  beacon: THREE.Group,
  bronze: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const outer = new THREE.Shape();
  outer.moveTo(-3, -2.5);
  outer.lineTo(3, -2.5);
  outer.lineTo(3, 2.5);
  outer.lineTo(-3, 2.5);
  outer.lineTo(-3, -2.5);
  outer.holes.push(
    new THREE.Path([
      new THREE.Vector2(-2, -1.5),
      new THREE.Vector2(-2, 1.5),
      new THREE.Vector2(2, 1.5),
      new THREE.Vector2(2, -1.5),
    ]),
  );
  const water = new THREE.ShapeGeometry(outer, 4);
  water.rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({
    color: 0x0a0812,
    roughness: 0.16,
    metalness: 0.1,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: runes.uTime, uQuench: runes.uQuench });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMoat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMoat = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vMoat; uniform float uTime; uniform float uQuench;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec2 p = vMoat.xz;
          vec2 slope = vec2(sin(p.x * 5.0 + uTime * 0.9) + sin(p.y * 7.0 - uTime * 1.1),
                            cos(p.y * 6.0 + uTime * 0.7) + cos(p.x * 4.0 - p.y * 3.0 + uTime)) * 0.03;
          normal = normalize((viewMatrix * vec4(-slope.x, 1.0, -slope.y, 0.0)).xyz);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float shimmer = 0.5 + 0.5 * sin(vMoat.x * 3.0 + vMoat.z * 4.0 + uTime * 0.6);
        totalEmissiveRadiance += vec3(0.32, 0.18, 0.62) * (0.08 + 0.1 * shimmer) * (1.0 - smoothstep(0.2, 0.9, uQuench));`,
      );
  };
  material.customProgramCacheKey = () => 'sanctum-moat';
  const surface = new THREE.Mesh(water, material);
  surface.position.y = 0.025;
  surface.receiveShadow = true;
  beacon.add(surface);

  const kerb = envSurface({ colour: 0x2a2632, roughness: 0.5 });
  for (const [x, z, w, d] of [
    [0, -2.45, 6, 0.1],
    [0, 2.45, 6, 0.1],
    [-2.95, 0, 0.1, 5],
    [2.95, 0, 0.1, 5],
  ] as const) {
    if (causeway && x > 2) {
      // The kerb breaks for the causeway.
      g.add(mesh(new THREE.BoxGeometry(w, 0.1, 2), kerb, [x, 0.05, -1.5]));
      g.add(mesh(new THREE.BoxGeometry(w, 0.1, 2), kerb, [x, 0.05, 1.5]));
      continue;
    }
    g.add(mesh(new THREE.BoxGeometry(w, 0.1, d), kerb, [x, 0.05, z]));
  }
  if (causeway) {
    g.add(mesh(new THREE.BoxGeometry(1.04, 0.06, 0.96), kerb, [2.5, 0.03, 0]));
    for (const z of [-0.46, 0.46])
      g.add(mesh(new THREE.BoxGeometry(1.04, 0.05, 0.04), bronze, [2.5, 0.085, z]));
  }
  return g;
}
