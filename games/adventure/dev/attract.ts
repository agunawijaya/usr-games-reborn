import './fonts';
import '../src/ui/styles.css';
import '../src/ui/screens.css';
import { themeTokens, type AppearanceState } from '@usr-games/kit';
import game from '../src/index';

/**
 * The Hall's attract book and the poster on the workbench: `?demo=light|dark` plays one attract
 * book; the posters are drawn in both looks at the Hall's card size and the screen's pixel ratio.
 */

const params = new URLSearchParams(location.search);
const look = params.get('demo') === 'dark' ? 'dark' : 'light';
const state = (appearance: 'light' | 'dark'): AppearanceState => ({
  appearance,
  style: 'console',
  theme: 'console',
  tokens: themeTokens({ theme: 'console', appearance, colorBlindPalette: false }),
  accent: '#9b3f2e',
  reducedMotion: params.get('motion') === 'reduce',
});

const box = document.createElement('div');
box.className = 'demo';
document.getElementById('demos')!.append(box);
const handle = game.demo('workbench', state(look));
box.append(handle.element);
handle.setVisible(true);

for (const appearance of ['light', 'dark'] as const) {
  const canvas = document.createElement('canvas');
  const ratio = window.devicePixelRatio;
  canvas.width = Math.round(480 * ratio);
  canvas.height = Math.round(300 * ratio);
  document.getElementById('posters')!.append(canvas);
  game.poster!(canvas, { seed: 'workbench', appearance, width: 480, height: 300, animate: false });
}
Object.assign(window, { __ready: true });
