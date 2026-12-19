import {
  Color,
  Fog,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';

/**
 * The renderer and the book's clock. The clock normally follows the display, but the capture
 * script can take it over and step it by hand, so a frame halfway through a page turn is the same
 * frame on every run.
 */
export class BookClock {
  /** Seconds since the book was opened. */
  now = 0;
  private manual = false;

  tick(realSeconds: number): void {
    // A long stall (a background tab) must not make every animation jump to its end.
    if (!this.manual) this.now += Math.min(realSeconds, 1 / 20);
  }

  /** Stops following the display; only `advance` moves time from now on. */
  hold(): void {
    this.manual = true;
  }

  release(): void {
    this.manual = false;
  }

  advance(seconds: number): void {
    this.now += seconds;
  }

  get held(): boolean {
    return this.manual;
  }
}

export type FrameListener = (now: number) => void;

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(34, 16 / 9, 0.1, 260);
  readonly clock = new BookClock();
  private readonly listeners: FrameListener[] = [];
  private readonly sizing: ResizeObserver;
  private lastFrame = 0;
  private frames = 0;
  private framesSince = 0;
  /** Frames per second over the last second, shown in the preview panel. */
  fps = 0;

  constructor(private readonly host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    // Neutral keeps paper colours close to what was mixed; filmic curves would muddy the creams.
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.scene.background = new Color(0x000000);
    this.scene.fog = new Fog(0x000000, 34, 90);
    host.appendChild(this.renderer.domElement);
    this.sizing = new ResizeObserver(() => this.resize());
    this.sizing.observe(host);
    this.resize();
  }

  onFrame(listener: FrameListener): void {
    this.listeners.push(listener);
  }

  setAir(background: number, fog: number): void {
    (this.scene.background as Color).setHex(background);
    (this.scene.fog as Fog).color.setHex(fog);
  }

  /** How far paper fades into the air: near where the fade starts, far where it is complete. */
  setHaze(near: number, far: number): void {
    const fog = this.scene.fog as Fog;
    fog.near = near;
    fog.far = far;
  }

  start(): void {
    this.lastFrame = performance.now();
    this.framesSince = this.lastFrame;
    this.renderer.setAnimationLoop((time) => this.frame(time));
  }

  /** Stops drawing until `start` (an attract book scrolled out of sight). */
  stop(): void {
    this.renderer.setAnimationLoop(null);
  }

  /** Stops drawing for good and gives the GPU its memory back, when the book is closed. */
  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.sizing.disconnect();
    this.listeners.length = 0;
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /** Draws one frame at the clock's current time; the capture script uses it while time is held. */
  draw(): void {
    for (const listener of this.listeners) listener(this.clock.now);
    this.renderer.render(this.scene, this.camera);
  }

  private frame(time: number): void {
    this.clock.tick((time - this.lastFrame) / 1000);
    this.lastFrame = time;
    this.draw();
    this.frames++;
    if (time - this.framesSince >= 1000) {
      this.fps = (this.frames * 1000) / (time - this.framesSince);
      this.frames = 0;
      this.framesSince = time;
    }
  }

  private resize(): void {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    // On narrow stages, widen the view so the room still fits side to side.
    this.camera.fov = this.camera.aspect < 1.1 ? 42 : 34;
    this.camera.updateProjectionMatrix();
  }
}
