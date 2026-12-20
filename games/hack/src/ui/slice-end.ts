import './tombstone.css';
import './slice-end.css';

/**
 * Where the vertical slice stops: the hero has reached the stairs below floor 3. This is not a
 * win and does not pretend to be one; the card says plainly that the cellar keeps going and the
 * rest of the way down is still being dug.
 */
export interface SliceEndState {
  appearance: 'night' | 'day';
  /** The floor whose stairs end the slice. */
  floor: number;
  name: string;
  pet: string;
  turns: number;
  score: number;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );

/** A flight of steps in profile, sinking to the right into black, the lantern on the top step. */
function stairsSvg(night: boolean): string {
  const tread = night ? '#6a5642' : '#b3a68e';
  const riser = night ? '#3a2e24' : '#8a7e68';
  const wall = night ? '#241c16' : '#cfc4b0';
  const glow = night ? '#ffb060' : '#fff2d8';
  const steps = Array.from({ length: 7 }, (_, i) => {
    const x = 70 + i * 30;
    const y = 70 + i * 18;
    const fade = 1 - i * 0.13;
    return `<g opacity="${fade.toFixed(2)}"><rect x="${x}" y="${y}" width="${250 - x}" height="5" fill="${tread}"/><rect x="${x}" y="${y + 5}" width="${250 - x}" height="13" fill="${riser}"/></g>`;
  }).join('');
  return `<svg viewBox="0 0 320 200" width="320" height="200" aria-hidden="true">
    <defs>
      <radialGradient id="dw-end-glow" cx=".3" cy=".32" r=".55"><stop offset="0" stop-color="${glow}" stop-opacity=".6"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
      <linearGradient id="dw-end-dark" x1="0" y1="0" x2="1" y2="1"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${night ? 0.95 : 0.55}"/></linearGradient>
    </defs>
    <rect x="0" y="0" width="320" height="200" fill="${wall}"/>
    <rect x="0" y="66" width="72" height="134" fill="${tread}"/>
    <rect x="0" y="71" width="72" height="129" fill="${riser}"/>
    ${steps}
    <rect x="250" y="0" width="70" height="200" fill="${wall}"/>
    <rect x="0" y="0" width="320" height="200" fill="url(#dw-end-dark)"/>
    <rect x="0" y="0" width="320" height="200" fill="url(#dw-end-glow)"/>
    <g transform="translate(36 30)">
      <path d="M2 2c0-9 16-9 16 0" fill="none" stroke="#2a1e14" stroke-width="2"/>
      <rect x="-2" y="3" width="24" height="5" rx="2" fill="#5a4630"/>
      <rect x="2" y="8" width="16" height="22" rx="4" fill="${night ? '#ffcf86' : '#f6e2b8'}" stroke="#3a2a1a" stroke-width="2"/>
      <path d="M10 13c3 4 3 8 0 12-3-4-3-8 0-12Z" fill="#ff8a2a"/>
      <rect x="-1" y="30" width="22" height="6" rx="2" fill="#5a4630"/>
    </g>
  </svg>`;
}

export function renderSliceEnd(host: HTMLElement, state: SliceEndState): HTMLElement {
  const root = document.createElement('div');
  root.className = `dw-results dw-slice-end dw-${state.appearance}`;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'The end of the way down, for now');
  root.innerHTML = `
    <div class="dw-results-inner">
      <article class="dw-end-card">
        ${stairsSvg(state.appearance === 'night')}
        <h1>The stairs keep going</h1>
        <p>${escape(state.name)} and ${escape(state.pet)} stand at the top of the next flight. Below floor ${state.floor} the cellar is still being dug; this is as far as the way goes today.</p>
        <div class="dw-stats">
          <div><b>${state.floor}</b><span>Floors</span></div>
          <div><b>${state.turns.toLocaleString('en')}</b><span>Turns</span></div>
          <div><b>${state.score.toLocaleString('en')}</b><span>Points</span></div>
        </div>
      </article>
      <div class="dw-results-actions">
        <button class="dw-primary" type="button" data-go="again"><kbd>R</kbd>Play again</button>
        <button type="button" data-go="menu">Game menu</button>
        <button type="button" data-go="hall"><kbd>H</kbd>Back to the Hall</button>
      </div>
    </div>`;
  host.append(root);
  return root;
}
