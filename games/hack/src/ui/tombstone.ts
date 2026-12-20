import type { HeroLook } from '../render/hero/look';
import { portraitSvg } from './portrait';
import './tombstone.css';

/**
 * The results card, carved as a headstone: who rests here, how they fell in one calm line, a
 * gentle epitaph, the run's numbers and the badges earned. The navigation standard's buttons sit
 * under it in their fixed order, with the Daily's share line when there is one.
 */
export interface TombstoneState {
  appearance: 'night' | 'day';
  look: HeroLook;
  name: string;
  role: string;
  level: number;
  pet: string;
  deathLine: string;
  epitaph: string;
  floor: number;
  floors: number;
  turns: number;
  score: number;
  badges: readonly string[];
  share?: string;
  /** The Hall's receipt for the run, already worded; empty when there is nothing to say. */
  receipt?: string;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );

/** The stone itself: an arched slab with grain, a bevelled edge, its foot sunk in dust and cracks. */
function stoneSvg(night: boolean): string {
  const face = night ? ['#4a4a4e', '#2c2c30', '#1c1c20'] : ['#d9d4c8', '#bdb6a8', '#a39b8c'];
  const edge = night ? 'rgba(255,230,190,.18)' : 'rgba(255,255,255,.6)';
  // The stone's foot is sunk in the cellar's own dust and cracked floor, not in grass.
  const dust = night ? '#3a3632' : '#a49c8e';
  const crack = night ? '#141210' : '#5a5246';
  return `<svg viewBox="0 0 520 640" width="520" height="640" aria-hidden="true">
    <defs>
      <linearGradient id="dw-stone-face" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${face[0]}"/><stop offset=".55" stop-color="${face[1]}"/><stop offset="1" stop-color="${face[2]}"/>
      </linearGradient>
      <radialGradient id="dw-stone-glow" cx=".5" cy="1.05" r=".75">
        <stop offset="0" stop-color="${night ? '#ffb060' : '#ffffff'}" stop-opacity="${night ? 0.35 : 0.15}"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
      </radialGradient>
      <filter id="dw-stone-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="7"/>
        <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .55 0"/>
        <feComposite in2="SourceGraphic" operator="in"/>
      </filter>
      <filter id="dw-stone-pits" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="4" seed="3"/>
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.25"/>
        <feComposite in2="SourceGraphic" operator="in"/>
      </filter>
      <clipPath id="dw-stone-shape"><path d="M18 640V200C18 92 126 14 260 14s242 78 242 186v440Z"/></clipPath>
    </defs>
    <g clip-path="url(#dw-stone-shape)">
      <rect width="520" height="640" fill="url(#dw-stone-face)"/>
      <rect width="520" height="640" fill="#000" filter="url(#dw-stone-pits)" opacity=".16"/>
      <rect width="520" height="640" fill="#fff" filter="url(#dw-stone-grain)" style="mix-blend-mode:overlay" opacity=".6"/>
      <rect width="520" height="640" fill="url(#dw-stone-glow)"/>
      <path d="M0 640V598c60-6 120 6 180-2s110-10 170-2 110 4 170-6v52Z" fill="${dust}" opacity=".85"/>
      <path d="M0 640V618c80-4 150 6 230-1s160-6 290 2v21Z" fill="${dust}" opacity=".9"/>
      <path d="M60 640l18-30 22-8 10-24M300 640l-8-22 16-14-4-26M430 640l14-18-6-20" fill="none" stroke="${crack}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <rect y="560" width="520" height="80" fill="#000" filter="url(#dw-stone-grain)" opacity=".45"/>
    </g>
    <path d="M18 640V200C18 92 126 14 260 14s242 78 242 186v440" fill="none" stroke="${edge}" stroke-width="3"/>
    <path d="M34 640V204C34 106 134 32 260 32s226 74 226 172v436" fill="none" stroke="#000" stroke-opacity="${night ? 0.35 : 0.12}" stroke-width="2"/>
  </svg>`;
}

export function renderTombstone(host: HTMLElement, state: TombstoneState): HTMLElement {
  const root = document.createElement('div');
  root.className = `dw-results dw-${state.appearance}`;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', `${state.name}'s run has ended`);
  root.innerHTML = `
    <div class="dw-results-inner">
      <div class="dw-stone">
        ${stoneSvg(state.appearance === 'night')}
        <div class="dw-epitaph">
          ${portraitSvg(state.look, 'resting')}
          <div class="dw-here dw-carved">Here rests</div>
          <h1 class="dw-carved">${escape(state.name)}</h1>
          <div class="dw-who-was">${escape(state.role)} · level ${state.level} · with ${escape(state.pet)}</div>
          <p class="dw-death dw-carved">${escape(state.deathLine)}</p>
          <p class="dw-wit">${escape(state.epitaph)}</p>
          <div class="dw-rule"></div>
          <div class="dw-stats dw-carved">
            <div><b>${state.floor}<small style="font-size:.6em;opacity:.7"> / ${state.floors}</small></b><span>Floor</span></div>
            <div><b>${state.turns.toLocaleString('en')}</b><span>Turns</span></div>
            <div><b>${state.score.toLocaleString('en')}</b><span>Points</span></div>
          </div>
          <div class="dw-badges">${state.badges.map((b) => `<span>${escape(b)}</span>`).join('')}</div>
          ${state.receipt ? `<p class="dw-receipt">${escape(state.receipt)}</p>` : ''}
        </div>
      </div>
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
