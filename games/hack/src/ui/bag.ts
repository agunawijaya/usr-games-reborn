import './bag-panel.css';
import { ICONS } from './icons';

/**
 * The bag in play: a grid of everything carried and the chosen item's page with what can be done
 * with it. Keys are the original's letters (q drink, r read, e eat, w wield, W wear, T take off,
 * d drop, # label); every action is also a button. Labelling opens a text field on the page.
 */
export interface BagEntry {
  id: number;
  icon: string;
  name: string;
  count: number;
  unknown: boolean;
  /** Worn or held, shown as a small mark. */
  inUse: boolean;
}

export interface BagAction {
  key: string;
  label: string;
  command: string;
}

export interface BagModel {
  entries: readonly BagEntry[];
  selected: number;
  capacity: number;
  page: {
    icon: string;
    name: string;
    /** For an unknown item: what it looks like (shown as the name) and the player's label. */
    label?: string;
    note: string;
    actions: readonly BagAction[];
  } | null;
  /** True while the label field is open. */
  labelling: boolean;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );

export interface Bag {
  element: HTMLElement;
  render(model: BagModel): void;
  /** The label field's text when labelling. */
  labelText(): string;
  remove(): void;
}

export function createBag(
  hud: HTMLElement,
  handlers: {
    select(index: number): void;
    command(command: string): void;
    submitLabel(text: string): void;
  },
): Bag {
  const element = document.createElement('section');
  element.className = 'dw-panel dw-bag-panel';
  element.setAttribute('aria-label', 'Bag');
  element.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-slot],[data-command]');
    if (!target) return;
    if (target.dataset.slot !== undefined) handlers.select(Number(target.dataset.slot));
    if (target.dataset.command) handlers.command(target.dataset.command);
  });
  element.addEventListener('submit', (event) => {
    event.preventDefault();
    handlers.submitLabel((element.querySelector('input') as HTMLInputElement | null)?.value ?? '');
  });
  hud.append(element);
  let input: HTMLInputElement | null = null;
  return {
    element,
    render(model) {
      const tiles = [
        ...model.entries,
        ...Array<null>(Math.max(0, 12 - model.entries.length)).fill(null),
      ].slice(0, Math.max(12, model.entries.length));
      const page = model.page;
      element.innerHTML = `
        <h2>Bag <span>${model.entries.length} of ${model.capacity} slots</span></h2>
        <div class="dw-bag-grid">
          ${tiles
            .map((entry, i) =>
              entry
                ? `<button type="button" data-slot="${i}" class="dw-bag-tile${entry.unknown ? ' dw-unknown' : ''}${i === model.selected ? ' dw-selected' : ''}" aria-pressed="${i === model.selected}">${entry.icon}<span>${escape(entry.name)}${entry.count > 1 ? ` ×${entry.count}` : ''}</span>${entry.inUse ? '<em class="dw-in-use">in use</em>' : ''}</button>`
                : '<div class="dw-bag-tile" aria-hidden="true"></div>',
            )
            .join('')}
        </div>
        ${
          page
            ? `<article class="dw-item-page">
          <div class="dw-item-art">${page.icon}</div>
          <div class="dw-your-label">${page.label ? `Your label: “${escape(page.label)}”` : '&nbsp;'}</div>
          <div class="dw-reveal">${escape(page.name)}</div>
          <span></span>
          <p class="dw-item-note">${escape(page.note)}</p>
          ${
            model.labelling
              ? `<form class="dw-label-line"><label>${ICONS.pen}<input type="text" maxlength="28" placeholder="maybe healing?" aria-label="Your label" value="${escape(page.label ?? '')}"></label></form>`
              : ''
          }
          <div class="dw-item-actions">${page.actions.map((a) => `<button class="dw-action" type="button" data-command="${a.command}"><kbd>${escape(a.key)}</kbd>${escape(a.label)}</button>`).join('')}</div>
        </article>`
            : '<p class="dw-item-note">Your bag is empty. The cellar is not.</p>'
        }`;
      input = element.querySelector('input');
      if (input) {
        input.focus();
        input.select();
      }
    },
    labelText: () => input?.value ?? '',
    remove: () => element.remove(),
  };
}
