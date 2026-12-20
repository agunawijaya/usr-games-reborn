import './tombstone.css';
import './slice-end.css';

/**
 * The run that ends alive: the hero climbs out of the cellar into daylight. With the Amulet it is
 * the win; without it, a safe return, said plainly and kindly. The buttons keep the standard order.
 */
export interface EscapeState {
  appearance: 'night' | 'day';
  name: string;
  pet: string;
  petAlive: boolean;
  withAmulet: boolean;
  deepest: number;
  floors: number;
  turns: number;
  score: number;
  badges: readonly string[];
  /** The Hall's receipt for the run, already worded; empty when there is nothing to say. */
  receipt?: string;
  /** The Daily's share preview, when this run was the Daily. */
  share?: string;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );

/** A ladder rising to an open hatch full of daylight, dust turning in the beam. */
function daylightSvg(night: boolean, amulet: boolean): string {
  const wall = night ? '#1c1612' : '#bfb4a0';
  const wood = night ? '#6a4a2c' : '#8a6a44';
  return `<svg viewBox="0 0 320 200" width="320" height="200" aria-hidden="true">
    <defs>
      <linearGradient id="dw-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6dc" stop-opacity=".95"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></linearGradient>
      <radialGradient id="dw-amulet" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a0"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="320" height="200" fill="${wall}"/>
    <rect x="118" y="0" width="84" height="26" fill="#fff8e4"/>
    <path d="M118 26h84l60 174H58Z" fill="url(#dw-beam)"/>
    ${[0, 1, 2, 3, 4].map((i) => `<circle cx="${130 + ((i * 37) % 60)}" cy="${50 + i * 26}" r="1.6" fill="#fff" opacity=".7"/>`).join('')}
    <rect x="138" y="26" width="7" height="174" fill="${wood}"/><rect x="175" y="26" width="7" height="174" fill="${wood}"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="138" y="${44 + i * 27}" width="44" height="5" fill="${wood}"/>`).join('')}
    ${amulet ? '<circle cx="160" cy="150" r="22" fill="url(#dw-amulet)"/><circle cx="160" cy="150" r="7" fill="#d8b860" stroke="#8a6a20" stroke-width="2"/>' : ''}
  </svg>`;
}

export function renderEscapeCard(host: HTMLElement, state: EscapeState): HTMLElement {
  const root = document.createElement('div');
  root.className = `dw-results dw-slice-end dw-${state.appearance}`;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', state.withAmulet ? 'Out alive, with the Amulet' : 'Out alive');
  const title = state.withAmulet ? 'Out alive, with the Amulet' : 'Back in the daylight';
  const friend = state.petAlive ? ` and ${escape(state.pet)}` : '';
  const text = state.withAmulet
    ? `${escape(state.name)}${friend} climb out into the day, the Amulet warm in a pocket. The cellar is just a cellar again.`
    : `${escape(state.name)}${friend} climb out into the day. The Amulet is still down there, somewhere below floor ${state.deepest}.`;
  root.innerHTML = `
    <div class="dw-results-inner">
      <article class="dw-end-card">
        ${daylightSvg(state.appearance === 'night', state.withAmulet)}
        <h1>${title}</h1>
        <p>${text}</p>
        <div class="dw-stats">
          <div><b>${state.deepest}<small style="font-size:.6em;opacity:.7"> / ${state.floors}</small></b><span>Deepest</span></div>
          <div><b>${state.turns.toLocaleString('en')}</b><span>Turns</span></div>
          <div><b>${state.score.toLocaleString('en')}</b><span>Points</span></div>
        </div>
        <div class="dw-badges">${state.badges.map((b) => `<span>${escape(b)}</span>`).join('')}</div>
        ${state.receipt ? `<p class="dw-receipt">${escape(state.receipt)}</p>` : ''}
      </article>
      ${
        state.share
          ? `<div class="dw-share"><div class="dw-share-line">${escape(state.share)}</div><button type="button" data-go="share">Share the Daily</button></div>`
          : ''
      }
      <div class="dw-results-actions">
        <button class="dw-primary" type="button" data-go="again"><kbd>R</kbd>Play again</button>
        <button type="button" data-go="menu">Game menu</button>
        <button type="button" data-go="hall"><kbd>H</kbd>Back to the Hall</button>
      </div>
    </div>`;
  host.append(root);
  return root;
}
