import type { Look } from '../render/look';
import type { SceneDraw } from '../render/scenes';
import { FarmView } from '../render/view';

/**
 * The farm canvas and the sheet of panels over it, kept in step: one animation loop draws the
 * current scene every frame on a clock that stops while the game is paused or hidden, and the
 * sheet (1920 × 1080 of DOM) is scaled and centred exactly like the drawing. With reduced
 * motion the scene is drawn once per change, still.
 */

export interface StageScene {
  bales: boolean;
  draw: SceneDraw;
}

export class Stage {
  readonly view: FarmView;
  readonly sheet: HTMLElement;
  private scene: StageScene | null = null;
  private frame = 0;
  private clock = 0;
  private lastTick = 0;
  private paused = false;
  private readonly tickers = new Set<(time: number, dt: number) => void>();

  constructor(
    private readonly host: HTMLElement,
    private readonly look: () => Look,
    private readonly reducedMotion: () => boolean,
  ) {
    this.view = new FarmView(host);
    this.sheet = document.createElement('div');
    this.sheet.className = 'ok-sheet';
    host.append(this.sheet);
  }

  /** Seconds of scene time: the clock every animation reads. */
  get time(): number {
    return this.clock;
  }

  set(scene: StageScene): void {
    this.scene = scene;
    this.kick();
  }

  /** Called every frame while the stage runs, before drawing: runs advance their timelines here. */
  onTick(ticker: (time: number, dt: number) => void): () => void {
    this.tickers.add(ticker);
    return () => this.tickers.delete(ticker);
  }

  pause(): void {
    this.paused = true;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  resume(): void {
    this.paused = false;
    this.kick();
  }

  /** Redraws now (and keeps looping unless motion is reduced). */
  kick(): void {
    if (this.paused) return;
    this.lastTick = performance.now();
    if (this.frame === 0) this.frame = requestAnimationFrame((now) => this.loop(now));
    if (this.reducedMotion()) this.draw();
  }

  place(): void {
    const sheet = this.view.sheet;
    this.sheet.style.transform = `translate(${sheet.x}px, ${sheet.y}px) scale(${sheet.scale})`;
    this.draw();
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.tickers.clear();
    this.sheet.remove();
    this.view.canvas.remove();
  }

  private loop(now: number): void {
    this.frame = 0;
    if (this.paused) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.lastTick) / 1000));
    this.lastTick = now;
    this.clock += dt;
    for (const ticker of [...this.tickers]) ticker(this.clock, dt);
    this.draw();
    // With reduced motion the timelines still run (so play goes on); only idle motion stops.
    if (!this.paused) this.frame = requestAnimationFrame((next) => this.loop(next));
  }

  private draw(): void {
    if (!this.scene || !this.host.isConnected) return;
    const look = this.look();
    const still = this.reducedMotion();
    const scene = this.scene;
    this.view.render({ look, bales: scene.bales }, this.clock, still, (ctx) =>
      scene.draw(ctx, look, this.clock, still),
    );
  }
}
