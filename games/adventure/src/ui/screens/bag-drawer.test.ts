// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { BagDrawer } from './bag-drawer';

function make() {
  const onDrop = vi.fn();
  const onClose = vi.fn();
  const drawer = new BagDrawer({ onDrop, onClose });
  document.body.replaceChildren(drawer.element);
  return { drawer, onDrop, onClose };
}

describe('BagDrawer', () => {
  it('shows the empty state', () => {
    const { drawer } = make();
    drawer.render([]);
    expect(drawer.element.textContent).toContain('Nothing yet.');
  });

  it('lists items with a drop button each', () => {
    const { drawer, onDrop } = make();
    drawer.render([{ name: 'Brass lantern' }, { name: 'Keys' }]);
    const drops = drawer.element.querySelectorAll<HTMLButtonElement>('.bag-row button');
    expect(drops).toHaveLength(2);
    expect(drawer.element.querySelector<HTMLElement>('.bag-empty')?.hidden).toBe(true);
    drops[1]!.click();
    expect(onDrop).toHaveBeenCalledWith('Keys');
  });

  it('toggles, focuses inside, and closes on Escape', () => {
    const { drawer, onClose } = make();
    drawer.render([{ name: 'Keys' }]);
    drawer.toggle();
    expect(drawer.isOpen).toBe(true);
    expect(drawer.element.contains(document.activeElement)).toBe(true);
    drawer.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(drawer.isOpen).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    drawer.toggle();
    drawer.toggle();
    expect(drawer.isOpen).toBe(false);
  });
});
