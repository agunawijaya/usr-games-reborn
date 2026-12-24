import { RINGS } from '../src/engine/world';
import type { RingId } from '../src/engine/types';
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
  shareText,
  themeTokens,
} from '@usr-games/kit';
import game from '../src/index';

/**
 * Ringward on the workbench, outside the Hall: a small stand-in for the Hall's context. Escape
 * pauses during play and leaves from the game menu, as the Hall's player does.
 *
 * - `?look=dark|light` forces a look; `?reduced=1` asks for reduced motion; `?quality=high`.
 * - `?seed=` fixes the realm; `?class=fighter` starts straight in play; `?tutorial=1` with it.
 * - `?fresh=1` starts with empty saves; `?chrome=0` hides the stand-in Pause button.
 *
 * Results, navigation and pauses go to `window.__ringwardLog`.
 */
declare global {
  interface Window {
    __ringwardLog?: { kind: string; value: unknown }[];
    __ringwardPause?: () => void;
    __ringwardItems?: () => readonly PauseMenuItem[];
  }
}

export function mountGame(host: HTMLElement): void {
  const params = new URLSearchParams(location.search);
  const forced = params.get('look');
  const media = matchMedia('(prefers-color-scheme: dark)');
  const log: { kind: string; value: unknown }[] = [];
  window.__ringwardLog = log;
  window.__ringwardDev = {
    ...(params.has('seed') ? { seed: params.get('seed')! } : {}),
    ...(params.get('quality') === 'high' ? { quality: 'high' as const } : {}),
    ...(params.has('class') ? { quickStart: params.get('class') as 'fighter' } : {}),
    ...(params.get('tutorial') === '1' ? { tutorial: true } : {}),
    ...(params.has('word') ? { rulerWord: params.get('word') as 'Queen' } : {}),
    ...(params.has('hair') || params.has('face')
      ? {
          look: {
            ...(params.has('hair') ? { hairStyle: params.get('hair') as 'long' } : {}),
            ...(params.has('face') ? { face: params.get('face') as 'heart' } : {}),
          },
        }
      : {}),
    ...(params.has('ring') ? { at: middleOf(params.get('ring')!) } : {}),
    ...(params.get('at') === 'grail' ? { at: 'grail' as const } : {}),
    ...(params.get('at')?.startsWith('hut:')
      ? { at: { hutOf: params.get('at')!.slice(4) as RingId } }
      : {}),
  };
  const storage = params.get('fresh') === '1' ? memoryStorage() : browserStorage();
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
      accent: '#1d6a67',
      reducedMotion:
        params.get('reduced') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  };
  const synth = createSynth({ getVolume: () => 0.35, isMuted: () => true });
  const appearanceListeners = new Set<(state: AppearanceState) => void>();
  const pauseListeners = new Set<() => void>();
  const resumeListeners = new Set<() => void>();
  let onTitle = false;
  let screen: GameScreen = 'play';
  let paused = false;
  let items: readonly PauseMenuItem[] = [];
  window.__ringwardItems = () => items;
  const pauseNote = document.createElement('div');
  pauseNote.style.cssText =
    'position:fixed;inset:auto 16px 16px auto;z-index:99;padding:10px 14px;border-radius:10px;background:#111;color:#fff;font:600 14px system-ui;display:none';
  document.body.append(pauseNote);
  // Where the Hall puts its own button, so the layout can be judged as it will be seen.
  const pauseButton = document.createElement('button');
  pauseButton.textContent = 'Pause  Esc';
  pauseButton.className = 'workbench-pause';
  pauseButton.style.cssText =
    'position:fixed;top:14px;right:16px;z-index:98;padding:9px 14px;border-radius:999px;border:1px solid #8888;background:#fffc;color:#111;font:600 14px system-ui;cursor:pointer';
  pauseButton.addEventListener('click', () => togglePause());
  if (params.get('chrome') !== '0') document.body.append(pauseButton);
  media.addEventListener('change', () =>
    appearanceListeners.forEach((listener) => listener(appearance())),
  );

  const togglePause = () => {
    paused = !paused;
    pauseNote.style.display = paused ? 'block' : 'none';
    pauseNote.textContent = `Paused · ${items.map((item) => item.label).join(' · ') || 'no items'} · Esc resumes`;
    (paused ? pauseListeners : resumeListeners).forEach((listener) => listener());
  };
  window.__ringwardPause = togglePause;

  const context: GameContext = {
    gameId: 'phantasia',
    settings: () => DEFAULT_SETTINGS,
    appearance,
    onAppearanceChange(listener) {
      appearanceListeners.add(listener);
      return () => appearanceListeners.delete(listener);
    },
    onSettingsChange: () => () => {},
    audio: synth,
    save: ({ key, version, defaults, migrations }) =>
      createSaveSlot({ storage, scope: 'phantasia-workbench', key, version, defaults, migrations }),
    daily: {
      number: () => dailyNumber(),
      seed: () => dailySeed('phantasia'),
      dateKey: () => localDateKey(),
    },
    reportResult(result) {
      log.push({ kind: 'result', value: result });
      return { xpGained: 30, packagesInstalled: [], rankChange: null, cronJobsCompleted: [] };
    },
    installPackage(id) {
      log.push({ kind: 'package', value: id });
      return true;
    },
    share: async (input) => {
      log.push({ kind: 'share', value: input });
      return shareText(typeof input === 'string' ? input : input.title).catch(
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
    openSettings: () => log.push({ kind: 'hall-settings', value: true }),
    forgetData: async () => true,
    navigate: (to) => log.push({ kind: 'navigate', value: to }),
  };

  // Registered before the game mounts, as the Hall's own listener is: the game's panels catch
  // Escape first; otherwise it pauses during play and leaves from the game menu.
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

/** The middle of a ring on the plane, for starting a staged hero there (`?ring=frostwall`). */
function middleOf(ringId: string): { x: number; y: number } {
  const ring = RINGS.find((r) => r.id === ringId);
  if (!ring) return { x: 0, y: -150 };
  if (ring.id === 'beyond') return { x: 1_150_000, y: 0 };
  const last = Number.isFinite(ring.lastCircle) ? ring.lastCircle : ring.firstCircle + 10;
  const circle = Math.min(last, ring.firstCircle + Math.max(1, (last - ring.firstCircle) / 2));
  const distance = (circle - 0.5) * 125;
  return { x: distance * 0.6, y: -distance * 0.8 };
}
