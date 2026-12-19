import { applyMotionPreference, button, el, focusSoon, type ScreenOptions } from './dom';

export type SettingsMode = 'storybook' | 'classic';
export type SettingsAppearance = 'hall' | 'light' | 'dark';
export type SettingsUnfolding = 'full' | 'quick' | 'off';
export type SettingsTextSize = 'normal' | 'large' | 'largest';

export interface SettingsVolumes {
  master: number;
  ambience: number;
  effects: number;
}

export interface SettingsValues {
  mode: SettingsMode;
  appearance: SettingsAppearance;
  unfolding: SettingsUnfolding;
  reducedMotion: boolean;
  textSize: SettingsTextSize;
  autocomplete: boolean;
  chips: boolean;
  volumes: SettingsVolumes;
  muted: boolean;
}

export const DEFAULT_SETTINGS: SettingsValues = {
  mode: 'storybook',
  appearance: 'hall',
  unfolding: 'full',
  reducedMotion: false,
  textSize: 'normal',
  autocomplete: true,
  chips: true,
  volumes: { master: 0.35, ambience: 0.5, effects: 0.7 },
  muted: false,
};

export interface SettingsPanelOptions extends ScreenOptions {
  values: SettingsValues;
  onChange(values: SettingsValues): void;
  onForget(): void;
  onClose(): void;
}

type Choice<T extends string> = readonly [value: T, label: string];
type VolumeKey = keyof SettingsVolumes;

const MODE_CHOICES: readonly Choice<SettingsMode>[] = [
  ['storybook', 'Storybook'],
  ['classic', 'Classic'],
];
const APPEARANCE_CHOICES: readonly Choice<SettingsAppearance>[] = [
  ['hall', 'Follow the Hall'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];
const TEXT_SIZE_CHOICES: readonly Choice<SettingsTextSize>[] = [
  ['normal', 'Normal'],
  ['large', 'Large'],
  ['largest', 'Largest'],
];
const UNFOLDING_CHOICES: readonly Choice<SettingsUnfolding>[] = [
  ['full', 'Full'],
  ['quick', 'Quick'],
  ['off', 'Off'],
];
const VOLUME_ROWS: readonly (readonly [VolumeKey, string])[] = [
  ['master', 'Overall volume'],
  ['ambience', 'Ambience'],
  ['effects', 'Page effects'],
];

let panelCount = 0;

function cloneValues(values: SettingsValues): SettingsValues {
  return { ...values, volumes: { ...values.volumes } };
}

function percent(volume: number): string {
  return `${Math.round(volume * 100)}%`;
}

export class SettingsPanel {
  readonly element: HTMLElement;
  private readonly options: SettingsPanelOptions;
  private readonly idPrefix = `settings-${++panelCount}`;
  private values: SettingsValues;
  private opener: Element | null = null;
  private readonly forgetButton: HTMLButtonElement;
  private readonly confirmBox: HTMLElement;
  private readonly keepButton: HTMLButtonElement;
  private readonly syncers: Array<() => void> = [];

  constructor(options: SettingsPanelOptions) {
    this.options = options;
    this.values = cloneValues(options.values);
    this.element = el('section', 'screen settings-panel');
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', 'Settings');
    this.element.hidden = true;
    applyMotionPreference(this.element, options.reducedMotion);

    const header = el('div', 'settings-header');
    header.append(el('h2', 'settings-heading', 'Settings'));
    const close = button('Done', 'screen-button small primary');
    close.addEventListener('click', () => this.close());
    header.append(close);

    const body = el('div', 'settings-body');
    body.append(
      this.group('Journey', [
        this.choiceRow('mode', 'Style of book', MODE_CHOICES),
        el(
          'p',
          'settings-note',
          'This applies to your next new journey. The one you are on keeps its style.',
        ),
      ]),
      this.group('Look', [
        this.choiceRow('appearance', 'Appearance', APPEARANCE_CHOICES),
        this.choiceRow('textSize', 'Text size', TEXT_SIZE_CHOICES),
      ]),
      this.group('Motion', [
        this.choiceRow('unfolding', 'Pages unfolding', UNFOLDING_CHOICES),
        this.switchRow('reducedMotion', 'Reduce motion', 'Keeps the pages still.'),
      ]),
      this.group('Typing', [
        this.switchRow('autocomplete', 'Suggest words as I type'),
        this.switchRow('chips', 'Show word chips', 'Tappable words under the text box.'),
      ]),
      this.group('Sound', [
        ...VOLUME_ROWS.map(([key, label]) => this.sliderRow(key, label)),
        this.switchRow('muted', 'Mute everything'),
      ]),
    );

    this.forgetButton = button('Forget my data', 'screen-button small');
    this.forgetButton.addEventListener('click', () => this.askToForget());
    this.keepButton = button('Keep', 'screen-button small primary');
    this.confirmBox = this.buildConfirmation();
    body.append(
      this.group('Your data', [
        el('p', 'settings-note', 'Everything is kept on this device only.'),
        this.forgetButton,
        this.confirmBox,
      ]),
    );

    this.element.append(header, body);
    this.element.addEventListener('keydown', (event) => this.handleKey(event));
    this.syncControls();
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  /** Lets the game push values in (for example after "Forget" resets them). */
  setValues(values: SettingsValues): void {
    this.values = cloneValues(values);
    this.syncControls();
  }

  open(): void {
    if (this.isOpen) return;
    this.opener = document.activeElement;
    this.hideConfirmation();
    this.element.hidden = false;
    this.element.classList.remove('shown');
    void this.element.offsetWidth;
    this.element.classList.add('shown');
    focusSoon(this.element.querySelector<HTMLElement>('input'));
  }

  close(): void {
    if (!this.isOpen) return;
    this.element.hidden = true;
    this.element.classList.remove('shown');
    this.hideConfirmation();
    if (this.opener instanceof HTMLElement) focusSoon(this.opener);
    this.opener = null;
    this.options.onClose();
  }

  private handleKey(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (!this.confirmBox.hidden) {
      this.hideConfirmation();
      focusSoon(this.forgetButton);
      return;
    }
    this.close();
  }

  private group(title: string, children: readonly HTMLElement[]): HTMLElement {
    const group = el('fieldset', 'settings-group');
    group.append(el('legend', 'settings-group-title', title), ...children);
    return group;
  }

  private commit(): void {
    this.options.onChange(cloneValues(this.values));
  }

  private choiceRow<K extends 'mode' | 'appearance' | 'textSize' | 'unfolding'>(
    key: K,
    label: string,
    choices: readonly Choice<SettingsValues[K] & string>[],
  ): HTMLElement {
    const row = el('div', 'settings-row');
    row.setAttribute('role', 'radiogroup');
    const labelId = `${this.idPrefix}-${key}-label`;
    const caption = el('span', 'settings-label', label);
    caption.id = labelId;
    row.setAttribute('aria-labelledby', labelId);

    const tabs = el('div', 'settings-tabs');
    const inputs: HTMLInputElement[] = [];
    for (const [value, text] of choices) {
      const tab = el('label', 'settings-tab');
      const input = el('input');
      input.type = 'radio';
      input.name = `${this.idPrefix}-${key}`;
      input.value = value;
      input.addEventListener('change', () => {
        if (!input.checked) return;
        (this.values[key] as string) = value;
        this.commit();
      });
      inputs.push(input);
      tab.append(input, el('span', 'settings-tab-text', text));
      tabs.append(tab);
    }
    this.syncers.push(() => {
      for (const input of inputs) input.checked = input.value === this.values[key];
    });
    row.append(caption, tabs);
    return row;
  }

  private switchRow(
    key: 'reducedMotion' | 'autocomplete' | 'chips' | 'muted',
    label: string,
    hint?: string,
  ): HTMLElement {
    const row = el('label', 'settings-row settings-switch');
    const input = el('input');
    input.type = 'checkbox';
    input.setAttribute('role', 'switch');
    input.addEventListener('change', () => {
      this.values[key] = input.checked;
      this.commit();
    });
    this.syncers.push(() => {
      input.checked = this.values[key];
    });

    const words = el('span', 'settings-switch-words');
    words.append(el('span', 'settings-label', label));
    if (hint) words.append(el('span', 'settings-hint', hint));
    row.append(words, input, el('span', 'settings-track'));
    return row;
  }

  private sliderRow(key: VolumeKey, label: string): HTMLElement {
    const row = el('label', 'settings-row settings-slider');
    const input = el('input');
    input.type = 'range';
    input.min = '0';
    input.max = '1';
    input.step = '0.05';
    const readout = el('output', 'settings-readout');
    const refresh = () => {
      readout.textContent = percent(this.values.volumes[key]);
      input.setAttribute('aria-valuetext', readout.textContent);
    };
    input.addEventListener('input', () => {
      this.values.volumes[key] = Number(input.value);
      refresh();
      this.commit();
    });
    this.syncers.push(() => {
      input.value = String(this.values.volumes[key]);
      refresh();
    });
    row.append(el('span', 'settings-label', label), input, readout);
    return row;
  }

  private buildConfirmation(): HTMLElement {
    const box = el('div', 'settings-confirm');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Forget my data');
    box.hidden = true;
    const forget = button('Forget', 'screen-button small');
    forget.addEventListener('click', () => {
      this.hideConfirmation();
      this.options.onForget();
    });
    this.keepButton.addEventListener('click', () => {
      this.hideConfirmation();
      focusSoon(this.forgetButton);
    });
    const actions = el('div', 'settings-confirm-actions');
    actions.append(this.keepButton, forget);
    box.append(
      el(
        'p',
        'settings-confirm-text',
        'This clears your journey, your map notes and these settings. Forget them?',
      ),
      actions,
    );
    return box;
  }

  private askToForget(): void {
    this.forgetButton.hidden = true;
    this.confirmBox.hidden = false;
    focusSoon(this.keepButton);
  }

  private hideConfirmation(): void {
    this.confirmBox.hidden = true;
    this.forgetButton.hidden = false;
  }

  private syncControls(): void {
    for (const sync of this.syncers) sync();
  }
}
