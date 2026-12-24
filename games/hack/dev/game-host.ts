import { seedSampleJournal } from './sample-journal';
import {
  type AppearanceState,
  composeShare,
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
import type { DevOptions } from '../src/game/app';
import type { Run } from '../src/game/run';
import { createAutopilot, type Autopilot } from './autopilot';

/**
 * Deepwick on the workbench (`?game`), outside the Hall: a small stand-in for the Hall's
 * context, with Escape pausing during play (or leaving from the game menu) as the Hall does.
 *
 * - `?appearance=dark|light` forces Night or Day; `?reduced=1` asks for reduced motion.
 * - `?seed=` fixes the run; `?role=` and `?quality=high|medium|low` preset the menu;
 *   `?play=1` skips the menu; `?auto=1` lets the autopilot play. `?fresh=1` starts with empty saves; `?chrome=0` hides the stand-in
 *   pause button.
 *
 * Results, navigation and pauses go to `window.__dwLog`; `window.__dwPause()` pauses as the
 * Hall would.
 */

declare global {
  interface Window {
    __dwLog?: { kind: string; value: unknown }[];
    __dwPause?: () => void;
    __dwItems?: () => readonly PauseMenuItem[];
    __dwAppearance?: (dark: boolean) => void;
    __dwAutopilot?: Autopilot;
  }
}

export function mountGame(host: HTMLElement): void {
  const params = new URLSearchParams(location.search);
  let forced = params.get('appearance');
  const media = matchMedia('(prefers-color-scheme: dark)');
  const log: { kind: string; value: unknown }[] = [];
  const reportedPackages = new Set<string>();
  window.__dwLog = log;
  window.__dwDev = {
    ...(params.has('seed') ? { seed: params.get('seed')! } : {}),
    ...(params.has('role') ? { role: params.get('role') as NonNullable<DevOptions['role']> } : {}),
    ...(params.has('quality')
      ? { quality: params.get('quality') as NonNullable<DevOptions['quality']> }
      : {}),
    ...(params.get('play') === '1' ? { play: true } : {}),
    ...(params.get('frail') === '1' ? { frail: true } : {}),
    ...(params.has('last') ? { lastFloor: Number(params.get('last')) } : {}),
    ...(params.has('depth') ? { startDepth: Number(params.get('depth')) } : {}),
    ...(params.has('goto') ? { goto: params.get('goto') as NonNullable<DevOptions['goto']> } : {}),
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
      accent: '#ffb45e',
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
  window.__dwItems = () => items;
  window.__dwAppearance = (dark) => {
    forced = dark ? 'dark' : 'light';
    appearanceListeners.forEach((listener) => listener(appearance()));
  };
  const pauseNote = document.createElement('div');
  pauseNote.dataset.testid = 'workbench-pause';
  pauseNote.style.cssText =
    'position:fixed;inset:auto 16px 16px auto;z-index:99;padding:10px 14px;border-radius:10px;background:#111;color:#fff;font:600 14px system-ui;display:none';
  document.body.append(pauseNote);
  // Where the Hall puts its own button, so the layout can be judged as it will be seen.
  const pauseButton = document.createElement('button');
  pauseButton.textContent = 'Pause  Esc';
  pauseButton.style.cssText =
    'position:fixed;top:14px;right:16px;z-index:98;padding:9px 14px;border-radius:999px;border:1px solid #8888;background:#fffc;color:#111;font:600 14px system-ui;cursor:pointer';
  pauseButton.addEventListener('click', () => togglePause());
  if (params.get('chrome') !== '0') document.body.append(pauseButton);
  media.addEventListener('change', () => appearanceListeners.forEach((l) => l(appearance())));

  const togglePause = () => {
    paused = !paused;
    pauseNote.style.display = paused ? 'block' : 'none';
    pauseNote.textContent = `Paused · ${items.map((i) => i.label).join(' · ') || 'no items'} · Esc resumes`;
    (paused ? pauseListeners : resumeListeners).forEach((l) => l());
  };
  window.__dwPause = togglePause;

  const context: GameContext = {
    gameId: 'hack',
    settings: () => DEFAULT_SETTINGS,
    appearance,
    onAppearanceChange(listener) {
      appearanceListeners.add(listener);
      return () => appearanceListeners.delete(listener);
    },
    onSettingsChange: () => () => {},
    audio: synth,
    save: ({ key, version, defaults, migrations }) =>
      createSaveSlot({ storage, scope: 'hack-workbench', key, version, defaults, migrations }),
    daily: {
      number: () => dailyNumber(params.get('date') ?? undefined),
      seed: () => dailySeed('hack', params.get('date') ?? undefined),
      dateKey: () => params.get('date') ?? localDateKey(),
    },
    reportResult(result) {
      log.push({ kind: 'result', value: result });
      console.warn('[workbench] result', JSON.stringify(result));
      // Answered the way the Hall answers: the run's milestones as XP, and the packages the run
      // installed since the last result. Ranks and cron jobs are the Hall's own and stay empty.
      const installed = log.filter((e) => e.kind === 'package').map((e) => String(e.value));
      const receipt = {
        xpGained: (result.xpEvents ?? []).reduce((sum, event) => sum + event.xp, 0),
        packagesInstalled: installed.filter((id) => !reportedPackages.has(id)),
        rankChange: null,
        cronJobsCompleted: [],
      };
      for (const id of installed) reportedPackages.add(id);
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
    forgetData: async () => true,
    navigate: (to) => {
      log.push({ kind: 'navigate', value: to });
      console.warn('[workbench] navigate', to);
    },
  };

  // Registered before the game mounts, as the Hall's own listener is: Escape pauses during
  // play and leaves from the game menu; the game's own panels catch it first.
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
  // The autopilot plays through the same input a person uses; `?auto=1` starts it at once.
  let current: Run | null = null;
  host.addEventListener('deepwick:run', (event) => {
    current = (event as CustomEvent<Run>).detail;
    (window as unknown as { __dwRun?: Run }).__dwRun = current;
  });
  host.addEventListener('deepwick:stage', (event) => {
    (window as unknown as { __stage?: unknown }).__stage = (event as CustomEvent).detail;
  });
  window.__dwAutopilot = createAutopilot(() => current);
  if (params.get('journal') === 'sample') seedSampleJournal(context.save.bind(context));
  if (params.get('auto') === '1') window.__dwAutopilot.start();
  void game.mount(host, context);
}
