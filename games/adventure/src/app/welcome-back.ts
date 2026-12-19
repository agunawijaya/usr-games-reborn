/**
 * The wizard's latency, kept as a small joke. wizard.c's poof() sets `latncy = 45` minutes and the
 * magic word to "dwarf" (the DECR() calls in the source only hide the letters).
 */

export const WELCOME_BACK_WINDOW_MS = 45 * 60 * 1000;
/** wizard.c:80, strcpy(magic, DECR('d', 'w', 'a', 'r', 'f')). */
export const WIZARD_WORD = 'dwarf';

export const WELCOME_BACK_LINE =
  'Back so soon? In 1977 the cave would have kept you waiting three quarters of an hour, unless you knew the wizard’s word.';
export const WIZARD_REPLY =
  'The book riffles its pages, impressed. “Very well, wizard. The cave was never really shut.”';

/** A journey picked up again within the window of the time it was saved (a clock set back counts as not soon). */
export function cameBackSoon(savedAt: number | undefined, now: number): boolean {
  if (savedAt === undefined || !Number.isFinite(savedAt)) return false;
  const away = now - savedAt;
  return away >= 0 && away <= WELCOME_BACK_WINDOW_MS;
}

/**
 * The one chance to say the word: armed when the welcome-back line is shown, spent by the very
 * next command whatever it is. `answer` returns the reply to show in place of the engine's, or
 * null when the line goes on to the engine as usual.
 */
export class WizardWord {
  private armed = false;

  arm(): void {
    this.armed = true;
  }

  answer(line: string): string | null {
    if (!this.armed) return null;
    this.armed = false;
    return line.trim().toLowerCase() === WIZARD_WORD ? WIZARD_REPLY : null;
  }
}
