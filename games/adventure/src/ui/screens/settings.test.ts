// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from './settings';
import { SettingsPanel } from './index';

function make() {
  const opener = document.createElement('button');
  const onChange = vi.fn();
  const onForget = vi.fn();
  const onClose = vi.fn();
  const panel = new SettingsPanel({ values: DEFAULT_SETTINGS, onChange, onForget, onClose });
  document.body.replaceChildren(opener, panel.element);
  opener.focus();
  return { panel, opener, onChange, onForget, onClose };
}

const pressEscape = (panel: SettingsPanel) =>
  panel.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

function byText(root: HTMLElement, text: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find((b) => b.textContent === text);
  if (!found) throw new Error(`No button "${text}"`);
  return found;
}

describe('SettingsPanel', () => {
  it('renders the defaults', () => {
    const { panel } = make();
    const el = panel.element;
    const checkedRadios = [...el.querySelectorAll<HTMLInputElement>('input[type=radio]:checked')];
    expect(checkedRadios.map((r) => r.value).sort()).toEqual(
      ['storybook', 'hall', 'normal', 'full'].sort(),
    );
    const switches = [...el.querySelectorAll<HTMLInputElement>('input[role=switch]')];
    expect(switches.map((s) => s.checked)).toEqual([false, true, true, false]);
    const sliders = [...el.querySelectorAll<HTMLInputElement>('input[type=range]')];
    expect(sliders.map((s) => Number(s.value))).toEqual([0.35, 0.5, 0.7]);
    expect(el.textContent).toContain('next new journey');
    expect(panel.isOpen).toBe(false);
  });

  it('fires onChange with the full values', () => {
    const { panel, onChange } = make();
    panel.open();
    const dark = panel.element.querySelector<HTMLInputElement>('input[value=dark]')!;
    dark.checked = true;
    dark.dispatchEvent(new Event('change', { bubbles: true }));
    const slider = panel.element.querySelector<HTMLInputElement>('input[type=range]')!;
    slider.value = '0.6';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      appearance: 'dark',
      volumes: { master: 0.6, ambience: 0.5, effects: 0.7 },
    });
    expect(DEFAULT_SETTINGS.volumes.master).toBe(0.35);
  });

  it('only forgets after confirmation', () => {
    const { panel, onForget } = make();
    panel.open();
    byText(panel.element, 'Forget my data').click();
    expect(onForget).not.toHaveBeenCalled();
    expect(panel.element.textContent).toContain('Forget them?');
    byText(panel.element, 'Keep').click();
    expect(onForget).not.toHaveBeenCalled();
    byText(panel.element, 'Forget my data').click();
    byText(panel.element, 'Forget').click();
    expect(onForget).toHaveBeenCalledTimes(1);
  });

  it('cancels the confirmation first, then closes and returns focus', () => {
    const { panel, opener, onClose } = make();
    panel.open();
    expect(panel.element.contains(document.activeElement)).toBe(true);
    byText(panel.element, 'Forget my data').click();
    pressEscape(panel);
    expect(panel.isOpen).toBe(true);
    pressEscape(panel);
    expect(panel.isOpen).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(opener);
  });
});
