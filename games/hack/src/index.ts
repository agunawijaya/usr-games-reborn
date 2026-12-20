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
  const backdrop = buildBackdrop(stage, lookOf(appearance), `demo-${seed}`, { attract: true });
  return {
    element,
    setAppearance(state) {
      stage.setLook(lookOf(state));
      backdrop.setLook(lookOf(state));
      stage.reducedMotion = state.reducedMotion;
    },
    setVisible(visible) {
      if (visible) stage.start();
      else stage.stop();
    },
    destroy() {
      backdrop.dispose();
      stage.dispose();
    },
  };
}

/**
 * A still of the attract scene, drawn off screen and copied once. The scene is rendered at the
 * canvas's own pixel size and aspect (the Hall sizes the canvas for the device's pixel ratio), so
 * the picture always fills it edge to edge.
 */
function poster(canvas: HTMLCanvasElement, options: PosterOptions): PosterHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width < 1 || canvas.height < 1) return { stop() {} };
  // The Hall may have painted its stand-in art first and left its pixel-ratio scale on this
  // context; every draw below is in the canvas's own pixels.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cssWidth = Math.max(1, options.width);
  const cssHeight = (cssWidth * canvas.height) / canvas.width;
  const host = document.createElement('div');
  host.className = 'dw-host';
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${cssWidth}px;height:${cssHeight}px;pointer-events:none`;
  document.body.append(host);
  const level = quality.level;
  setQuality('high');
  const picture = document.createElement('canvas');
  picture.width = canvas.width;
  picture.height = canvas.height;
  try {
    const stage = createStage(host, {
      pixelRatio: canvas.width / cssWidth,
      reducedMotion: true,
    });
    const look = options.appearance === 'dark' ? NIGHT : DAY;
    stage.setLook(look);
    const backdrop = buildBackdrop(stage, look, `poster-${options.seed}`, { attract: true });
    backdrop.settle();
    picture.getContext('2d')!.drawImage(stage.canvas, 0, 0, canvas.width, canvas.height);
    backdrop.dispose();
    stage.dispose();
  } finally {
    host.remove();
    setQuality(level);
  }
  const draw = (zoom: number) => {
    const w = canvas.width * zoom;
    const h = canvas.height * zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(picture, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  };
  draw(1);
  if (!options.animate) return { stop() {} };
  // Animated, the still only breathes in and out: no second render, no lasting GPU cost.
  let frame = 0;
  const started = performance.now();
  const tick = () => {
    const t = (performance.now() - started) / 1000;
    draw(1 + 0.035 * (1 - Math.cos(t * 0.3)));
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return { stop: () => cancelAnimationFrame(frame) };
}

const game: GameModule = { mount, demo, poster, achievements: DEEPWICK_PACKAGES };

export default game;
