import * as THREE from 'three';
import { buildMonster } from './creatures/bestiary';
import type { Creature } from './creatures/creature';

/**
 * The Journal's turntable: one creature on a dark plinth under a lantern-warm key light and a cold
 * rim, turning slowly. It has its own small renderer so the cellar behind the Journal can rest.
 * Drag or use the arrow keys to turn it by hand; with reduced motion it only turns when asked.
 */
export interface Turntable {
  readonly canvas: HTMLCanvasElement;
  show(kind: string | null): void;
  /** Turn by hand, in radians. */
  spin(by: number): void;
  setAppearance(appearance: 'night' | 'day'): void;
  dispose(): void;
}

const PLINTH_RADIUS = 0.75;
/** Height (or length) every creature is scaled to on the plinth. */
const DISPLAY_SIZE = 1.1;

export function createTurntable(reducedMotion: boolean, appearance: 'night' | 'day'): Turntable {
  const canvas = document.createElement('canvas');
  canvas.className = 'dw-turntable';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 40);
  const pivot = new THREE.Group();
  scene.add(pivot);

  const plinthTop = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.85 });
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(PLINTH_RADIUS, PLINTH_RADIUS * 1.04, 0.12, 64),
    plinthTop,
  );
  plinth.position.y = -0.06;
  plinth.receiveShadow = true;
  scene.add(plinth);

  const ambient = new THREE.HemisphereLight(0x8a7a6a, 0x100c0a, 0.5);
  const key = new THREE.SpotLight(0xffc890, 70, 14, 0.55, 0.6, 2);
  key.position.set(1.6, 3.2, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  const rim = new THREE.DirectionalLight(0x8aa8d8, 1.6);
  rim.position.set(-2, 2.2, -2.6);
  const fill = new THREE.DirectionalLight(0xd8c0a0, 0.35);
  fill.position.set(-1.5, 1, 2.5);
  scene.add(ambient, key, key.target, rim, fill);

  let creature: Creature | null = null;
  let angle = -0.5;
  let frame = 0;
  let last = performance.now();

  function setAppearance(next: 'night' | 'day'): void {
    // Night: the lantern's pool and a cold rim in the dark. Day: a brighter, cooler room.
    const night = next === 'night';
    ambient.intensity = night ? 0.7 : 1.3;
    ambient.color.setHex(night ? 0x8a7a6a : 0xd8dce4);
    key.color.setHex(night ? 0xffc890 : 0xfff0dc);
    rim.intensity = night ? 2.4 : 1.0;
    plinthTop.color.setHex(night ? 0x2a2420 : 0x8a8076);
    renderer.toneMappingExposure = night ? 1.0 : 0.95;
  }

  /**
   * Every creature is shown at one size on the same plinth, a rat as large as a dragon, so the
   * detail reads; the camera and lights then never move.
   */
  function fit(): void {
    if (!creature) return;
    creature.update(0, 1 / 60, true);
    const box = new THREE.Box3().setFromObject(creature.root);
    const size = box.getSize(new THREE.Vector3());
    const scale = DISPLAY_SIZE / Math.max(size.y, size.x * 0.8, size.z * 0.8, 0.05);
    creature.root.scale.multiplyScalar(scale);
    const fitted = new THREE.Box3().setFromObject(creature.root);
    const centre = fitted.getCenter(new THREE.Vector3());
    creature.root.position.x -= centre.x;
    creature.root.position.z -= centre.z;
    // Fliers hover a little over the plinth; everything else stands on it.
    creature.root.position.y -= fitted.min.y - Math.min(0.25, Math.max(0, fitted.min.y));
  }

  function frameCamera(): void {
    const distance = DISPLAY_SIZE * 3.6;
    camera.position.set(0, DISPLAY_SIZE * 0.95, distance);
    camera.lookAt(0, DISPLAY_SIZE * 0.42, 0);
    key.target.position.set(0, DISPLAY_SIZE * 0.4, 0);
  }

  function resize(): void {
    const width = canvas.clientWidth || 360;
    const tall = canvas.clientHeight || 360;
    renderer.setSize(width, tall, false);
    camera.aspect = width / tall;
    camera.updateProjectionMatrix();
  }

  function draw(now: number): void {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reducedMotion) angle += dt * 0.35;
    pivot.rotation.y = angle;
    creature?.update(now / 1000, dt, reducedMotion);
    if (canvas.width !== Math.floor(canvas.clientWidth * renderer.getPixelRatio())) resize();
    renderer.render(scene, camera);
  }

  setAppearance(appearance);
  frameCamera();
  frame = requestAnimationFrame(draw);

  return {
    canvas,
    show(kind) {
      if (creature) pivot.remove(creature.root);
      creature = null;
      if (!kind) return;
      creature = buildMonster(kind);
      creature.pose.alert = 0.5;
      creature.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      pivot.add(creature.root);
      fit();
    },
    spin(by) {
      angle += by;
    },
    setAppearance,
    dispose() {
      cancelAnimationFrame(frame);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
