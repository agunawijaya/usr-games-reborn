import { MONSTER_NAMES, singular } from '../data/names';
import { MONSTER_NOTES } from '../data/writing';
import { lookFromId, ROLES } from '../render/hero/look';
import { portraitSvg } from './portrait';
import { createTurntable, type Turntable } from '../render/turntable';
import {
  BADGES,
  bestiaryEntryOf,
  discoveryProgress,
  discoveryRows,
  ghostsMet,
  journalTotals,
  tombstonesNewestFirst,
  type Journal,
  type TombstoneCard,
} from '../meta';
import { causeOfDeath } from './death-line';
import './journal.css';

/**
 * The Journal: what this player has learnt across every run. The Bestiary turns each creature met
 * on a plinth with a field note; Discoveries lists the true names learnt; Tombstones keeps one card
 * per run; Ghosts remembers the heroes met again below. Nothing here counts down or nags.
 */
type Tab = 'bestiary' | 'discoveries' | 'tombstones' | 'ghosts';

const TABS: readonly { id: Tab; name: string }[] = [
  { id: 'bestiary', name: 'Bestiary' },
  { id: 'discoveries', name: 'Discoveries' },
  { id: 'tombstones', name: 'Tombstones' },
  { id: 'ghosts', name: 'Ghosts' },
];
const CLASS_NAMES: Readonly<Record<string, string>> = {
  potion: 'Potions',
  scroll: 'Scrolls',
  wand: 'Wands',
  ring: 'Rings',
};
const MODE_NAMES = { expedition: 'Expedition', daily: 'Daily', classic: 'Classic' } as const;
const ROLE_NAME = Object.fromEntries(ROLES.map((r) => [r.id, r.name]));

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );
const nameOf = (kind: string) => MONSTER_NAMES[kind]?.name ?? kind;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** A kept discovery from an older build may name a type that no longer exists. */
const typeName = (type: string) => {
  try {
    return singular(type);
  } catch {
    return type.slice(type.indexOf(':') + 1);
  }
};

export interface JournalScreen {
  setAppearance(appearance: 'night' | 'day'): void;
  remove(): void;
}

export function openJournal(
  host: HTMLElement,
  journal: Journal,
  initialAppearance: 'night' | 'day',
  reducedMotion: boolean,
  onClose: () => void,
): JournalScreen {
  let appearance = initialAppearance;
  const root = document.createElement('div');
  root.className = `dw-journal dw-${appearance}`;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Journal');
  host.append(root);
  let tab: Tab = 'bestiary';
  const kinds = Object.keys(MONSTER_NOTES);
  let selected = kinds.find((k) => (bestiaryEntryOf(journal, k)?.met ?? 0) > 0) ?? null;
  let turntable: Turntable | null = null;

  function totalsLine(): string {
    const t = journalTotals(journal);
    return `${t.kindsMet} of ${kinds.length} creatures met · ${t.typesIdentified} true names learnt · ${t.runs} ${t.runs === 1 ? 'run' : 'runs'}`;
  }

  function bestiaryHtml(): string {
    const items = kinds
      .map((kind) => {
        const entry = bestiaryEntryOf(journal, kind);
        if (!entry || entry.met === 0)
          return `<li><button type="button" class="dw-unmet" disabled tabindex="-1" aria-label="Not yet met"><span>· · ·</span></button></li>`;
        return `<li><button type="button" data-kind="${escape(kind)}" aria-current="${kind === selected}" tabindex="${kind === selected ? 0 : -1}"><span>${escape(capital(nameOf(kind)))}</span><small>${entry.met}</small></button></li>`;
      })
      .join('');
    const entry = selected ? bestiaryEntryOf(journal, selected) : null;
    const detail =
      selected && entry
        ? `<div class="dw-stand" tabindex="0" aria-label="Turntable: left and right arrows turn it"></div>
         <h2>${escape(capital(nameOf(selected)))}</h2>
         <p class="dw-note">${escape(MONSTER_NOTES[selected] ?? '')}</p>
         <dl class="dw-tally"><div><dt>Met</dt><dd>${entry.met}</dd></div><div><dt>Beaten</dt><dd>${entry.beaten}</dd></div><div><dt>Fell to</dt><dd>${entry.fellTo}</dd></div></dl>`
        : `<p class="dw-empty">Nothing met yet. The first creature you see by lantern light will be written here.</p>`;
    return `<div class="dw-spread"><ol class="dw-index" aria-label="Creatures">${items}</ol><div class="dw-detail">${detail}</div></div>`;
  }

  function discoveriesHtml(): string {
    const progress = discoveryProgress(journal);
    const rows = discoveryRows(journal);
    const sections = Object.entries(CLASS_NAMES)
      .map(([cls, title]) => {
        const p = progress[cls] ?? { identified: 0, total: 0 };
        const list = rows
          .filter((r) => r.objectClass === cls)
          .map((r) => {
            const name = r.identified
              ? escape(capital(typeName(r.type)))
              : '<span class="dw-unknown">not yet known</span>';
            const label = r.label ? `<small>you called it “${escape(r.label)}”</small>` : '';
            return `<li class="dw-${cls}">${name}${label}</li>`;
          })
          .join('');
        return `<section class="dw-discovery"><h2>${title} <small>${p.identified} of ${p.total} known</small></h2><ul>${list || '<li class="dw-empty">None found yet.</li>'}</ul></section>`;
      })
      .join('');
    return `<div class="dw-discoveries">${sections}</div>`;
  }

  function stoneHtml(card: TombstoneCard): string {
    const line =
      card.outcome === 'escaped'
        ? card.withAmulet
          ? 'Came back up with the Amulet.'
          : `Came back up from floor ${card.floors}.`
        : `Fell on floor ${card.cause?.depth ?? card.depth} to ${escape(causeOfDeath(card.cause?.by ?? 'other'))}.`;
    const badges = card.badges.map((id) => BADGES.find((b) => b.id === id)?.name ?? id);
    const look = lookFromId(card.lookId);
    return `<li class="dw-stone-card ${card.outcome === 'escaped' ? 'dw-alive' : ''}">
      ${look ? portraitSvg(look, card.outcome === 'escaped' ? 'calm' : 'resting') : ''}
      <h3>${escape(card.heroName)}</h3>
      <p class="dw-role">${escape(ROLE_NAME[card.role] ?? card.role)} · with ${escape(card.petName)}</p>
      <p>${line}</p>
      <p class="dw-meta">${MODE_NAMES[card.mode]}${card.relaxed ? ' · Relaxed' : ''} · ${card.turns.toLocaleString('en')} turns · ${card.score.toLocaleString('en')} points${card.dateKey ? ` · ${card.dateKey}` : ''}</p>
      ${badges.length ? `<p class="dw-badges">${badges.map((b) => `<span>${escape(b)}</span>`).join('')}</p>` : ''}
    </li>`;
  }

  function tombstonesHtml(): string {
    const cards = tombstonesNewestFirst(journal);
    if (cards.length === 0)
      return `<p class="dw-empty">No runs yet. Every hero who goes down gets a card here, whether they come back or not.</p>`;
    return `<ol class="dw-stones">${cards.map(stoneHtml).join('')}</ol>`;
  }

  function ghostsHtml(): string {
    const ghosts = ghostsMet(journal);
    if (ghosts.length === 0)
      return `<p class="dw-empty">No ghosts met. A hero who falls may wait on that floor for the next one down.</p>`;
    return `<ul class="dw-ghosts">${ghosts
      .map(
        (g) =>
          `<li><h3>${escape(g.heroName)}</h3><p>${escape(ROLE_NAME[g.role] ?? g.role)} · floor ${g.depth} · ${MODE_NAMES[g.mode]}</p><p class="dw-meta">${g.beaten ? 'Laid to rest.' : 'Still waiting down there.'}</p></li>`,
      )
      .join('')}</ul>`;
  }

  function panelHtml(): string {
    if (tab === 'bestiary') return bestiaryHtml();
    if (tab === 'discoveries') return discoveriesHtml();
    if (tab === 'tombstones') return tombstonesHtml();
    return ghostsHtml();
  }

  function render(focus?: string): void {
    root.innerHTML = `
      <button class="dw-back" type="button" data-go="close">← Game menu</button>
      <div class="dw-book">
        <header>
          <h1>Journal</h1>
          <p class="dw-totals">${totalsLine()}</p>
          <nav class="dw-tabs" role="tablist" aria-label="Journal sections">
            ${TABS.map((t) => `<button type="button" role="tab" id="dw-tab-${t.id}" aria-selected="${t.id === tab}" tabindex="${t.id === tab ? 0 : -1}" data-tab="${t.id}">${t.name}</button>`).join('')}
          </nav>
        </header>
        <section class="dw-page" role="tabpanel" aria-labelledby="dw-tab-${tab}">${panelHtml()}</section>
      </div>`;
    const stand = root.querySelector<HTMLElement>('.dw-stand');
    if (stand && selected) {
      turntable ??= createTurntable(reducedMotion, appearance);
      stand.append(turntable.canvas);
      turntable.show(selected);
    }
    if (focus) root.querySelector<HTMLElement>(focus)?.focus();
  }

  root.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button');
    if (!target) return;
    if (target.dataset.go === 'close') onClose();
    else if (target.dataset.tab) {
      tab = target.dataset.tab as Tab;
      render(`[data-tab="${tab}"]`);
    } else if (target.dataset.kind) {
      selected = target.dataset.kind;
      render(`[data-kind="${CSS.escape(selected)}"]`);
    }
  });

  // Dragging the turntable turns the creature by hand.
  let dragX: number | null = null;
  root.addEventListener('pointerdown', (event) => {
    if ((event.target as HTMLElement).closest('.dw-stand')) dragX = event.clientX;
  });
  window.addEventListener('pointerup', () => (dragX = null));
  root.addEventListener('pointermove', (event) => {
    if (dragX === null) return;
    turntable?.spin((event.clientX - dragX) * 0.01);
    dragX = event.clientX;
  });

  root.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (
      target.matches('[role="tab"]') &&
      (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
    ) {
      event.preventDefault();
      const index = TABS.findIndex((t) => t.id === tab);
      tab = TABS[(index + (event.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]!.id;
      render(`[data-tab="${tab}"]`);
    } else if (target.dataset.kind && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const met = kinds.filter((k) => (bestiaryEntryOf(journal, k)?.met ?? 0) > 0);
      const index = met.indexOf(target.dataset.kind);
      selected =
        met[(index + (event.key === 'ArrowDown' ? 1 : met.length - 1)) % met.length] ?? selected;
      render(`[data-kind="${CSS.escape(selected ?? '')}"]`);
    } else if (
      target.matches('.dw-stand') &&
      (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
    ) {
      event.preventDefault();
      turntable?.spin(event.key === 'ArrowRight' ? 0.3 : -0.3);
    }
  });

  render('[role="tab"][aria-selected="true"]');

  return {
    setAppearance(next) {
      appearance = next;
      root.className = `dw-journal dw-${next}`;
      turntable?.setAppearance(next);
    },
    remove() {
      turntable?.dispose();
      root.remove();
    },
  };
}
