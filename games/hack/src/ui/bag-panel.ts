import './bag-panel.css';
import type { HudItem } from './hud';
import { ICONS } from './icons';

/**
 * The bag drawer: the grid of everything carried, and the chosen item's page. When an item is
 * identified for the first time the page shows the reveal: the old appearance struck through,
 * the true name glowing in the potion's own colour, and a note that the Journal has a new page.
 */
export interface ItemPage {
  icon: string;
  /** What it looked like before (struck through once known). */
  appearance: string;
  name: string;
  firstTime: boolean;
  note: string;
  /** The player's own guess, kept and struck through when the truth is known. */
  label?: string;
  wash: string;
}

export interface BagPanelState {
  items: readonly (HudItem | null)[];
  selected: number;
  capacity: number;
  page: ItemPage;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );

export function renderBagPanel(hud: HTMLElement, state: BagPanelState): HTMLElement {
  hud.querySelector('.dw-where')?.remove();
  const panel = document.createElement('section');
  panel.className = 'dw-panel dw-bag-panel';
  panel.setAttribute('aria-label', 'Bag');
  const used = state.items.filter(Boolean).length;
  const page = state.page;
  panel.style.setProperty('--wash', page.wash);
  panel.innerHTML = `
    <h2>Bag <span>${used} of ${state.capacity} slots</span></h2>
    <div class="dw-bag-grid">
      ${[...state.items, ...Array<null>(Math.max(0, 12 - state.items.length)).fill(null)]
        .slice(0, 12)
        .map((item, i) =>
          item
            ? `<div class="dw-bag-tile${item.unknown ? ' dw-unknown' : ''}${i === state.selected ? ' dw-selected' : ''}">${item.icon}<span>${escape(item.name)}</span></div>`
            : '<div class="dw-bag-tile"></div>',
        )
        .join('')}
    </div>
    <article class="dw-item-page">
      <div class="dw-item-art">${page.icon}</div>
      <div class="dw-was">${escape(page.appearance)}</div>
      <div class="dw-reveal">${escape(page.name)}</div>
      ${page.firstTime ? `<span class="dw-found">${ICONS.pen.replace('width="32" height="32"', 'width="14" height="14"')}New Journal page</span>` : '<span></span>'}
      <p class="dw-item-note">${escape(page.note)}</p>
      ${page.label ? `<div class="dw-label-line">${ICONS.pen}Your guess was <q>${escape(page.label)}</q></div>` : ''}
      <div class="dw-item-actions">
        <button class="dw-action" type="button"><kbd>#</kbd>Write a label</button>
        <button class="dw-action" type="button"><kbd>d</kbd>Drop</button>
      </div>
    </article>`;
  hud.append(panel);
  return panel;
}
