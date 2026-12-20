import type { DeepwickSettings } from '../meta';
import './settings.css';

/**
 * Deepwick's settings, in three short groups: Picture, Play and Sound. Every change applies at
 * once and is saved; there is no Apply button to forget. Escape or the back button closes it.
 */
type Choice<K extends keyof DeepwickSettings> = readonly (readonly [DeepwickSettings[K], string])[];

const APPEARANCE: Choice<'appearance'> = [
  ['hall', 'Follow the Hall'],
  ['dark', 'Night'],
  ['light', 'Day'],
];
const QUALITY: Choice<'quality'> = [
  ['auto', 'Auto'],
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
];
const MOTION: Choice<'reducedMotion'> = [
  ['hall', 'Follow the Hall'],
  ['on', 'Reduced'],
  ['off', 'Full'],
];
const WALK: Choice<'autoWalkSpeed'> = [
  ['slow', 'Slow'],
  ['normal', 'Normal'],
  ['fast', 'Fast'],
];
const SCARES: Choice<'scareIntensity'> = [
  ['full', 'Full'],
  ['gentle', 'Gentle'],
];
const PETS: Choice<'pet'> = [
  ['dog', 'Dog'],
  ['cat', 'Cat'],
];

export interface SettingsPanel {
  setAppearance(appearance: 'night' | 'day'): void;
  remove(): void;
}

export function openSettings(
  host: HTMLElement,
  initial: DeepwickSettings,
  appearance: 'night' | 'day',
  backLabel: string,
  onChange: (change: Partial<DeepwickSettings>) => DeepwickSettings,
  onClose: () => void,
): SettingsPanel {
  let settings = initial;
  const root = document.createElement('div');
  root.className = `dw-settings dw-${appearance}`;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-labelledby', 'dw-settings-title');
  host.append(root);

  function radios<K extends keyof DeepwickSettings>(
    key: K,
    label: string,
    choices: Choice<K>,
    hint = '',
  ): string {
    return `<div class="dw-set-row" role="radiogroup" aria-label="${label}">
      <span class="dw-set-label">${label}${hint ? `<small>${hint}</small>` : ''}</span>
      <span class="dw-set-choices">${choices
        .map(
          ([value, name]) =>
            `<button type="button" role="radio" aria-checked="${settings[key] === value}" data-key="${String(key)}" data-value="${String(value)}">${name}</button>`,
        )
        .join('')}</span>
    </div>`;
  }
  function toggle(key: keyof DeepwickSettings, label: string, hint = ''): string {
    return `<label class="dw-set-row"><span class="dw-set-label">${label}${hint ? `<small>${hint}</small>` : ''}</span>
      <input type="checkbox" role="switch" data-key="${String(key)}" ${settings[key] ? 'checked' : ''}></label>`;
  }
  function slider(key: 'soundMaster' | 'soundEffects' | 'soundAmbience', label: string): string {
    const value = Math.round(settings[key] * 100);
    return `<label class="dw-set-row"><span class="dw-set-label">${label}</span>
      <span class="dw-set-slider"><input type="range" min="0" max="100" step="5" value="${value}" data-key="${key}" aria-valuetext="${value} percent"><output>${value}</output></span></label>`;
  }

  function render(focusKey?: string): void {
    root.innerHTML = `
      <button class="dw-back" type="button" data-go="close">← ${backLabel}</button>
      <section class="dw-settings-card">
        <h1 id="dw-settings-title">Settings</h1>
        <h2>Picture</h2>
        ${radios('appearance', 'Appearance', APPEARANCE)}
        ${radios('quality', 'Quality', QUALITY, 'Auto picks what your machine runs smoothly.')}
        ${radios('reducedMotion', 'Motion', MOTION, 'Reduced: no sway, instant steps, no sudden moves.')}
        ${toggle('colourBlindTints', 'Colour-blind marks', 'Bottles and rings carry a shape as well as a colour.')}
        <h2>Play</h2>
        ${radios('scareIntensity', 'Scares', SCARES, 'Gentle: no jump scares, softer stings.')}
        ${radios('autoWalkSpeed', 'Walking speed', WALK)}
        ${radios('pet', 'Companion', PETS)}
        ${toggle('relaxed', 'Relaxed', 'A checkpoint every five floors. Not counted for the Daily.')}
        ${toggle('keyboardLetters', 'Key letters on buttons')}
        <h2>Sound</h2>
        ${slider('soundMaster', 'Master')}
        ${slider('soundEffects', 'Effects')}
        ${slider('soundAmbience', 'Ambience')}
      </section>`;
    if (focusKey) root.querySelector<HTMLElement>(focusKey)?.focus();
  }

  function change(patch: Partial<DeepwickSettings>, focus?: string): void {
    settings = onChange(patch);
    render(focus);
  }

  root.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button) return;
    if (button.dataset.go === 'close') onClose();
    else if (button.dataset.key) {
      const { key, value } = button.dataset;
      change(
        { [key]: value } as Partial<DeepwickSettings>,
        `[data-key="${key}"][data-value="${value}"]`,
      );
    }
  });
  root.addEventListener('input', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.type !== 'range') return;
    // Sliders update in place so dragging is not interrupted by a re-render.
    settings = onChange({
      [input.dataset.key!]: Number(input.value) / 100,
    } as Partial<DeepwickSettings>);
    input.setAttribute('aria-valuetext', `${input.value} percent`);
    input.nextElementSibling!.textContent = input.value;
  });
  root.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.type === 'checkbox')
      change(
        { [input.dataset.key!]: input.checked } as Partial<DeepwickSettings>,
        `[data-key="${input.dataset.key}"]`,
      );
  });
  root.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    } else if (
      target.matches('[role="radio"]') &&
      (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
    ) {
      event.preventDefault();
      const siblings = [
        ...target.parentElement!.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
      ];
      const next =
        siblings[
          (siblings.indexOf(target as HTMLButtonElement) +
            (event.key === 'ArrowRight' ? 1 : siblings.length - 1)) %
            siblings.length
        ]!;
      next.click();
    }
  });

  render('[data-go="close"]');

  return {
    setAppearance(next) {
      root.className = `dw-settings dw-${next}`;
    },
    remove: () => root.remove(),
  };
}
