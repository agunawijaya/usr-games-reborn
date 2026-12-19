// The gunnery gauge: for each broadside, what it would do if fired now — read from the engine's
// own gunnery (broadsideOdds in src/engine/combat.js), never estimated. It shows the target and
// range, how hard the shot lands in a word, how often it lands in six rolls, every factor behind
// the number, and the damage a broadside is likely to do. Pure DOM; nothing here changes a battle.

import { broadsideOdds, LOAD_WORD } from '../engine/index.js';
import { weightWord, landsWord, factorWord } from './harness.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SIDE = ['Port', 'Starboard'];
const MIN = -4;
const MAX = 10;

/** Why a broadside cannot fire, in the School's words. */
function whyNot(why) {
  if (why === 'nothing bears') return 'nothing bears — no ship off this side';
  if (why === 'not loaded') return 'not loaded';
  if (/out of range/.test(why)) return why.replace(/\((\d+)\)/, '— $1 squares, beyond this shot’s reach');
  return why;
}

function scale(hit) {
  const at = ((Math.max(MIN, Math.min(MAX, hit)) - MIN) / (MAX - MIN)) * 100;
  const zero = ((0 - MIN) / (MAX - MIN)) * 100;
  return `<div class="g-scale" aria-hidden="true">
    <i class="g-short" style="width:${zero}%"></i>
    <b class="g-needle" style="left:${at}%"></b>
    <span style="left:${zero}%">0</span>
  </div>`;
}

function damageRow(expected) {
  const kinds = [['hull', 'hull'], ['guns', 'guns'], ['crew', 'crew'], ['rigging', 'rigging']];
  return `<div class="g-damage">${kinds.map(([k, label]) => {
    const v = expected[k];
    return `<span class="g-dmg${v ? '' : ' none'}"><i style="width:${Math.min(100, v * 30)}%"></i>${label} ${v ? v.toFixed(1) : '0'}</span>`;
  }).join('')}</div>`;
}

function sideCard(st, me, r, aim, ordered) {
  const o = broadsideOdds(st, me, r, aim);
  const load = r ? me.loadR : me.loadL;
  const name = SIDE[r];
  if (!o.ok) {
    return `<div class="g-side off"><div class="g-head"><b>${name}</b> <span>${load ? esc(LOAD_WORD[load]) : 'empty'}</span></div><p class="g-why">${esc(whyNot(o.why))}</p></div>`;
  }
  const target = st.ships[o.target];
  const word = weightWord(o.hit);
  const chips = o.parts.map(([n, v]) => `<span class="g-chip ${v < 0 ? 'minus' : 'plus'}">${esc(factorWord(n))} ${v > 0 ? '+' : ''}${v}</span>`).join('');
  return `<div class="g-side ${o.hit < 0 ? 'short' : ''}${ordered ? ' ordered' : ''}">
    <div class="g-head"><b>${name}</b> <span>${esc(LOAD_WORD[load])} at ${o.aim} → ${esc(target.name)} · range ${o.range}${o.rake ? (o.sternrake ? ' · stern rake' : ' · rake') : ''}</span></div>
    ${o.friendly ? '<p class="g-friend">That is a friendly ship!</p>' : ''}
    <div class="g-verdict"><span class="g-word w-${word.replace(' ', '-')}">${esc(word)}</span><span class="g-lands">${esc(landsWord(o.chance))}</span><span class="g-num" title="the number the die is read against">to-hit ${o.hit > 0 ? '+' : ''}${o.hit}</span></div>
    ${scale(o.hit)}
    <div class="g-chips">${chips}</div>
    ${o.hit >= 0 ? `<p class="g-label">Likely damage from one broadside</p>${damageRow(o.expected)}` : '<p class="g-label">The shot drops into the sea short of her.</p>'}
  </div>`;
}

/** Renders the gauge into #gauge for the player's ship and this turn's orders. */
export function renderGauge(st, me, orders = {}) {
  const el = document.getElementById('gauge');
  if (!el) return;
  const fire = orders.fire ?? {};
  el.innerHTML = `<h2>Gunnery gauge</h2>
    ${[0, 1].map((r) => sideCard(st, me, r, fire[r ? 'R' : 'L'] ?? 'hull', !!fire[r ? 'R' : 'L'])).join('')}`;
}
