// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { DeathPage } from './death-page';

describe('DeathPage', () => {
  it('shows the given text, a smoke cloud and Yes / No', () => {
    const page = new DeathPage();
    document.body.replaceChildren(page.element);
    page.show('Would you like to try again?', () => undefined);
    expect(page.element.hidden).toBe(false);
    expect(page.element.querySelector('.death-text')?.textContent).toBe(
      'Would you like to try again?',
    );
    expect(page.element.querySelectorAll('.puff').length).toBeGreaterThan(3);
    expect([...page.element.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Yes',
      'No',
    ]);
    expect(document.activeElement?.textContent).toBe('Yes');
  });

  it('answers once and hides', () => {
    const page = new DeathPage({ reducedMotion: true });
    document.body.replaceChildren(page.element);
    const answer = vi.fn();
    page.show('Again?', answer);
    page.element.querySelectorAll('button')[1]!.click();
    expect(answer).toHaveBeenCalledExactlyOnceWith(false);
    expect(page.element.hidden).toBe(true);
    expect(page.element.classList.contains('still')).toBe(true);
  });

  it('lays its leaf over the picture it is given', () => {
    const page = new DeathPage({ reducedMotion: true, picture: () => new DOMRect(0, 0, 900, 720) });
    document.body.replaceChildren(page.element);
    page.show('Again?', () => undefined);
    const leaf = page.element.querySelector<HTMLElement>('.death-leaf')!;
    expect([leaf.style.width, leaf.style.height]).toEqual(['900px', '720px']);
  });
});
