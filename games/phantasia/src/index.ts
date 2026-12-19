import './ui/ringward.css';
import './ui/screens.css';
import type { GameContext, GameInstance, GameModule } from '@usr-games/kit';
import { RingwardApp, type DevOptions } from './app/app';
import { PACKAGES } from './app/packages';
import { demo, poster } from './app/showpiece';

/**
 * Ringward for the Hall: the game, its attract mode and poster (the edge of the Ember Wood), and
 * its packages. The Hall loads the shared fonts; nothing here fetches anything.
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

const game: GameModule = { mount, demo, poster, achievements: PACKAGES };

export default game;
