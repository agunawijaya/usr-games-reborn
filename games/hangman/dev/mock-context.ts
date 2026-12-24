import {
  type AppearanceState,
  applyTokens,
  browserStorage,
  createSaveSlot,
  createSynth,
  dailyNumber,
  dailySeed,
  DEFAULT_SETTINGS,
  type GameContext,
  type GameResult,
  localDateKey,
  memoryStorage,
  type PauseMenuItem,
  themeTokens,
} from '@usr-games/kit';

/**
 * A stand-in for the Hall, good enough to play Before the Tide on its own: saves (in memory with
 * `?fresh=1`), the daily numbers, the look from `?look=moonlit`, and a log of what would reach the
 * Hall. It draws the Hall's pause button and its "Back to the Hall" corner where the player would.
 */
export function mockContext(
  params: URLSearchParams,
  log: (line: string) => void,
): { context: GameContext; strip: HTMLElement } {
  const dark = params.get('look') === 'moonlit';
  const reducedMotion = params.get('motion') === 'reduce';
  const storage = params.get('fresh') === '1' ? memoryStorage() : browserStorage();
  const tokens = themeTokens({
    theme: 'console',
    appearance: dark ? 'dark' : 'light',
    colorBlindPalette: false,
  });
  applyTokens(document.documentElement, tokens);
  const appearance: AppearanceState = {
    appearance: dark ? 'dark' : 'light',
    style: 'console',
    theme: 'console',
    tokens,
    accent: '#1aa6b8',
    reducedMotion,
  };
  const dateKey = params.get('date') ?? localDateKey();
  const pauseListeners = new Set<() => void>();
  const resumeListeners = new Set<() => void>();
  let items: PauseMenuItem[] = [];
  let onTitle = false;
  const strip = document.createElement('div');
  strip.style.cssText =
    'position:fixed;inset:10px 16px auto 16px;z-index:20;display:flex;pointer-events:none';
  const render = () => {
    strip.replaceChildren();
    const button = document.createElement('button');
    button.className = 'bt-hall-pill';
    button.style.cssText = `pointer-events:auto;${onTitle ? '' : 'margin-left:auto'};padding:8px 16px;border-radius:999px;border:1px solid rgba(255,255,255,0.7);background:rgba(255,255,255,0.85);color:#123446;font:600 16px/1.2 'Atkinson Hyperlegible Next',system-ui,sans-serif;cursor:pointer`;
    button.textContent = onTitle ? '← Back to the Hall' : 'Pause · Esc';
    button.onclick = () =>
      log(onTitle ? 'navigate hall' : `pause (items: ${items.map((i) => i.label).join(', ')})`);
    strip.append(button);
  };
  render();
  const context: GameContext = {
    gameId: 'hangman',
    settings: () => ({ ...DEFAULT_SETTINGS, bindings: {} }),
    appearance: () => appearance,
    onAppearanceChange: () => () => undefined,
    onSettingsChange: () => () => undefined,
    audio: createSynth({ getVolume: () => 0.35, isMuted: () => params.get('sound') !== '1' }),
    save: (options) => createSaveSlot({ storage, scope: 'hangman', ...options }),
    daily: {
      number: () => dailyNumber(dateKey),
      seed: () => dailySeed('hangman', dateKey),
      dateKey: () => dateKey,
    },
    reportResult(result: GameResult) {
      log(`result ${JSON.stringify(result)}`);
      return { xpGained: 42, packagesInstalled: [], rankChange: null, cronJobsCompleted: [] };
    },
    installPackage(id) {
      log(`package ${id}`);
      return true;
    },
    share: async (input) => {
      log(`share ${typeof input === 'string' ? input : JSON.stringify(input)}`);
      return 'copied';
    },
    pauseMenuItems(next) {
      items = next;
      render();
    },
    onPause: (listener) => (pauseListeners.add(listener), () => pauseListeners.delete(listener)),
    onResume: (listener) => (resumeListeners.add(listener), () => resumeListeners.delete(listener)),
    setOnTitleScreen(value) {
      onTitle = value;
      render();
    },
    setScreen(screen) {
      onTitle = screen === 'title';
      render();
    },
    // Agrees to every question unless the page is opened with ?confirm=no.
    confirm: async (question) => {
      log(`confirm ${question.title}`);
      return params.get('confirm') !== 'no';
    },
    openSettings: () => log('open settings'),
    forgetData: async () => {
      log('forget data');
      return false;
    },
    navigate: (to) => log(`navigate ${to}`),
  };
  return { context, strip };
}
