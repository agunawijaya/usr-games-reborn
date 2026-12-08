import '../src/ui/styles.css';
import './fonts';
import { browserPreferences, browserStorage, createSettingsStore } from '@usr-games/kit';
import type { MoveId } from '../src/combat/duel';
import { Preview } from '../src/preview/preview';
import type { RingId } from '../src/rings/ring';

/**
 * The style preview on its own page. Appearance and motion start from the player's kit settings
 * (the ones the Hall uses) and follow them live; the preview panel can override both.
 * `?look=light|dark`, `?motion=reduce`, `?quality=balanced` and `?scene=1|2|3` force a start
 * state for the capture script, and `?hold` starts with the clock stopped.
 */

const params = new URLSearchParams(location.search);
const settings = createSettingsStore({
  storage: browserStorage(),
  environment: browserPreferences(),
});
const resolved = settings.resolved();
const look = params.get('look');
const appearance = look === 'dark' || look === 'light' ? look : resolved.appearance;
const reducedMotion = params.get('motion') === 'reduce' || resolved.reducedMotion;
const scenes: Record<string, RingId> = { '1': 'heartland', '2': 'ember-wood', '3': 'last-mile' };

const app = document.getElementById('app')!;
const stageHost = document.createElement('main');
stageHost.className = 'stage';
stageHost.setAttribute('aria-label', 'Phantasia style preview');
app.append(stageHost);

const preview = new Preview(stageHost, app, {
  appearance,
  reducedMotion,
  quality: params.get('quality') === 'balanced' ? 'balanced' : 'high',
});
if (!look) settings.subscribe((state) => preview.setAppearance(state.appearance));
if (params.has('hold')) preview.stage.clock.hold();
preview.start(scenes[params.get('scene') ?? '1'] ?? 'heartland');

/** Hooks for the capture script and the smoke test: drive the preview and hold its clock. */
const hooks = {
  hold: () => preview.stage.clock.hold(),
  release: () => preview.stage.clock.release(),
  advance: (seconds: number, steps = 1) => {
    for (let k = 0; k < steps; k++) {
      preview.stage.clock.advance(seconds / steps);
      preview.stage.draw(seconds / steps);
    }
  },
  skip: () => preview.skip(),
  jump: (ring: RingId) => preview.jump(ring),
  propose: (x: number, z: number) => preview.propose({ x, z }, false),
  confirm: () => preview.confirm(),
  walkTo: (x: number, z: number) => preview.walkTo({ x, z }),
  map: (open: boolean) => preview.toggleMap(open),
  travel: (ring: RingId) => preview.travel(ring),
  play: (move: MoveId) => preview.play(move),
  choose: (choice: 'cross' | 'turn') => preview.choose(choice),
  replayEncounter: () => preview.replayEncounter(),
  look: (value: 'light' | 'dark') => preview.setAppearance(value),
  painterly: (on: boolean) => preview.setPainterly(on),
  quality: (level: 'high' | 'balanced') => preview.setQuality(level),
  hidePanel: () => document.body.classList.add('hide-panel'),
  state: () => preview.snapshot(),
  fps: () => preview.stage.fps,
};
Object.assign(window, { __phantasia: hooks, __ready: true, __stage: preview.stage });
