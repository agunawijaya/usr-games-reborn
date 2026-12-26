import type { AppearanceState } from '@usr-games/kit';
import game from '../src/index';

/**
 * Workbench views of what the Hall shows without starting the game: `?demo` runs the attract
 * mode full size; `?poster` draws the poster into a canvas the size of the window, or `&w=…&h=…`
 * in CSS pixels, at the device's pixel ratio. `appearance=light` shows Day; `reduced` turns on
 * reduced motion.
 */
export async function mountShowpiece(host: HTMLElement, params: URLSearchParams): Promise<void> {
  const appearance = params.get('appearance') === 'light' ? 'light' : 'dark';
  if (params.has('poster')) {
    // Like the Hall: a canvas sized for the device's pixel ratio, already painted once through a
    // scaled context, then handed to the game. Without `w` and `h` it fills the window.
    const width = Number(params.get('w') ?? innerWidth);
    const height = Number(params.get('h') ?? innerHeight);
    const ratio = devicePixelRatio;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.cssText = `width:${width}px;height:${height}px;display:block`;
    canvas.className = 'dw-poster';
    host.append(canvas);
    const stand = canvas.getContext('2d')!;
    stand.setTransform(ratio, 0, 0, ratio, 0, 0);
    // A colour no scene has, so a test can see whether any of the stand-in is left.
    stand.fillStyle = '#ff00ff';
    stand.fillRect(0, 0, width, height);
    const options = { seed: 'workbench', appearance, width, height, animate: false } as const;
    const poster = game.poster?.(canvas, options);
    if (poster) await poster.ready;
    return;
  }
  // The demo reads only the appearance and the motion preference; the rest is the Hall's.
  const state = { appearance, reducedMotion: params.has('reduced') } as AppearanceState;
  const handle = game.demo('workbench', state);
  handle.element.style.cssText = 'position:absolute;inset:0';
  host.append(handle.element);
  handle.setVisible(true);
}
