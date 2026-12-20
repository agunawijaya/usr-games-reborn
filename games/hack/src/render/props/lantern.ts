import * as THREE from 'three';
import { lathe, part, surface, taperedTube } from '../creatures/kit';
import { quality } from '../quality';

/**
 * The hurricane lantern: the game's one reliable light. It hangs from its bail, so the whole
 * model pivots at the top of the handle and swings when the hero moves. The flame, the glow in
 * the glass and the point light all follow one `oil` value, so a lantern running dry looks and
 * lights the same way.
 */
export interface Lantern {
  /** Pivot at the top of the bail; hang it from a hand. */
  root: THREE.Group;
  light: THREE.PointLight;
  /** 0 (dry) to 1 (full). Shrinks the light's reach and dims the flame. */
  setOil(level: number): void;
  /** Base intensity and reach for the current look (Night or Day). */
  setStrength(intensity: number, reach: number): void;
  /** Flicker and swing; `swing` is the hand's sideways speed, for the pendulum. */
  update(time: number, dt: number, swing: number, calm: boolean): void;
}

export function buildLantern(): Lantern {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const enamel = surface({ colour: 0x2f4a3c, roughness: 0.45, metalness: 0.35 });
  const brass = surface({ colour: 0xb08a3e, roughness: 0.32, metalness: 0.9 });
  const wire = surface({ colour: 0x3a3631, roughness: 0.5, metalness: 0.8 });

  // Bail: a wire hoop from the pivot down to both sides of the cap.
  const bail = part(new THREE.TorusGeometry(0.06, 0.0045, 6, 24, Math.PI), wire, [0, -0.06, 0]);
  bail.rotation.z = 0;
  body.add(bail);
  body.add(part(new THREE.TorusGeometry(0.008, 0.003, 6, 12), brass, [0, 0.001, 0]));

  // Cap and chimney, top down.
  const cap = part(
    lathe([
      [0.07, -0.135],
      [0.072, -0.128],
      [0.05, -0.105],
      [0.03, -0.09],
      [0.026, -0.075],
      [0.03, -0.07],
      [0.0, -0.068],
    ]),
    enamel,
  );
  body.add(cap);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    body.add(
      part(
        new THREE.SphereGeometry(0.006, 8, 6),
        surface({ colour: 0x0d0b09, roughness: 1 }),
        [Math.cos(a) * 0.046, -0.112, Math.sin(a) * 0.046],
        { cast: false },
      ),
    );
  }

  // The glass globe: a fat bulb, faintly lit from inside.
  // Self-lit: the light inside is so close that lit glass would blow out to white.
  const glassMaterial = new THREE.MeshBasicMaterial({
    color: 0xffb460,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const glass = part(
    lathe([
      [0.034, -0.27],
      [0.052, -0.25],
      [0.058, -0.215],
      [0.052, -0.17],
      [0.04, -0.145],
      [0.034, -0.135],
    ]),
    glassMaterial,
    [0, 0, 0],
    { cast: false, receive: false },
  );
  body.add(glass);

  // Guard wires bowing round the glass.
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const points = [
      new THREE.Vector3(c * 0.04, -0.135, s * 0.04),
      new THREE.Vector3(c * 0.066, -0.2, s * 0.066),
      new THREE.Vector3(c * 0.048, -0.272, s * 0.048),
    ];
    body.add(
      part(
        taperedTube(points, () => 0.0032, 12, 6),
        wire,
      ),
    );
  }
  const guardRing = part(new THREE.TorusGeometry(0.064, 0.0035, 6, 28), wire, [0, -0.2, 0]);
  guardRing.rotation.x = Math.PI / 2;
  body.add(guardRing);

  // Burner collar and the fount (the oil tank) below.
  body.add(part(new THREE.CylinderGeometry(0.036, 0.04, 0.014, 20), brass, [0, -0.278, 0]));
  body.add(
    part(
      lathe([
        [0.0, -0.335],
        [0.062, -0.333],
        [0.07, -0.318],
        [0.066, -0.298],
        [0.044, -0.285],
        [0.0, -0.284],
      ]),
      enamel,
    ),
  );
  body.add(part(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 10), brass, [0.03, -0.3, 0.05]));

  // The flame: a small teardrop that bloom turns into a glow.
  const flameMaterial = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const flame = part(
    lathe(
      [
        [0.0, -0.262],
        [0.012, -0.252],
        [0.011, -0.236],
        [0.0, -0.214],
      ],
      12,
    ),
    flameMaterial,
    [0, 0, 0],
    { cast: false, receive: false },
  );
  body.add(flame);
  const flameCore = part(
    new THREE.SphereGeometry(0.006, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfffbe8, toneMapped: false }),
    [0, -0.248, 0],
    { cast: false, receive: false },
  );
  body.add(flameCore);

  const light = new THREE.PointLight(0xffa64d, 8, 6, 1.7);
  // Hung just under the oil tank: from the flame itself, the hand holding the bail would blow
  // out to a streak of white. The flame and glass still glow; the light does the lighting.
  light.position.set(0, -0.37, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(quality.lanternShadowSize, quality.lanternShadowSize);
  light.shadow.bias = -0.002;
  light.shadow.normalBias = 0.02;
  light.shadow.radius = 4;
  light.shadow.camera.near = 0.05;
  body.add(light);

  let oil = 1;
  let baseIntensity = 8;
  let baseReach = 6;
  let angle = 0;
  let velocity = 0;

  const apply = (flicker: number) => {
    // The light's reach shrinks with the oil, smoothly, never below a small circle.
    const reachScale = 0.35 + 0.65 * Math.sqrt(oil);
    light.distance = baseReach * reachScale;
    light.intensity = baseIntensity * (0.45 + 0.55 * oil) * flicker;
    const flameScale = (0.55 + 0.45 * oil) * (0.92 + (flicker - 1) * 1.5);
    flame.scale.set(flameScale, flameScale * (1 + (flicker - 1) * 2), flameScale);
    glassMaterial.opacity = 0.22 + 0.3 * oil * flicker;
  };

  // The lantern's own wires and tank would throw huge spokes across the room from a light this
  // close; real lanterns do, but at this scale it reads as a glitch, so only the world casts.
  body.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });

  return {
    root,
    light,
    setOil(level) {
      oil = Math.max(0, Math.min(1, level));
      apply(1);
    },
    setStrength(intensity, reach) {
      baseIntensity = intensity;
      baseReach = reach;
      apply(1);
    },
    update(time, dt, swing, calm) {
      const flicker = calm
        ? 1
        : 0.94 +
          Math.sin(time * 7.3) * 0.025 +
          Math.sin(time * 17.9 + 1.3) * 0.02 +
          Math.sin(time * 31.7) * 0.015;
      apply(flicker);
      if (calm) {
        body.rotation.z = 0;
        return;
      }
      // A damped pendulum pushed by the hand's motion.
      const accel = -angle * 38 - velocity * 3.2 - swing * 9;
      velocity += accel * dt;
      angle += velocity * dt;
      body.rotation.z = angle;
      body.rotation.x = Math.sin(time * 1.7) * 0.03;
    },
  };
}
