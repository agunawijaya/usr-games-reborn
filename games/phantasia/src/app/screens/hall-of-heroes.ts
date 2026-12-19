import type { HallRecord } from '../../engine/hall';
import type { Title } from '../../engine/types';
import { RINGS } from '../../engine/world';
import { MONSTER_NAMES } from '../../data/monster-names';
import { EMBLEMS, GLYPHS } from '../../ui/glyphs';
import { CLASS_LABELS, levelWord } from '../play/views';

/**
 * The Hall of Heroes: every finished tale as a small results card, and a Bestiary of the
 * creatures met along the way. A record only; it gives no power. Back (Esc) returns to the title.
 */
export interface HallOfHeroesHandlers {
  back(): void;
}

const TITLE_WORDS: Record<Title, string> = {
  none: 'Wayfarer',
  ruler: 'Ruler',
  sage: 'Sage of the Circle',
  lightbearer: 'Lightbearer',
  'former-lightbearer': 'Lightbearer of old',
};

export interface HeroCardView {
  id: string;
  name: string;
  classId: HallRecord['classId'];
  /** CSS colour of the hero's cloak, for the portrait disc. */
  cloak: string;
  line: string;
  ending: string;
  facts: ReadonlyArray<readonly [label: string, value: string | number]>;
}

export interface BestiaryEntryView {
  name: string;
  note: string;
}

export interface BestiaryView {
  entries: BestiaryEntryView[];
  met: number;
  total: number;
}

function ringTitle(ringId: HallRecord['farthestRing']): string {
  return RINGS.find((ring) => ring.id === ringId)?.title ?? RINGS[0]!.title;
}

/** Newest tale first; a stable sort keeps the stored order for tales that ended on the same day. */
export function heroCards(records: readonly HallRecord[]): HeroCardView[] {
  return [...records]
    .sort((a, b) => b.endedDay - a.endedDay)
    .map((record) => {
      const title = TITLE_WORDS[record.titles.highest];
      const once = record.titles.ruled ? ' · once ruled' : '';
      return {
        id: record.id,
        name: record.name,
        classId: record.classId,
        cloak: `#${record.look.cloak.toString(16).padStart(6, '0')}`,
        line: `${CLASS_LABELS[record.classId]} · ${levelWord(record.level)} · ${title}${once}`,
        ending: record.ending,
        facts: [
          ['Days on the road', record.days],
          ['Farthest ring', ringTitle(record.farthestRing)],
          ['Fights won', record.fightsWon],
          ['Battles of wits won', record.witsWon],
          ['Travellers helped', record.helped],
        ],
      };
    });
}

/** Only creatures met are listed, so the Bestiary never spoils the ones still ahead. */
export function bestiaryView(met: readonly number[]): BestiaryView {
  const seen = new Set(met);
  const entries: BestiaryEntryView[] = [];
  let total = 0;
  MONSTER_NAMES.forEach((entry, index) => {
    if ('dropped' in entry) return;
    total += 1;
    if (seen.has(index)) entries.push({ name: entry.name, note: entry.note });
  });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  return { entries, met: entries.length, total };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

type Tab = 'heroes' | 'bestiary';

export class HallOfHeroesScreen {
  private readonly root = document.createElement('section');
  private tab: Tab = 'heroes';
  private readonly onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.handlers.back();
    }
  };

  constructor(
    host: HTMLElement,
    private readonly records: readonly HallRecord[],
    private readonly bestiary: readonly number[],
    private readonly handlers: HallOfHeroesHandlers,
  ) {
    this.root.className = 'rw-hud rw-heroes';
    host.append(this.root);
    this.draw('[data-tab="heroes"]');
    window.addEventListener('keydown', this.onKey, true);
  }

  private heroesHtml(): string {
    const cards = heroCards(this.records);
    if (cards.length === 0) {
      return '<p class="rw-heroes__empty">No tales told yet. Every hero who falls or retires takes a place here.</p>';
    }
    const items = cards.map((card) => {
      const facts = card.facts
        .map(
          ([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(String(value))}</dd></div>`,
        )
        .join('');
      return `
        <li class="rw-heroes__card" style="--cloak:${card.cloak}">
          <div class="rw-heroes__portrait" aria-hidden="true">${EMBLEMS[card.classId]}</div>
          <h3>${escapeHtml(card.name)}</h3>
          <p class="rw-heroes__line">${escapeHtml(card.line)}</p>
          <p class="rw-heroes__ending">${escapeHtml(card.ending)}</p>
          <dl class="rw-sheet">${facts}</dl>
        </li>`;
    });
    return `<ul class="rw-heroes__grid" aria-label="Heroes">${items.join('')}</ul>`;
  }

  private bestiaryHtml(): string {
    const { entries, met, total } = bestiaryView(this.bestiary);
    if (entries.length === 0) {
      return `<p class="rw-heroes__count">0 of ${total} creatures met</p>
        <p class="rw-heroes__empty">No creatures met yet. Each one you come across on the road is written down here.</p>`;
    }
    const items = entries.map(
      (entry) =>
        `<li class="rw-heroes__creature"><h3>${escapeHtml(entry.name)}</h3><p>${escapeHtml(entry.note)}</p></li>`,
    );
    return `<p class="rw-heroes__count">${met} of ${total} creatures met</p>
      <ul class="rw-heroes__bestiary" aria-label="Bestiary">${items.join('')}</ul>`;
  }

  private draw(focus: string): void {
    const chip = (tab: Tab, label: string) =>
      `<button class="rw-chip${this.tab === tab ? ' is-on' : ''}" aria-pressed="${this.tab === tab}" data-tab="${tab}">${label}</button>`;
    this.root.innerHTML = `
      <div class="rw-dialog rw-panel rw-dialog--heroes" role="dialog" aria-label="Hall of Heroes">
        <header class="rw-heroes__head">
          <div><span class="rw-kicker">${GLYPHS.crown} Ringward</span><h2>Hall of Heroes</h2></div>
          <div class="rw-chips">${chip('heroes', 'Heroes')}${chip('bestiary', 'Bestiary')}</div>
          <button class="rw-button" data-back>Back <kbd>Esc</kbd></button>
        </header>
        <div class="rw-heroes__body">${this.tab === 'heroes' ? this.heroesHtml() : this.bestiaryHtml()}</div>
      </div>`;
    for (const chipNode of this.root.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
      chipNode.addEventListener('click', () => {
        this.tab = chipNode.dataset.tab as Tab;
        this.draw(`[data-tab="${this.tab}"]`);
      });
    }
    this.root.querySelector('[data-back]')!.addEventListener('click', () => this.handlers.back());
    this.root.querySelector<HTMLElement>(focus)?.focus();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey, true);
    this.root.remove();
  }
}
