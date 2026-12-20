import * as THREE from 'three';

/**
 * The procedural creature kit: the shapes every body in Deepwick is made from. Bodies are built
 * from smooth lathed profiles and tapered tubes rather than boxes, because at gameplay distance a
 * silhouette is all the player reads, and soft volumes with real thickness read as alive.
 */

export interface Surface {
  colour: number;
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
}

const materials = new Map<string, THREE.MeshStandardMaterial>();

/** Shared standard materials by description: a hundred rats still compile one shader. */
export function surface(spec: Surface | number): THREE.MeshStandardMaterial {
  const s: Surface = typeof spec === 'number' ? { colour: spec } : spec;
  const key = JSON.stringify({ ...s, map: s.map?.uuid, normalMap: s.normalMap?.uuid });
  const hit = materials.get(key);
  if (hit) return hit;
  const material = new THREE.MeshStandardMaterial({
    color: s.colour,
    roughness: s.roughness ?? 0.8,
    metalness: s.metalness ?? 0,
    emissive: s.emissive ?? 0x000000,
    emissiveIntensity: s.emissiveIntensity ?? 1,
    side: s.side ?? THREE.FrontSide,
    transparent: s.transparent ?? false,
    opacity: s.opacity ?? 1,
    ...(s.map ? { map: s.map } : {}),
    ...(s.normalMap ? { normalMap: s.normalMap } : {}),
  });
  materials.set(key, material);
  return material;
}

export function part(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: readonly [number, number, number] = [0, 0, 0],
  options: { cast?: boolean; receive?: boolean } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = options.cast ?? true;
  mesh.receiveShadow = options.receive ?? true;
  return mesh;
}

/** A pivot: an empty group at a joint, so limbs swing from the shoulder, not their middle. */
export function joint(position: readonly [number, number, number] = [0, 0, 0]): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);
  return group;
}

/** An ellipsoid: a sphere with its own radii on each axis. */
export function ellipsoid(rx: number, ry: number, rz: number, detail = 28): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, detail, Math.max(10, Math.round(detail * 0.7)));
  geometry.scale(rx, ry, rz);
  return geometry;
}

/**
 * A lathed body from a side profile of [radius, height] pairs, bottom to top. Lathes give
 * torsos, coats, skulls and bottles their soft, continuous curvature.
 */
export function lathe(
  profile: readonly (readonly [number, number])[],
  segments = 32,
): THREE.BufferGeometry {
  // LatheGeometry's normals face outwards only for profiles drawn bottom to top.
  const points = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
  if (points.length > 1 && points[0]!.y > points[points.length - 1]!.y) points.reverse();
  return new THREE.LatheGeometry(points, segments);
}

/**
 * A tube along a smooth curve whose radius changes along its length: tails, tentacles, whiskers,
 * hound legs. `radius(t)` gets 0 at the root and 1 at the tip.
 */
export function taperedTube(
  points: readonly THREE.Vector3[],
  radius: (t: number) => number,
  lengthSegments = 24,
  radialSegments = 12,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points as THREE.Vector3[]);
  const frames = curve.computeFrenetFrames(lengthSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i <= lengthSegments; i += 1) {
    const t = i / lengthSegments;
    curve.getPointAt(t, point);
    const n = frames.normals[i]!;
    const b = frames.binormals[i]!;
    const r = radius(t);
    for (let j = 0; j <= radialSegments; j += 1) {
      const angle = (j / radialSegments) * Math.PI * 2;
      normal
        .set(0, 0, 0)
        .addScaledVector(n, Math.cos(angle))
        .addScaledVector(b, Math.sin(angle))
        .normalize();
      positions.push(point.x + normal.x * r, point.y + normal.y * r, point.z + normal.z * r);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegments, t);
    }
  }
  for (let i = 0; i < lengthSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * (radialSegments + 1) + j;
      const b = a + radialSegments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** A limb from its root joint straight down -y, tapering from r0 to r1, with rounded ends. */
export function limb(length: number, r0: number, r1: number, segments = 14): THREE.BufferGeometry {
  const steps = 8;
  const profile: [number, number][] = [];
  // Bottom cap, the shaft, then the top cap: one continuous lathe so the shading never breaks.
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push([Math.sin(a) * r1, -length - Math.cos(a) * r1 * 0.9]);
  }
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push([Math.cos(a) * r0, Math.sin(a) * r0 * 0.9]);
  }
  profile.sort((p, q) => p[1] - q[1]);
  return lathe(profile, segments);
}

/** Pushes vertices of a geometry through a function, then fixes the normals. */
export function sculpt(
  geometry: THREE.BufferGeometry,
  move: (p: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    move(p);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Eyes are where the horror lives. Each eye has a white, an iris, a pupil and a wet highlight;
 * animals also get eyeshine, a glow behind the pupil that the scene turns up when the eye faces
 * the lantern from the dark. `glow` is the shared material, so one value lights both eyes.
 */
export interface EyeOptions {
  radius: number;
  iris: number;
  /** Sclera colour; animals with no visible white use a dark one. */
  white?: number;
  pupil?: number;
  /** Pupil shape: round for people and dogs, slit for cats and hounds. */
  slit?: boolean;
  /** How much of the eye the iris covers, 0–1. */
  irisSize?: number;
  /** Monsters: the whole iris glows with the eyeshine, not just the pupil. */
  glowIris?: boolean;
  /** A soft glow around the eye that shows from any angle, sized in eye radii. */
  halo?: { material: THREE.SpriteMaterial; size: number };
  shine?: THREE.MeshStandardMaterial;
}

export function eyeshineMaterial(colour: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: colour,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
}

export function eye(options: EyeOptions): THREE.Group {
  const r = options.radius;
  const group = new THREE.Group();
  const white = part(
    new THREE.SphereGeometry(r, 24, 18),
    surface({ colour: options.white ?? 0xf4efe6, roughness: 0.25 }),
    [0, 0, 0],
    { cast: false },
  );
  group.add(white);
  const irisSize = options.irisSize ?? 0.62;
  const iris = part(
    new THREE.SphereGeometry(r * 1.01, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5 * irisSize),
    options.glowIris && options.shine
      ? options.shine
      : surface({ colour: options.iris, roughness: 0.3 }),
    [0, 0, 0],
    { cast: false },
  );
  iris.rotation.x = Math.PI / 2;
  group.add(iris);
  const pupilGeometry = new THREE.SphereGeometry(
    r * 1.02,
    20,
    10,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.5 * irisSize * 0.55,
  );
  const pupil = part(
    pupilGeometry,
    (options.glowIris ? undefined : options.shine) ??
      surface({ colour: options.pupil ?? 0x0b0806, roughness: 0.15 }),
    [0, 0, 0],
    { cast: false },
  );
  pupil.rotation.x = Math.PI / 2;
  if (options.slit) pupil.scale.set(0.38, 1.25, 1);
  group.add(pupil);
  if (options.halo) {
    const halo = new THREE.Sprite(options.halo.material);
    halo.scale.setScalar(r * options.halo.size);
    halo.position.z = r * 0.6;
    halo.renderOrder = 4;
    group.add(halo);
  }
  const glint = part(
    new THREE.SphereGeometry(r * 0.2, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    [r * 0.32, r * 0.38, r * 0.86],
    { cast: false, receive: false },
  );
  group.add(glint);
  return group;
}

/** Deterministic jitter for decorative variation inside a model (not gameplay randomness). */
export function wobble(seed: number): number {
  const s = Math.sin(seed * 91.17 + 17.3) * 43758.5453;
  return s - Math.floor(s);
}

let blobTexture: THREE.CanvasTexture | null = null;

/**
 * A soft dark blob under a creature's feet. The lantern's own shadows fall away from the light;
 * this keeps every body sitting on the floor however the light moves.
 */
export function contactShadow(rx: number, rz: number, strength = 0.55): THREE.Mesh {
  if (!blobTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d')!;
    const gradient = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(0,0,0,1)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
    blobTexture = new THREE.CanvasTexture(canvas);
  }
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      alphaMap: blobTexture,
      transparent: true,
      opacity: strength,
      depthWrite: false,
    }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.006;
  blob.renderOrder = 2;
  blob.userData.contactShadow = true;
  return blob;
}

let haloTexture: THREE.CanvasTexture | null = null;

/**
 * The glow eyes give off in the dark: a soft disc that always faces the camera, so a creature
 * standing beyond the light reads first as two eyes. Its opacity follows the eyeshine.
 */
export function eyeHalo(colour: number): THREE.SpriteMaterial {
  if (!haloTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d')!;
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.18, 'rgba(255,255,255,0.75)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
    haloTexture = new THREE.CanvasTexture(canvas);
  }
  return new THREE.SpriteMaterial({
    map: haloTexture,
    color: colour,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}
