import type { Look } from '../render/looks';
import './loading.css';

/**
 * Shown while a scene is being made: a line of text and a bar that fills as the work gets done.
 * The page stays responsive behind it, so the Hall's own buttons and Escape keep working.
 */
export interface LoadingScreen {
  /** The share of the work done, 0 to 1. */
  setProgress(share: number): void;
  /** Changes the line of text. */
  say(message: string): void;
  setAppearance(name: Look['name']): void;
  remove(): void;
}

export function showLoading(
  host: HTMLElement,
  appearance: Look['name'],
  message: string,
): LoadingScreen {
  const element = document.createElement('div');
  element.innerHTML = `<div class="dw-loading-card">
      <p role="status"></p>
      <div class="dw-loading-bar" aria-hidden="true"><span></span></div>
    </div>`;
  const setAppearance = (name: Look['name']) => {
    element.className = `dw-loading dw-${name}`;
  };
  setAppearance(appearance);
  host.append(element);
  // Set after the live region is in the page, so screen readers announce it.
  const say = (text: string) => {
    element.querySelector('p')!.textContent = text;
  };
  say(message);
  const fill = element.querySelector<HTMLElement>('.dw-loading-bar span')!;
  return {
    setProgress(share) {
      fill.style.transform = `scaleX(${Math.max(0, Math.min(1, share))})`;
    },
    say,
    setAppearance,
    remove: () => element.remove(),
  };
}
