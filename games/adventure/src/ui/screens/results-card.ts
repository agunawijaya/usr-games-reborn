import type { ResultsSummary } from '../../meta/results';
import { packageTitle } from '../../meta/packages';
import { applyMotionPreference, button, el, focusSoon, svgEl } from './dom';

/** How long the card ignores R and H after it appears. */
const KEY_GUARD_MS = 600;

export interface ResultsActions {
  playAgain(): void;
  gameMenu(): void;
  hall(): void;
}

/**
 * The journey's last page: a colophon leaf laid over the book. The score out of 350 with the
 * original's own words for that rank, the fifteen treasures as little die-cut tokens (the ones
 * brought home in colour, the others only their pencilled outline), the journey in numbers, the
 * packages it earned, and the way on in the collection's order: Play again (R), Game menu, Back to
 * the Hall (H). Nothing here scolds: the outlines are places for next time, not losses.
 */
export function showResultsCard(
  host: HTMLElement,
  summary: ResultsSummary,
  actions: ResultsActions,
  options: { reducedMotion: boolean },
): { element: HTMLElement; destroy(): void } {
  const card = el('section', 'screen results-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'results-heading');
  applyMotionPreference(card, options.reducedMotion);

  const leaf = el('div', 'results-leaf');
  const kicker = el('p', 'results-kicker', `Underfold · ${modeName(summary.mode)}`);
  const heading = el('h2', 'results-heading', 'The journey’s end');
  heading.id = 'results-heading';

  const score = el('p', 'results-score');
  score.append(
    el('span', 'results-points', String(summary.score)),
    el('span', 'results-out-of', `of ${summary.maxScore} points`),
  );
  const rank = el('p', 'results-rank', summary.rank.title);
  const next =
    summary.rank.pointsToNext !== null
      ? el('p', 'results-next', `${summary.rank.pointsToNext} more for the next rank`)
      : null;

  const home = new Set(summary.treasuresHome.map((treasure) => treasure.id));
  const hoard = el('div', 'results-hoard');
  hoard.append(
    el(
      'h3',
      'results-subheading',
      `Treasures home · ${summary.treasuresHome.length} of ${summary.treasureTotal}`,
    ),
  );
  const tokens = el('ul', 'results-tokens');
  for (const [id, glyph] of TREASURE_GLYPHS) {
    const brought = home.has(id);
    const item = el('li', `results-token ${brought ? 'home' : 'away'} ${glyph.tone}`);
    item.setAttribute('aria-label', `${glyph.name}${brought ? ', home' : ', still in the cave'}`);
    item.title = glyph.name;
    const svg = svgEl('svg', { viewBox: '0 0 32 32', 'aria-hidden': 'true', focusable: 'false' });
    // The token's cut edge first, shifted a little, then the face: a paper piece, not an icon.
    svg.append(
      svgEl('path', { class: 'token-edge', d: glyph.path, transform: 'translate(0.8 1.1)' }),
      svgEl('path', { class: 'token-face', d: glyph.path }),
    );
    if (glyph.detail) svg.append(svgEl('path', { class: 'token-detail', d: glyph.detail }));
    item.append(svg);
    tokens.append(item);
  }
  hoard.append(tokens);

  const numbers = el('dl', 'results-numbers');
  const stat = (label: string, value: string) => {
    const pair = el('div', 'results-stat');
    pair.append(el('dt', '', label), el('dd', '', value));
    numbers.append(pair);
  };
  stat('Turns', String(summary.turns));
  stat('Lives spent', String(summary.deaths));
  stat('Hints', String(summary.hintsUsed));
  stat('Lamp', summary.lampTurnsLeft > 0 ? `${summary.lampTurnsLeft} turns left` : 'burnt out');

  leaf.append(kicker, heading, score, rank);
  if (next) leaf.append(next);
  leaf.append(hoard, numbers);

  if (summary.packages.length > 0) {
    const earned = el('div', 'results-packages');
    earned.append(el('h3', 'results-subheading', 'Packages installed'));
    const list = el('ul', 'results-package-list');
    for (const id of summary.packages) list.append(el('li', 'results-package', packageTitle(id)));
    earned.append(list);
    leaf.append(earned);
  }

  const buttons = el('div', 'results-buttons');
  const again = button('Play again', 'screen-button primary');
  again.append(el('kbd', '', 'R'));
  const menu = button('Game menu');
  const hall = button('Back to the Hall');
  hall.append(el('kbd', '', 'H'));
  again.addEventListener('click', () => actions.playAgain());
  menu.addEventListener('click', () => actions.gameMenu());
  hall.addEventListener('click', () => actions.hall());
  buttons.append(again, menu, hall);
  leaf.append(buttons);
  card.append(leaf);

  const shownAt = performance.now();
  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Keys typed into the command line just before the end must not choose an action here.
    if (event.repeat || performance.now() - shownAt < KEY_GUARD_MS) return;
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      actions.playAgain();
    } else if (event.key === 'h' || event.key === 'H') {
      event.preventDefault();
      actions.hall();
    }
  };
  window.addEventListener('keydown', onKey);
  host.append(card);
  requestAnimationFrame(() => card.classList.add('shown'));
  focusSoon(again);
  return {
    element: card,
    destroy() {
      window.removeEventListener('keydown', onKey);
      card.remove();
    },
  };
}

function modeName(mode: ResultsSummary['mode']): string {
  return mode === 'classic' ? 'Classic' : 'Storybook';
}

interface Glyph {
  name: string;
  /** The colour family of its paper, so each token reads as its treasure at a glance. */
  tone: 'gold' | 'silver' | 'gem' | 'green' | 'pearl' | 'wood' | 'rug' | 'spice';
  path: string;
  detail?: string;
}

/** The fifteen treasures in the original's order (objects 50 to 64), each as a die-cut shape. */
const TREASURE_GLYPHS: readonly (readonly [number, Glyph])[] = [
  [
    50,
    {
      name: 'Large gold nugget',
      tone: 'gold',
      path: 'M7 21 C5 16 8 10 13 9 C17 6 23 8 25 13 C28 17 26 23 21 24 C16 26 9 25 7 21 Z',
      detail: 'M12 13 Q14 11 16 12 M19 17 Q21 16 22 18',
    },
  ],
  [
    51,
    {
      name: 'Several diamonds',
      tone: 'gem',
      path: 'M4 14 L8 9 L14 9 L17 14 L10.5 23 Z M15 18 L18 13 L24 13 L28 18 L21.5 27 Z',
      detail: 'M4 14 L17 14 M8 9 L10.5 14 L14 9 M15 18 L28 18 M18 13 L21.5 18 L24 13',
    },
  ],
  [
    52,
    {
      name: 'Bars of silver',
      tone: 'silver',
      path: 'M4 22 L8 16 L20 16 L17 22 Z M12 15 L16 9 L28 9 L25 15 Z M18 25 L22 19 L30 19 L27 25 Z',
      detail: 'M8 16 L7 18 M16 9 L15 11',
    },
  ],
  [
    53,
    {
      name: 'Precious jewelry',
      tone: 'gold',
      path: 'M16 5 C24 5 27 12 25 18 C23 24 19 26 16 26 C13 26 9 24 7 18 C5 12 8 5 16 5 Z M16 9 C11 9 10 13 11 17 C12 21 14 22 16 22 C18 22 20 21 21 17 C22 13 21 9 16 9 Z',
      detail: 'M13 26 L16 30 L19 26',
    },
  ],
  [
    54,
    {
      name: 'Rare coins',
      tone: 'gold',
      path: 'M11 6 A7 7 0 1 1 10.9 6 Z M20 14 A7 7 0 1 1 19.9 14 Z',
      detail: 'M11 9 A4 4 0 1 1 10.9 9 M20 17 A4 4 0 1 1 19.9 17',
    },
  ],
  [
    55,
    {
      name: 'Treasure chest',
      tone: 'wood',
      path: 'M5 14 C5 8 9 6 16 6 C23 6 27 8 27 14 L27 26 L5 26 Z',
      detail: 'M5 14 L27 14 M10 7 L10 26 M22 7 L22 26 M14.5 16 L17.5 16 L17.5 20 L14.5 20 Z',
    },
  ],
  [
    56,
    {
      name: 'Golden eggs',
      tone: 'gold',
      path: 'M11 8 C15 8 17 14 17 18 C17 22 14 25 11 25 C8 25 5 22 5 18 C5 14 7 8 11 8 Z M22 12 C25 12 27 17 27 20 C27 24 25 26 22 26 C19 26 17 24 17 20 C17 17 19 12 22 12 Z',
    },
  ],
  [
    57,
    {
      name: 'Jeweled trident',
      tone: 'gold',
      path: 'M15 30 L15 14 L9 14 L9 4 L11 4 L11 12 L15 12 L15 3 L17 3 L17 12 L21 12 L21 4 L23 4 L23 14 L17 14 L17 30 Z',
      detail: 'M14.5 18 L17.5 18 L17.5 20 L14.5 20 Z',
    },
  ],
  [
    58,
    {
      name: 'Ming vase',
      tone: 'pearl',
      path: 'M12 4 L20 4 L19 8 C25 11 26 18 22 24 L21 28 L11 28 L10 24 C6 18 7 11 13 8 Z',
      detail: 'M10 15 Q16 12 22 15 M10 20 Q16 23 22 20',
    },
  ],
  [
    59,
    {
      name: 'Egg-sized emerald',
      tone: 'green',
      path: 'M16 4 L24 9 L26 18 L20 27 L12 27 L6 18 L8 9 Z',
      detail: 'M8 9 L12 14 L20 14 L24 9 M12 14 L12 27 M20 14 L20 27 M6 18 L12 14 M26 18 L20 14',
    },
  ],
  [
    60,
    {
      name: 'Platinum pyramid',
      tone: 'silver',
      path: 'M16 4 L29 27 L3 27 Z',
      detail: 'M16 4 L19 27',
    },
  ],
  [
    61,
    {
      name: 'Glistening pearl',
      tone: 'pearl',
      path: 'M16 6 A10 10 0 1 1 15.9 6 Z',
      detail: 'M12 11 Q14 9 16 10',
    },
  ],
  [
    62,
    {
      name: 'Persian rug',
      tone: 'rug',
      path: 'M5 6 L27 6 L27 26 L5 26 Z',
      detail:
        'M8 9 L24 9 L24 23 L8 23 Z M16 11 L21 16 L16 21 L11 16 Z M3 8 L5 8 M3 12 L5 12 M3 16 L5 16 M3 20 L5 20 M3 24 L5 24 M27 8 L29 8 M27 12 L29 12 M27 16 L29 16 M27 20 L29 20 M27 24 L29 24',
    },
  ],
  [
    63,
    {
      name: 'Rare spices',
      tone: 'spice',
      path: 'M8 12 C8 9 11 8 16 8 C21 8 24 9 24 12 L23 26 C23 27 20 28 16 28 C12 28 9 27 9 26 Z',
      detail: 'M8 12 C10 14 22 14 24 12 M13 8 Q16 3 19 8',
    },
  ],
  [
    64,
    {
      name: 'Golden chain',
      tone: 'gold',
      path: 'M5 10 A5 4 0 1 1 13 10 A5 4 0 1 1 5 10 Z M12 16 A5 4 0 1 1 20 16 A5 4 0 1 1 12 16 Z M19 22 A5 4 0 1 1 27 22 A5 4 0 1 1 19 22 Z',
      detail: 'M7 10 L11 10 M14 16 L18 16 M21 22 L25 22',
    },
  ],
];
