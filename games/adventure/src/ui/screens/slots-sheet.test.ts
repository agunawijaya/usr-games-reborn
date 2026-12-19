// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { FRESH_PROGRESS } from '../../app/progress';
import type { SlotEntry } from '../../app/saves';
import { SlotsSheet } from './slots-sheet';

const entry: SlotEntry = {
  name: 'At the grate',
  savedAt: Date.now(),
  room: 'The grate',
  score: 32,
  turns: 14,
  journey: { version: 1, mode: 'storybook' } as SlotEntry['journey'],
  progress: FRESH_PROGRESS,
};

function make(slots: (SlotEntry | null)[], canSave = true) {
  const calls = {
    onSave: vi.fn(() => true),
    onLoad: vi.fn(),
    onRename: vi.fn(),
    onClear: vi.fn(),
    onClose: vi.fn(),
  };
  const sheet = new SlotsSheet({ slots: () => slots, canSave: () => canSave, ...calls });
  document.body.replaceChildren(sheet.element);
  return { sheet, calls };
}
const buttons = (root: HTMLElement) =>
  [...root.querySelectorAll('button')].map((b) => b.textContent);
const press = (root: HTMLElement, label: string) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent === label)!.click();

describe('SlotsSheet', () => {
  it('lists three slots, empty or with name, room, score, turns and time', () => {
    const { sheet } = make([entry, null, null]);
    sheet.open();
    expect(sheet.element.querySelectorAll('.slot')).toHaveLength(3);
    expect(sheet.element.textContent).toContain('At the grate');
    expect(sheet.element.textContent).toContain('The grate · 32 points · 14 turns');
    expect(sheet.element.textContent).toContain('Empty.');
  });

  it('offers Save here only when a journey can be saved', () => {
    const open = make([null, null, null], true);
    open.sheet.open();
    expect(buttons(open.sheet.element)).toContain('Save here');
    const title = make([entry, null, null], false);
    title.sheet.open();
    expect(buttons(title.sheet.element)).not.toContain('Save here');
    expect(buttons(title.sheet.element)).toContain('Load');
  });

  it('saves straight into an empty slot but asks before replacing or clearing', () => {
    const { sheet, calls } = make([entry, null, null]);
    sheet.open();
    const second = sheet.element.querySelectorAll<HTMLElement>('.slot')[1]!;
    press(second, 'Save here');
    expect(calls.onSave).toHaveBeenCalledWith(1);
    press(sheet.element.querySelector<HTMLElement>('.slot')!, 'Save here');
    expect(calls.onSave).toHaveBeenCalledTimes(1);
    press(sheet.element, 'Keep');
    press(sheet.element.querySelector<HTMLElement>('.slot')!, 'Clear');
    expect(calls.onClear).not.toHaveBeenCalled();
    press(sheet.element, 'Clear');
    expect(calls.onClear).toHaveBeenCalledWith(0);
  });

  it('renames in a field and closes with Escape', () => {
    const { sheet, calls } = make([entry, null, null]);
    sheet.open();
    press(sheet.element, 'Rename');
    const input = sheet.element.querySelector<HTMLInputElement>('input.slot-name')!;
    input.value = 'Before the maze';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(calls.onRename).toHaveBeenCalledWith(0, 'Before the maze');
    sheet.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(sheet.isOpen).toBe(false);
    expect(calls.onClose).toHaveBeenCalled();
  });
});
