import './fonts';
import { themeTokens } from '@usr-games/kit';
import game from '../src/index';
import { mountGame } from './game-host';
import { SCENE_NAMES, stageScene } from './hero-scenes';

/**
 * The workbench page. `?game` plays the whole game outside the Hall (see `game-host.ts`);
 * `?scene=hero-classic&look=night` stages one scene with the real studio,
 * board and panels, frozen at `time` seconds (or moving with `live=1`), then sets
 * `window.__sceneReady` for the screenshot runs. `chrome=0` hides the stand-ins for the Hall's
 * own buttons.
 */

declare global {
  interface Window {
    __sceneReady?: boolean;
  }
}

const params = new URLSearchParams(location.search);

function hallChrome(): void {
  if (params.get('chrome') === '0') return;
  const pill = document.createElement('div');
  pill.textContent = 'Pause  Esc';
  pill.style.cssText =
    'position:fixed;top:10px;right:16px;z-index:98;padding:9px 16px;border-radius:999px;border:1px solid #8888;background:#fffd;color:#111;font:600 14px system-ui;white-space:pre';
  document.body.append(pill);
}

async function main(): Promise<void> {
  await document.fonts.ready;
  await Promise.all(
    [
      '600 40px "Fredoka Variable"',
      '750 90px "Bricolage Grotesque Variable"',
      'italic 600 40px "Fraunces Variable"',
      '600 30px "Atkinson Hyperlegible Next"',
      '700 16px "Atkinson Hyperlegible Next"',
      '400 16px "Atkinson Hyperlegible Next"',
      '600 16px "IBM Plex Mono"',
      '400 40px "VT323"',
    ].map((font) => document.fonts.load(font)),
  );
  const app = document.getElementById('app')!;
  if (params.has('game')) {
    mountGame(app);
    window.__sceneReady = true;
    return;
  }
  if (params.has('demo') || params.has('poster')) {
    showAttract(app, params.has('poster'));
    window.__sceneReady = true;
    return;
  }
  const name = params.get('scene') ?? 'hero-classic';
  if (!SCENE_NAMES.includes(name)) {
    app.textContent = `Unknown scene “${name}”. Try: ${SCENE_NAMES.join(', ')}`;
    return;
  }
  if (name !== 'host-closeup') hallChrome();
  await stageScene(app, name, {
    dark: params.get('look') === 'night',
    live: params.get('live') === '1',
    time: Number(params.get('time') ?? '2'),
  });
  window.__sceneReady = true;
}

/** The Hall's attract mode (`?demo`) or the key art (`?poster`), as the Hall would show them. */
function showAttract(app: HTMLElement, poster: boolean): void {
  const dark = params.get('look') !== 'day';
  const appearance = {
    appearance: dark ? 'dark' : 'light',
    style: 'console',
    theme: 'console',
    tokens: themeTokens({
      theme: 'console',
      appearance: dark ? 'dark' : 'light',
      colorBlindPalette: false,
    }),
    accent: '#ff6a55',
    reducedMotion: false,
  } as const;
  if (!poster) {
    app.append(game.demo('workbench', appearance).element);
    return;
  }
  const width = Number(params.get('w') ?? 960);
  const height = Number(params.get('h') ?? 540);
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  canvas.style.cssText = `width:${width}px;height:${height}px;display:block`;
  app.append(canvas);
  game.poster?.(canvas, {
    seed: 'workbench',
    appearance: appearance.appearance,
    width,
    height,
    animate: false,
  });
}

void main();
