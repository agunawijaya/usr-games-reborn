import { describe, expect, it } from 'vitest';
import {
  cameBackSoon,
  WELCOME_BACK_WINDOW_MS,
  WIZARD_REPLY,
  WIZARD_WORD,
  WizardWord,
} from './welcome-back.ts';

describe('cameBackSoon', () => {
  const now = 10_000_000;
  it('is true within 45 minutes of the save, edges included', () => {
    expect(cameBackSoon(now - 1000, now)).toBe(true);
    expect(cameBackSoon(now - WELCOME_BACK_WINDOW_MS, now)).toBe(true);
    expect(cameBackSoon(now, now)).toBe(true);
  });
  it('is false later, with no time stored, or when the clock was set back', () => {
    expect(cameBackSoon(now - WELCOME_BACK_WINDOW_MS - 1, now)).toBe(false);
    expect(cameBackSoon(undefined, now)).toBe(false);
    expect(cameBackSoon(now + 1, now)).toBe(false);
    expect(cameBackSoon(Number.NaN, now)).toBe(false);
  });
});

describe('WizardWord', () => {
  it('answers the word once, on the very next command only', () => {
    const wizard = new WizardWord();
    wizard.arm();
    expect(wizard.answer(` ${WIZARD_WORD.toUpperCase()} `)).toBe(WIZARD_REPLY);
    expect(wizard.answer(WIZARD_WORD)).toBeNull();
  });
  it('lets any other first command through, and the chance passes', () => {
    const wizard = new WizardWord();
    wizard.arm();
    expect(wizard.answer('look')).toBeNull();
    expect(wizard.answer(WIZARD_WORD)).toBeNull();
  });
  it('says nothing when it was never armed', () => {
    expect(new WizardWord().answer(WIZARD_WORD)).toBeNull();
  });
});
