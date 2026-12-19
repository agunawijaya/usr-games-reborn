import type { Ring, Appearance } from '../../src/rings/ring';
import type { Stage } from '../../src/stage/stage';

/** What a hero frame needs from the page: the stage to draw on and a layer for interface. */
export interface FrameContext {
  stage: Stage;
  overlay: HTMLElement;
  appearance: Appearance;
  params: URLSearchParams;
}

/**
 * One hero frame: a live scene posed at a chosen moment. The clock is held, so `settle` seconds of
 * game time are stepped before the shot and every run gives the same picture.
 */
export interface Composition {
  ring: Ring;
  settle: number;
  update(now: number, delta: number): void;
}

export type ComposeFrame = (context: FrameContext) => Composition | Promise<Composition>;
