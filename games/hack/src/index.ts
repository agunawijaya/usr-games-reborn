import type {
  AppearanceState,
  DemoHandle,
  GameContext,
  GameInstance,
  GameModule,
  PosterHandle,
  PosterOptions,
} from '@usr-games/kit';
import { DeepwickApp, type DevOptions } from './game/app';
import { buildBackdrop } from './game/backdrop';
import { DAY, NIGHT } from './render/looks';
import { quality, setQuality } from './render/quality';
import { createStage } from './render/stage';
import { setWorkAside } from './render/workshop';
import { DEEPWICK_PACKAGES } from './meta/packages';
import './ui/game.css';

/**
 * Deepwick for the Hall: the game; its attract mode (the hero walks into the first cellar room
 * with the pet, and a pair of red eyes opens at the edge of the light); and its poster, the same
 * room held at the moment the eyes are open. Nothing here fetches anything.
 */

declare global {
  interface Window {
    /** Workbench and test overrides; the Hall never sets them. */
    __dwDev?: DevOptions;
  }
}

function mount(host: HTMLElement, context: GameContext): GameInstance {
  const app = new DeepwickApp(host, context, window.__dwDev ?? {});
  return {
    unmount: () => app.destroy(),
    playAgain: () => app.playAgain(),
  };
}

function demo(seed: string, appearance: AppearanceState): DemoHandle {
  const element = document.createElement('div');
  element.className = 'dw-host';
  setQuality('low');
  const stage = createStage(element, { reducedMotion: appearance.reducedMotion });
  const lookOf = (state: AppearanceState) => (state.appearance === 'dark' ? NIGHT : DAY);
  stage.setLook(lookOf(appearance));
  const backdrop = setWorkAside(() =>
    buildBackdrop(stage, lookOf(appearance), `demo-${seed}`, { attract: true }),
  );
  // The preview stays dark until its scene is made, then starts if it is still on show.
  const leaving = new AbortController();
  let ready = false;
  let visible = false;
  void stage.prepare({ signal: leaving.signal }).then((done) => {
    ready = done;
    if (done && visible) stage.start();
  });
  return {
    element,
    setAppearance(state) {
      stage.setLook(lookOf(state));
      backdrop.setLook(lookOf(state));
      stage.reducedMotion = state.reducedMotion;
    },
    setVisible(next) {
      visible = next;
      if (visible && ready) stage.start();
      else stage.stop();
    },
    destroy() {
      leaving.abort();
      backdrop.dispose();
      stage.dispose();
    },
  };
}

/**
 * A still of the attract scene, drawn off screen and copied once. The scene is rendered at the
 * canvas's own pixel size and aspect (the Hall sizes the canvas for the device's pixel ratio), so
 * the picture always fills it edge to edge. It is made in slices: whatever the Hall painted on the
 * canvas stays until the still is ready, some seconds later.
 */
function poster(canvas: HTMLCanvasElement, options: PosterOptions): PosterHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width < 1 || canvas.height < 1) return { stop() {} };
  const leaving = new AbortController();
  let frame = 0;
  const ready = paintStill(canvas.width, canvas.height, options, leaving.signal).then((picture) => {
    if (!picture) return;
    const draw = (zoom: number) => {
      const w = canvas.width * zoom;
      const h = canvas.height * zoom;
      // The Hall may have left its pixel-ratio scale on this context; every draw here is in the
      // canvas's own pixels.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(picture, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    };
    draw(1);
    if (!options.animate) return;
    // Animated, the still only breathes in and out: no second render, no lasting GPU cost.
    const started = performance.now();
    const tick = () => {
      const t = (performance.now() - started) / 1000;
      draw(1 + 0.035 * (1 - Math.cos(t * 0.3)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  });
  return {
    ready,
    stop() {
      leaving.abort();
      cancelAnimationFrame(frame);
    },
  };
}

/** The attract scene as a picture of `width` by `height` pixels, or null if stopped early. */
async function paintStill(
  width: number,
  height: number,
  options: PosterOptions,
  signal: AbortSignal,
): Promise<HTMLCanvasElement | null> {
  const cssWidth = Math.max(1, options.width);
  const cssHeight = (cssWidth * height) / width;
  const host = document.createElement('div');
  host.className = 'dw-host';
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${cssWidth}px;height:${cssHeight}px;pointer-events:none`;
  document.body.append(host);
  const look = options.appearance === 'dark' ? NIGHT : DAY;
  const { stage, backdrop } = inHighQuality(() => {
    const stage = createStage(host, { pixelRatio: width / cssWidth, reducedMotion: true });
    stage.setLook(look);
    const seed = `poster-${options.seed}`;
    const backdrop = setWorkAside(() => buildBackdrop(stage, look, seed, { attract: true }));
    return { stage, backdrop };
  });
  try {
    if (!(await stage.prepare({ signal }))) return null;
    backdrop.settle();
    const picture = document.createElement('canvas');
    picture.width = width;
    picture.height = height;
    picture.getContext('2d')!.drawImage(stage.canvas, 0, 0, width, height);
    return picture;
  } finally {
    backdrop.dispose();
    stage.dispose();
    host.remove();
  }
}

/** Quality is read while a scene is built, so a still can have its own without disturbing a game. */
function inHighQuality<T>(build: () => T): T {
  const { level } = quality;
  setQuality('high');
  try {
    return build();
  } finally {
    setQuality(level);
  }
}

const game: GameModule = { mount, demo, poster, achievements: DEEPWICK_PACKAGES };

export default game;
