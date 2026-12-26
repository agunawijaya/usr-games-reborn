import * as THREE from 'three';
import type { Look } from './looks';
import { createPost, type Post } from './post';
import { quality } from './quality';
import { breathe, finishWork, type FinishOptions } from './workshop';

/**
 * The renderer, scene, camera and finishing passes, sized to a host element. Scenes (the game,
 * the hero frames, the Journal's turntables) put their content in `scene` and drive the camera;
 * the stage owns the frame loop so pausing and reduced motion work the same everywhere.
 */
export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  post: Post;
  ambient: THREE.HemisphereLight;
  canvas: HTMLCanvasElement;
  setLook(look: Look): void;
  /** Called every frame with elapsed seconds and the frame's delta. */
  /** Returns a function that takes the callback off the frame loop again. */
  onFrame(callback: (time: number, dt: number) => void): () => void;
  /** Moves the world on by `seconds` in 60 Hz steps without drawing (for stills). */
  advance(seconds: number): void;
  /**
   * Finishes a scene built with `setWorkAside` and readies it for the graphics card (textures
   * uploaded, shaders compiled), all without holding the page up. Resolves to false if stopped.
   */
  prepare(options?: FinishOptions): Promise<boolean>;
  /** Draws exactly one frame now (for stills and tests). */
  renderOnce(): void;
  /**
   * Shadow maps are cached: they are redrawn only when a watched light moves or when something
   * casting a shadow moves (the game calls `invalidateShadows` after each turn's moves).
   */
  watchShadowLight(light: THREE.Light): void;
  invalidateShadows(): void;
  start(): void;
  stop(): void;
  reducedMotion: boolean;
  dispose(): void;
}

/** How far a shadowed light moves (in tiles) before its shadows are redrawn. */
const SHADOW_MOVE = 0.02;

export interface StageOptions {
  pixelRatio?: number;
  shadows?: boolean;
  reducedMotion?: boolean;
}

export function createStage(host: HTMLElement, options: StageOptions = {}): Stage {
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(
    options.pixelRatio ??
      Math.min(quality.pixelRatioCap, window.devicePixelRatio) * quality.renderScale,
  );
  renderer.shadowMap.enabled = options.shadows ?? true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.classList.add('dw-world');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  host.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 80);
  const ambient = new THREE.HemisphereLight(0x1c2638, 0x050404, 0.1);
  scene.add(ambient);
  const post = createPost(renderer, scene, camera);

  const frames: ((time: number, dt: number) => void)[] = [];
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const watched: { light: THREE.Light; last: THREE.Vector3 }[] = [];
  const probe = new THREE.Vector3();
  const checkShadows = () => {
    for (const entry of watched) {
      entry.light.getWorldPosition(probe);
      if (probe.distanceToSquared(entry.last) > SHADOW_MOVE * SHADOW_MOVE) {
        entry.last.copy(probe);
        renderer.shadowMap.needsUpdate = true;
      }
    }
  };
  const clock = new THREE.Clock(false);
  let running = false;
  let disposed = false;
  let handle = 0;

  const resize = () => {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    post.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  let elapsed = 0;
  const frame = () => {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    elapsed += dt;
    for (const callback of frames) callback(elapsed, dt);
    checkShadows();
    post.render(elapsed, !stage.reducedMotion);
    if (running) handle = requestAnimationFrame(frame);
  };

  const stage: Stage = {
    renderer,
    scene,
    camera,
    post,
    ambient,
    canvas,
    reducedMotion: options.reducedMotion ?? false,
    setLook(look) {
      scene.background = new THREE.Color(look.background);
      scene.fog = new THREE.FogExp2(look.fog.colour, look.fog.density);
      ambient.color.setHex(look.ambient.sky);
      ambient.groundColor.setHex(look.ambient.ground);
      ambient.intensity = look.ambient.intensity;
      renderer.toneMappingExposure = look.exposure;
      post.setLook(look);
    },
    onFrame(callback) {
      frames.push(callback);
      return () => {
        const index = frames.indexOf(callback);
        if (index >= 0) frames.splice(index, 1);
      };
    },
    advance(seconds) {
      for (let t = 0; t < seconds; t += 1 / 60) {
        elapsed += 1 / 60;
        for (const callback of frames) callback(elapsed, 1 / 60);
      }
    },
    async prepare(options = {}) {
      const stopped = () => options.signal?.aborted || disposed;
      if (!(await finishWork(options)) || stopped()) return false;
      for (const texture of texturesIn(scene)) {
        await breathe();
        if (stopped()) return false;
        renderer.initTexture(texture);
      }
      // One tick first: it decides which lights are on, and shaders are compiled for the lights.
      for (const callback of frames) callback(elapsed, 0);
      // Compiled for the target the scene is drawn into; the screen itself needs other shaders.
      renderer.setRenderTarget(post.composer.readBuffer);
      const compiled = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await compiled;
      return !stopped();
    },
    renderOnce() {
      for (const callback of frames) callback(elapsed, 0);
      renderer.shadowMap.needsUpdate = true;
      post.render(elapsed, false);
    },
    watchShadowLight(light) {
      watched.push({ light, last: new THREE.Vector3(Infinity, Infinity, Infinity) });
    },
    invalidateShadows() {
      renderer.shadowMap.needsUpdate = true;
    },
    start() {
      if (running) return;
      running = true;
      clock.start();
      handle = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(handle);
      clock.stop();
    },
    dispose() {
      disposed = true;
      stage.stop();
      observer.disconnect();
      renderer.dispose();
      canvas.remove();
    },
  };
  return stage;
}

function texturesIn(scene: THREE.Scene): Set<THREE.Texture> {
  const textures = new Set<THREE.Texture>();
  scene.traverse((object) => {
    const { material } = object as THREE.Mesh;
    for (const one of Array.isArray(material) ? material : [material])
      for (const value of Object.values(one ?? {}))
        if (value instanceof THREE.DataTexture) textures.add(value);
  });
  return textures;
}
