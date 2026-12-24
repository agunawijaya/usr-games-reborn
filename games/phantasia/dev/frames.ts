import './frames/page.css';
import '../src/ui/ringward.css';
import './frames/frames.css';
import './fonts';
import { Stage } from '../src/stage/stage';
import type { Appearance } from '../src/rings/ring';
import type { ComposeFrame, Composition } from './frames/composition';
import { bestiary } from './frames/bestiary';
import { coronation } from './frames/coronation';
import { emberFight } from './frames/ember-fight';
import { face } from './frames/faces';
import { heartland } from './frames/heartland';
import { lineup } from './frames/lineup';
import { map } from './frames/map';
import { portrait } from './frames/portrait';
import { seeded } from './frames/seeded';
import { turntable } from './frames/turntable';
import { throneSide } from './frames/throne-side';
import { AdventurerFigure } from '../src/actors/adventurer/figure';

/**
 * The hero-frame page: `?frame=<name>&look=light|dark` builds one live scene, holds its clock,
 * steps it to the chosen moment and sets `window.__ready` for the capture script.
 */
const FRAMES: Record<string, ComposeFrame> = {
  bestiary,
  seeded,
  heartland,
  coronation,
  map,
  face,
  'ember-fight': emberFight,
  lineup,
  portrait,
  turntable,
  'throne-side': throneSide,
};

const params = new URLSearchParams(location.search);
const appearance: Appearance = params.get('look') === 'dark' ? 'dark' : 'light';
const name = params.get('frame') ?? 'lineup';
document.body.dataset.look = appearance;
document.body.dataset.frame = name;

const app = document.getElementById('app')!;
// The game's styles hang on its own root, not on the body, so the page wears the root too.
app.classList.add('rw-root');
app.dataset.look = appearance;
const host = document.createElement('main');
host.className = 'stage';
const overlay = document.createElement('div');
overlay.className = 'hud';
app.append(host, overlay);

const stage = new Stage(host);
stage.setQuality(params.get('quality') === 'high' ? 'high' : 'balanced');
// A still shows open eyes unless a frame asks for a blink.
AdventurerFigure.blinking = params.has('live');
stage.clock.hold();

async function open(): Promise<Composition> {
  const compose = FRAMES[name];
  if (!compose) throw new Error(`no frame called ${name}`);
  const composition = await compose({ stage, overlay, appearance, params });
  const plan = composition.ring.setAppearance(appearance);
  stage.pipeline.setGrade(plan.grade);
  stage.renderer.toneMappingExposure = plan.exposure;
  stage.scene = composition.ring.scene;
  stage.onFrame((now, delta) => composition.update(now, delta));
  return composition;
}

const composition = await open();
stage.start();
// Settle the scene (cloaks, poses, particles) without drawing every step: only the result counts.
const step = 1 / 20;
for (let t = 0; t < composition.settle; t += step) {
  stage.clock.advance(step);
  composition.update(stage.clock.now, step);
}
stage.draw(0);
// `?live` lets the clock run after settling, for measuring frame rates on a real GPU.
if (params.has('live')) stage.clock.release();

Object.assign(window, {
  __frames: {
    advance(seconds: number, steps = Math.max(1, Math.round(seconds * 30))) {
      for (let k = 0; k < steps; k++) {
        stage.clock.advance(seconds / steps);
        stage.draw(seconds / steps);
      }
    },
  },
  __fps: () => stage.fps,
  __ready: true,
});
