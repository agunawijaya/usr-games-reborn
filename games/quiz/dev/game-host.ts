import {
  type AppearanceState,
  browserStorage,
  createSaveSlot,
  createSynth,
  dailyNumber,
  dailySeed,
  DEFAULT_SETTINGS,
  type GameContext,
  type GameScreen,
  localDateKey,
  memoryStorage,
  type PauseMenuItem,
  composeShare,
  shareText,
  themeTokens,
} from '@usr-games/kit';
import { allSubjects, directionsOf } from '../src/app/shelf';
import { directionKey } from '../src/engine/directions';
import game from '../src/index';

/**
 * The game on the workbench, outside the Hall: a small stand-in for the Hall's context, with
 * Escape pausing (or leaving from the game menu) the way the Hall's player does, so the whole
 * game can be played on port 5299. `?appearance=dark|light` forces a look, `?reduced=1` asks
 * for reduced motion, `?date=` sets the Daily's date, `?fresh=1` starts with empty saves,
 * `?sample=1` fills the records for pictures; results, packages, shares and navigation go to the
 * console and to `window.__ewLog` for the browser tests, and `window.__ewPause` pauses as the
 * Hall would.
 */

declare global {
  interface Window {
    __ewLog?: { kind: string; value: unknown }[];
    __ewPause?: () => void;
    __ewItems?: () => readonly PauseMenuItem[];
    __ewAppearance?: (dark: boolean) => void;
  }
}

/** A lived-in save for documentation pictures: records, some learning and a Daily already played. */
function seedSample(storage: ReturnType<typeof memoryStorage>, today: string): void {
  const slot = <T>(key: string, value: T) =>
    createSaveSlot({
      storage,
      scope: 'quiz-workbench',
      key,
      version: 1,
      defaults: () => value,
    }).save(value);
  slot('records', {
    rights: 412,
    reversedRights: 96,
    forgiven: 23,
    reveals: 31,
    classicRounds: 14,
    bestClassicPercent: 95,
    learnAnswers: 180,
    blitzRounds: 6,
    bestBlitzScore: 2140,
    bestBlitzRights: 17,
    parties: 2,
    bardLines: 4,
    quipsHeard: [],
  });
  slot('prefs', {
    answerMode: 'typed',
    classicLength: 20,
    lastSubject: 'capitals-europe',
    lastAsk: 0,
    lastAnswer: 1,
    partyMode: 'choice',
    partyRounds: 5,
    partyNames: ['Mia', 'Theo', 'Priya', 'Juno'],
    partyPlayers: 4,
    chatter: 'full',
  });
  slot('daily', {
    '2026-12-03': {
      number: 94,
      rights: 8,
      reversedRights: 3,
      seconds: 104,
      cells: [
        'typed',
        'typed',
        'choice',
        'typed',
        'wrong',
        'typed',
        'typed',
        'choice',
        'typed',
        'wrong',
      ],
    },
  });
  // Some learning done: the first ways round of a dozen subjects, further along the earlier on the
  // shelf, so the mastery wall has tiles at every stage.
  const learn: Record<
    string,
    Record<string, { box: number; due: string; seen: number; right: number }>
  > = {};
  allSubjects()
    .slice(0, 12)
    .forEach((subject, s) => {
      directionsOf(subject)
        .slice(0, 3)
        .forEach((direction, d) => {
          const cards: Record<string, { box: number; due: string; seen: number; right: number }> =
            {};
          direction.items.forEach((item, i) => {
            const box = Math.max(0, Math.min(5, 5 - s / 2.5 - d * 1.5 + ((i * 7) % 3) - 1));
            cards[item.key] = {
              box: Math.round(box),
              due: today,
              seen: 3,
              right: Math.min(3, Math.round(box)),
            };
          });
          learn[directionKey(direction)] = cards;
        });
    });
  slot('learn', learn);
}

export function mountGame(host: HTMLElement): void {
  const params = new URLSearchParams(location.search);
  let forced = params.get('appearance');
  const media = matchMedia('(prefers-color-scheme: dark)');
  const log: { kind: string; value: unknown }[] = [];
  window.__ewLog = log;
  const storage =
    params.get('fresh') === '1' || params.get('sample') === '1'
      ? memoryStorage()
      : browserStorage();
  if (params.get('sample') === '1')
    seedSample(storage as ReturnType<typeof memoryStorage>, params.get('date') ?? localDateKey());
  const appearance = (): AppearanceState => {
    const dark = forced ? forced === 'dark' : media.matches;
    return {
      appearance: dark ? 'dark' : 'light',
      style: 'console',
      theme: 'console',
      tokens: themeTokens({
        theme: 'console',
        appearance: dark ? 'dark' : 'light',
        colorBlindPalette: false,
      }),
      accent: '#ff6a55',
      reducedMotion:
        params.get('reduced') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  };
  const synth = createSynth({ getVolume: () => 0.35, isMuted: () => params.get('mute') === '1' });
  const appearanceListeners = new Set<(state: AppearanceState) => void>();
  const pauseListeners = new Set<() => void>();
  const resumeListeners = new Set<() => void>();
  let onTitle = false;
  let screen: GameScreen = 'play';
  let paused = false;
  let items: readonly PauseMenuItem[] = [];
  window.__ewItems = () => items;
  window.__ewAppearance = (dark) => {
    forced = dark ? 'dark' : 'light';
    appearanceListeners.forEach((listener) => listener(appearance()));
  };
  const pauseNote = document.createElement('div');
  pauseNote.dataset.testid = 'workbench-pause';
  pauseNote.style.cssText =
    'position:fixed;inset:auto 16px 16px auto;z-index:99;padding:10px 14px;border-radius:10px;background:#111;color:#fff;font:600 14px system-ui;display:none';
  document.body.append(pauseNote);
  // Where the Hall puts its own buttons, so the layout can be judged as it will be seen.
  const chromeStyle =
    'position:fixed;top:10px;z-index:98;padding:9px 14px;border-radius:999px;border:1px solid #8888;background:#fffc;color:#111;font:600 14px system-ui;cursor:pointer';
  const corner = document.createElement('button');
  corner.textContent = '← Back to the Hall  Esc';
  corner.style.cssText = `${chromeStyle};left:16px`;
  const pauseButton = document.createElement('button');
  pauseButton.textContent = 'Pause  Esc';
  pauseButton.dataset.testid = 'workbench-pause-button';
  pauseButton.style.cssText = `${chromeStyle};right:16px`;
  pauseButton.addEventListener('click', () => togglePause());
  if (params.get('chrome') !== '0') document.body.append(corner, pauseButton);
  media.addEventListener('change', () => appearanceListeners.forEach((l) => l(appearance())));

  const togglePause = () => {
    paused = !paused;
    pauseNote.style.display = paused ? 'block' : 'none';
    pauseNote.textContent = `Paused · items: ${items.map((i) => i.label).join(', ') || 'none'} · Esc resumes`;
    (paused ? pauseListeners : resumeListeners).forEach((l) => l());
  };
  window.__ewPause = togglePause;

  const context: GameContext = {
    gameId: 'quiz',
    settings: () => DEFAULT_SETTINGS,
    appearance,
    onAppearanceChange(listener) {
      appearanceListeners.add(listener);
      return () => appearanceListeners.delete(listener);
    },
    onSettingsChange: () => () => {},
    audio: synth,
    save: ({ key, version, defaults, migrations }) =>
      createSaveSlot({ storage, scope: 'quiz-workbench', key, version, defaults, migrations }),
    daily: {
      number: () => dailyNumber(params.get('date') ?? undefined),
      seed: () => dailySeed('quiz', params.get('date') ?? undefined),
      dateKey: () => params.get('date') ?? localDateKey(),
    },
    reportResult(result) {
      log.push({ kind: 'result', value: result });
      console.warn('[workbench] result', JSON.stringify(result));
      return { xpGained: 24, packagesInstalled: [], rankChange: null, cronJobsCompleted: [] };
    },
    installPackage(id) {
      log.push({ kind: 'package', value: id });
      console.warn('[workbench] package', id);
      return true;
    },
    share: async (input) => {
      log.push({ kind: 'share', value: input });
      return shareText(typeof input === 'string' ? input : composeShare(input)).catch(
        () => 'unavailable' as const,
      );
    },
    pauseMenuItems(next) {
      items = next;
    },
    onPause(listener) {
      pauseListeners.add(listener);
      return () => pauseListeners.delete(listener);
    },
    onResume(listener) {
      resumeListeners.add(listener);
      return () => resumeListeners.delete(listener);
    },
    setOnTitleScreen(value) {
      context.setScreen(value ? 'title' : 'play');
    },
    setScreen(next) {
      screen = next;
      onTitle = next === 'title';
      corner.hidden = !onTitle;
      pauseButton.hidden = onTitle;
      log.push({ kind: 'title', value: onTitle });
    },
    // The workbench agrees to every question unless the page is opened with ?confirm=no.
    confirm: async (question) => {
      log.push({ kind: 'confirm', value: question.title });
      return params.get('confirm') !== 'no';
    },
    openSettings: () => console.warn('[workbench] Hall settings would open here'),
    forgetData: async () => true,
    navigate: (to) => {
      log.push({ kind: 'navigate', value: to });
      console.warn('[workbench] navigate', to);
    },
  };

  // Registered before the game mounts, as the Hall's own listener is: Escape pauses during
  // play and leaves from the game menu; the game's own pages catch it first on their element.
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    // On a page Escape is the game's: it steps back itself.
    if (screen === 'page') return;
    event.preventDefault();
    if (onTitle) {
      log.push({ kind: 'navigate', value: 'hall' });
      return;
    }
    togglePause();
  });
  void game.mount(host, context);
}
