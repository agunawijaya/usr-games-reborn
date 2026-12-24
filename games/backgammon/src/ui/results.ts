import type { ResultReceipt } from '@usr-games/kit';
import { h } from './dom';

/**
 * Homeward's own results card, over the table: what happened, a few lines of how, the Hall's
 * receipt (XP, packages, rank), then the standard buttons — the mode's "again" (R), Game menu,
 * Back to the Hall (H) — with Share for the Daily.
 */

export interface ResultsModel {
  readonly title: string;
  readonly subtitle: string;
  readonly lines: readonly string[];
  readonly receipt: ResultReceipt | null;
  readonly packageTitles: readonly string[];
  readonly againLabel: string;
  readonly share?: boolean;
}

export interface ResultsActions {
  again(): void;
  menu(): void;
  hall(): void;
  share?(): void;
}

export function resultsCard(model: ResultsModel, actions: ResultsActions): HTMLElement {
  const receipt = model.receipt;
  const notes: string[] = [];
  if (receipt && receipt.xpGained > 0) notes.push(`+${receipt.xpGained} XP`);
  for (const title of model.packageTitles) notes.push(`Package installed: ${title}`);
  if (receipt?.rankChange) notes.push(`New rank: ${receipt.rankChange.to}`);
  for (const job of receipt?.cronJobsCompleted ?? []) notes.push(`Weekly goal done: ${job}`);
  const button = (label: string, key: string, run: () => void, testid: string, primary = false) =>
    h(
      'button',
      {
        type: 'button',
        class: `hw-button${primary ? ' hw-button--primary' : ''}`,
        'data-testid': testid,
        onclick: run,
      },
      label,
      h('span', { class: 'hw-key' }, key),
    );
  const card = h(
    'section',
    {
      class: 'hw-panel hw-results',
      role: 'dialog',
      'aria-labelledby': 'hw-results-title',
      'data-testid': 'hw-results',
    },
    h('h1', { id: 'hw-results-title', class: 'hw-results__title' }, model.title),
    h('p', { class: 'hw-results__subtitle' }, model.subtitle),
    model.lines.length > 0
      ? h('ul', { class: 'hw-results__lines' }, ...model.lines.map((line) => h('li', {}, line)))
      : null,
    notes.length > 0
      ? h(
          'ul',
          { class: 'hw-results__receipt', 'data-testid': 'hw-receipt' },
          ...notes.map((note) => h('li', {}, note)),
        )
      : null,
    h(
      'div',
      { class: 'hw-results__actions' },
      button(model.againLabel, 'R', actions.again, 'hw-results-again', true),
      model.share && actions.share ? button('Share', 'S', actions.share, 'hw-results-share') : null,
      button('Game menu', 'M', actions.menu, 'hw-results-menu'),
      button('Back to the Hall', 'H', actions.hall, 'hw-results-hall'),
    ),
  );
  card.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      actions.menu();
      return;
    }
    const key = event.key.toLowerCase();
    const run =
      key === 'r'
        ? actions.again
        : key === 'm'
          ? actions.menu
          : key === 'h'
            ? actions.hall
            : key === 's' && model.share
              ? actions.share
              : null;
    if (run) {
      event.preventDefault();
      run();
    }
  });
  return card;
}
