import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { envSurface, mesh } from './materials';

/**
 * Air you can see: dust motes that only show where light catches them, and the Day look's cold
 * shafts falling through a high grate.
 */

const motesVertex = /* glsl */ `
  uniform float uTime; uniform vec3 uLantern; uniform float uReach; uniform vec3 uShaftFrom; uniform vec3 uShaftDir; uniform vec3 uShaftFrom2; uniform vec3 uShaftDir2; uniform float uShaft;
  uniform float uPixelRatio;
  attribute float aSeed;
  // How deep inside a cone of daylight a point sits: 1 on the axis, 0 outside.
  float inShaft(vec3 p, vec3 from, vec3 dir) {
    vec3 toShaft = p - from;
    float along = dot(toShaft, dir);
    float off = length(toShaft - dir * along);
    return (1.0 - smoothstep(0.15 + along * 0.18, 0.4 + along * 0.22, off)) * step(0.0, along);
  }
  varying float vLight; varying float vCool;
  void main() {
    vec3 p = position;
    // Slow Brownian drift, wrapping inside the box the motes live in.
    p.y = mod(p.y + uTime * (0.02 + aSeed * 0.03), 2.2);
    p.x += sin(uTime * 0.3 + aSeed * 40.0) * 0.08;
    p.z += cos(uTime * 0.27 + aSeed * 31.0) * 0.08;
    vec4 world = modelMatrix * vec4(p, 1.0);
    float lantern = 1.0 - smoothstep(0.0, uReach, distance(world.xyz, uLantern));
    float shaft = uShaft * (inShaft(world.xyz, uShaftFrom, uShaftDir) + inShaft(world.xyz, uShaftFrom2, uShaftDir2)) * 1.6;
    vLight = lantern * lantern + shaft;
    vCool = shaft / max(vLight, 0.001);
    vec4 view = viewMatrix * world;
    gl_Position = projectionMatrix * view;
    gl_PointSize = (2.0 + aSeed * 3.0) * uPixelRatio * (6.0 / -view.z);
  }
`;
const motesFragment = /* glsl */ `
  varying float vLight; varying float vCool;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.0, 0.5, d)) * vLight * 1.3;
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(vec3(1.0, 0.82, 0.58), vec3(0.85, 0.92, 1.0), vCool) * a, a);
  }
`;

export interface Motes {
  points: THREE.Points;
  update(time: number, lantern: THREE.Vector3, reach: number): void;
}

export function dustMotes(count: number, box: THREE.Box3, seed = 1): Motes {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = box.min.x + rand() * (box.max.x - box.min.x);
    positions[i * 3 + 1] = rand() * 2.2;
    positions[i * 3 + 2] = box.min.z + rand() * (box.max.z - box.min.z);
    seeds[i] = rand();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const uniforms = {
    uTime: { value: 0 },
    uLantern: { value: new THREE.Vector3() },
    uReach: { value: 3 },
    uShaftFrom: { value: new THREE.Vector3() },
    uShaftDir: { value: new THREE.Vector3(0, -1, 0) },
    uShaftFrom2: { value: new THREE.Vector3(0, -99, 0) },
    uShaftDir2: { value: new THREE.Vector3(0, -1, 0) },
    uShaft: { value: 0 },
    uPixelRatio: { value: Math.min(2, globalThis.devicePixelRatio ?? 1) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: motesVertex,
    fragmentShader: motesFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.userData.uniforms = uniforms;
  return {
    points,
    update(time, lantern, reach) {
      uniforms.uTime.value = time;
      uniforms.uLantern.value.copy(lantern);
      uniforms.uReach.value = reach;
    },
  };
}

const beamVertex = /* glsl */ `
  varying vec3 vLocal; varying vec3 vWorld; varying vec3 vNormalView;
  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const beamFragment = /* glsl */ `
  uniform vec3 uColour; uniform float uStrength; uniform float uLength; uniform float uTime;
  varying vec3 vLocal; varying vec3 vWorld; varying vec3 vNormalView;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 31.7, 11.3))) * 43758.5453); }
  void main() {
    // Fade along the beam and at its silhouette edges; soft bars from the grate break it up.
    float along = clamp(-vLocal.y / uLength, 0.0, 1.0);
    float edge = pow(abs(vNormalView.z), 1.6);
    float bars = 0.65 + 0.35 * smoothstep(0.2, 0.8, abs(sin(atan(vLocal.x, vLocal.z) * 4.0)));
    float floorFade = smoothstep(0.0, 0.25, vWorld.y);
    float a = uStrength * edge * (1.0 - along * 0.75) * bars * floorFade;
    gl_FragColor = vec4(uColour * a, a);
  }
`;

export interface Shaft {
  group: THREE.Group;
  setStrength(intensity: number, beam: number, colour: number): void;
  /** Where it starts and which way it falls, for the motes. */
  from: THREE.Vector3;
  direction: THREE.Vector3;
}

let poolCanvasTexture: THREE.CanvasTexture | null = null;

/** A soft oval of daylight crossed by the grate's bar shadows. */
function poolTexture(): THREE.CanvasTexture {
  if (poolCanvasTexture) return poolCanvasTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const glow = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  glow.addColorStop(0, 'rgba(255,255,255,0.95)');
  glow.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 256, 256);
  // Bar shadows soften with distance from the grate, so each is a blurred band, not a line.
  g.globalCompositeOperation = 'destination-out';
  for (let i = 1; i < 7; i += 1) {
    const bar = g.createLinearGradient(i * 36 - 10, 0, i * 36 + 10, 0);
    bar.addColorStop(0, 'rgba(0,0,0,0)');
    bar.addColorStop(0.5, 'rgba(0,0,0,0.45)');
    bar.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bar;
    g.fillRect(i * 36 - 10, 0, 20, 256);
  }
  poolCanvasTexture = new THREE.CanvasTexture(canvas);
  poolCanvasTexture.colorSpace = THREE.SRGBColorSpace;
  return poolCanvasTexture;
}

/**
 * A barred grate high in a wall with daylight pouring through it. `at` is the grate's centre;
 * `target` is where the light lands on the floor.
 */
export function grateShaft(at: THREE.Vector3, target: THREE.Vector3, facing: number): Shaft {
  const group = new THREE.Group();
  const frame = new THREE.Group();
  frame.position.copy(at);
  frame.rotation.y = facing;
  const iron = envSurface({ colour: 0x2a2826, roughness: 0.6, metalness: 0.7 });
  frame.add(mesh(new RoundedBoxGeometry(0.9, 0.08, 0.1, 2, 0.02), iron, [0, 0.22, 0]));
  frame.add(mesh(new RoundedBoxGeometry(0.9, 0.08, 0.1, 2, 0.02), iron, [0, -0.22, 0]));
  for (let i = -3; i <= 3; i += 1)
    frame.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8), iron, [i * 0.12, 0, 0]));
  // The opening behind the bars glows with the sky, so the grate reads as a window.
  const sky = new THREE.MeshBasicMaterial({ color: 0xc8d8f0, toneMapped: false });
  frame.add(
    mesh(new THREE.PlaneGeometry(0.86, 0.4), sky, [0, 0, -0.04], [0, 0, 0], {
      cast: false,
      receive: false,
    }),
  );
  group.add(frame);

  // The daylight's pool on the floor is painted, not lit: a real light here would cost a
  // lighting pass on every pixel of the screen, for a patch of floor. The bars of the grate
  // stripe it, as they would.
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 2.1),
    new THREE.MeshBasicMaterial({
      color: 0xdce8ff,
      map: poolTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0,
    }),
  );
  pool.rotation.set(-Math.PI / 2, 0, Math.atan2(target.x - at.x, target.z - at.z));
  pool.position.set(target.x, 0.012, target.z);
  pool.renderOrder = 2;
  group.add(pool);

  const direction = target.clone().sub(at).normalize();
  const length = target.distanceTo(at) * 1.05;
  const beamGeometry = new THREE.CylinderGeometry(0.42, 1.25, length, 32, 1, true);
  beamGeometry.translate(0, -length / 2, 0);
  const uniforms = {
    uColour: { value: new THREE.Color(0xdce8ff) },
    uStrength: { value: 0 },
    uLength: { value: length },
    uTime: { value: 0 },
  };
  const beam = new THREE.Mesh(
    beamGeometry,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: beamVertex,
      fragmentShader: beamFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.copy(at);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), direction);
  group.add(beam);

  return {
    group,
    from: at.clone(),
    direction,
    setStrength(intensity, strength, colour) {
      const material = pool.material as THREE.MeshBasicMaterial;
      material.color.setHex(colour);
      material.opacity = Math.min(1, intensity / 85);
      pool.visible = intensity > 0;
      uniforms.uColour.value.setHex(colour);
      uniforms.uStrength.value = strength;
      beam.visible = strength > 0;
      frame.visible = true;
      sky.color.setHex(strength > 0 ? 0xd8e4f8 : 0x10141c);
    },
  };
}
