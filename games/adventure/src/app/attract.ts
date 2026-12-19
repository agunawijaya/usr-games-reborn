import type { AppearanceState, DemoHandle, PosterHandle, PosterOptions } from '@usr-games/kit';
import { GameBook } from '../book/game';
import { webglAvailable } from '../stage/support';

/**
 * Underfold in the Hall's showcase. The attract mode is the book itself, silent, playing a short
 * journey on its own: into the building, the lamp taken, the magic word (the pages riffle), the
 * lamp lit in the dark (the first light), and on to the bird singing in its chamber; then the book
 * starts again. It stops drawing whenever the Hall says it is out of sight. The poster is the
 * dragon asleep on its rug with smoke curling from its nostril, drawn once off screen.
 */

/** The journey the attract book plays: each line, then how long it lets the page be looked at. */
const DEMO_SCRIPT: readonly (readonly [string, number])[] = [
  ['no', 3.2],
  ['in', 3.4],
  ['take lamp', 2.2],
  ['xyzzy', 3.6],
  ['light lamp', 4.2],
  ['west', 3.6],
  ['west', 6.5],
];

/** A book's own root, laid out for a picture only: no text page, the stage fills the box. */
function pictureRoot(): { root: HTMLElement; stageHost: HTMLElement; pageHost: HTMLElement } {
  const root = document.createElement('div');
  root.className = 'uf-root uf-attract';
  const stageHost = document.createElement('div');
  stageHost.className = 'stage';
  stageHost.setAttribute('aria-hidden', 'true');
  const pageHost = document.createElement('div');
  pageHost.className = 'page-host';
  root.append(stageHost, pageHost);
  return { root, stageHost, pageHost };
}

export function demo(seed: string, appearance: AppearanceState): DemoHandle {
  const { root, stageHost, pageHost } = pictureRoot();
  if (!webglAvailable()) {
    return { element: root, setAppearance() {}, setVisible() {}, destroy: () => root.remove() };
  }
  let look = appearance;
  let visible = true;
  let book: GameBook | null = null;
  let round = 0;

  const begin = () => {
    book?.destroy();
    stageHost.replaceChildren();
    pageHost.replaceChildren();
    const opened = new GameBook(stageHost, pageHost, {
      appearance: look.appearance,
      reducedMotion: look.reducedMotion,
      mode: 'storybook',
      seed: `demo-${seed}-${round++}`,
    });
    book = opened;
    opened.open();
    let step = 0;
    let next = opened.stage.clock.now + 2.4;
    // The script keeps the book's own time, so it waits while the book is out of sight.
    opened.stage.onFrame((now) => {
      if (opened !== book || now < next || opened.busy) return;
      const line = DEMO_SCRIPT[step];
      if (!line) {
        queueMicrotask(begin);
        return;
      }
      opened.command(line[0]);
      next = now + line[1];
      step++;
    });
    if (!visible) opened.stage.stop();
  };
  begin();

  return {
    element: root,
    setAppearance(state) {
      look = state;
      book?.setAppearance(state.appearance);
      book?.setReducedMotion(state.reducedMotion);
    },
    setVisible(shown) {
      visible = shown;
      if (shown) book?.stage.start();
      else book?.stage.stop();
    },
    destroy() {
      book?.destroy();
      book = null;
      root.remove();
    },
  };
}

/** The room the poster shows, and how the engine is set down next door to walk into it. */
const POSTER_ROOM = { from: 69, move: 'south', lamp: 2 } as const;
/** Long enough after arriving that the dragon's eye has opened and a breath of smoke is out. */
const POSTER_MOMENT = 4.6;

/**
 * A still of the dragon's canyon, drawn off screen at the canvas's own pixel size and aspect and
 * copied once, so it fills the canvas edge to edge. Animated, the still only breathes in and out.
 */
export function poster(canvas: HTMLCanvasElement, options: PosterOptions): PosterHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width < 1 || canvas.height < 1 || !webglAvailable()) return { stop() {} };
  // The Hall may have painted stand-in art first and left its pixel-ratio scale on the context.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cssWidth = Math.max(1, options.width);
  const cssHeight = (cssWidth * canvas.height) / canvas.width;
  const { root, stageHost, pageHost } = pictureRoot();
  root.style.cssText = `position:fixed;left:-20000px;top:0;width:${cssWidth}px;height:${cssHeight}px;pointer-events:none`;
  document.body.append(root);
  const picture = document.createElement('canvas');
  picture.width = canvas.width;
  picture.height = canvas.height;
  let book: GameBook | null = null;
  try {
    book = new GameBook(stageHost, pageHost, {
      appearance: options.appearance,
      reducedMotion: false,
      mode: 'storybook',
      seed: `poster-${options.seed}`,
    });
    const { stage } = book;
    stage.renderer.setPixelRatio(canvas.width / cssWidth);
    stage.renderer.setSize(cssWidth, cssHeight, false);
    stage.clock.hold();
    book.open();
    stage.stop();
    book.command('no');
    book.skip();
    book.arrange(
      {
        location: POSTER_ROOM.from,
        carried: [POSTER_ROOM.lamp],
        states: { [POSTER_ROOM.lamp]: 1 },
      },
      POSTER_ROOM.move,
    );
    book.skip();
    stage.draw();
    stage.clock.advance(POSTER_MOMENT);
    book.skip();
    stage.draw();
    picture
      .getContext('2d')!
      .drawImage(stage.renderer.domElement, 0, 0, canvas.width, canvas.height);
  } finally {
    book?.destroy();
    root.remove();
  }
  const draw = (zoom: number) => {
    const w = canvas.width * zoom;
    const h = canvas.height * zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(picture, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  };
  draw(1);
  if (!options.animate) return { stop() {} };
  let frame = 0;
  const started = performance.now();
  const tick = () => {
    const t = (performance.now() - started) / 1000;
    draw(1 + 0.03 * (1 - Math.cos(t * 0.3)));
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return { stop: () => cancelAnimationFrame(frame) };
}
