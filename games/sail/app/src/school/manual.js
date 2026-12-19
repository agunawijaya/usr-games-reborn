// The Ship's Manual: every number and symbol on the battle screen in plain words, each with the
// lesson that teaches it. Two ways in: the whole Manual as a page (the ? button, or ? in battle),
// and a single line when the pointer rests on, or the keyboard focuses, a value on the live screen.
// The screen is drawn by src/ui/hud.js and src/school/gauge.js; this module only marks what is
// already there (data-manual), so the battle HUD needs no knowledge of the Manual.

import { MANUAL } from './manual-entries.js';
import { lessonById } from './lessons.js';

const byId = new Map(MANUAL.map((e) => [e.id, e]));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SLATE_ROWS = { Load: 'load', Hull: 'hull', Crew: 'crew', Guns: 'guns', Rigg: 'rigging', Move: 'move', Snags: 'snags', Points: 'points' };

// Where each entry lives on the screen. `focus` makes a plain value reachable by Tab, so the
// keyboard can ask about it as the mouse can; buttons are focusable already.
const MARKS = [
  { sel: '#slate .glyph', ids: 'badge' },
  { sel: '#slate .sub', ids: 'class quality', focus: true },
  { sel: '#vane svg', ids: 'rose-numbers wind-arrow wind-strength', focus: true },
  { sel: '#vane .wind', ids: 'point-of-sail', focus: true },
  { sel: '#rosterList li', ids: 'fleet-range fleet-tags' },
  { sel: '#orders [data-helm]', ids: 'helm-buttons' },
  { sel: '#orders [data-usehint]', ids: 'sailing-master' },
  { sel: '#orders .fireinfo', ids: 'fire-line friendly', focus: true },
  { sel: '#orders [data-fire]', ids: 'hull-rig' },
  { sel: '#orders [data-load]', ids: 'load-buttons' },
  { sel: '#orders [data-sails]', ids: 'sails-buttons' },
  { sel: '#orders [data-repair]', ids: 'repair-buttons' },
  { sel: '#orders [data-unload]', ids: 'unload' },
  { sel: '#orders [data-grap], #orders [data-unfoul], #orders [data-board], #orders [data-repel], #orders [data-recall]', ids: 'close-buttons' },
  { sel: '#prompt', ids: 'move command-line' },
  { sel: '#cmd', ids: 'command-line' },
  { sel: '#go', ids: 'make-it-so' },
  { sel: '#queued', ids: 'orders-summary' },
  { sel: '#gauge .g-word', ids: 'gauge-word', focus: true },
  { sel: '#gauge .g-lands', ids: 'gauge-lands' },
  { sel: '#gauge .g-chips', ids: 'gauge-factors', focus: true },
  { sel: '#gauge .g-damage', ids: 'gauge-damage', focus: true },
  { sel: '#gauge .g-friend', ids: 'friendly' },
  { sel: '#btnChart', ids: 'chart' },
  { sel: '#btnQuality', ids: 'quality-button' },
];

function markSlate() {
  for (const tr of document.querySelectorAll('#slate tr')) {
    const id = SLATE_ROWS[tr.cells[0]?.textContent.trim()];
    const value = tr.cells[1];
    if (!id || !value) continue;
    value.dataset.manual = id;
    value.tabIndex = 0;
  }
}

function markAll() {
  markSlate();
  for (const { sel, ids, focus } of MARKS) {
    for (const el of document.querySelectorAll(sel)) {
      el.dataset.manual = ids;
      if (focus && el.tabIndex < 0) el.setAttribute('tabindex', '0');
    }
  }
}

function lessonName(id) {
  const l = lessonById(id);
  return l ? `Lesson ${l.number} · ${l.title}` : '';
}

// --- the single line ---------------------------------------------------------------------

let tip = null;
let tipFor = null;

function tipElement() {
  if (tip) return tip;
  tip = document.createElement('div');
  tip.id = 'manualTip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.append(tip);
  return tip;
}

function showTip(el) {
  const entries = el.dataset.manual.split(' ').map((id) => byId.get(id)).filter(Boolean);
  if (!entries.length) return;
  const t = tipElement();
  t.innerHTML = entries.map((e) => `<p><b>${esc(e.term)}</b> ${esc(e.says)} <span class="tip-lesson">${esc(lessonName(e.lesson))}</span></p>`).join('');
  t.hidden = false;
  tipFor = el;
  el.setAttribute('aria-describedby', 'manualTip');
  place(t, el.getBoundingClientRect());
}

// Beside the value, on whichever side has room, never off the screen.
function place(t, r) {
  const w = t.offsetWidth;
  const h = t.offsetHeight;
  const gap = 10;
  let x = r.right + gap;
  if (x + w > innerWidth - 8) x = r.left - gap - w;
  if (x < 8) x = Math.min(Math.max(8, r.left), innerWidth - w - 8);
  let y = r.top;
  if (x === r.left || (x > r.left - w && x < r.right)) y = r.bottom + gap;
  if (y + h > innerHeight - 8) y = Math.max(8, r.top - gap - h);
  t.style.left = `${Math.round(x)}px`;
  t.style.top = `${Math.round(y)}px`;
}

function hideTip() {
  if (!tip || tip.hidden) return;
  tip.hidden = true;
  if (tipFor?.getAttribute('aria-describedby') === 'manualTip') tipFor.removeAttribute('aria-describedby');
  tipFor = null;
}

const markedFrom = (target) => (target instanceof Element ? target.closest('[data-manual]') : null);

/** Marks the live screen and listens for pointer and focus. Call once at start-up. */
export function startManualHints() {
  const watched = ['slate', 'vane', 'rosterList', 'orders', 'gauge'].map((id) => document.getElementById(id)).filter(Boolean);
  const observer = new MutationObserver(() => {
    markAll();
    if (tipFor && !tipFor.isConnected) hideTip();
  });
  for (const el of watched) observer.observe(el, { childList: true, subtree: true });
  markAll();
  // A short rest before the line appears, as with any tooltip, so a pointer crossing the HUD on
  // its way somewhere else leaves no trail of lines behind it.
  let pending = 0;
  document.addEventListener('pointerover', (e) => {
    const el = markedFrom(e.target);
    clearTimeout(pending);
    if (el && el !== tipFor) pending = setTimeout(() => el.isConnected && showTip(el), 450);
    else if (!el && tipFor && !tipFor.contains(document.activeElement)) hideTip();
  });
  // typing an order means the player is busy: the line steps aside
  document.addEventListener('input', () => { clearTimeout(pending); hideTip(); });
  // Keyboard focus asks for a line; a click's focus does not (the pointer already did), and the
  // command line, which holds focus while orders are typed, only shows it under the pointer.
  document.addEventListener('focusin', (e) => {
    const el = markedFrom(e.target);
    if (el && e.target.id !== 'cmd' && e.target.matches(':focus-visible')) showTip(el);
    else hideTip();
  });
  document.addEventListener('focusout', (e) => { if (markedFrom(e.target) === tipFor) hideTip(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tipFor) hideTip(); }, true);
}

// --- the whole Manual --------------------------------------------------------------------

/**
 * Opens the Manual in the help overlay.
 * @param {{ onGrammar?: () => void, onClose?: () => void }} [options] `onGrammar` adds a way to
 *   the full order grammar; `onClose` runs when it is closed.
 */
export function openManual(options = {}) {
  hideTip();
  const el = document.getElementById('help');
  const groups = [...new Set(MANUAL.map((e) => e.group))];
  const section = (g) => `<section class="manual-group" aria-labelledby="mg-${g.replace(/\W+/g, '-')}">
    <h3 id="mg-${g.replace(/\W+/g, '-')}">${esc(g)}</h3>
    <dl>${MANUAL.filter((e) => e.group === g).map((e) => `<div class="manual-entry" id="manual-${e.id}"><dt>${esc(e.term)}</dt><dd>${esc(e.says)} <span class="tip-lesson">${esc(lessonName(e.lesson))}</span></dd></div>`).join('')}</dl>
  </section>`;
  el.innerHTML = `<div class="panel rivets manual" style="max-width:980px">
    <h1 id="helpTitle" tabindex="-1">The Ship’s Manual</h1>
    <p class="tag">Every number and mark on the battle screen. Rest the pointer on any of them in battle, or reach it with Tab, and its line appears beside it.</p>
    <div class="manual-groups" tabindex="0" aria-label="Manual entries">${groups.map(section).join('')}</div>
    <p class="manual-foot">${options.onGrammar ? '<button class="btn" id="manualGrammar">Every typed order</button> ' : ''}<button class="btn primary" id="helpClose">Close</button></p>
  </div>`;
  const close = () => {
    el.classList.remove('open');
    options.onClose?.();
  };
  el.querySelector('#helpClose').onclick = close;
  el.querySelector('#manualGrammar')?.addEventListener('click', () => options.onGrammar());
  el.onkeydown = (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  };
  el.classList.add('open');
  setTimeout(() => el.querySelector('#helpTitle').focus(), 30);
}

export const manualEntries = MANUAL;
