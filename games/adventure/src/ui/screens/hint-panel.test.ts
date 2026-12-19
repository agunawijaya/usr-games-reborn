// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { HintLadder } from '../../rooms/hints';
import { HintPanel } from './hint-panel';

const LADDERS: HintLadder[] = [
  { id: 'a', hint: 4, locations: [8, 9], nudge: 'nudge A', clue: 'clue A', answer: 'answer A' },
  { id: 'b', locations: [13], nudge: 'nudge B', clue: 'clue B', answer: 'answer B' },
];

function make() {
  const onHintShown = vi.fn();
  const panel = new HintPanel({ ladders: LADDERS, onHintShown });
  document.body.replaceChildren(panel.element);
  const lamp = panel.element.querySelector<HTMLButtonElement>('.hint-lamp')!;
  const more = () => panel.element.querySelector<HTMLButtonElement>('.hint-note .screen-button')!;
  const lines = () => panel.element.querySelectorAll('.hint-line').length;
  return { panel, lamp, more, lines, onHintShown };
}

describe('HintPanel', () => {
  it('has an accessible lamp button', () => {
    expect(make().lamp.getAttribute('aria-label')).toBe('Hint');
  });

  it('reveals exactly one step per click, in order', () => {
    const { panel, lamp, more, lines, onHintShown } = make();
    panel.setRoom(8);
    lamp.click();
    expect(lines()).toBe(1);
    expect(more().textContent).toBe('Another hint?');
    more().click();
    expect(lines()).toBe(2);
    more().click();
    expect(lines()).toBe(3);
    expect(more().hidden).toBe(true);
    expect(onHintShown.mock.calls.map((call) => call[0])).toEqual(['nudge', 'clue', 'answer']);
    expect(panel.element.textContent).toContain('answer A');
  });

  it('closing and reopening does not reveal more', () => {
    const { panel, lamp, lines } = make();
    panel.setRoom(13);
    lamp.click();
    lamp.click();
    lamp.click();
    expect(lines()).toBe(1);
  });

  it('starts over on a different ladder and says nothing judgemental when there is none', () => {
    const { panel, lamp, lines } = make();
    panel.setRoom(8);
    lamp.click();
    panel.setRoom(13);
    expect(lines()).toBe(0);
    panel.setRoom(99);
    expect(panel.element.textContent).toContain('Nothing to suggest here');
  });

  it('glows when the engine offers an original hint', () => {
    const { panel, lamp } = make();
    panel.offer(4);
    expect(lamp.classList.contains('glow')).toBe(true);
    lamp.click();
    expect(lamp.classList.contains('glow')).toBe(false);
  });

  it('closes on Escape and returns focus to the lamp', () => {
    const { panel, lamp } = make();
    panel.setRoom(8);
    lamp.click();
    panel.element
      .querySelector('.hint-note')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel.isOpen).toBe(false);
    expect(document.activeElement).toBe(lamp);
  });
});
