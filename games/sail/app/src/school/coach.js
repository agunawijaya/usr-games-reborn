// The Lieutenant on screen: his portrait and speech card, and his highlights on the real screen.
//
//   tour     the screen dims except for a soft-edged cut-out round the element he is talking
//            about, a brass ring pulses on it, and his card sits beside it. Enter / → go on,
//            ← goes back, "Skip the tour" jumps to the drill.
//   task     nothing dims (the player has the controls); a ring marks the control in question and
//            his card is docked under the top bar with the task, the button way and the typed way.
//   hidden   only a small "Ask the Lieutenant (?)" button; ? brings him back at once.
// He never points at a picture of the screen, only at the screen itself: `spot` is a selector of
// the live element, measured every frame it is shown.

import { portrait } from './lieutenant.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const PAD = 8;

export function createCoach({ onTourEnd, onLeave, onManual = () => {}, reducedMotion = () => false }) {
  const root = document.createElement('div');
  root.id = 'coach';
  root.className = 'coach';
  root.innerHTML = `
    <svg class="coach-dim" aria-hidden="true"><defs><mask id="coach-hole"><rect width="100%" height="100%" fill="#fff"/><g class="holes"></g></mask></defs>
      <rect width="100%" height="100%" fill="rgba(6,10,16,.62)" mask="url(#coach-hole)"/></svg>
    <div class="coach-rings" aria-hidden="true"></div>
    <section class="coach-card panel rivets" role="region" aria-label="Lieutenant Ashby" aria-live="polite">
      <div class="coach-portrait"></div>
      <div class="coach-body">
        <p class="coach-name">Lieutenant Ashby <span class="coach-step"></span></p>
        <p class="coach-say"></p>
        <div class="coach-how"></div>
        <div class="coach-note" hidden></div>
        <div class="coach-actions"></div>
      </div>
    </section>
    <button class="btn coach-ask" hidden>⚓︎ Ask the Lieutenant <span class="kbd">?</span></button>`;
  document.body.appendChild(root);
  const card = root.querySelector('.coach-card');
  const ask = root.querySelector('.coach-ask');
  root.dataset.mode = 'off';
  card.hidden = true;
  const state = { mode: 'off', steps: [], at: 0, task: null, spot: null, note: null, raf: 0, lastFace: 'calm' };

  // Repainting the portrait is not free (its soft shading is blurred), so it is redrawn only
  // when his expression changes.
  function setFace(face) {
    const holder = root.querySelector('.coach-portrait');
    if (state.lastFace === face && holder.firstChild) return;
    state.lastFace = face;
    holder.innerHTML = portrait(face);
  }

  // --- where things are on screen ---------------------------------------------------------------
  const rectsOf = (selector) => (selector ? [...document.querySelectorAll(selector)] : [])
    .filter((el) => el.offsetParent !== null || el.getClientRects().length)
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0);

  function paintSpots() {
    const rects = rectsOf(state.spot);
    const holes = root.querySelector('.holes');
    holes.innerHTML = rects.map((r) => `<rect x="${r.left - PAD}" y="${r.top - PAD}" width="${r.width + PAD * 2}" height="${r.height + PAD * 2}" rx="10" fill="#000"/>`).join('');
    root.querySelector('.coach-rings').innerHTML = rects.map((r) => `<span class="coach-ring" style="left:${r.left - PAD}px;top:${r.top - PAD}px;width:${r.width + PAD * 2}px;height:${r.height + PAD * 2}px"></span>`).join('');
    if (state.mode === 'tour') placeCard(rects);
  }

  // The card goes beside the spotlit element, on whichever side has room; centred when there is none.
  function placeCard(rects) {
    const W = innerWidth;
    const H = innerHeight;
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    let x = (W - cw) / 2;
    let y = (H - ch) / 2;
    if (rects.length) {
      const r = rects.reduce((a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }));
      const gap = 22;
      const fits = {
        right: r.right + gap + cw < W - 8,
        left: r.left - gap - cw > 8,
        below: r.bottom + gap + ch < H - 8,
        above: r.top - gap - ch > 8,
      };
      const cy = Math.min(Math.max(8, (r.top + r.bottom) / 2 - ch / 2), H - ch - 8);
      const cx = Math.min(Math.max(8, (r.left + r.right) / 2 - cw / 2), W - cw - 8);
      if (fits.right) [x, y] = [r.right + gap, cy];
      else if (fits.left) [x, y] = [r.left - gap - cw, cy];
      else if (fits.above) [x, y] = [cx, r.top - gap - ch];
      else if (fits.below) [x, y] = [cx, r.bottom + gap];
    }
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(y)}px`;
  }

  function loop() {
    cancelAnimationFrame(state.raf);
    const tick = () => {
      if (state.mode === 'off' || state.mode === 'hidden') return;
      paintSpots();
      state.raf = requestAnimationFrame(tick);
    };
    tick();
  }

  // --- the three modes ----------------------------------------------------------------------------
  // The wind rose is small; while it is the subject it pops out so its numbers can be read.
  function zoomSubject() {
    const on = (state.mode === 'tour' || state.mode === 'task') && state.spot === '#vane';
    document.body.classList.toggle('coach-zoom-vane', on);
  }

  function render() {
    root.dataset.mode = state.mode;
    root.classList.toggle('reduce', reducedMotion());
    ask.hidden = state.mode !== 'hidden';
    card.hidden = state.mode === 'hidden' || state.mode === 'off';
    if (state.mode === 'tour') renderTour();
    else if (state.mode === 'task') renderTask();
    zoomSubject();
    loop();
  }

  function renderTour() {
    const step = state.steps[state.at];
    state.spot = step.spot;
    setFace(step.face);
    card.querySelector('.coach-step').textContent = `· ${state.at + 1} of ${state.steps.length}`;
    card.querySelector('.coach-say').textContent = step.say;
    card.querySelector('.coach-how').innerHTML = '';
    card.querySelector('.coach-note').hidden = true;
    const last = state.at === state.steps.length - 1;
    card.querySelector('.coach-actions').innerHTML = `
      <button class="btn" data-c="back" ${state.at ? '' : 'disabled'}>← Back</button>
      <button class="btn primary" data-c="next">${last ? 'To the drill' : 'Next'} <span class="kbd">Enter</span></button>
      ${last ? '' : '<button class="btn" data-c="skip">Skip the tour</button>'}`;
    setTimeout(() => card.querySelector('[data-c=next]')?.focus({ preventScroll: true }), 30);
  }

  function renderTask() {
    const t = state.task;
    state.spot = t ? t.spot : null;
    const note = state.note;
    setFace(note ? note.face : t ? t.face ?? 'calm' : 'calm');
    card.querySelector('.coach-step').textContent = t ? `· task ${t.index + 1} of ${t.count}` : '';
    card.querySelector('.coach-say').textContent = t ? t.say : '';
    const how = t?.how ?? {};
    card.querySelector('.coach-how').innerHTML = [
      how.button ? `<span class="how-way"><b>Button</b> ${esc(how.button)}</span>` : '',
      how.typed ? `<span class="how-way"><b>Typed</b> ${esc(how.typed).replace(/`([^`]+)`/g, '<code>$1</code>')}</span>` : '',
    ].join('');
    const n = card.querySelector('.coach-note');
    n.hidden = !note;
    if (note) {
      n.className = `coach-note ${note.face}`;
      n.textContent = note.text;
    }
    card.querySelector('.coach-actions').innerHTML = `
      <button class="btn" data-c="hide">Hide <span class="kbd">Esc</span></button>
      <button class="btn" data-c="replay">Hear the explanation again</button>
      <button class="btn" data-c="manual">Ship’s Manual</button>
      <button class="btn" data-c="leave">Leave the lesson</button>`;
  }

  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    const what = b.dataset.c;
    if (what === 'next') next();
    else if (what === 'back') back();
    else if (what === 'skip') finishTour(true);
    else if (what === 'hide') hide();
    else if (what === 'replay') tour(state.steps, { replay: true });
    else if (what === 'manual') onManual();
    else if (what === 'leave') onLeave();
  });
  ask.addEventListener('click', () => show());

  function next() {
    if (state.at < state.steps.length - 1) {
      state.at++;
      render();
    } else finishTour(false);
  }
  function back() {
    if (state.at > 0) {
      state.at--;
      render();
    }
  }
  function finishTour(skipped) {
    const replay = state.replay;
    state.mode = 'task';
    render();
    if (!replay) onTourEnd(skipped);
  }

  // --- what the controller calls ------------------------------------------------------------------
  function tour(steps, { replay = false } = {}) {
    state.steps = steps;
    state.at = 0;
    state.replay = replay;
    state.mode = steps.length ? 'tour' : 'task';
    render();
  }
  function task(t) {
    state.task = t;
    state.note = null;
    if (state.mode !== 'hidden' && state.mode !== 'tour') state.mode = 'task';
    if (state.mode === 'task') render();
  }
  /** A passing remark: worried (about to go wrong) or proud (well done). Null clears it. */
  function say(note) {
    state.note = note;
    if (note && state.mode === 'hidden' && note.face === 'worried') state.mode = 'task';
    if (state.mode === 'task') render();
  }
  function hide() {
    state.mode = 'hidden';
    render();
    setTimeout(() => document.getElementById('cmd')?.focus(), 0);
  }
  function show() {
    if (state.mode === 'hidden') {
      state.mode = 'task';
      render();
    }
  }
  /** The end of a lesson: a full card in the middle, proud or calm, with the result. */
  function finale({ face, say: text, html, actions }) {
    state.mode = 'final';
    document.body.classList.remove('coach-zoom-vane');
    state.finalKeys = actions;
    state.spot = null;
    root.dataset.mode = 'final';
    ask.hidden = true;
    card.hidden = false;
    setFace(face);
    card.querySelector('.coach-step').textContent = '';
    card.querySelector('.coach-say').textContent = text;
    card.querySelector('.coach-how').innerHTML = html ?? '';
    card.querySelector('.coach-note').hidden = true;
    card.querySelector('.coach-actions').innerHTML = actions.map((a) => `<button class="btn ${a.primary ? 'primary' : ''}" data-final="${a.id}">${esc(a.label)}${a.key ? ` <span class="kbd">${a.key}</span>` : ''}</button>`).join('');
    card.querySelectorAll('[data-final]').forEach((b) => {
      b.onclick = () => actions.find((a) => a.id === b.dataset.final).run();
    });
    root.querySelector('.holes').innerHTML = '';
    root.querySelector('.coach-rings').innerHTML = '';
    card.style.left = `${Math.round((innerWidth - card.offsetWidth) / 2)}px`;
    card.style.top = `${Math.round((innerHeight - card.offsetHeight) / 2)}px`;
    setTimeout(() => card.querySelector('.btn.primary')?.focus({ preventScroll: true }), 30);
    return actions;
  }
  function stop() {
    document.body.classList.remove('coach-zoom-vane');
    state.mode = 'off';
    cancelAnimationFrame(state.raf);
    root.dataset.mode = 'off';
    card.hidden = true;
    ask.hidden = true;
  }

  /** Keys while a lesson runs; true when the coach used the key. */
  function handleKey(e) {
    if (state.mode === 'off') return false;
    if (state.mode === 'tour') {
      if (e.key === 'Enter' || e.key === 'ArrowRight') { next(); return true; }
      if (e.key === 'ArrowLeft') { back(); return true; }
      if (e.key === 'Escape') { finishTour(true); return true; }
      return e.target?.closest?.('.coach-card') != null;
    }
    if (state.mode === 'final') {
      const a = state.finalKeys?.find((x) => x.key && x.key.toLowerCase() === e.key.toLowerCase());
      if (a) a.run();
      return !!a;
    }
    const typing = /input|textarea/i.test(e.target?.tagName ?? '');
    if (e.key === '?' && !typing) { if (state.mode === 'hidden') show(); else hide(); return true; }
    if (e.key === 'Escape' && state.mode === 'task' && !typing) { hide(); return true; }
    return false;
  }

  return {
    tour, task, say, hide, show, finale, stop, handleKey,
    get mode() { return state.mode; },
    get face() { return state.lastFace; },
  };
}
