import type { SlotEntry } from '../../app/saves';
import { applyMotionPreference, button, el, focusSoon, type ScreenOptions } from './dom';

export interface SlotsSheetOptions extends ScreenOptions {
  /** The three slots as they stand now; read again after every change. */
  slots(): readonly (SlotEntry | null)[];
  /** Whether a running Storybook journey can be saved here (the title screen cannot). */
  canSave(): boolean;
  /** False when there is nothing to save yet (no turn has been played). */
  onSave(index: number): boolean;
  onLoad(index: number): void;
  onRename(index: number, name: string): void;
  onClear(index: number): void;
  onClose(): void;
}

type Asking = { index: number; what: 'save' | 'clear' } | { index: number; what: 'rename' } | null;

/** When a slot was written, in the reader's own words for the day. */
export function savedWhen(savedAt: number, now: number): string {
  const date = new Date(savedAt);
  const sameDay = date.toDateString() === new Date(now).toDateString();
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return sameDay
    ? `today at ${time}`
    : `${date.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${time}`;
}

/**
 * Three named slots on a loose sheet, laid out like the settings sheet. Saving over a slot that
 * holds a journey, and clearing one, ask first; a rename is a small field on the slot itself.
 */
export class SlotsSheet {
  readonly element: HTMLElement;
  private readonly body: HTMLElement;
  private readonly status: HTMLElement;
  private readonly options: SlotsSheetOptions;
  private asking: Asking = null;
  private opener: Element | null = null;

  constructor(options: SlotsSheetOptions) {
    this.options = options;
    this.element = el('section', 'screen settings-panel slots-sheet');
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', 'Save slots');
    this.element.hidden = true;
    applyMotionPreference(this.element, options.reducedMotion);

    const header = el('div', 'settings-header');
    header.append(el('h2', 'settings-heading', 'Save slots'));
    const done = button('Done', 'screen-button small primary');
    done.addEventListener('click', () => this.close());
    header.append(done);

    this.status = el('p', 'settings-note slots-status');
    this.status.setAttribute('role', 'status');
    this.body = el('div', 'settings-body');
    this.element.append(header, this.body);
    this.element.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (this.asking) {
        const { index } = this.asking;
        this.asking = null;
        this.render();
        focusSoon(this.slotButton(index));
        return;
      }
      this.close();
    });
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.opener = document.activeElement;
    this.asking = null;
    this.status.textContent = '';
    this.render();
    this.element.hidden = false;
    this.element.classList.remove('shown');
    void this.element.offsetWidth;
    this.element.classList.add('shown');
    focusSoon(this.body.querySelector<HTMLElement>('button, input'));
  }

  close(): void {
    if (!this.isOpen) return;
    this.element.hidden = true;
    this.element.classList.remove('shown');
    this.asking = null;
    if (this.opener instanceof HTMLElement) focusSoon(this.opener);
    this.opener = null;
    this.options.onClose();
  }

  /** Redraws the slots, for after a change made from outside the sheet. */
  refresh(): void {
    if (this.isOpen) this.render();
  }

  /** Says something short in the sheet's status line (read out by screen readers). */
  say(text: string): void {
    this.status.textContent = text;
  }

  private slotButton(index: number): HTMLElement | null {
    return this.body.querySelector<HTMLElement>(
      `[data-slot="${index}"] button, [data-slot="${index}"] input`,
    );
  }

  private render(): void {
    const slots = this.options.slots();
    const groups = slots.map((entry, index) => this.slotGroup(entry, index));
    this.body.replaceChildren(
      el(
        'p',
        'settings-note',
        'Keep up to three journeys apart from the one that saves itself. Storybook only.',
      ),
      ...groups,
      this.status,
    );
  }

  private slotGroup(entry: SlotEntry | null, index: number): HTMLElement {
    const group = el('fieldset', 'settings-group slot');
    group.dataset.slot = String(index);
    group.append(el('legend', 'settings-group-title', `Slot ${index + 1}`));
    if (!entry) {
      group.append(el('p', 'settings-note', 'Empty.'));
    } else if (this.asking?.what === 'rename' && this.asking.index === index) {
      group.append(this.renameRow(entry, index));
      return group;
    } else {
      group.append(el('p', 'slot-name-line', entry.name));
      group.append(
        el(
          'p',
          'settings-note',
          `${entry.room} · ${entry.score} points · ${entry.turns} turns · ${savedWhen(entry.savedAt, Date.now())}`,
        ),
      );
    }
    if (this.asking && this.asking.index === index && this.asking.what !== 'rename') {
      group.append(this.confirmRow(index, this.asking.what));
    } else {
      group.append(this.actionRow(entry, index));
    }
    return group;
  }

  private actionRow(entry: SlotEntry | null, index: number): HTMLElement {
    const row = el('div', 'settings-confirm-actions slot-actions');
    if (this.options.canSave()) {
      row.append(
        this.action('Save here', `Save here in slot ${index + 1}`, () =>
          entry ? this.ask(index, 'save') : this.save(index),
        ),
      );
    }
    if (entry) {
      row.append(
        this.action('Load', `Load slot ${index + 1}`, () => this.options.onLoad(index)),
        this.action('Rename', `Rename slot ${index + 1}`, () => this.ask(index, 'rename')),
        this.action('Clear', `Clear slot ${index + 1}`, () => this.ask(index, 'clear')),
      );
    }
    return row;
  }

  private confirmRow(index: number, what: 'save' | 'clear'): HTMLElement {
    const box = el('div', 'settings-confirm');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', what === 'save' ? 'Replace this slot' : 'Clear this slot');
    box.append(
      el(
        'p',
        'settings-note',
        what === 'save'
          ? 'This slot already keeps a journey. Replace it with this one?'
          : 'Clear this slot? Its journey cannot be brought back.',
      ),
    );
    const actions = el('div', 'settings-confirm-actions');
    const yes = this.action(what === 'save' ? 'Replace' : 'Clear', '', () =>
      what === 'save' ? this.save(index) : this.clear(index),
    );
    const keep = this.action('Keep', '', () => {
      this.asking = null;
      this.render();
      focusSoon(this.slotButton(index));
    });
    keep.classList.add('primary');
    actions.append(yes, keep);
    box.append(actions);
    queueMicrotask(() => focusSoon(keep));
    return box;
  }

  private renameRow(entry: SlotEntry, index: number): HTMLElement {
    const row = el('div', 'settings-confirm-actions slot-actions');
    const input = el('input', 'slot-name');
    input.type = 'text';
    input.maxLength = 40;
    input.value = entry.name;
    input.setAttribute('aria-label', `Name for slot ${index + 1}`);
    const commit = () => {
      this.options.onRename(index, input.value);
      this.asking = null;
      this.render();
      focusSoon(this.slotButton(index));
    };
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      commit();
    });
    row.append(input, this.action('Rename', `Rename slot ${index + 1}`, commit));
    queueMicrotask(() => {
      focusSoon(input);
      input.select();
    });
    return row;
  }

  private action(label: string, ariaLabel: string, run: () => void): HTMLButtonElement {
    const node = button(label, 'screen-button small');
    if (ariaLabel) node.setAttribute('aria-label', ariaLabel);
    node.addEventListener('click', run);
    return node;
  }

  private ask(index: number, what: 'save' | 'clear' | 'rename'): void {
    this.asking = { index, what } as Asking;
    this.render();
  }

  private save(index: number): void {
    this.asking = null;
    const saved = this.options.onSave(index);
    this.render();
    this.status.textContent = saved
      ? `Saved in slot ${index + 1}.`
      : 'Play one turn first, then there is something to keep.';
    focusSoon(this.slotButton(index));
  }

  private clear(index: number): void {
    this.asking = null;
    this.options.onClear(index);
    this.render();
    focusSoon(this.slotButton(index));
  }
}
