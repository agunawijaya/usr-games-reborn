import '../src/ui/styles.css';
import './fonts';
import { browserPreferences, browserStorage, createSettingsStore } from '@usr-games/kit';
import { Book } from '../src/book/book';
import { BROKEN_START, NO_WEBGL, showNotice, webglAvailable } from '../src/stage/support';
import type { PreviewToggles } from '../src/ui/overlays';

/**
 * The style preview on its own page. Appearance and motion start from the player's settings in
 * the kit (the same ones the Hall uses) and follow them live; the preview panel can override both.
 * `?look=light|dark` and `?motion=reduce` force a start state for the capture script, and
 * `?hold` stops the clock (see below).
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

const app = document.getElementById('app')!;
// The book's styles are scoped to its root (as inside the Hall).
app.classList.add('uf-root');
if (!webglAvailable()) {
  showNotice(app, NO_WEBGL);
  throw new Error('WebGL 2 is not available');
}
window.addEventListener('error', () => {
  if (!(window as { __ready?: boolean }).__ready) showNotice(app, BROKEN_START);
});
app.replaceChildren();
const stageHost = document.createElement('main');
stageHost.className = 'stage';
stageHost.setAttribute('aria-label', 'The pop-up book');
const pageHost = document.createElement('div');
pageHost.className = 'page-host';
app.append(stageHost, pageHost);

const book = new Book(stageHost, pageHost, { appearance, reducedMotion });
if (!look) settings.subscribe((state) => book.setAppearance(state.appearance));
// `?hold` starts with the clock stopped, so the recording can step the opening frame by frame.
if (params.has('hold')) book.stage.clock.hold();
book.open();
book.text.focusCommand();

/** Hooks for the capture script and the smoke test: drive the book and hold its clock. */
const hooks = {
  command: (text: string) => book.command(text),
  hold: () => book.stage.clock.hold(),
  release: () => book.stage.clock.release(),
  advance: (seconds: number) => {
    book.stage.clock.advance(seconds);
    book.stage.draw();
  },
  skip: () => book.skip(),
  busy: () => book.busy,
  state: () => book.state(),
  fps: () => book.stage.fps,
  set: (name: keyof PreviewToggles, on: boolean) => book.setToggle(name, on),
};
Object.assign(window, { __book: hooks, __ready: true });
