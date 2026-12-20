import './prompts.css';

/**
 * Small panels that ask one thing during play: which way, a line of text, or where to land. They
 * sit over the world in the HUD's own style, never hide the hero, and each can be answered with
 * the keyboard or the pointer. The game decides what the answer means.
 */
export interface Prompt {
  element: HTMLElement;
  remove(): void;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );

function panel(parent: HTMLElement, className: string, titleId: string): HTMLElement {
  const element = document.createElement('section');
  element.className = `dw-panel dw-prompt ${className}`;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-labelledby', titleId);
  parent.append(element);
  return element;
}

/** Where each arrow button points, in the order of a three-by-three grid; the middle is empty. */
const COMPASS: readonly (readonly [number, number, string, string])[] = [
  [-1, -1, '↖', 'up and left'],
  [0, -1, '↑', 'up'],
  [1, -1, '↗', 'up and right'],
  [-1, 0, '←', 'left'],
  [0, 0, '', ''],
  [1, 0, '→', 'right'],
  [-1, 1, '↙', 'down and left'],
  [0, 1, '↓', 'down'],
  [1, 1, '↘', 'down and right'],
];

export interface DirectionPromptOptions {
  /** What is about to happen, e.g. "Zap the wand of striking". */
  detail: string;
  /** Allow the stairs directions: `<` for up, `>` for down. */
  vertical: boolean;
  pick(dx: number, dy: number, dz: -1 | 0 | 1): void;
  cancel(): void;
}

export function openDirectionPrompt(parent: HTMLElement, options: DirectionPromptOptions): Prompt {
  const element = panel(parent, 'dw-direction', 'dw-direction-title');
  element.innerHTML = `
    <h2 id="dw-direction-title">Which way?</h2>
    <p>${escape(options.detail)}. Use the arrow keys or h j k l y u b n, or click a tile beside you.</p>
    <div class="dw-compass">
      ${COMPASS.map(([dx, dy, arrow, name]) =>
        arrow
          ? `<button type="button" data-dx="${dx}" data-dy="${dy}" aria-label="${name}">${arrow}</button>`
          : '<span></span>',
      ).join('')}
    </div>
    <div class="dw-prompt-actions">
      ${
        options.vertical
          ? '<button type="button" data-dz="-1"><kbd>&lt;</kbd>Up</button><button type="button" data-dz="1"><kbd>&gt;</kbd>Down</button>'
          : ''
      }
      <button type="button" data-cancel><kbd>Esc</kbd>Never mind</button>
    </div>`;
  element.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button) return;
    if (button.dataset.cancel !== undefined) options.cancel();
    else if (button.dataset.dz) options.pick(0, 0, Number(button.dataset.dz) as -1 | 1);
    else options.pick(Number(button.dataset.dx), Number(button.dataset.dy), 0);
  });
  element.querySelector<HTMLButtonElement>('[data-dy="1"][data-dx="0"]')?.focus();
  return { element, remove: () => element.remove() };
}

export interface TextPromptOptions {
  title: string;
  hint: string;
  placeholder: string;
  maxLength: number;
  submitLabel: string;
  /** False for a question that must be answered before play can go on. */
  dismissable: boolean;
  /** Returns a short reason when the text will not do, null when it will. */
  problem?(text: string): string | null;
  submit(text: string): void;
  cancel(): void;
}

export function openTextPrompt(parent: HTMLElement, options: TextPromptOptions): Prompt {
  const element = panel(parent, 'dw-text-prompt', 'dw-text-title');
  element.innerHTML = `
    <form>
      <h2 id="dw-text-title">${escape(options.title)}</h2>
      <p>${escape(options.hint)}</p>
      <input type="text" maxlength="${options.maxLength}" placeholder="${escape(options.placeholder)}" aria-label="${escape(options.title)}" autocomplete="off" spellcheck="false">
      <p class="dw-prompt-problem" role="alert"></p>
      <div class="dw-prompt-actions">
        <button type="submit" class="dw-primary">${escape(options.submitLabel)}</button>
        ${options.dismissable ? '<button type="button" data-cancel><kbd>Esc</kbd>Never mind</button>' : ''}
      </div>
    </form>`;
  const input = element.querySelector('input')!;
  const problem = element.querySelector<HTMLElement>('.dw-prompt-problem')!;
  element.addEventListener('submit', (event) => {
    event.preventDefault();
    const reason = options.problem?.(input.value) ?? null;
    problem.textContent = reason ?? '';
    if (reason) input.focus();
    else options.submit(input.value);
  });
  element.querySelector('[data-cancel]')?.addEventListener('click', () => options.cancel());
  input.focus();
  return { element, remove: () => element.remove() };
}

export interface LandingPromptOptions {
  /** The hero lets the scroll choose. */
  anywhere(): void;
}

export function openLandingPrompt(parent: HTMLElement, options: LandingPromptOptions): Prompt {
  const element = panel(parent, 'dw-landing', 'dw-landing-title');
  element.innerHTML = `
    <h2 id="dw-landing-title">Where to?</h2>
    <p>Click a place you remember and the scroll will take you there.</p>
    <div class="dw-prompt-actions"><button type="button" data-anywhere><kbd>Esc</kbd>Anywhere will do</button></div>`;
  element
    .querySelector<HTMLButtonElement>('[data-anywhere]')
    ?.addEventListener('click', () => options.anywhere());
  element.querySelector<HTMLButtonElement>('button')?.focus();
  return { element, remove: () => element.remove() };
}
