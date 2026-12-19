// The practice range's panel (#practice): wind, strength and shot choices, the tally table, and
// the two ways out. Pure DOM over the logic in practice.js; it keeps no game state of its own.
//
// The choices are native radio groups, so each group is one Tab stop and the arrow keys move
// within it; Space and Enter are never needed, and the battle's own key handlers leave inputs alone.

import { TOWARD, SHOTS, MAX_STRENGTH, strengthWord, tallyRows } from './practice.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SHOT_LABEL = { round: 'Round', double: 'Double', chain: 'Chain', grape: 'Grape' };
const TOWARD_WORD = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

function radios(group, items) {
  return items.map(({ value, label, title }) => `<label class="pr-opt" title="${esc(title ?? '')}">
      <input type="radio" name="${group}" value="${value}">
      <span>${esc(label)}</span></label>`).join('');
}

/** Builds the panel into #practice and returns { show, hide, render, focus }. */
export function createPracticePanel({ onWeather, onShot, onReset, onLeave }) {
  const root = document.getElementById('practice');
  root.innerHTML = `
    <h2>Practice range</h2>
    <p class="pr-note">One moored hulk, unlimited shots. Nothing here is scored or saved.</p>
    <fieldset><legend>Wind blows toward</legend><div class="pr-row" data-group="toward"></div></fieldset>
    <fieldset><legend>Strength <span class="pr-word" aria-live="polite"></span></legend><div class="pr-row" data-group="strength"></div></fieldset>
    <fieldset><legend>Shot</legend><div class="pr-row" data-group="shot"></div></fieldset>
    <table class="pr-tally"><caption>Hits by factor</caption>
      <thead><tr><th scope="col">Factor present</th><th scope="col">Shots</th><th scope="col">Hits</th><th scope="col">Damage</th></tr></thead>
      <tbody></tbody></table>
    <div class="pr-actions">
      <button class="btn" type="button" data-pr="reset">Reset tally</button>
      <button class="btn primary" type="button" data-pr="leave">Leave the range <span class="kbd">Esc</span></button>
    </div>`;
  let built = false;
  const group = (name) => root.querySelector(`[data-group="${name}"]`);

  root.addEventListener('change', (e) => {
    const input = e.target;
    if (input.name === 'toward' || input.name === 'strength') {
      onWeather(+root.querySelector('input[name="toward"]:checked').value, +root.querySelector('input[name="strength"]:checked').value);
    } else if (input.name === 'shot') onShot(input.value);
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pr]');
    if (!b) return;
    if (b.dataset.pr === 'reset') onReset();
    else onLeave();
  });

  return {
    show() { root.hidden = false; },
    hide() { root.hidden = true; },
    focus() { root.querySelector('input[name="shot"]:checked')?.focus(); },
    /** Redraws the choices and the tally; the radios are built once so focus never moves. */
    render({ weather, shot, tally }) {
      if (!built) {
        group('toward').innerHTML = radios('toward', TOWARD.map((label, i) => ({ value: i + 1, label, title: `Wind blowing toward the ${TOWARD_WORD[i]}` })));
        group('strength').innerHTML = radios('strength', Array.from({ length: MAX_STRENGTH + 1 }, (_, n) => ({ value: n, label: n, title: strengthWord(n) })));
        group('shot').innerHTML = radios('shot', SHOTS.map(([value]) => ({ value, label: SHOT_LABEL[value] })));
        built = true;
      }
      const choose = (name, value) => { root.querySelector(`input[name="${name}"][value="${value}"]`).checked = true; };
      choose('toward', weather.toward);
      choose('strength', weather.strength);
      choose('shot', shot);
      root.querySelector('.pr-word').textContent = `· ${strengthWord(weather.strength)}`;
      root.querySelector('tbody').innerHTML = tallyRows(tally).map((r, i) => `<tr${i === 0 ? ' class="all"' : ''}>
        <th scope="row">${esc(r.name)}</th><td>${r.shots}</td><td>${r.hits}</td><td>${r.damage}</td></tr>`).join('');
    },
  };
}
