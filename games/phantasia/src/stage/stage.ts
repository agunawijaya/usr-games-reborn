import {
  ACESFilmicToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  SRGBColorSpace,
  WebGLRenderer,
  type Scene,
} from 'three';
import { PaintClock } from './clock';
import { PainterlyPipeline, type PaintQuality } from './painterly';

export type QualityLevel = 'high' | 'balanced';

/** What each Quality setting costs: resolution, the brush, grass and particle counts. */
export interface QualityBudget {
  paint: PaintQuality;
  /** Highest device pixel ratio honoured: a sharp screen gets sharp pixels on High. */
  pixelRatioCap: number;
  grassDensity: number;
  particleShare: number;
  shadowSize: number;
}

export const QUALITY: Record<QualityLevel, QualityBudget> = {
  high: {
    paint: { canvasScale: 1, brushRadius: 5.5, detailRadius: 2.4, sharpen: 0.5 },
    pixelRatioCap: 2,
    grassDensity: 1,
    particleShare: 1,
    shadowSize: 2048,
  },
  balanced: {
    paint: { canvasScale: 0.75, brushRadius: 4.2, detailRadius: 1.8, sharpen: 0.4 },
    pixelRatioCap: 1,
    grassDensity: 0.5,
    particleShare: 0.55,
    shadowSize: 1024,
  },
};

export type FrameListener = (now: number, delta: number) => void;

/** The renderer, the painting pipeline and the clock every animation reads. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(38, 16 / 9, 0.2, 420);
  readonly clock = new PaintClock();
  readonly pipeline = new PainterlyPipeline();
  scene: Scene | null = null;
  /** Frames per second over the last second, shown in the preview panel. */
  fps = 0;
  private readonly listeners: FrameListener[] = [];
  // Balanced by default: it holds its pace on integrated graphics. High is offered in Settings.
  private level: QualityLevel = 'balanced';
  private lastFrame = 0;
  private frames = 0;
  private framesSince = 0;

  constructor(private readonly host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.outputColorSpace = SRGBColorSpace;
    // Filmic rolls highlights off gently, the way thick paint never reaches pure white.
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    host.appendChild(this.renderer.domElement);
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }

  onFrame(listener: FrameListener): void {
    this.listeners.push(listener);
  }

  setQuality(level: QualityLevel): void {
    this.level = level;
    this.renderer.setPixelRatio(this.pixelRatio());
    this.pipeline.setQuality(QUALITY[level].paint);
    this.resize();
  }

  private pixelRatio(): number {
    return Math.min(window.devicePixelRatio || 1, QUALITY[this.level].pixelRatioCap);
  }

  start(): void {
    this.lastFrame = performance.now();
    this.framesSince = this.lastFrame;
    this.renderer.setAnimationLoop((time) => this.frame(time));
  }

  /** Stops the loop and lets the GPU go: for a demo leaving the Hall or a poster's one frame. */
  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.scene = null;
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  /** Advances every listener by `delta` and draws; the capture script calls it while time is held. */
  draw(delta: number): void {
    for (const listener of this.listeners) listener(this.clock.now, delta);
    if (this.scene) this.pipeline.render(this.renderer, this.scene, this.camera);
  }

  private frame(time: number): void {
    const delta = this.clock.tick((time - this.lastFrame) / 1000);
    this.lastFrame = time;
    if (!this.clock.held) this.draw(delta);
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
    const ratio = this.renderer.getPixelRatio();
    this.pipeline.setSize(Math.round(width * ratio), Math.round(height * ratio));
    this.camera.aspect = width / height;
    // On narrow screens, widen the view so hero and creature still share the frame.
    this.camera.fov = this.camera.aspect < 1.2 ? 50 : 38;
    this.camera.updateProjectionMatrix();
  }
}
