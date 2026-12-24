import {
  type AppearanceState,
  browserStorage,
  composeShare,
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
  shareText,
  STORAGE_PREFIX,
  themeTokens,
} from '@usr-games/kit';
import game from '../src/index';
import type { DevOptions } from '../src/app/app';
import type { RandomSource } from '../src/engine';
import fullRandom from '../src/engine/fixtures/full.random.txt?raw';

/**
 * The original's dice for the whole 350-point game (seed 1), as the differential test replays
 * them; with them the book plays `full.commands.txt` exactly as the C program did.
 */
function replayed(logged: string): RandomSource {
  const results = logged
    .trim()
    .split(/\r?\n/)
    .map((line) => Number(line.trim().split(/\s+/)[1]));
  let next = 0;
  return { ran: (range: number) => Math.min(range - 1, results[next++] ?? 0) };
}

/**
 * Underfold on the workbench (`dev/play.html`), outside the Hall: a small stand-in for the
 * Hall's context, with Escape pausing during play (or leaving from the title) as the Hall does.
 *
 * - `?look=dark|light` forces the appearance, `?motion=reduce` asks for reduced motion.
 * - `?mode=classic|storybook` starts a journey at once, resuming a save; `?fresh` starts a new
 *   one in memory storage, so nothing is read or written; `?seed=`, `?script=take lamp|go west`
 *   and `?tour` as before. `?chrome=1` shows a stand-in pause button where the Hall puts its own.
 *
 * Results, packages, navigation and pauses go to `window.__ugLog`; `window.__ugPause()` pauses as
 * the Hall would.
 */

declare global {
  interface Window {
    __ugLog?: { kind: string; value: unknown }[];
    __ugPause?: () => void;
    __ugItems?: () => readonly PauseMenuItem[];
  }
}

export function mountGame(host: HTMLElement): void {
  const params = new URLSearchParams(location.search);
  const media = matchMedia('(prefers-color-scheme: dark)');
  const log: { kind: string; value: unknown }[] = [];
  window.__ugLog = log;
  const script = (params.get('script') ?? '').split('|').filter(Boolean);
  const mode = params.get('mode');
  const dev: DevOptions = {
    hooks: true,
    ...(mode === 'classic' || mode === 'storybook' ? { mode } : {}),
    ...(params.has('fresh') ? { fresh: true } : {}),
    ...(params.has('seed') ? { seed: params.get('seed')! } : {}),
    ...(params.has('tour') ? { tour: true } : {}),
    ...(params.get('motion') === 'reduce' ? { reducedMotion: true } : {}),
    ...(script.length > 0 ? { script } : {}),
    ...(params.get('replay') === 'full' ? { random: replayed(fullRandom) } : {}),
  };
  window.__ufDev = dev;

  const storage = params.has('fresh') ? memoryStorage() : browserStorage();
  const forced = params.get('look');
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
      accent: '#c9a45a',
      reducedMotion:
        params.get('motion') === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  };
  const appearanceListeners = new Set<(state: AppearanceState) => void>();
  const pauseListeners = new Set<() => void>();
  const resumeListeners = new Set<() => void>();
  media.addEventListener('change', () => appearanceListeners.forEach((l) => l(appearance())));
  let onTitle = false;
  let screen: GameScreen = 'play';
  let paused = false;
  let items: readonly PauseMenuItem[] = [];
  window.__ugItems = () => items;

  const pauseNote = document.createElement('div');
  pauseNote.dataset.testid = 'workbench-pause';
  pauseNote.style.cssText =
    'position:fixed;inset:auto 16px 16px auto;z-index:99;padding:10px 14px;border-radius:10px;background:#111;color:#fff;font:600 14px system-ui;display:none';
  document.body.append(pauseNote);
  const togglePause = () => {
    paused = !paused;
    pauseNote.style.display = paused ? 'block' : 'none';
    pauseNote.textContent = `Paused · ${items.map((i) => i.label).join(' · ') || 'no items'} · Esc resumes`;
    (paused ? pauseListeners : resumeListeners).forEach((l) => l());
  };
  window.__ugPause = togglePause;
  // Off unless asked for: it would sit over the book's own strip in every capture.
  const pauseButton = document.createElement('button');
  pauseButton.textContent = 'Pause  Esc';
  pauseButton.style.cssText =
    'position:fixed;top:14px;right:16px;z-index:98;padding:9px 14px;border-radius:999px;border:1px solid #8888;background:#fffc;color:#111;font:600 14px system-ui;cursor:pointer';
  pauseButton.addEventListener('click', togglePause);
  if (params.get('chrome') === '1') document.body.append(pauseButton);

  const reported = new Set<string>();
  const context: GameContext = {
    gameId: 'adventure',
    settings: () => DEFAULT_SETTINGS,
    appearance,
    onAppearanceChange(listener) {
      appearanceListeners.add(listener);
      return () => appearanceListeners.delete(listener);
    },
    onSettingsChange: () => () => {},
    audio: createSynth({ getVolume: () => 0.35, isMuted: () => false }),
    save: ({ key, version, defaults, migrations }) =>
      createSaveSlot({ storage, scope: 'adventure', key, version, defaults, migrations }),
    daily: {
      number: () => dailyNumber(params.get('date') ?? undefined),
      seed: () => dailySeed('adventure', params.get('date') ?? undefined),
      dateKey: () => params.get('date') ?? localDateKey(),
    },
    reportResult(result) {
      log.push({ kind: 'result', value: result });
      console.warn('[workbench] result', JSON.stringify(result));
      // Answered as the Hall does: the milestones as XP and the packages installed since the
      // last result. Ranks and cron jobs are the Hall's own and stay empty.
      const installed = log.filter((e) => e.kind === 'package').map((e) => String(e.value));
      const receipt = {
        xpGained: (result.xpEvents ?? []).reduce((sum, event) => sum + event.xp, 0),
        packagesInstalled: installed.filter((id) => !reported.has(id)),
        rankChange: null,
        cronJobsCompleted: [],
      };
      for (const id of installed) reported.add(id);
      log.push({ kind: 'receipt', value: receipt });
      return receipt;
    },
    installPackage(id) {
      log.push({ kind: 'package', value: id });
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
      pauseButton.hidden = onTitle;
      log.push({ kind: 'title', value: onTitle });
    },
    // The workbench agrees to every question unless the page is opened with ?confirm=no.
    confirm: async (question) => {
      log.push({ kind: 'confirm', value: question.title });
      return params.get('confirm') !== 'no';
    },
    openSettings: () => console.warn('[workbench] Hall settings would open here'),
    // The Hall asks and then removes every key under the game's scope; the workbench just removes.
    forgetData: async () => {
      for (const key of storage.keys()) {
        if (key.startsWith(`${STORAGE_PREFIX}adventure:`)) storage.removeItem(key);
      }
      log.push({ kind: 'forget', value: true });
      return true;
    },
    navigate: (to) => {
      log.push({ kind: 'navigate', value: to });
      console.warn('[workbench] navigate', to);
    },
  };

  // Registered before the game mounts, as the Hall's own listener is: Escape pauses during
  // play and leaves from the title; the game's own panels catch it first.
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
