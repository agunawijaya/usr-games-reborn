// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Onboarding } from './onboarding';

function make() {
  const targets = {
    command: document.createElement('div'),
    chips: document.createElement('div'),
    stage: document.createElement('div'),
    bag: document.createElement('div'),
  };
  const onDone = vi.fn();
  const tour = new Onboarding({ targets, onDone, reducedMotion: true });
  document.body.replaceChildren(...Object.values(targets), tour.element);
  const buttonByLabel = (label: string) =>
    [...tour.element.querySelectorAll('button')].find((b) => b.textContent === label)!;
  return { tour, onDone, buttonByLabel };
}

afterEach(() => document.body.replaceChildren());

describe('Onboarding', () => {
  it('walks four steps and finishes on Done', () => {
    const { tour, onDone, buttonByLabel } = make();
    tour.start();
    const seen: string[] = [];
    for (let step = 0; step < 4; step += 1) {
      seen.push(tour.element.querySelector('.tour-text')!.textContent!);
      buttonByLabel(step === 3 ? 'Done' : 'Next').click();
    }
    expect(seen[0]).toContain('Type what');
    expect(seen[3]).toBe('What you carry goes in the bag.');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(tour.isRunning).toBe(false);
  });

  it('goes back, and has no Back on the first step', () => {
    const { tour, buttonByLabel } = make();
    tour.start();
    expect(buttonByLabel('Back').hidden).toBe(true);
    buttonByLabel('Next').click();
    expect(tour.stepIndex).toBe(1);
    buttonByLabel('Back').click();
    expect(tour.stepIndex).toBe(0);
  });

  it('skips from any step by button or Escape', () => {
    const first = make();
    first.tour.start();
    first.buttonByLabel('Skip').click();
    expect(first.onDone).toHaveBeenCalledTimes(1);

    const second = make();
    second.tour.start();
    second.buttonByLabel('Next').click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(second.onDone).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(second.onDone).toHaveBeenCalledTimes(1);
  });

  it('moves focus to the announced note and draws an arrow', () => {
    const { tour } = make();
    tour.start();
    const note = tour.element.querySelector('.tour-note')!;
    expect(document.activeElement).toBe(note);
    expect(note.getAttribute('aria-live')).toBe('polite');
    expect(tour.element.querySelectorAll('.arrow-line')).toHaveLength(2);
  });
});
