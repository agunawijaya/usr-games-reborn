import type { Adventurer, Pending } from '../../engine/types';
import { ITEMS, type ItemId } from '../../engine/items';
import { GLYPHS } from '../../ui/glyphs';

/**
 * The dialogs that open over the painting: the trading post and the choices the road puts to the
 * hero. They are plain buttons, keyboard first: Tab and Enter work everywhere, number keys pick an
 * option, Escape leaves. They never decide anything; they send the person's answer to the engine.
 */
export interface DialogHandlers {
  choose(option: string, amount?: number): void;
  leave(): void;
}

function button(label: string, className = 'rw-button'): HTMLButtonElement {
  const node = document.createElement('button');
  node.className = className;
  node.innerHTML = label;
  return node;
}

/** A dialog the play screen opens itself (meeting a rival), answered through its own callback. */
interface LocalDialog {
  pending: Pending;
  kicker: string;
  choose(option: string): void;
  leave(): void;
}

/** The heading over an engine choice, by what kind of choice it is. */
function kickerFor(pending: Pending): string {
  if (pending.id.startsWith('rival-trade:')) return `${GLYPHS.gold} A trade on the road`;
  if (pending.id.startsWith('after-duel:')) return `${GLYPHS.wits} After the duel`;
  if (pending.id === 'grail-test') return `${GLYPHS.grail} The Grail`;
  return `${GLYPHS.wits} On the road`;
}

export class Dialogs {
  readonly root = document.createElement('section');
  private open: Pending | null = null;
  private local: LocalDialog | null = null;

  constructor(
    host: HTMLElement,
    private readonly handlers: DialogHandlers,
  ) {
    this.root.className = 'rw-dialog rw-panel';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    host.append(this.root);
  }

  get isOpen(): boolean {
    return this.open !== null;
  }

  /** Opens a dialog of the play screen's own: it stays until answered or left. */
  /** Whether a dialog of the screen's own (a meeting) is open. */
  get hasLocal(): boolean {
    return this.local !== null && !this.root.hidden;
  }

  showLocal(dialog: LocalDialog): void {
    this.local = dialog;
    this.open = dialog.pending;
    this.root.hidden = false;
    this.root.classList.add('rw-dialog--side');
    this.drawChoice(dialog.pending, dialog.kicker);
    this.root.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
  }

  closeLocal(): void {
    if (!this.local) return;
    this.local = null;
    this.open = null;
    this.root.hidden = true;
  }

  show(pending: Pending | null, hero: Adventurer): void {
    // The engine has nothing to ask: a dialog of the screen's own stays open.
    if (!pending && this.local) return;
    this.local = null;
    const reopened = this.open?.id === pending?.id && this.open?.kind === pending?.kind;
    this.open = pending;
    this.root.hidden = pending === null;
    if (!pending) return;
    this.root.classList.add('rw-dialog--side');
    if (pending.kind === 'trading-post') this.drawTrading(pending, hero);
    else this.drawChoice(pending, kickerFor(pending));
    // Focus the first answer, so the keyboard is already in the dialog; keep it on a refresh.
    if (!reopened) this.root.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
  }

  private drawChoice(pending: Pending, kicker: string): void {
    this.root.setAttribute('aria-label', 'A choice');
    this.root.innerHTML = `
      <header><span class="rw-kicker">${kicker}</span></header>
      <p class="rw-dialog__prompt">${pending.prompt ?? ''}</p>
      <div class="rw-dialog__options"></div>`;
    const list = this.root.querySelector('.rw-dialog__options')!;
    pending.options.forEach((option, index) => {
      const node = button(
        `<kbd>${index + 1}</kbd><span>${option.label}</span>${option.note ? `<small>${option.note}</small>` : ''}`,
        'rw-button rw-choice',
      );
      node.disabled = !option.available;
      node.addEventListener('click', () => this.answer(option.id));
      list.append(node);
    });
  }

  private drawTrading(pending: Pending, hero: Adventurer): void {
    this.root.setAttribute('aria-label', 'The trading post');
    this.root.innerHTML = `
      <header>
        <span class="rw-kicker">${GLYPHS.gold} The trading post</span>
        <h2>What will you have?</h2>
        <p class="rw-dialog__purse">You carry <b>${Math.floor(hero.gold)} gold</b>${hero.gems > 0 ? ` and <b>${Math.floor(hero.gems)} gems</b>` : ''}.</p>
      </header>
      <ul class="rw-stock"></ul>
      <div class="rw-dialog__actions"></div>`;
    const list = this.root.querySelector('.rw-stock')!;
    for (const option of pending.options) {
      if (option.id === 'leave') continue;
      const [verb, what] = option.id.split(':');
      const item = verb === 'buy' ? ITEMS[what as ItemId] : null;
      const row = document.createElement('li');
      row.className = 'rw-stock__item';
      const amount = document.createElement('input');
      amount.type = 'number';
      amount.min = '1';
      amount.value = String(
        item?.unit === 'stat-level' ? Math.max(1, Math.floor(statOf(hero, what as ItemId)) + 1) : 1,
      );
      amount.className = 'rw-stock__amount';
      amount.setAttribute('aria-label', `How many: ${option.label}`);
      const act = button(verb === 'sell' ? 'Sell' : 'Buy', 'rw-button rw-button--small');
      act.disabled = !option.available;
      act.addEventListener('click', () =>
        this.handlers.choose(option.id, Math.max(1, Number(amount.value) || 1)),
      );
      row.innerHTML = `<div class="rw-stock__what"><b>${option.label}</b>${item ? `<small>${item.description}</small>` : ''}${option.note ? `<small class="rw-stock__note">${option.note}</small>` : ''}</div>`;
      const controls = document.createElement('div');
      controls.className = 'rw-stock__controls';
      // Things bought by the point (a better sword) take the level wanted; the rest take a count.
      if (item?.unit !== 'single') controls.append(amount);
      controls.append(act);
      row.append(controls);
      list.append(row);
    }
    const leave = button('Leave <kbd>Esc</kbd>');
    leave.addEventListener('click', () => this.handlers.leave());
    this.root.querySelector('.rw-dialog__actions')!.append(leave);
  }

  /** Keys while a dialog is open, wherever focus is: Escape leaves, 1–9 pick a choice. */
  key(event: KeyboardEvent): void {
    if (!this.open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (this.local) {
        const local = this.local;
        this.closeLocal();
        local.leave();
      } else this.handlers.leave();
      return;
    }
    if (this.open.kind !== 'trading-post' && /^[1-9]$/.test(event.key)) {
      const option = this.open.options[Number(event.key) - 1];
      if (option?.available) {
        event.preventDefault();
        this.answer(option.id);
      }
    }
  }

  private answer(option: string): void {
    if (this.local) {
      const local = this.local;
      this.closeLocal();
      local.choose(option);
    } else this.handlers.choose(option);
  }
}

function statOf(hero: Adventurer, item: ItemId): number {
  if (item === 'sword') return hero.sword;
  if (item === 'shield') return hero.shield;
  if (item === 'quicksilver') return hero.quicksilver;
  return 0;
}
