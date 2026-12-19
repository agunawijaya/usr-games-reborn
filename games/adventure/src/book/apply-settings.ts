import { lookRoot } from '../ui/look-root';
import type { SoundBook } from '../audio/soundbook';
import type { Appearance } from '../paper/palette';
import type { SettingsValues } from '../ui/screens';
import type { GameBook } from './game';

/**
 * Applies the reader's settings to everything they touch: the page (text size, chips,
 * autocomplete), the book (appearance, unfolding speed, reduced motion) and the sound. Called on
 * start and on every change in the settings panel; each setting takes effect at once.
 */

const TEXT_SCALE: Record<SettingsValues['textSize'], string> = {
  normal: '1',
  large: '1.15',
  largest: '1.3',
};

/** The appearance to show: the reader's choice, or the Hall's (or the system's) when following. */
export function appearanceFor(values: SettingsValues, hall: Appearance | null): Appearance {
  if (values.appearance !== 'hall') return values.appearance;
  if (hall) return hall;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applySettings(
  values: SettingsValues,
  targets: { book: GameBook | null; sounds: SoundBook; hall: Appearance | null },
): void {
  // The book's own root, so the Hall's \<<html> (and its own motion setting) is left alone.
  const root = lookRoot(targets.book?.stage.renderer.domElement);
  root.style.setProperty('--text-scale', TEXT_SCALE[values.textSize]);
  root.dataset.motion = values.reducedMotion ? 'reduce' : 'full';
  const appearance = appearanceFor(values, targets.hall);
  root.dataset.look = appearance;
  targets.sounds.setVolumes(values.volumes);
  targets.sounds.mute(values.muted);
  const { book } = targets;
  if (!book) return;
  book.setAppearance(appearance);
  book.setUnfolding(values.unfolding);
  book.setReducedMotion(values.reducedMotion);
  book.text.setAutocomplete(values.autocomplete);
  book.text.setChipsShown(values.chips);
}
