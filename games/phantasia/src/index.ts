import './ui/ringward.css';
import './ui/screens.css';
import type { GameContext, GameInstance, GameModule } from '@usr-games/kit';
import { RingwardApp, type DevOptions } from './app/app';
import { PACKAGES } from './app/packages';
import { demo } from './app/showpiece';

/**
 * Ringward for the Hall. The Hall loads the shared fonts; nothing here fetches anything.
 * The full attract mode, the poster and the rest of the packages arrive in Phase C.
 */
declare global {
  interface Window {
    /** Workbench and test overrides; the Hall never sets them. */
    __ringwardDev?: DevOptions;
    /** The running app, for the workbench, the tests and the recording. */
    __ringward?: RingwardApp;
  }
}

function mount(host: HTMLElement, context: GameContext): GameInstance {
  const app = new RingwardApp(host, context, window.__ringwardDev ?? {});
  window.__ringward = app;
  return {
    unmount: () => app.destroy(),
    playAgain: () => app.showTitle(),
  };
}

const game: GameModule = { mount, demo, achievements: PACKAGES };

export default game;
