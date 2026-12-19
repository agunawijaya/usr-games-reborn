import { rivalPanel, type RivalPanelEntry } from '../../engine/rivals';
import type { SagaState } from '../../engine/types';
import { RINGS, circleOf } from '../../engine/world';
import { EMBLEMS, GLYPHS } from '../../ui/glyphs';
import { CLASS_LABELS } from './views';

/**
 * The rivals (P): everyone the hero has met or heard of. A portrait in their cloak colour with
 * their personal mark, their class and title, where and when they were last seen or heard of,
 * how they seem to feel about the hero (a word, never a number), and what they said last.
 */

const TITLES: Record<string, string> = {
  none: 'Wayfarer',
  ruler: 'Ruler',
  sage: 'Sage of the Circle',
  lightbearer: 'Lightbearer',
  'former-lightbearer': 'Lightbearer of old',
};

/** Warm words in warm colours, cool ones cool; the word itself always says it. */
const FEELING_TONE: Record<string, string> = {
  devoted: 'warm',
  friendly: 'warm',
  warm: 'warm',
  neutral: 'plain',
  wary: 'cool',
  resentful: 'cool',
  hostile: 'cold',
};

const MARK_WORDS: Record<string, string> = {
  feather: 'a feather in the hood',
  banner: 'a small banner on the pack',
  scar: 'a scar across the shield',
  sash: 'a bright sash',
};

function whereAndWhen(entry: RivalPanelEntry, today: number): string {
  if (entry.here) return 'Here, now';
  const { cell, day, how } = entry.lastSeen;
  const ring = RINGS.find((r) => {
    const circle = circleOf(cell.cx * 50, cell.cy * 50);
    return circle >= r.firstCircle && circle <= r.lastCircle;
  });
  const ago = today - day;
  const when = ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`;
  return `${how === 'saw' ? 'Seen' : 'Heard of'} ${when}, in ${ring?.title.replace(/^The /, 'the ') ?? 'the far rings'}`;
}

export class RivalPanel {
  readonly root = document.createElement('section');

  constructor(overlay: HTMLElement) {
    this.root.className = 'rw-rivals rw-panel';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Rivals');
    overlay.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  toggle(state: SagaState): void {
    if (this.isOpen) {
      this.root.hidden = true;
      return;
    }
    const entries = rivalPanel(state);
    const cards = entries
      .map((entry) => {
        const colour = `#${entry.look.cloak.toString(16).padStart(6, '0')}`;
        const trim = `#${entry.look.trim.toString(16).padStart(6, '0')}`;
        return `
        <li class="rw-rival">
          <div class="rw-rival__portrait" style="--cloak:${colour};--trim:${trim}" aria-hidden="true">${EMBLEMS[entry.classId]}</div>
          <div class="rw-rival__who">
            <h3>${entry.name}</h3>
            <p>${CLASS_LABELS[entry.classId]} · ${TITLES[entry.title] ?? 'Wayfarer'}${MARK_WORDS[entry.mark] ? ` · ${MARK_WORDS[entry.mark]}` : ''}</p>
            <p class="rw-rival__seen">${whereAndWhen(entry, state.clock.day)}</p>
            ${entry.lastSaid ? `<p class="rw-rival__said">“${entry.lastSaid}”</p>` : ''}
          </div>
          <span class="rw-rival__feeling rw-rival__feeling--${FEELING_TONE[entry.feeling] ?? 'plain'}">${entry.feeling}</span>
        </li>`;
      })
      .join('');
    this.root.innerHTML = `
      <header><span class="rw-kicker">${GLYPHS.crown} The realm · P</span><h2>Rivals on the road</h2></header>
      ${
        entries.length
          ? `<ul class="rw-rivals__list">${cards}</ul>`
          : `<p class="rw-rivals__empty">You have met no one yet. Other adventurers walk these rings; you will cross their paths.</p>`
      }
      <p class="rw-sheet__close">Press P or Escape to close.</p>`;
    this.root.hidden = false;
  }
}
