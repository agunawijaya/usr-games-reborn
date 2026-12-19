import { themeTokens, type AppearanceState } from '@usr-games/kit';
import { demo, poster } from '../src/app/showpiece';

/**
 * The Hall's view of Ringward on the workbench: `?show=poster|demo&look=light|dark`. The poster
 * is drawn once at the window's size; the demo runs until `?hold=<seconds>` stops its clock for
 * a capture.
 */
const params = new URLSearchParams(location.search);
const look = params.get('look') === 'dark' ? 'dark' : 'light';
const app = document.getElementById('app')!;
const ready = () => Object.assign(window, { __ready: true });

if (params.get('show') === 'demo') {
  const state: AppearanceState = {
    appearance: look,
    style: 'console',
    theme: 'console',
    tokens: themeTokens({ theme: 'console', appearance: look, colorBlindPalette: false }),
    accent: '#d18ee0',
    reducedMotion: false,
  };
  const handle = demo('workbench', state);
  app.append(handle.element);
  const hold = Number(params.get('hold') ?? '0');
  if (hold > 0) setTimeout(() => (handle.setVisible(false), ready()), hold * 1000);
  else ready();
} else {
  const canvas = document.createElement('canvas');
  canvas.className = 'poster';
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  app.append(canvas);
  poster(canvas, {
    seed: 'workbench',
    appearance: look,
    width: innerWidth,
    height: innerHeight,
    animate: false,
  });
  ready();
}
