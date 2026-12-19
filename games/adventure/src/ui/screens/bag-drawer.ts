import { applyMotionPreference, button, el, focusSoon, type ScreenOptions } from './dom';

export interface BagDrawerOptions extends ScreenOptions {
  onDrop(name: string): void;
  onClose?(): void;
}

export interface BagItem {
  name: string;
}

export class BagDrawer {
  readonly element: HTMLElement;
  private readonly list: HTMLUListElement;
  private readonly empty: HTMLElement;
  private readonly options: BagDrawerOptions;
  private opener: Element | null = null;

  constructor(options: BagDrawerOptions) {
    this.options = options;
    this.element = el('aside', 'screen bag-drawer');
    this.element.setAttribute('aria-label', 'Your bag');
    this.element.hidden = true;
    applyMotionPreference(this.element, options.reducedMotion);

    const header = el('div', 'drawer-header');
    header.append(el('h2', 'drawer-title', 'In the bag'));
    const close = button('Close', 'screen-link');
    close.addEventListener('click', () => this.close());
    header.append(close);

    this.list = el('ul', 'bag-list');
    this.empty = el('p', 'bag-empty', 'Nothing yet.');
    this.element.append(header, this.list, this.empty);
    this.element.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      this.close();
    });
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  render(items: readonly BagItem[]): void {
    this.list.replaceChildren(
      ...items.map((item) => {
        const row = el('li', 'bag-row');
        row.append(el('span', 'bag-item-name', item.name));
        const drop = button('Drop', 'screen-button small');
        drop.setAttribute('aria-label', `Drop ${item.name}`);
        drop.addEventListener('click', () => this.options.onDrop(item.name));
        row.append(drop);
        return row;
      }),
    );
    this.empty.hidden = items.length > 0;
  }

  open(): void {
    if (this.isOpen) return;
    this.opener = document.activeElement;
    this.element.hidden = false;
    this.element.classList.remove('shown');
    void this.element.offsetWidth;
    this.element.classList.add('shown');
    focusSoon(this.element.querySelector<HTMLElement>('.bag-row button, .drawer-header button'));
  }

  close(): void {
    if (!this.isOpen) return;
    this.element.hidden = true;
    this.element.classList.remove('shown');
    if (this.opener instanceof HTMLElement) focusSoon(this.opener);
    this.opener = null;
    this.options.onClose?.();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }
}
