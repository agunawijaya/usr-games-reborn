import { h } from './dom';

/**
 * The card after a round, a game or a Daily: what happened, the numbers, what the Hall granted,
 * and the way on in the standard order (Play again, Game menu, Back to the Hall), with Share
 * after them for a Daily.
 */

export interface ResultsAction {
  id: string;
  label: string;
  key?: string;
  primary?: boolean;
  run(): void;
}

export interface ResultsModel {
  kicker: string;
  title: string;
  story: string;
  mood: 'won' | 'lost' | 'done';
  /** A big number for the card's corner: the score, the answers right. */
  figure?: { value: string; label: string };
  stats: readonly { label: string; value: string }[];
  footnotes: readonly string[];
  actions: readonly ResultsAction[];
}

export interface ResultsCard {
  element: HTMLElement;
  focus(): void;
}

export function resultsCard(model: ResultsModel, back: () => void): ResultsCard {
  const buttons = model.actions.map((action) =>
    h(
      'button',
      {
        type: 'button',
        class: `ok-button${action.primary ? ' ok-button--go' : ''}`,
        'aria-keyshortcuts': action.key,
        'data-testid': `ok-results-${action.id}`,
        onclick: action.run,
      },
      action.label,
      action.key ? h('kbd', { class: 'ok-key' }, action.key) : null,
    ),
  );
  const heading = h(
    'h2',
    { class: 'ok-results__title', id: 'ok-results-title', tabindex: '-1' },
    model.title,
  );
  const element = h(
    'section',
    {
      class: 'ok-panel ok-results',
      'data-mood': model.mood,
      'aria-labelledby': 'ok-results-title',
      'data-testid': 'ok-results',
    },
    h(
      'div',
      { class: 'ok-results__head' },
      h(
        'div',
        {},
        h('p', { class: 'ok-kicker' }, model.kicker),
        heading,
        h('p', { class: 'ok-results__story' }, model.story),
      ),
      model.figure
        ? h(
            'div',
            { class: 'ok-results__figure' },
            h('b', {}, model.figure.value),
            h('span', {}, model.figure.label),
          )
        : null,
    ),
    h(
      'dl',
      { class: 'ok-stats' },
      ...model.stats.map((stat) =>
        h('div', { class: 'ok-stat' }, h('dt', {}, stat.label), h('dd', {}, stat.value)),
      ),
    ),
    model.footnotes.length > 0
      ? h('ul', { class: 'ok-footnotes' }, ...model.footnotes.map((note) => h('li', {}, note)))
      : null,
    h('div', { class: 'ok-results__actions' }, ...buttons),
  );
  const shownAt = performance.now();
  element.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
      // Escape on the card goes to the game menu, before the Hall's pause menu hears it.
      event.preventDefault();
      event.stopPropagation();
      back();
      return;
    }
    // Keys still held from the last moment of play must not land on the card.
    if (performance.now() - shownAt < 600) return;
    const action = model.actions.find((a) => a.key?.toLowerCase() === event.key.toLowerCase());
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action.run();
  });
  return { element, focus: () => heading.focus() };
}
