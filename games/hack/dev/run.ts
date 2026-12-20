import type { Stage } from '../src/render/stage';

/** Runs a staged scene live, or with `&still` advances it a fixed time and draws one frame. */
export function run(stage: Stage, params: URLSearchParams): void {
  if (!params.has('still')) {
    stage.start();
    return;
  }
  // A settled, repeatable frame: step the world a fixed amount, then draw once.
  stage.advance(Number(params.get('t') ?? 2));
  stage.renderOnce();
}
