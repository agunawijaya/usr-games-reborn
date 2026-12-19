// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { TitleScreen } from './title-screen';

function make(hasJourney: boolean) {
  const calls = {
    onContinue: vi.fn(),
    onNewJourney: vi.fn(),
    onSlots: vi.fn(),
    onSettings: vi.fn(),
    onBackToHall: vi.fn(),
  };
  const screen = new TitleScreen({ hasJourney, ...calls });
  document.body.append(screen.element);
  screen.show();
  return { screen, calls };
}

const labels = (root: HTMLElement, selector: string) =>
  [...root.querySelectorAll(selector)].map((node) => node.textContent);

describe('TitleScreen', () => {
  it('orders its menu buttons, with Continue only when there is a journey', () => {
    expect(labels(make(true).screen.element, '.title-menu button')).toEqual([
      'Continue',
      'New journey',
      'Slots',
      'Settings',
    ]);
    document.body.replaceChildren();
    expect(labels(make(false).screen.element, '.title-menu button')).toEqual([
      'New journey',
      'Slots',
      'Settings',
    ]);
  });

  it('carries the title, tagline and a back link', () => {
    const { screen } = make(false);
    expect(screen.element.textContent).toContain(
      'A whole cave, folded into a book. Mind the dwarves.',
    );
    expect(screen.element.querySelector('.title-back')?.textContent).toBe('← Back to the Hall');
  });

  it('offers two modes, storybook first and recommended', () => {
    const { screen, calls } = make(true);
    screen.element.querySelectorAll<HTMLButtonElement>('.title-menu button')[1]!.click();
    const cards = screen.element.querySelectorAll<HTMLButtonElement>('.mode-card');
    expect([...cards].map((card) => card.dataset.mode)).toEqual(['storybook', 'classic']);
    expect(cards[0]?.textContent).toContain('Recommended');
    expect(document.activeElement).toBe(cards[0]);
    cards[1]!.click();
    expect(calls.onNewJourney).toHaveBeenCalledWith('classic');
  });

  it('Escape closes the choice first, then leaves for the Hall', () => {
    const { screen, calls } = make(true);
    screen.element.querySelectorAll<HTMLButtonElement>('.title-menu button')[1]!.click();
    screen.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(calls.onBackToHall).not.toHaveBeenCalled();
    expect(screen.element.querySelector<HTMLElement>('.title-choice')?.hidden).toBe(true);
    screen.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(calls.onBackToHall).toHaveBeenCalledTimes(1);
  });

  it('focuses Continue when shown with a journey', () => {
    const { screen } = make(true);
    expect(document.activeElement?.textContent).toBe('Continue');
    screen.hide();
    expect(screen.element.hidden).toBe(true);
  });
});
