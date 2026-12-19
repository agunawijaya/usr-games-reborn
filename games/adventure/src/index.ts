import type { GameContext, GameInstance, GameModule } from '@usr-games/kit';
import { UnderfoldApp, type DevOptions } from './app/app';
import { demo, poster } from './app/attract';
import { UNDERFOLD_PACKAGES } from './meta/packages';
import './ui/styles.css';
import './ui/screens.css';

/**
 * Underfold for the Hall: the game, its attract mode and its poster. The faces the book uses are
 * the Hall's own, loaded for every game; nothing here fetches anything.
 */

declare global {
  interface Window {
    /** Workbench and test overrides; the Hall never sets them. */
    __ufDev?: DevOptions;
  }
}

async function mount(host: HTMLElement, context: GameContext): Promise<GameInstance> {
  const app = new UnderfoldApp(host, context, window.__ufDev ?? {});
  await app.ready;
  return {
    unmount: () => app.destroy(),
    playAgain: () => app.playAgain(),
  };
}

const game: GameModule = { mount, demo, poster, achievements: UNDERFOLD_PACKAGES };

export default game;
