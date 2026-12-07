import { paintAudience } from './audience';
import { paintHost, type HostPose } from './host';
import type { StudioLook } from './look';
import { paintDesk, paintLectern, paintPodium, type PodiumState } from './set-pieces';
import { fitSheet, type SheetFit, type StageLayout, visibleSheetRect } from './sheet';
import { paintBackdrop, paintBoardReflection, paintLights, paintSwoosh } from './studio';

/**
 * The studio on screen: a back canvas (set, furniture, Ray, lights), the live layer of text and
 * controls on the shared sheet, and a front canvas for the audience. The still set is painted
 * into a cached layer whenever the window or the show changes; each frame copies it and draws
 * only what moves.
 */

export interface StageScene {
  readonly look: StudioLook;
  readonly layout: StageLayout;
  readonly time: number;
  readonly host: Omit<HostPose, 'x' | 'y' | 'scale'>;
  readonly podiums: readonly PodiumState[];
  /** 0 calm, 1 the full chase of a streak. */
  readonly chase: number;
  /** 0 quiet, 1 the audience on its feet. */
  readonly cheer: number;
  readonly beamTargets: readonly { x: number; y: number }[];
  readonly reducedMotion: boolean;
  /** 0–1 while the board is turning over: motion arcs round its axle. */
  readonly swoosh?: number;
  /** Drawn last, over the audience: confetti and other things that fly in front of everything. */
  readonly effects?: (ctx: CanvasRenderingContext2D) => void;
}

const MAX_PIXEL_RATIO = 2;

export class StageView {
  readonly element: HTMLElement;
  /** The live layer, in sheet coordinates (1920 × 1080). */
  readonly sheet: HTMLElement;
  /** Menus and results, in sheet coordinates, above the audience. */
  readonly overlay: HTMLElement;
  private readonly back: HTMLCanvasElement;
  private readonly front: HTMLCanvasElement;
  private readonly cache = document.createElement('canvas');
  private cacheKey = '';
  private fit: SheetFit = fitSheet(1920, 1080);
  private ratio = 1;

  constructor(host: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'ew-stage';
    this.back = document.createElement('canvas');
    this.back.setAttribute('aria-hidden', 'true');
    this.front = document.createElement('canvas');
    this.front.className = 'ew-stage__front';
    this.front.setAttribute('aria-hidden', 'true');
    this.sheet = document.createElement('div');
    this.sheet.className = 'ew-sheet';
    this.overlay = document.createElement('div');
    this.overlay.className = 'ew-sheet ew-overlay';
    this.element.append(this.back, this.sheet, this.front, this.overlay);
    host.append(this.element);
    this.resize();
  }

  resize(): void {
    const width = Math.max(1, this.element.clientWidth);
    const height = Math.max(1, this.element.clientHeight);
    this.ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    this.fit = fitSheet(width, height);
    for (const canvas of [this.back, this.front, this.cache]) {
      canvas.width = Math.round(width * this.ratio);
      canvas.height = Math.round(height * this.ratio);
    }
    const transform = `translate(${this.fit.offsetX}px, ${this.fit.offsetY}px) scale(${this.fit.scale})`;
    this.sheet.style.transform = transform;
    this.overlay.style.transform = transform;
    this.cacheKey = '';
  }

  render(scene: StageScene): void {
    const key = `${scene.look.name}:${scene.layout.desk ? 'solo' : 'party'}:${this.back.width}x${this.back.height}`;
    if (key !== this.cacheKey) {
      this.paintCache(scene);
      this.cacheKey = key;
    }
    const ctx = this.back.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.cache, 0, 0);
    this.toSheet(ctx);
    paintBoardReflection(ctx, scene.look, scene.layout);
    paintLights(ctx, scene.look, scene.layout, {
      time: scene.time,
      chase: scene.chase,
      targets: scene.beamTargets,
      reducedMotion: scene.reducedMotion,
    });
    if (scene.swoosh) paintSwoosh(ctx, scene.look, scene.layout, scene.swoosh);
    paintDesk(ctx, scene.look, scene.layout);
    const { host, lectern, podiums } = scene.layout;
    paintHost(ctx, scene.look, {
      ...scene.host,
      x: host.collarX,
      y: host.collarY,
      scale: host.scale,
    });
    paintLectern(ctx, scene.look, lectern);
    scene.podiums.forEach((podium, index) => {
      const box = podiums[index];
      if (box) paintPodium(ctx, scene.look, box, podium, scene.time);
    });
    const front = this.front.getContext('2d')!;
    front.setTransform(1, 0, 0, 1, 0, 0);
    front.clearRect(0, 0, this.front.width, this.front.height);
    this.toSheet(front);
    paintAudience(front, scene.look, visibleSheetRect(this.fit), {
      time: scene.time,
      cheer: scene.cheer,
      reducedMotion: scene.reducedMotion,
    });
    scene.effects?.(front);
  }

  /** The current scale from sheet pixels to CSS pixels. */
  get scale(): number {
    return this.fit.scale;
  }

  private paintCache(scene: StageScene): void {
    const ctx = this.cache.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.cache.width, this.cache.height);
    this.toSheet(ctx);
    paintBackdrop(ctx, scene.look, scene.layout, visibleSheetRect(this.fit));
  }

  private toSheet(ctx: CanvasRenderingContext2D): void {
    const s = this.fit.scale * this.ratio;
    ctx.setTransform(s, 0, 0, s, this.fit.offsetX * this.ratio, this.fit.offsetY * this.ratio);
  }
}
