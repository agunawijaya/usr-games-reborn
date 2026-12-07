import { drawFarmLife, paintFarm } from './farm';
import type { Look } from './look';
import { type Ctx, layer } from './paint';

/**
 * The canvas behind every screen. Everything is laid out on a 1920 × 1080 sheet, scaled to fit
 * the window and centred; the sky and the meadow simply run on past the sheet's edges on other
 * shapes of window. The still farm is painted once per size and look; each frame copies it and
 * draws what moves, then hands the context, already in sheet units, to the scene.
 */

export const SHEET = { width: 1920, height: 1080 };

export interface SheetTransform {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

export function sheetTransform(width: number, height: number): SheetTransform {
  const scale = Math.min(width / SHEET.width, height / SHEET.height);
  return { scale, x: (width - SHEET.width * scale) / 2, y: (height - SHEET.height * scale) / 2 };
}

export interface FarmOptions {
  readonly look: Look;
  readonly bales: boolean;
}

export class FarmView {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: Ctx;
  private width = 0;
  private height = 0;
  private pixelRatio = 1;
  private still: HTMLCanvasElement | null = null;
  private stillKey = '';

  constructor(host: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ok-farm';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.prepend(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
  }

  get sheet(): SheetTransform {
    this.fit();
    return sheetTransform(this.width, this.height);
  }

  private fit(): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (width === this.width && height === this.height && ratio === this.pixelRatio) return;
    this.width = width;
    this.height = height;
    this.pixelRatio = ratio;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.still = null;
  }

  private paintStill(options: FarmOptions): HTMLCanvasElement {
    const key = `${options.look.id}:${options.bales}`;
    if (this.still && this.stillKey === key) return this.still;
    const canvas = layer(this.width * this.pixelRatio, this.height * this.pixelRatio);
    const ctx = canvas.getContext('2d')!;
    const sheet = sheetTransform(this.width, this.height);
    ctx.scale(this.pixelRatio, this.pixelRatio);
    ctx.translate(sheet.x, sheet.y);
    ctx.scale(sheet.scale, sheet.scale);
    paintFarm(ctx, options.look, { bales: options.bales });
    this.still = canvas;
    this.stillKey = key;
    return canvas;
  }

  /** Draws the farm and then the scene, which receives the context in sheet units. */
  render(
    options: FarmOptions,
    time: number,
    stillMotion: boolean,
    scene: (ctx: Ctx) => void,
  ): void {
    this.fit();
    const ctx = this.ctx;
    const still = this.paintStill(options);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(still, 0, 0);
    const sheet = sheetTransform(this.width, this.height);
    ctx.setTransform(
      this.pixelRatio * sheet.scale,
      0,
      0,
      this.pixelRatio * sheet.scale,
      this.pixelRatio * sheet.x,
      this.pixelRatio * sheet.y,
    );
    drawFarmLife(ctx, options.look, time, stillMotion);
    scene(ctx);
    if (options.look.dark) this.vignette(ctx, options.look);
  }

  private vignette(ctx: Ctx, look: Look): void {
    const gradient = ctx.createRadialGradient(960, 560, 500, 960, 560, 1250);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, look.vignette);
    ctx.fillStyle = gradient;
    ctx.fillRect(-400, -200, 2720, 1480);
  }
}
