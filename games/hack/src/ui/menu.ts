import {
  COAT_COLOURS,
  DEFAULT_LOOKS,
  HAIR_COLOURS,
  ROLES,
  SKIN_TONES,
  type BodyType,
  type HairStyle,
  type HeroLook,
  type RoleId,
} from '../render/hero/look';
import type { QualityLevel } from '../render/quality';
import './menu.css';
import { portraitSvg } from './portrait';

/**
 * The game menu (title screen) and the new-run screen, over the live cellar. The title offers
 * Continue, a new run, the Daily, the Journal and Settings; the new-run screen chooses the mode,
 * Relaxed, the role and its look, and the companion. Arrow keys move through choices, Enter goes
 * down. Escape belongs to the Hall on the title and steps back from the new-run screen.
 */
export type Mode = 'expedition' | 'daily' | 'classic';

export interface MenuChoice {
  role: RoleId;
  looks: Partial<Record<RoleId, HeroLook>>;
  pet: 'dog' | 'cat';
  petName: string;
  quality: QualityLevel;
  mode: Mode;
  relaxed: boolean;
}

export interface MenuHandlers {
  start(choice: MenuChoice): void;
  continueRun(): void;
  journal(): void;
  settings(): void;
  hall(): void;
  /** What the backdrop shows changed (role, look or pet). */
  preview(choice: MenuChoice, look: HeroLook): void;
  /** The screen changed: the backdrop's camera moves to suit it. */
  screen(name: 'title' | 'new'): void;
}

export function lookOf(choice: MenuChoice): HeroLook {
  return choice.looks[choice.role] ?? DEFAULT_LOOKS[choice.role];
}

const ROLE_LINES: Record<RoleId, string> = {
  tourist: 'A camera whose flash stuns, a guidebook, more gold than sense.',
  caver: 'Pick-axe, ice box and a steady lamp. Digs where others turn back.',
  brawler: 'Strong arms, a great sword, few questions.',
  knight: 'Plate, a long sword and a shield. Fights fair, mostly.',
  hunter: 'Bow, quiver, hood. Sees it before it sees you.',
  mage: 'A staff, odd wands, odder rings, and bottles nobody has named.',
};
const MODE_LINES: Record<Mode, string> = {
  expedition: 'Twelve floors and back, about forty minutes.',
  daily: 'Today’s dungeon, the same for everyone.',
  classic: 'Forty floors, as it was in 1982. Saved between visits.',
};
const PET_NAMES = { dog: 'Kopi', cat: 'Teh' } as const;
const HAIR: readonly HairStyle[] = ['short', 'bob', 'ponytail', 'curly', 'braids'];
const BODIES: readonly BodyType[] = ['slim', 'sturdy'];

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export interface Menu {
  element: HTMLElement;
  setAppearance(appearance: 'night' | 'day'): void;
  remove(): void;
}

export function createMenu(
  host: HTMLElement,
  initial: MenuChoice,
  appearance: 'night' | 'day',
  canContinue: boolean,
  handlers: MenuHandlers,
): Menu {
  const choice: MenuChoice = { ...initial, looks: { ...initial.looks } };
  const element = document.createElement('div');
  element.className = `dw-menu dw-${appearance}`;
  host.append(element);
  let screen: 'title' | 'new' = 'title';

  const look = () => lookOf(choice);
  const setLook = (patch: Partial<HeroLook>) => {
    choice.looks[choice.role] = { ...look(), ...patch };
    handlers.preview({ ...choice }, look());
    render();
  };

  function titleHtml(): string {
    return `
      <button class="dw-back" type="button" data-go="hall">← Back to the Hall</button>
      <section class="dw-title-card" aria-labelledby="dw-title">
        <p class="dw-kicker">Reborn from hack · BSD Unix, 1982</p>
        <h1 id="dw-title">Deepwick</h1>
        <p class="dw-pitch">One lantern. Forty floors down. Bring it back alive.</p>
        <nav class="dw-title-actions" aria-label="Game menu">
          ${canContinue ? '<button class="dw-start" type="button" data-go="continue"><kbd>Enter</kbd>Continue</button>' : ''}
          <button class="${canContinue ? 'dw-secondary' : 'dw-start'}" type="button" data-go="new">${canContinue ? '' : '<kbd>Enter</kbd>'}New run</button>
          <button class="dw-secondary" type="button" data-go="daily">Daily Dungeon</button>
          <button class="dw-secondary" type="button" data-go="journal">Journal</button>
          <button class="dw-secondary" type="button" data-go="settings">Settings</button>
        </nav>
      </section>`;
  }

  function newRunHtml(): string {
    const l = look();
    const swatch = (name: string, value: number, current: number, label: string) =>
      `<button type="button" class="dw-swatch" role="radio" aria-checked="${value === current}" aria-label="${label}" data-${name}="${value}" style="--swatch:${hex(value)}"></button>`;
    return `
      <button class="dw-back" type="button" data-go="title">← Game menu</button>
      <section class="dw-title-card dw-new-run" aria-labelledby="dw-new-title">
        <h2 id="dw-new-title">A new run</h2>
        <div class="dw-modes" role="radiogroup" aria-label="Mode">
          ${(['expedition', 'daily', 'classic'] as const).map((m) => `<button type="button" role="radio" aria-checked="${choice.mode === m}" data-mode="${m}">${m === 'expedition' ? 'Expedition' : m === 'daily' ? 'Daily' : 'Classic'}</button>`).join('')}
          <label class="dw-relaxed"><input type="checkbox" ${choice.relaxed ? 'checked' : ''} ${choice.mode === 'daily' ? 'disabled' : ''} data-relaxed> Relaxed</label>
        </div>
        <p class="dw-mode-line">${MODE_LINES[choice.mode]}${choice.relaxed && choice.mode !== 'daily' ? ' A checkpoint every five floors.' : ''}</p>
        <div class="dw-roles" role="radiogroup" aria-label="Who goes down">
          ${ROLES.map((r) => `<button type="button" role="radio" class="dw-role-card" data-role="${r.id}" aria-checked="${r.id === choice.role}" tabindex="${r.id === choice.role ? 0 : -1}">${portraitSvg(choice.looks[r.id] ?? DEFAULT_LOOKS[r.id])}<span>${escape(r.name)}</span></button>`).join('')}
        </div>
        <p class="dw-role-line" aria-live="polite">${ROLE_LINES[choice.role]}</p>
        <div class="dw-looks">
          <div class="dw-look-row"><span>Build</span>${BODIES.map((b) => `<button type="button" class="dw-chip" role="radio" aria-checked="${l.body === b}" data-body="${b}">${b === 'slim' ? 'Slim' : 'Sturdy'}</button>`).join('')}</div>
          <div class="dw-look-row"><span>Skin</span>${SKIN_TONES.map((t, i) => swatch('skin', t, l.skin, `Skin tone ${i + 1}`)).join('')}</div>
          <div class="dw-look-row"><span>Hair</span>${HAIR.map((h) => `<button type="button" class="dw-chip" role="radio" aria-checked="${l.hair === h}" data-hair="${h}">${h[0]!.toUpperCase() + h.slice(1)}</button>`).join('')}</div>
          <div class="dw-look-row"><span></span>${HAIR_COLOURS.map((t, i) => swatch('haircolour', t, l.hairColour, `Hair colour ${i + 1}`)).join('')}</div>
          <div class="dw-look-row"><span>Coat</span>${COAT_COLOURS.map((t, i) => swatch('coat', t, l.coat, `Coat colour ${i + 1}`)).join('')}</div>
        </div>
        <div class="dw-row">
          <fieldset class="dw-pet"><legend>Companion</legend>
            <label><input type="radio" name="dw-pet" value="dog" ${choice.pet === 'dog' ? 'checked' : ''}> Dog</label>
            <label><input type="radio" name="dw-pet" value="cat" ${choice.pet === 'cat' ? 'checked' : ''}> Cat</label>
            <input class="dw-pet-name" type="text" maxlength="14" aria-label="Your companion’s name" value="${escape(choice.petName)}">
          </fieldset>
        </div>
        <button class="dw-start" type="button" data-go="start"><kbd>Enter</kbd>Go down</button>
        <p class="dw-keys">Move with arrows or h j k l y u b n · click a tile to walk there · <kbd>i</kbd> bag · <kbd>s</kbd> search · <kbd>&gt;</kbd> stairs</p>
      </section>`;
  }

  function render(): void {
    element.innerHTML = screen === 'title' ? titleHtml() : newRunHtml();
  }

  const goNew = () => {
    screen = 'new';
    render();
    handlers.screen('new');
    element.querySelector<HTMLButtonElement>('[data-go="start"]')?.focus();
  };
  const goTitle = () => {
    screen = 'title';
    render();
    handlers.screen('title');
    element.querySelector<HTMLButtonElement>('.dw-start')?.focus();
  };
  const start = () => {
    const name = element.querySelector<HTMLInputElement>('.dw-pet-name')?.value.trim();
    choice.petName = name || PET_NAMES[choice.pet];
    handlers.start({ ...choice });
  };

  element.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button');
    if (!target) return;
    const d = target.dataset;
    if (d.go === 'hall') handlers.hall();
    else if (d.go === 'continue') handlers.continueRun();
    else if (d.go === 'new') goNew();
    else if (d.go === 'daily') {
      choice.mode = 'daily';
      choice.relaxed = false;
      goNew();
    } else if (d.go === 'journal') handlers.journal();
    else if (d.go === 'settings') handlers.settings();
    else if (d.go === 'title') goTitle();
    else if (d.go === 'start') start();
    else if (d.mode) {
      choice.mode = d.mode as Mode;
      if (choice.mode === 'daily') choice.relaxed = false;
      render();
    } else if (d.role) {
      choice.role = d.role as RoleId;
      handlers.preview({ ...choice }, look());
      render();
      element.querySelector<HTMLButtonElement>(`[data-role="${choice.role}"]`)?.focus();
    } else if (d.body) setLook({ body: d.body as BodyType });
    else if (d.skin) setLook({ skin: Number(d.skin) });
    else if (d.hair) setLook({ hair: d.hair as HairStyle });
    else if (d.haircolour) setLook({ hairColour: Number(d.haircolour) });
    else if (d.coat) setLook({ coat: Number(d.coat) });
  });
  element.addEventListener('change', (event) => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.name === 'dw-pet') {
      const previous = PET_NAMES[choice.pet];
      choice.pet = target.value as 'dog' | 'cat';
      const field = element.querySelector<HTMLInputElement>('.dw-pet-name');
      if (field && (!field.value.trim() || field.value === previous))
        field.value = PET_NAMES[choice.pet];
      handlers.preview({ ...choice }, look());
    } else if ((target as HTMLInputElement).dataset.relaxed !== undefined) {
      choice.relaxed = (target as HTMLInputElement).checked;
      render();
    }
  });
  element.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if (event.key === 'Escape' && screen === 'new') {
      event.preventDefault();
      goTitle();
      return;
    }
    if (event.key === 'Enter' && !target.matches('button, select')) {
      event.preventDefault();
      if (screen === 'title') {
        if (canContinue) handlers.continueRun();
        else goNew();
      } else start();
      return;
    }
    if (
      screen === 'new' &&
      target.matches('.dw-role-card') &&
      (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
    ) {
      event.preventDefault();
      const index = ROLES.findIndex((r) => r.id === choice.role);
      choice.role =
        ROLES[(index + (event.key === 'ArrowRight' ? 1 : ROLES.length - 1)) % ROLES.length]!.id;
      handlers.preview({ ...choice }, look());
      render();
      element.querySelector<HTMLButtonElement>(`[data-role="${choice.role}"]`)?.focus();
    }
  });
  render();
  handlers.preview({ ...choice }, look());
  requestAnimationFrame(() => element.querySelector<HTMLButtonElement>('.dw-start')?.focus());

  return {
    element,
    setAppearance(next) {
      element.className = `dw-menu dw-${next}`;
    },
    remove: () => element.remove(),
  };
}
