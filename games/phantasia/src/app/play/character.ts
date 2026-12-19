import { characterView } from '../../engine/character';
import { rivalPanel } from '../../engine/rivals';
import { titlesView } from '../../engine/saga';
import type { Action, PowerName, SagaState } from '../../engine/types';
import { RINGS } from '../../engine/world';
import { MONSTER_STATS } from '../../data/monster-stats';
import { creatureName } from '../../data/monster-names';
import { EMBLEMS, GLYPHS } from '../../ui/glyphs';
import { CLASS_LABELS, experienceProgress, levelWord } from './views';

/**
 * The character sheet (C or I): the hero's numbers, the bag, their Shadow in words and in odds,
 * and, once they hold a title, the powers it gives, each with what it costs and, when it cannot be
 * used, the plain reason. The cloak, the teleport and the powers are used from here; the sheet
 * redraws after each, so what it shows is always the engine's own word.
 */
export interface CharacterHandlers {
  act(action: Action): void;
  /** Open the map to choose where to teleport, within this many paces. */
  teleport(reach: number): void;
}

/** Powers aimed at another adventurer, and those that may be. */
const AIMED: ReadonlySet<PowerName> = new Set(['send-away', 'hex', 'gift', 'relocate', 'send-creature', 'banish']);
const SELF_OR_OTHER: ReadonlySet<PowerName> = new Set(['heal', 'bless']);
const TIER_HEADINGS = { ruler: 'As ruler', circle: 'Of the Circle', lightbearer: 'As Lightbearer' } as const;

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const percent = (share: number) => `${Math.round(share * 100)} %`;

export class CharacterPanel {
  readonly root = document.createElement('section');
  private state: SagaState | null = null;
  /** The power waiting for a target, if one was chosen. */
  private aiming: PowerName | null = null;

  constructor(
    overlay: HTMLElement,
    private readonly handlers: CharacterHandlers,
  ) {
    this.root.className = 'rw-character rw-panel';
    this.root.hidden = true;
    this.root.tabIndex = -1;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Your hero');
    overlay.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  toggle(state: SagaState): void {
    if (this.isOpen) {
      this.root.hidden = true;
      this.aiming = null;
      return;
    }
    this.draw(state);
    this.root.hidden = false;
    this.root.focus({ preventScroll: true });
  }

  /** Redraws an open sheet from the newest state (after a power, a cloak, a fight). */
  refresh(state: SagaState): void {
    if (this.isOpen) this.draw(state);
  }

  private draw(state: SagaState): void {
    this.state = state;
    const hero = state.hero;
    const sheet = characterView(state);
    const titles = titlesView(state);
    const progress = experienceProgress(hero.experience);
    const row = (label: string, value: string | number) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    const farthest =
      RINGS.find((r) => state.stats.farthestCircle >= r.firstCircle && state.stats.farthestCircle <= r.lastCircle)
        ?.title ?? '';
    const titleWord = titles.word ? ` · ${titles.word}` : '';
    this.root.innerHTML = `
      <header>
        <span class="rw-kicker">${EMBLEMS[hero.classId]} ${CLASS_LABELS[hero.classId]} · ${levelWord(hero.level)}${titleWord}</span>
        <h2>${escape(hero.name)}</h2>
      </header>
      <div class="rw-character__cols">
        <div class="rw-character__col">
          <dl class="rw-sheet">
            ${row('Strength', Math.round(hero.strength))}
            ${row('Might in a fight', Math.round(hero.might))}
            ${row('Quickness', Math.round(hero.speed))}
            ${row('Brains', Math.round(hero.brains))}
            ${row('Magic level', Math.round(hero.magicLevel))}
            ${row('Energy', `${Math.round(hero.energy)} of ${Math.round(hero.maxEnergy + hero.shield)}`)}
            ${row('Mana', Math.floor(hero.mana))}
            ${row('Gold', Math.floor(hero.gold))}
            ${row('Sword', Math.round(hero.sword))}
            ${row('Shield', Math.round(hero.shield))}
            ${row('Experience', `${percent(progress.progress)} to ${progress.next}`)}
            ${row('Day', state.clock.day)}
          </dl>
          ${this.shadowMarkup(sheet.shadow)}
          <p class="rw-sheet__line"><b>Venom:</b> ${sheet.venom.value > 0 ? `${sheet.venom.word}, weakening your blows by ${percent(sheet.venom.weakens)}` : 'none'}${sheet.blind ? ' · <b>You cannot see</b>' : ''}</p>
          <p class="rw-sheet__line"><b>Farthest ring:</b> ${farthest}</p>
        </div>
        <div class="rw-character__col">
          <h3>Carrying</h3>
          ${this.bagMarkup(sheet.bag, sheet.wisp)}
          <h3>Ways of travel</h3>
          <div class="rw-ways">
            ${
              sheet.cloak.known
                ? `<button class="rw-button" data-cloak aria-pressed="${sheet.cloaked}">${sheet.cloaked ? 'Drop the cloak' : 'Raise the cloak'}</button><small>Unseen by creatures and rivals; it drains mana as you walk.</small>`
                : `<p class="rw-ways__need">Cloak: ${escape(sheet.cloak.need ?? '')}</p>`
            }
            ${
              sheet.teleport.known
                ? `<button class="rw-button" data-teleport>Teleport…</button><small>Up to ${Math.round(sheet.teleport.reach)} paces, paid in mana.</small>`
                : `<p class="rw-ways__need">Teleport: ${escape(sheet.teleport.need ?? '')}</p>`
            }
          </div>
          ${this.titlesMarkup(titles)}
        </div>
      </div>
      <p class="rw-sheet__close"><kbd>C</kbd> or <kbd>Esc</kbd> closes</p>`;
    this.wire(state);
  }

  private shadowMarkup(shadow: ReturnType<typeof characterView>['shadow']): string {
    return `
      <div class="rw-shadow">
        <div class="rw-shadow__head"><b>Shadow</b><span>${shadow.word}</span></div>
        <div class="rw-shadow__bar" role="img" aria-label="Shadow ${shadow.word}"><span style="width:${Math.round(shadow.share * 100)}%"></span></div>
        <small>A hermit would turn you away ${percent(shadow.hermitTurnsAway)} of the time; the Grail, ${percent(shadow.grailTurnsAway)}.</small>
      </div>`;
  }

  private bagMarkup(bag: ReturnType<typeof characterView>['bag'], wisp: boolean): string {
    const items = bag.map(
      (item) =>
        `<li><b>${escape(item.label)}${item.count > 1 ? ` ×${item.count}` : ''}</b>${item.detail ? `<small>${escape(item.detail)}</small>` : ''}</li>`,
    );
    if (wisp) items.push('<li><b>A Wisp</b><small>Glowing at your shoulder; it lights the way and takes a blow for you.</small></li>');
    return items.length
      ? `<ul class="rw-bag">${items.join('')}</ul>`
      : '<p class="rw-sheet__line">Nothing but the clothes you stand in.</p>';
  }

  private titlesMarkup(titles: ReturnType<typeof titlesView>): string {
    const throne = titles.throne;
    const throneLine = throne.youRule
      ? `You hold the throne, since day ${throne.since}.`
      : throne.rulerName
        ? `${escape(throne.rulerName)} holds the throne as ${throne.word.toLowerCase()}, since day ${throne.since}.`
        : 'The throne stands empty.';
    const facts = [
      throneLine,
      throne.youRule || titles.taxPot > 0 ? `The tax pot holds ${Math.floor(titles.taxPot)} gold.` : null,
      titles.grail.lastReading ? `The Farglass, day ${titles.grail.lastReading.day}: ${escape(titles.grail.lastReading.text)}` : null,
      titles.voids.length ? `${titles.voids.length} void${titles.voids.length > 1 ? 's' : ''} of yours lie in wait.` : null,
      titles.lightbearer && titles.title !== 'lightbearer' ? `${escape(titles.lightbearer)} is the Lightbearer.` : null,
      titles.lives > 0 ? `${titles.lives} more li${titles.lives > 1 ? 'ves' : 'fe'} before the end.` : null,
    ].filter(Boolean);
    const tiers = (['ruler', 'circle', 'lightbearer'] as const)
      .map((tier) => {
        const powers = titles.powers.filter((p) => p.tier === tier && (p.available || titles.title !== 'none'));
        if (!powers.length) return '';
        return `<h4>${TIER_HEADINGS[tier]}</h4><ul class="rw-powers">${powers
          .map(
            (power) => `<li>
              <button class="rw-power" data-power="${power.id}" ${power.available ? '' : 'disabled'} aria-describedby="rw-power-${power.id}">
                <b>${escape(power.label)}</b>${power.mana > 0 ? `<span class="rw-power__cost">${GLYPHS.mana}${power.mana}</span>` : ''}
              </button>
              <small id="rw-power-${power.id}">${escape(power.available ? power.note : (power.reason ?? power.note))}</small>
            </li>`,
          )
          .join('')}</ul>`;
      })
      .join('');
    const aiming = this.aiming ? this.aimMarkup(this.aiming) : '';
    return `<h3>${GLYPHS.crown} Titles and the throne</h3>
      <ul class="rw-facts">${facts.map((f) => `<li>${f}</li>`).join('')}</ul>
      ${tiers || (titles.title === 'none' ? '<p class="rw-sheet__line">Rule from the Throne Hill, or join the Circle, and powers come with the title.</p>' : '')}
      ${aiming}`;
  }

  /** The chooser for a power's target: who, and how much gold or which creature where it asks. */
  private aimMarkup(power: PowerName): string {
    const rivals = rivalPanel(this.state!);
    const self = SELF_OR_OTHER.has(power) ? '<option value="hero">Yourself</option>' : '';
    const people = rivals.map((r) => `<option value="${r.id}">${escape(r.name)}</option>`).join('');
    const amount =
      power === 'gift'
        ? `<label>Gold <input type="number" name="amount" min="1" max="${Math.floor(this.state!.hero.gold)}" value="${Math.min(100, Math.floor(this.state!.hero.gold))}"></label>`
        : '';
    const creatures =
      power === 'send-creature'
        ? `<label>Creature <select name="monster">${MONSTER_STATS.map((m, index) => ({ index, strength: m.strength }))
            .sort((a, b) => a.strength - b.strength)
            .map(({ index }) => `<option value="${index}">${escape(creatureName(index))}</option>`)
            .join('')}</select></label>`
        : '';
    const label = this.state && titlesView(this.state).powers.find((p) => p.id === power)?.label;
    return `<form class="rw-aim" data-aim>
      <span class="rw-kicker">${escape(label ?? power)}</span>
      ${self || people ? `<label>On <select name="target">${self}${people}</select></label>` : '<p>You know no rival yet to aim it at.</p>'}
      ${amount}${creatures}
      <div class="rw-aim__actions">
        <button class="rw-button rw-button--go" type="submit" ${self || people ? '' : 'disabled'}>Use it</button>
        <button class="rw-button" type="button" data-aim-cancel>Not now</button>
      </div>
    </form>`;
  }

  private wire(state: SagaState): void {
    this.root.querySelector('[data-cloak]')?.addEventListener('click', () => {
      this.handlers.act({ kind: 'cloak', on: !state.hero.cloaked });
    });
    this.root.querySelector('[data-teleport]')?.addEventListener('click', () => {
      this.root.hidden = true;
      this.handlers.teleport(characterView(state).teleport.reach);
    });
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-power]')) {
      button.addEventListener('click', () => {
        const power = button.dataset.power as PowerName;
        if (AIMED.has(power) || SELF_OR_OTHER.has(power)) {
          this.aiming = power;
          this.draw(state);
          this.root.querySelector<HTMLSelectElement>('[data-aim] select')?.focus();
        } else this.handlers.act({ kind: 'power', power });
      });
    }
    const form = this.root.querySelector<HTMLFormElement>('[data-aim]');
    form?.addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const power = this.aiming!;
      this.aiming = null;
      const target = String(data.get('target') ?? '');
      this.handlers.act({
        kind: 'power',
        power,
        ...(target ? { target } : {}),
        ...(data.has('amount') ? { amount: Number(data.get('amount')) } : {}),
        ...(data.has('monster') ? { monster: Number(data.get('monster')) } : {}),
      });
    });
    this.root.querySelector('[data-aim-cancel]')?.addEventListener('click', () => {
      this.aiming = null;
      this.draw(state);
    });
  }
}
