import type { App } from '../app';
import { h } from '../dom';
import type { RunPlan } from '../flow';

/** Pieces every play screen shares: its root, the feedback line, labels and a confirm. */

export function playRoot(className: string, ...children: (HTMLElement | null)[]): HTMLElement {
  return h('div', { class: `ns-play ${className}` }, ...children);
}

/** One line under the board for what just happened, read out to screen readers. */
export function feedbackLine(): HTMLElement {
  return h('p', {
    class: 'ns-feedback',
    role: 'status',
    'aria-live': 'polite',
    'data-testid': 'ns-feedback',
  });
}

/** The board's small top line: where in the run this is. */
export function eventLabel(plan: RunPlan, index: number, fallback: string): string {
  const of = `${index + 1} of ${plan.events.length}`;
  if (plan.kind === 'daily') return `Daily #${plan.dailyNumber ?? ''} · event ${of}`;
  if (plan.kind === 'chapter') return `${plan.title} · event ${of}`;
  return fallback;
}

export function shake(element: HTMLElement) {
  element.classList.remove('ns-shake');
  void element.offsetWidth;
  element.classList.add('ns-shake');
}

/**
 * Asks before something that throws away progress, in the Hall's own dialog: the board and its
 * keys stay out of reach while it is open, and the safe answer has the focus.
 */
export function confirmLeave(app: App, question: string, onConfirm: () => void) {
  void app.context
    .confirm({
      title: question,
      body: 'This one starts over from the beginning.',
      confirm: 'Yes, start again',
      cancel: 'Keep playing',
    })
    .then((restart) => {
      if (restart) onConfirm();
    });
}
