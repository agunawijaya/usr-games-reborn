import type { Look } from '../render/look';
import type { FarmSound } from './sound';
import type { Stage } from './stage';

/** What every mode's run is given by the app: the stage to draw on, sound, and a voice. */
export interface RunHost {
  /** The app's root element: runs listen for their keys here. */
  root: HTMLElement;
  stage: Stage;
  look(): Look;
  reducedMotion(): boolean;
  sound: FarmSound;
  /** Says something to screen readers through the app's live region. */
  announce(text: string): void;
}

/** Keys typed into a text box are the player's words, not shortcuts. */
export function isTyping(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  return target !== null && target.closest('input, textarea, select') !== null;
}
