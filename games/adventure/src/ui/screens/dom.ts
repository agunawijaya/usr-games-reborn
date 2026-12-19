/** Small DOM helpers shared by the book's screens. */

export interface ScreenOptions {
  /** Skips every animation; the screens also honour prefers-reduced-motion in CSS. */
  reducedMotion?: boolean;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label: string, className = 'screen-button'): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  return node;
}

/** Marks a screen so its stylesheet rules turn motion off when the caller asks for it. */
export function applyMotionPreference(node: HTMLElement, reducedMotion?: boolean): void {
  node.classList.toggle('still', Boolean(reducedMotion));
}

/** Focus can fail on detached or hidden nodes; a screen never throws because of it. */
export function focusSoon(node: HTMLElement | null | undefined): void {
  node?.focus({ preventScroll: true });
}

/**
 * A tiny seeded generator so hand-drawn wobble is the same on every render of the same page
 * (otherwise lines would shiver each time the map redraws).
 */
export function seededRandom(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}
