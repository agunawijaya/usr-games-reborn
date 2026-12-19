import type { SagaState } from '../../engine/types';
import { RINGS } from '../../engine/world';
import { EMBLEMS, GLYPHS } from '../../ui/glyphs';
import { CLASS_LABELS, levelWord } from '../play/views';

/**
 * The results card when a tale ends: who the hero was, how far they walked, what they became.
 * Warm and plain; no loss-framed streaks and no guilt. Play again (R), Game menu, Back to the
 * Hall (H), in the collection's order.
 */
export interface ResultsHandlers {
  again(): void;
  menu(): void;
  hall(): void;
}

/** A Quest's own lines on the card: the goal, how it ended, and (for the Daily) what to share. */
export interface QuestResult {
  goal: string;
  won: boolean;
  /** What the goal reached, e.g. "Allies 1 of 4", so a run that fell short still teaches. */
  tally: string;
  /** The days the quest took, never more than its "within N days". */
  days: number;
  /** The Daily Quest's share line, or null for a Quest of the player's own. */
  shareLine: string | null;
  share(): void;
}

const TITLE_WORDS = {
  none: 'Wayfarer',
  ruler: 'Ruler',
  sage: 'Sage of the Circle',
  lightbearer: 'Lightbearer',
  'former-lightbearer': 'Lightbearer of old',
};

export class ResultsScreen {
  private readonly root = document.createElement('section');
  private readonly onKey = (event: KeyboardEvent) => {
    if (event.key === 'r' || event.key === 'R') this.handlers.again();
    if (event.key === 'h' || event.key === 'H') this.handlers.hall();
  };

  constructor(
    host: HTMLElement,
    state: SagaState,
    portrait: HTMLCanvasElement | null,
    private readonly handlers: ResultsHandlers,
    quest: QuestResult | null = null,
  ) {
    const hero = state.hero;
    const farthest =
      RINGS.find(
        (r) =>
          state.stats.farthestCircle >= r.firstCircle && state.stats.farthestCircle <= r.lastCircle,
      )?.title ?? 'The Heartland';
    const shadow = hero.shadow < 0.01 ? 'None' : hero.shadow < 1 ? 'A little' : 'Heavy';
    const days = quest ? quest.days : state.clock.day;
    const fact = (label: string, value: string | number) =>
      `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    this.root.className = 'rw-hud rw-results';
    this.root.innerHTML = `
      <article class="rw-results__card rw-panel" aria-labelledby="rw-results-name">
        <div class="rw-results__portrait" style="--cloak:#${hero.look.cloak.toString(16).padStart(6, '0')}">
          <span class="rw-results__badge" aria-hidden="true">${EMBLEMS[hero.classId]}</span>
        </div>
        <span class="rw-kicker">${GLYPHS.crown} ${quest ? (quest.won ? 'Quest complete' : 'The quest ends') : 'The tale of'}</span>
        <h1 id="rw-results-name">${hero.name}</h1>
        <p class="rw-results__line">${CLASS_LABELS[hero.classId]} · ${levelWord(hero.level)} · ${TITLE_WORDS[hero.title]}</p>
        ${quest ? `<p class="rw-results__goal">${quest.goal}</p><p class="rw-results__tally">${quest.tally}</p>` : ''}
        <p class="rw-results__cause">${state.ended?.cause ?? ''}</p>
        ${quest?.shareLine ? `<div class="rw-results__share"><code>${quest.shareLine}</code><button class="rw-button" data-share>Share</button></div>` : ''}
        <dl class="rw-sheet">
          ${fact('Days on the road', days)}
          ${fact('Farthest ring', farthest)}
          ${fact('Fights won', `${state.stats.won} of ${state.stats.fights}`)}
          ${fact('Battles of wits won', state.stats.witsWon)}
          ${fact('Travellers helped', state.stats.helped)}
          ${fact('Shadow', shadow)}
        </dl>
        <nav class="rw-results__actions">
          <button class="rw-button rw-button--go" data-again>${quest ? 'Another quest' : 'New saga'} <kbd>R</kbd></button>
          <button class="rw-button" data-menu>Game menu</button>
          <button class="rw-button" data-hall>Back to the Hall <kbd>H</kbd></button>
        </nav>
      </article>`;
    if (portrait) {
      portrait.className = 'rw-results__painting';
      portrait.setAttribute('role', 'img');
      portrait.setAttribute('aria-label', `A portrait of ${hero.name}`);
      this.root.querySelector('.rw-results__portrait')!.prepend(portrait);
    }
    host.append(this.root);
    this.root.querySelector('[data-again]')!.addEventListener('click', () => handlers.again());
    this.root.querySelector('[data-menu]')!.addEventListener('click', () => handlers.menu());
    this.root.querySelector('[data-hall]')!.addEventListener('click', () => handlers.hall());
    this.root.querySelector('[data-share]')?.addEventListener('click', () => quest?.share());
    this.root.querySelector<HTMLButtonElement>('[data-again]')!.focus();
    window.addEventListener('keydown', this.onKey);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.root.remove();
  }
}
