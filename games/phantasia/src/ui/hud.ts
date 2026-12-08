import type { FoeIntent, MoveCard, MoveId } from '../combat/duel';
import type { Danger } from '../rings/ring';
import { ICONS } from './icons';

export interface HeroStatus {
  level: number;
  energy: number;
  maxEnergy: number;
  gold: number;
  xp: number;
  xpNext: number;
}

export interface HudHandlers {
  map(): void;
  menu(): void;
  card(move: MoveId): void;
  choose(choice: 'cross' | 'turn'): void;
}

const DANGER_WORDS: Record<Danger, string> = {
  calm: 'Calm',
  uneasy: 'Uneasy',
  dangerous: 'Dangerous',
};
const INTENT_WORDS: Record<FoeIntent, string> = {
  charge: 'Charging next',
  gore: 'Lowering its tusks',
  snort: 'Snorting, gathering itself',
};

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  html = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.innerHTML = html;
  return node;
}

/**
 * Everything drawn over the painting: the status badge, the Map and Game menu buttons, the
 * caption strip, the walk label, and the fight's card bar and foe panel.
 */
export class Hud {
  readonly root = element('div', 'hud');
  private readonly badge = element('div', 'badge panel');
  private readonly caption = element('div', 'caption panel');
  private readonly pathLabel = element('div', 'path-label panel');
  private readonly foe = element('div', 'foe panel');
  private readonly cards = element('div', 'cards panel');
  private choiceLayer: HTMLElement | null = null;
  private menuLayer: HTMLElement | null = null;

  constructor(
    host: HTMLElement,
    private readonly handlers: HudHandlers,
  ) {
    this.badge.setAttribute('aria-label', 'Your hero');
    this.badge.setAttribute('role', 'status');
    const corner = element('div', 'corner');
    const mapButton = element(
      'button',
      'panel',
      `${ICONS.map}<span>Map</span><span class="key">M</span>`,
    );
    mapButton.addEventListener('click', () => handlers.map());
    const menuButton = element(
      'button',
      'panel',
      `${ICONS.menu}<span>Game menu</span><span class="key">Esc</span>`,
    );
    menuButton.addEventListener('click', () => handlers.menu());
    corner.append(mapButton, menuButton);
    this.caption.setAttribute('aria-live', 'polite');
    this.caption.hidden = true;
    this.pathLabel.hidden = true;
    this.foe.hidden = true;
    this.cards.hidden = true;
    this.cards.setAttribute('role', 'group');
    this.cards.setAttribute('aria-label', 'Your moves');
    this.root.append(this.badge, corner, this.caption, this.pathLabel, this.foe, this.cards);
    host.append(this.root);
  }

  status(hero: HeroStatus): void {
    this.badge.innerHTML = `
      <div class="portrait" aria-hidden="true">${hero.level}</div>
      <div class="name">Wayfarer · level ${hero.level}</div>
      <div class="meter energy" role="meter" aria-label="Energy" aria-valuenow="${hero.energy}" aria-valuemax="${hero.maxEnergy}"><span style="width:${(100 * hero.energy) / hero.maxEnergy}%"></span></div>
      <div class="facts"><span>Energy ${hero.energy}/${hero.maxEnergy}</span><span class="gold">${hero.gold} gold</span><span>${hero.xp}/${hero.xpNext} XP</span></div>`;
  }

  bumpBadge(): void {
    this.badge.classList.remove('bump');
    void this.badge.offsetWidth;
    this.badge.classList.add('bump');
  }

  badgeCentre(): { x: number; y: number } {
    const box = this.badge.getBoundingClientRect();
    return { x: box.left + 40, y: box.top + box.height / 2 };
  }

  /** One line of placeholder story; null hides the strip. */
  say(text: string | null): void {
    if (text === null) {
      this.caption.hidden = true;
      return;
    }
    this.caption.innerHTML = `<span class="tag">Preview text</span>${text}`;
    this.caption.hidden = false;
  }

  /** The walk preview's label: where, how far, how dangerous, and how to go. */
  showPath(
    at: { x: number; y: number } | null,
    where: string,
    metres: number,
    danger: Danger,
    viaKeyboard: boolean,
  ): void {
    if (!at) {
      this.pathLabel.hidden = true;
      return;
    }
    this.pathLabel.innerHTML = `
      <div class="where">${where}</div>
      <div class="row"><span>${Math.round(metres)} m</span>
        <span class="danger ${danger}">${ICONS[danger]}${DANGER_WORDS[danger]}</span></div>
      <div class="confirm">${viaKeyboard ? '<span class="key">Enter</span> to walk' : 'Click again to walk'}</div>`;
    this.pathLabel.style.left = `${at.x}px`;
    this.pathLabel.style.top = `${at.y}px`;
    this.pathLabel.hidden = false;
  }

  movePathLabel(at: { x: number; y: number }): void {
    this.pathLabel.style.left = `${at.x}px`;
    this.pathLabel.style.top = `${at.y}px`;
  }

  showFight(on: boolean): void {
    document.body.classList.toggle('fighting', on);
    this.foe.hidden = !on;
    this.cards.hidden = !on;
  }

  foeStatus(name: string, strength: number, max: number, intent: FoeIntent, slowed: boolean): void {
    this.foe.innerHTML = `
      <div class="title"><span>${name}</span><span class="numbers">Strength ${strength}/${max}</span></div>
      <div class="meter strength" role="meter" aria-label="${name} strength" aria-valuenow="${strength}" aria-valuemax="${max}"><span style="width:${(100 * strength) / max}%"></span></div>
      <div class="intent">${ICONS[intent]}<span><b>${INTENT_WORDS[intent]}</b>${slowed ? ' · slowed' : ''}</span></div>`;
  }

  showCards(cards: MoveCard[], enabled: boolean): void {
    const focused = (document.activeElement as HTMLElement | null)?.dataset.move;
    this.cards.replaceChildren(
      ...cards.map((card) => {
        const button = element(
          'button',
          'card',
          `<div class="head">${ICONS[card.id]}<span class="key">${card.key}</span></div>
           <div class="label">${card.label}</div>
           <div class="effect">${card.effect}</div>
           <div class="chance">${card.chanceText}</div>`,
        );
        button.dataset.move = card.id;
        button.disabled = !enabled;
        button.setAttribute(
          'aria-label',
          `${card.label}. ${card.effect} ${card.chanceText}. Key ${card.key}.`,
        );
        button.addEventListener('click', () => this.handlers.card(card.id));
        return button;
      }),
    );
    if (focused)
      (this.cards.querySelector(`[data-move="${focused}"]`) as HTMLElement | null)?.focus();
  }

  /** A reward that rises from a point on screen and flies to the badge. */
  reward(
    text: string,
    kind: 'xp' | 'gold',
    from: { x: number; y: number },
    delay: number,
    reducedMotion: boolean,
  ): void {
    const chip = element('div', `reward panel ${kind}`, text);
    chip.style.left = `${from.x}px`;
    chip.style.top = `${from.y}px`;
    this.root.append(chip);
    const target = this.badgeCentre();
    if (reducedMotion) {
      window.setTimeout(() => chip.remove(), 1200 + delay);
      return;
    }
    window.setTimeout(() => {
      chip.style.top = `${from.y - 60}px`;
    }, 30 + delay);
    window.setTimeout(() => {
      chip.style.left = `${target.x}px`;
      chip.style.top = `${target.y}px`;
      chip.style.opacity = '0.2';
      chip.style.transform = 'scale(0.6)';
    }, 650 + delay);
    window.setTimeout(() => {
      chip.remove();
      this.bumpBadge();
    }, 1550 + delay);
  }

  /** The choice at the stones. Focus starts on the safe answer. */
  showChoice(on: boolean): void {
    this.choiceLayer?.remove();
    this.choiceLayer = null;
    if (!on) return;
    const layer = element('div', 'dialog-backdrop choice');
    layer.innerHTML = `
      <div class="dialog panel" role="dialog" aria-modal="true" aria-labelledby="choice-title">
        <h2 id="choice-title">The point of no return</h2>
        <p><span class="key">Preview text</span> Past these stones the mist takes travellers in and does not give them back.</p>
        <div class="actions">
          <button class="grave" data-choice="cross"><span>Cross<small>You cannot come back.</small></span><span class="key">C</span></button>
          <button data-choice="turn"><span>Turn back<small>Return the way you came.</small></span><span class="key">T</span></button>
        </div>
      </div>`;
    for (const button of layer.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
      button.addEventListener('click', () =>
        this.handlers.choose(button.dataset.choice as 'cross' | 'turn'),
      );
    }
    this.root.append(layer);
    this.choiceLayer = layer;
    layer.querySelector<HTMLButtonElement>('[data-choice="turn"]')!.focus();
  }

  get choosing(): boolean {
    return this.choiceLayer !== null;
  }

  /** The pause menu, in the collection's standard order; the full game fills in the rest. */
  showMenu(on: boolean, resume: () => void): void {
    this.menuLayer?.remove();
    this.menuLayer = null;
    if (!on) return;
    const layer = element('div', 'dialog-backdrop');
    layer.innerHTML = `
      <div class="dialog panel" role="dialog" aria-modal="true" aria-labelledby="menu-title">
        <h2 id="menu-title">Paused</h2>
        <div class="actions">
          <button data-item="resume"><span>Resume</span><span class="key">Esc</span></button>
          <button data-item="how" disabled><span>How to play<small>Not in this preview.</small></span></button>
          <button data-item="settings" disabled><span>Settings<small>Use the preview panel for now.</small></span></button>
          <button data-item="menu" disabled><span>Game menu<small>Not in this preview.</small></span></button>
          <button data-item="hall" disabled><span>Back to the Hall<small>Not in this preview.</small></span></button>
        </div>
      </div>`;
    layer
      .querySelector<HTMLButtonElement>('[data-item="resume"]')!
      .addEventListener('click', resume);
    this.root.append(layer);
    this.menuLayer = layer;
    layer.querySelector<HTMLButtonElement>('[data-item="resume"]')!.focus();
  }

  get paused(): boolean {
    return this.menuLayer !== null;
  }
}
