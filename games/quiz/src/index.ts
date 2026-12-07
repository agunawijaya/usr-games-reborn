import './ui/quiz.css';
import './ui/screens.css';
import type { GameContext, GameInstance, GameModule } from '@usr-games/kit';
import { QuizApp } from './app/app';
import { PACKAGES } from './modes/packages';
import { createDemo } from './play/demo';
import { drawPoster } from './render/poster';

/**
 * Either Way for the Hall: the show itself, a silent Blitz played by the house for the attract
 * mode, and the key art. The Hall loads the fonts every native game shares; nothing here fetches
 * anything.
 */

function mount(host: HTMLElement, context: GameContext): GameInstance {
  const app = new QuizApp(host, context);
  return {
    unmount: () => app.destroy(),
    playAgain: () => app.playAgain(),
  };
}

const game: GameModule = {
  mount,
  demo: createDemo,
  poster: drawPoster,
  achievements: PACKAGES,
};

export default game;
