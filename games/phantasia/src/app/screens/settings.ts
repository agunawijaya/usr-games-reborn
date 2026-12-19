import type { RulerWord } from '../../engine/rivals/types';
import type { Appearance } from '../../rings/ring';
import type { QualityLevel } from '../../stage/stage';
import { GLYPHS } from '../../ui/glyphs';

/**
 * Ringward's settings: the look and the motion (following the Hall unless set here), how finely
 * the painting is drawn, the battle of wits' clock, the ruler's word, the gentle start, music and effects, key
 * letters on buttons and the text size. The Hall's own settings are one click away.
 */
export interface SettingsValues {
  appearance: 'hall' | Appearance;
  motion: 'hall' | 'reduced' | 'full';
  quality: QualityLevel;
  witsTimer: 'normal' | 'relaxed' | 'off';
  rulerWord: RulerWord;
  gentleStart: boolean;
  music: number;
  effects: number;
  keyLetters: boolean;
  textSize: 'standard' | 'large' | 'larger';
}

export interface SettingsHandlers {
  change(change: Partial<SettingsValues>): void;
  hallSettings(): void;
  close(): void;
}

type ChoiceKey = Exclude<keyof SettingsValues, 'music' | 'effects'>;

export class SettingsPanel {
  private readonly root = document.createElement('section');
  private readonly onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.handlers.close();
    }
  };

  constructor(
    host: HTMLElement,
    private values: SettingsValues,
    private readonly handlers: SettingsHandlers,
  ) {
    this.root.className = 'rw-hud rw-settings';
    host.append(this.root);
    this.draw();
    window.addEventListener('keydown', this.onKey, true);
  }

  private draw(focus?: string): void {
    const choice = (name: ChoiceKey, value: string | boolean, label: string) => {
      const on = this.values[name] === value;
      return `<button class="rw-chip${on ? ' is-on' : ''}" aria-pressed="${on}" data-name="${name}" data-value="${String(value)}">${label}</button>`;
    };
    const row = (label: string, chips: string, note: string) =>
      `<div class="rw-setting"><span>${label}</span><div class="rw-chips">${chips}</div><small>${note}</small></div>`;
    const slider = (name: 'music' | 'effects', label: string) =>
      `<div class="rw-setting"><label for="rw-${name}">${label}</label><input id="rw-${name}" type="range" min="0" max="100" step="5" value="${Math.round(this.values[name] * 100)}" data-slider="${name}" aria-valuetext="${Math.round(this.values[name] * 100)} %"><small>${Math.round(this.values[name] * 100)} %</small></div>`;
    this.root.innerHTML = `
      <div class="rw-dialog rw-panel rw-dialog--settings" role="dialog" aria-label="Settings">
        <header><span class="rw-kicker">${GLYPHS.map} Ringward</span><h2>Settings</h2></header>
        <div class="rw-settings__grid">
          <div>
            ${row('Appearance', choice('appearance', 'hall', 'Follow the Hall') + choice('appearance', 'light', 'Light') + choice('appearance', 'dark', 'Dark'), 'Day or night over the whole realm.')}
            ${row('Motion', choice('motion', 'hall', 'Follow the Hall') + choice('motion', 'reduced', 'Reduced') + choice('motion', 'full', 'Full'), 'Reduced holds the camera still and keeps the big moments to fades.')}
            ${row('Painting', choice('quality', 'balanced', 'Balanced') + choice('quality', 'high', 'High'), 'High paints at full resolution; Balanced keeps a laptop smooth.')}
            ${row('Battle of wits timer', choice('witsTimer', 'normal', 'Normal') + choice('witsTimer', 'relaxed', 'Relaxed') + choice('witsTimer', 'off', 'Off'), 'Relaxed doubles the time; Off takes the clock away.')}
            ${row('Gentle start', choice('gentleStart', true, 'On') + choice('gentleStart', false, 'Off'), 'On: until level 6 the realm mostly sends creatures a new hero can beat, and Slip away always works in the Heartland. Off: the full old danger from the first step.')}
          </div>
          <div>
            ${slider('music', 'Music')}
            ${slider('effects', 'Effects')}
            ${row('A ruler is called', choice('rulerWord', 'Queen', 'Queen') + choice('rulerWord', 'King', 'King'), 'How the realm names you if you take the throne.')}
            ${row('Key letters on buttons', choice('keyLetters', true, 'Shown') + choice('keyLetters', false, 'Hidden'), 'The keys still work when the letters are hidden.')}
            ${row('Text size', choice('textSize', 'standard', 'Standard') + choice('textSize', 'large', 'Large') + choice('textSize', 'larger', 'Larger'), 'Panels, captions and cards grow together.')}
          </div>
        </div>
        <div class="rw-dialog__actions">
          <button class="rw-button" data-hall>The Hall's settings…</button>
          <button class="rw-button rw-button--go" data-close>Done <kbd>Esc</kbd></button>
        </div>
      </div>`;
    for (const node of this.root.querySelectorAll<HTMLButtonElement>('[data-name]')) {
      node.addEventListener('click', () => {
        const name = node.dataset.name as ChoiceKey;
        const raw = node.dataset.value!;
        const value = raw === 'true' ? true : raw === 'false' ? false : raw;
        this.set(
          { [name]: value } as Partial<SettingsValues>,
          `[data-name="${name}"][data-value="${raw}"]`,
        );
      });
    }
    for (const input of this.root.querySelectorAll<HTMLInputElement>('[data-slider]')) {
      const name = input.dataset.slider as 'music' | 'effects';
      input.addEventListener('change', () =>
        this.set({ [name]: Number(input.value) / 100 }, `[data-slider="${name}"]`),
      );
      input.addEventListener('input', () => {
        input.nextElementSibling!.textContent = `${input.value} %`;
        input.setAttribute('aria-valuetext', `${input.value} %`);
      });
    }
    this.root
      .querySelector('[data-hall]')!
      .addEventListener('click', () => this.handlers.hallSettings());
    this.root.querySelector('[data-close]')!.addEventListener('click', () => this.handlers.close());
    (
      this.root.querySelector<HTMLElement>(focus ?? '.is-on') ??
      this.root.querySelector<HTMLElement>('.is-on')
    )?.focus();
  }

  private set(change: Partial<SettingsValues>, focus: string): void {
    this.values = { ...this.values, ...change };
    this.handlers.change(change);
    this.draw(focus);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey, true);
    this.root.remove();
  }
}
