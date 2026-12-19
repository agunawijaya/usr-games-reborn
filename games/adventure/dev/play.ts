import '../src/ui/styles.css';
import '../src/ui/screens.css';
import './fonts';
import { browserStorage, createSaveSlot } from '@usr-games/kit';
import { GameBook, type Journey, type Mode } from '../src/book/game';
import { RECIPES } from '../src/rooms/recipes';
import { HINT_LADDERS } from '../src/rooms/hints';
import {
  BagDrawer,
  DeathPage,
  HintPanel,
  MapPage,
  Onboarding,
  TitleScreen,
} from '../src/ui/screens';
import { NO_WEBGL, showNotice, webglAvailable } from '../src/stage/support';
import { SoundBook } from '../src/audio/soundbook';
import { applySettings } from '../src/book/apply-settings';
import { Soundtrack, soundState } from '../src/book/soundtrack';
import { DEFAULT_SETTINGS, SettingsPanel, type SettingsValues } from '../src/ui/screens';

/**
 * The book on its own page, before the Hall integration of phase C: the game menu, a journey in
 * Storybook or Classic autosaved after every turn, the map (M), the bag (B), the hint lamp and
 * the death page.
 *
 * `?mode=classic|storybook` and `?fresh` skip the menu and start a journey at once; `?look`,
 * `?seed`, `?motion=reduce` and `?script=take lamp|go west|…` as before.
 */

const params = new URLSearchParams(location.search);
const app = document.getElementById('app')!;
if (!webglAvailable()) {
  showNotice(app, NO_WEBGL);
  throw new Error('WebGL 2 is not available');
}
app.replaceChildren();
// A `look` in the address stands in for the Hall's appearance (the captures set it).
const hallLook =
  params.get('look') === 'dark' ? 'dark' : params.get('look') === 'light' ? 'light' : null;

const saves = createSaveSlot<Journey | null>({
  storage: browserStorage(),
  scope: 'adventure',
  key: 'journey',
  version: 1,
  defaults: () => null,
  isValid: (value): value is Journey | null =>
    value === null || (typeof value === 'object' && (value as Journey).version === 1),
});
const labels = createSaveSlot<Record<number, string>>({
  storage: browserStorage(),
  scope: 'adventure',
  key: 'map-labels',
  version: 1,
  defaults: () => ({}),
  isValid: (value): value is Record<number, string> => typeof value === 'object' && value !== null,
});

const settingsSlot = createSaveSlot<SettingsValues>({
  storage: browserStorage(),
  scope: 'adventure',
  key: 'settings',
  version: 1,
  defaults: () => DEFAULT_SETTINGS,
  isValid: (value): value is SettingsValues => typeof value === 'object' && value !== null,
});
let settings: SettingsValues = { ...DEFAULT_SETTINGS, ...settingsSlot.load() };
if (params.get('motion') === 'reduce') settings = { ...settings, reducedMotion: true };
const reducedMotion = settings.reducedMotion;

// Sound is quiet by default and starts with the reader's first key or click, as browsers require.
const sounds = new SoundBook({ seed: 1977 });
const unlock = () => sounds.unlock();
window.addEventListener('pointerdown', unlock, { once: true });
window.addEventListener('keydown', unlock, { once: true });
const soundtrack = new Soundtrack(sounds);
let currentBook: GameBook | null = null;
applySettings(settings, { book: null, sounds, hall: hallLook });
const look = document.documentElement.dataset.look === 'dark' ? 'dark' : 'light';

/** The settings sheet, laid over whatever host it is shown in. */
function settingsPanel(host: HTMLElement, onClose: () => void): SettingsPanel {
  const panel = new SettingsPanel({
    values: settings,
    onChange: (values) => {
      settings = values;
      settingsSlot.save(values);
      applySettings(values, { book: currentBook, sounds, hall: hallLook });
    },
    onForget: () => {
      saves.save(null);
      labels.save({});
      settingsSlot.save(DEFAULT_SETTINGS);
      location.reload();
    },
    onClose,
    reducedMotion,
  });
  host.append(panel.element);
  return panel;
}

await document.fonts.ready;

function startJourney(mode: Mode, journey: Journey | null, tour: boolean): GameBook {
  app.replaceChildren();
  const stageHost = document.createElement('main');
  stageHost.className = 'stage';
  stageHost.setAttribute('aria-label', 'The pop-up book');
  const pageHost = document.createElement('div');
  pageHost.className = 'page-host';
  app.append(stageHost, pageHost);
  const death = new DeathPage({ reducedMotion, picture: () => stageHost.getBoundingClientRect() });
  const hints = new HintPanel({
    ladders: HINT_LADDERS,
    onHintShown: () => book.noteHintUsed(),
    reducedMotion,
  });
  const map = new MapPage({
    recipes: RECIPES,
    onLabel: (location, label) => labels.update((all) => ({ ...all, [location]: label })),
    onClose: () => book.text.focusCommand(),
    reducedMotion,
  });
  const drawer = new BagDrawer({
    onDrop: (name) => book.command(`drop ${name}`),
    onClose: () => book.text.focusCommand(),
    reducedMotion,
  });
  const book = new GameBook(stageHost, pageHost, {
    appearance: look,
    reducedMotion,
    mode,
    seed: params.get('seed') ?? 'underfold',
    journey: journey ?? undefined,
    onSave: (saved) => saves.save(saved),
    onHintAvailable: (hint) => hints.offer(hint),
    onDeath: (text, answer) =>
      death.show(text, (yes) => {
        death.hide();
        answer(yes);
      }),
    onMoved: (location) => {
      hints.setRoom(location);
      soundtrack.arrive(location, true);
    },
    onEvent: (event) => {
      soundtrack.event(event);
      followSound();
    },
    onCue: (cue) => soundtrack.moment(cue),
  });
  currentBook = book;
  const followSound = () => {
    const view = book.view();
    const here = book.thingsHere();
    const lamp = [...view.carried, ...here].find((thing) => thing.object === 2);
    soundtrack.follow(
      soundState({
        lampTurnsLeft: view.lampTurnsLeft,
        carried: view.carried,
        here,
        lampLit: lamp?.state === 1,
      }),
    );
  };
  // A small settings button on the strip, beside the hint lamp.
  const settingsSheet = settingsPanel(stageHost, () => book.text.focusCommand());
  const gear = document.createElement('button');
  gear.type = 'button';
  gear.className = 'strip-settings';
  gear.setAttribute('aria-label', 'Settings');
  gear.title = 'Settings';
  gear.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M20.04 10.37 L22.71 10.60 L22.71 13.40 L20.04 13.63 L19.58 15.12 L18.83 16.53 L20.56 18.58 L18.58 20.56 L16.53 18.83 L15.16 19.57 L13.63 20.04 L13.40 22.71 L10.60 22.71 L10.37 20.04 L8.88 19.58 L7.47 18.83 L5.42 20.56 L3.44 18.58 L5.17 16.53 L4.43 15.16 L3.96 13.63 L1.29 13.40 L1.29 10.60 L3.96 10.37 L4.42 8.88 L5.17 7.47 L3.44 5.42 L5.42 3.44 L7.47 5.17 L8.84 4.43 L10.37 3.96 L10.60 1.29 L13.40 1.29 L13.63 3.96 L15.12 4.42 L16.53 5.17 L18.58 3.44 L20.56 5.42 L18.83 7.47 L19.57 8.84 Z M12 8.6 A3.4 3.4 0 1 0 12 15.4 A3.4 3.4 0 1 0 12 8.6 Z"/></svg>`;
  gear.addEventListener('click', () => settingsSheet.open());
  pageHost.querySelector('.book-strip')?.append(gear);
  stageHost.append(drawer.element, map.element);
  // The death page is a leaf of the whole book: it turns over the spine from the words page.
  document.body.append(death.element);
  if (mode === 'storybook') pageHost.querySelector('.book-strip')?.append(hints.element);
  book.bag.element.addEventListener('click', () => {
    drawer.render(book.carriedNames().map((name) => ({ name })));
    drawer.toggle();
  });
  window.addEventListener('keydown', (event) => {
    if ((event.target as HTMLElement).closest('input, textarea')) return;
    if (event.key === 'm' || event.key === 'M') {
      map.render({ visited: book.visited(), current: book.view().location, labels: labels.load() });
      map.toggle();
    } else if (event.key === 'b' || event.key === 'B') {
      drawer.render(book.carriedNames().map((name) => ({ name })));
      drawer.toggle();
    }
  });
  book.open();
  applySettings(settings, { book, sounds, hall: hallLook });
  soundtrack.arrive(book.view().location || 1, false);
  followSound();
  book.text.focusCommand();
  if (tour && mode === 'storybook') {
    const onboarding = new Onboarding({
      targets: {
        command: pageHost.querySelector('.entry')!,
        chips: pageHost.querySelector('.chips')!,
        stage: stageHost,
        bag: book.bag.element,
      },
      onDone: () => book.text.focusCommand(),
      reducedMotion,
    });
    document.body.append(onboarding.element);
    onboarding.start();
  }
  Object.assign(window, {
    __game: {
      command: (line: string) => book.command(line),
      skip: () => book.skip(),
      busy: () => book.busy,
      view: () => book.view(),
      lookCloser: (view: string | null) => book.lookCloser(view),
      // Plays a signature moment in the current room with stand-in data, for the captures: riffle,
      // long-riffle, closing, pirate, pirate-rustle, troll-leaves, troll-returns, bridge-collapse,
      // dragon-dies, beanstalk-grows, axe, first-light. False when the room cannot show it.
      moment: (name: string) => book.playMoment(name),
      // Sets the engine up (place, things in hand, fields) and plays one real turn from there.
      arrange: (setup: Parameters<GameBook['arrange']>[0], line: string) =>
        book.arrange(setup, line),
      // Shows a room's page without moving the game, so a moment can be captured where it happens.
      room: (location: number) => book.showRoom(location),
      fps: () => book.stage.fps,
      openMap: () => {
        map.render({
          visited: book.visited(),
          current: book.view().location,
          labels: labels.load(),
        });
        map.open();
      },
      // The recording holds the book's clock and steps it, so every frame is the same on every run.
      hold: () => book.stage.clock.hold(),
      release: () => book.stage.clock.release(),
      advance: (seconds: number) => {
        book.stage.clock.advance(seconds);
        book.stage.draw();
      },
    },
    __ready: true,
  });
  for (const line of (params.get('script') ?? '').split('|').filter(Boolean)) {
    book.command(line);
    book.skip();
  }
  return book;
}

const saved = params.has('fresh') ? null : saves.load();
const asked = params.get('mode');
if (asked === 'classic' || asked === 'storybook' || params.has('fresh')) {
  startJourney(asked === 'classic' ? 'classic' : 'storybook', saved, params.has('tour'));
} else {
  const title = new TitleScreen({
    hasJourney: saved !== null,
    onContinue: () => saved && startJourney(saved.mode, saved, false),
    onNewJourney: (mode) => startJourney(mode, null, true),
    onSlots: () => undefined,
    onSettings: () => titleSettings.open(),
    // Standing alone there is no Hall to go back to; inside the Hall the kit navigates there.
    onBackToHall: () => undefined,
    reducedMotion,
  });
  app.append(title.element);
  const titleSettings = settingsPanel(title.element, () => title.show());
  title.show();
  Object.assign(window, { __ready: true });
}
