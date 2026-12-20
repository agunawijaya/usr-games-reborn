// Panels: sheets of proof paper laid over the shop.
//   setup     — the Open press: AI mode, the original's flags (-a -t -r -j -A), the safe wait,
//               a seed
//   settings  — appearance, view, preview, hatching, inks, contrast, motion, quality, sound, name
//   help      — how to play: every key, the rules, scoring, the printer's words used here
//   hints     — the backtick panel (the first cheat layer: reads the future, changes nothing)
//   override  — the second layer: flags that bend the rules; such a run is stamped CHEATED and
//               kept out of every record
//   replay    — the viewer: play, pause, step, scrub
// Adapted from the owner's earlier Pied Type port (bsdgames/robots/ports/procedural-web).
import { hint } from '../engine/hints.js';
import { classicTableLines } from '../engine/scores.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const AI_NAME = { classic: 'Classic', coordinated: 'Coordinated', hunter: 'Hunter-killer' };

export class Panels {
  constructor(host, settings, api) {
    this.host = host;
    this.settings = settings;
    this.api = api;
    this.root = document.getElementById('panels');
    this.open_ = new Set();
    this.els = {};
    this.setupOpts = { ai: 'classic', startLevel: 1, autoTeleport: false, realTime: false, riskyWait: false, autoBot: false, seed: '' };
  }

  // ------------------------------------------------------------ plumbing

  el(name, cls, title, html) {
    let e = this.els[name];
    if (!e) {
      e = document.createElement('section');
      e.className = `panel ${cls}`;
      e.setAttribute('role', 'dialog');
      e.hidden = true;
      this.root.appendChild(e);
      this.els[name] = e;
    }
    e.setAttribute('aria-label', title);
    if (html !== undefined) e.innerHTML = `<button class="close" aria-label="Close" data-close>×</button>${html}`;
    e.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => this.close(name); });
    return e;
  }

  isOpen() { return this.open_.size > 0; }

  open(name) {
    const render = this[`render_${name}`];
    if (!render) return;
    this.lastFocus = document.activeElement;
    render.call(this);
    this.els[name].hidden = false;
    this.open_.add(name);
    const f = this.els[name].querySelector('[autofocus], button.primary, input, button:not(.close)');
    if (f && name !== 'hints' && name !== 'override') f.focus();
  }

  close(name) {
    const e = this.els[name];
    if (!e || e.hidden) { this.open_.delete(name); return; }
    e.hidden = true;
    this.open_.delete(name);
    if (name === 'hints' && this.host.hintOn) {
      this.host.hintOn = false;
      document.getElementById('b-hint').setAttribute('aria-pressed', 'false');
      this.api.applySettings();
    }
    if (name === 'replay') this.stopReplay();
    if (this.lastFocus && document.contains(this.lastFocus)) this.lastFocus.focus();
  }

  toggle(name, force) {
    const on = force ?? !this.open_.has(name);
    if (on) this.open(name); else this.close(name);
  }

  closeAll() { for (const n of [...this.open_]) this.close(n); }

  onGameStart() {
    this.closeAll();
    this.refresh(this.host.game);
  }

  refresh() {
    if (this.open_.has('hints')) this.render_hints();
    if (this.open_.has('override')) this.render_override();
  }

  // ------------------------------------------------------------ the Open press

  render_setup() {
    const o = this.setupOpts;
    const row = (k, label) => `<label><input type="checkbox" data-opt="${k}" ${o[k] ? 'checked' : ''}> ${label}</label>`;
    const e = this.el('setup', 'center', 'The Open press', `
      <h2>The Open press</h2>
      <p class="lede">Set any forme you like, the way the original's command line let you. Open-press games keep their high scores and replays; they do not count towards the apprenticeship.</p>
      <h3>The sorts</h3>
      <div class="row">${Object.entries(AI_NAME).map(([k, v]) => `<label><input type="radio" name="ai" value="${k}" ${o.ai === k ? 'checked' : ''}> ${v}</label>`).join('')}</div>
      <p class="note">Classic is the original's two lines of chase. Coordinated sorts step round pie when the detour costs them nothing, so crash them into each other instead. Hunter-killer: the sort farthest from you is bound in brass and takes two steps a turn.</p>
      <h3>The original's options</h3>
      <div class="row"><label><input type="checkbox" data-opt="advance" ${o.startLevel > 1 ? 'checked' : ''}> <kbd>-a</kbd> start on forme 4 (+600 when you clear it)</label></div>
      <div class="row">${row('autoTeleport', '<kbd>-t</kbd> teleport by itself when every square round you is covered')}</div>
      <div class="row">${row('realTime', '<kbd>-r</kbd> real time: the sorts step after 3 s without a key')}</div>
      <div class="row">${row('autoBot', '<kbd>-A</kbd> watch the auto-bot play')}</div>
      <div class="row"><label><input type="checkbox" data-set="jump" ${this.settings.jump ? 'checked' : ''}> <kbd>-j</kbd> jump: do not animate runs, counts and waits</label></div>
      <h3>Wait (<kbd>w</kbd>)</h3>
      <div class="row">${row('riskyWait', 'Original <kbd>w</kbd>: never stops, so a sort that reaches you ends the game')}</div>
      <p class="note">Off: <kbd>w</kbd> stops by itself just before a sort can reach you. The sorts still crash and the wait bonus still counts.</p>
      <div class="row"><label>Seed <input id="seed" type="text" inputmode="numeric" size="11" placeholder="random" value="${esc(o.seed)}"></label><span class="note">seed N lays out the formes exactly as <code>srand(N)</code> did in the original</span></div>
      <div class="row end"><button data-close>Cancel</button><button class="primary" id="go">Set the forme</button></div>`);
    e.querySelectorAll('input[name=ai]').forEach((r) => { r.onchange = () => { o.ai = r.value; }; });
    e.querySelectorAll('[data-opt]').forEach((c) => {
      c.onchange = () => { if (c.dataset.opt === 'advance') o.startLevel = c.checked ? 4 : 1; else o[c.dataset.opt] = c.checked; };
    });
    e.querySelector('[data-set=jump]').onchange = (ev) => { this.settings.jump = ev.target.checked; this.api.saveSettings(); };
    e.querySelector('#seed').oninput = (ev) => { o.seed = ev.target.value.replace(/\D/g, ''); };
    e.querySelector('#go').onclick = () => this.start();
  }

  start() {
    const o = this.setupOpts;
    const opts = { ai: o.ai, startLevel: o.startLevel, autoTeleport: o.autoTeleport, realTime: o.realTime, safeWait: !o.riskyWait, autoBot: o.autoBot };
    if (o.seed !== '') opts.seed = Number(o.seed) >>> 0;
    this.close('setup');
    this.api.startFree(opts);
  }

  // ------------------------------------------------------------ settings

  render_settings() {
    const s = this.settings;
    const chk = (k, label) => `<label><input type="checkbox" data-s="${k}" ${s[k] ? 'checked' : ''}> ${label}</label>`;
    const radio = (name, value, label, current, disabled = false) =>
      `<label><input type="radio" name="${name}" value="${value}" ${current === value ? 'checked' : ''} ${disabled ? 'disabled' : ''}> ${label}</label>`;
    const e = this.el('settings', 'side', 'Settings', `
      <h2>Settings</h2>
      <h3>The shop</h3>
      <div class="row">${radio('look', 'auto', 'Follow the Hall', s.appearance)}${radio('look', 'dark', 'Night', s.appearance)}${radio('look', 'light', 'Dawn', s.appearance)}</div>
      <h3>View</h3>
      <div class="row">${['modern', 'classic', 'split'].map((v) => radio('view', v, { modern: 'Forme', classic: 'Classic screen', split: 'Split' }[v], s.view, !this.host.webgl && v !== 'classic')).join('')}</div>
      <div class="row">${chk('preview', 'Pencil preview of the next turn')}</div>
      <div class="row">${chk('danger', 'Hatching on squares a sort can reach')}</div>
      <h3>Accessibility</h3>
      <div class="row">${radio('pal', 'standard', 'Standard inks', s.palette)}${radio('pal', 'colorblind', 'Colour-blind safe inks', s.palette)}</div>
      <div class="row">${chk('contrast', 'High contrast')}</div>
      <div class="row">${radio('motion', 'system', 'Motion as the system or Hall says', s.motion)}${radio('motion', 'full', 'Full motion', s.motion)}${radio('motion', 'reduce', 'Reduce motion', s.motion)}</div>
      <p class="note">Press <kbd>s</kbd> during play to hear where the nearest sorts are.</p>
      <h3>Quality</h3>
      <div class="row">${['auto', 'high', 'low', 'lite'].map((q) => radio('q', q, q, s.quality)).join('')}</div>
      <p class="note">Now: ${esc(this.host.quality || 'text only')}. A change reloads the page.</p>
      <h3>Sound</h3>
      <div class="row">${chk('sound', 'Sound (made on the spot; quiet)')}</div>
      <h3>Your name on the score table</h3>
      <div class="row"><input id="pname" type="text" maxlength="8" value="${esc(s.name)}"> <span class="note">eight letters, as in the original's score file</span></div>`);
    const saveAndApply = () => { this.api.saveSettings(); this.api.applySettings(); };
    e.querySelectorAll('[data-s]').forEach((c) => { c.onchange = () => { s[c.dataset.s] = c.checked; if (c.dataset.s === 'sound') this.host.soundChosenHere = true; saveAndApply(); }; });
    e.querySelectorAll('input[name=look]').forEach((r) => { r.onchange = () => { s.appearance = r.value; saveAndApply(); }; });
    e.querySelectorAll('input[name=view]').forEach((r) => { r.onchange = () => { s.view = r.value; saveAndApply(); }; });
    e.querySelectorAll('input[name=pal]').forEach((r) => { r.onchange = () => { s.palette = r.value; saveAndApply(); }; });
    e.querySelectorAll('input[name=motion]').forEach((r) => { r.onchange = () => { s.motion = r.value; saveAndApply(); }; });
    e.querySelectorAll('input[name=q]').forEach((r) => { r.onchange = () => { s.quality = r.value; this.api.saveSettings(); location.reload(); }; });
    e.querySelector('#pname').oninput = (ev) => { s.name = ev.target.value.slice(0, 8) || 'player'; this.api.saveSettings(); };
  }

  // ------------------------------------------------------------ how to play

  render_help() {
    this.el('help', 'center wide', 'How to play', `
      <h2>How to play</h2>
      <p class="lede">The sorts want you, but they have no brains: every turn each one takes one step straight at you. Two sorts that land on one square wreck each other into a heap of pie, and a sort that walks into pie is pie too. You have no weapon. You have your feet, a teleport that lands where it likes, and their stupidity.</p>
      <h3>Moving (the original's keys)</h3>
      <table class="keys">
        <tr><td><kbd>y</kbd> <kbd>k</kbd> <kbd>u</kbd> · <kbd>h</kbd> <kbd>l</kbd> · <kbd>b</kbd> <kbd>j</kbd> <kbd>n</kbd></td><td>step one square; also the arrows, the number pad, Home/End/PgUp/PgDn, or click a square next to you</td></tr>
        <tr><td><kbd>.</kbd> or <kbd>Space</kbd></td><td>stay where you are for a turn (click your own sort)</td></tr>
        <tr><td><kbd>H J K L Y U B N</kbd></td><td>run until something is in the way (Shift with an arrow or the number pad)</td></tr>
        <tr><td><kbd>&gt;</kbd></td><td>stay put until a sort is next to you</td></tr>
        <tr><td><kbd>t</kbd></td><td>teleport to a random empty square; it may be next to a sort</td></tr>
        <tr><td><kbd>w</kbd></td><td>stop moving and let the sorts come until the forme is clear; every sort wrecked while you wait is a bonus point. It stops by itself just before a sort can reach you (the Open press offers the original <kbd>w</kbd>, which never stops)</td></tr>
        <tr><td><kbd>5l</kbd>, <kbd>3t</kbd></td><td>a number first repeats a command; <kbd>Esc</kbd> cancels the number</td></tr>
        <tr><td><kbd>q</kbd></td><td>quit the game (asks first; a quit game is not scored)</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>L</kbd></td><td>redraw the screen (kept from the original; does nothing here)</td></tr>
      </table>
      <p class="note">The program saves you from slips: it refuses a step onto a square a sort could reach next turn. Only a teleport (and the original <kbd>w</kbd>) can put you in harm's way.</p>
      <h3>The shop's own keys</h3>
      <table class="keys">
        <tr><td><kbd>Esc</kbd></td><td>pause (or close a panel)</td><td><kbd>?</kbd></td><td>this page</td></tr>
        <tr><td><kbd>v</kbd></td><td>view: forme · classic screen · split</td><td><kbd>p</kbd></td><td>pencil preview on or off</td></tr>
        <tr><td><kbd>\`</kbd></td><td>hint panel</td><td><kbd>\\</kbd></td><td>Override (stamps the run CHEATED)</td></tr>
        <tr><td><kbd>m</kbd></td><td>sound on or off</td><td><kbd>s</kbd></td><td>say where the nearest sorts are</td></tr>
        <tr><td><kbd>R</kbd> · <kbd>H</kbd></td><td>on the results: play again · back to the Hall</td><td></td><td></td></tr>
      </table>
      <h3>Scoring</h3>
      <p>Ten points a sort. A wait bonus of one point for every sort wrecked while you waited, paid when the forme is clear. With <kbd>-a</kbd>, six hundred when you clear the first forme. Forme N holds ten sorts a number, up to forty from forme 4 on; the formes never end.</p>
      <h3>On the forme</h3>
      <p class="note">Pencil ghosts show where every sort steps next; cross-hatching marks the squares a sort can reach; red rings are crashes the next turn will cause; the blue path is the hint's bait. <i>Pie</i> is spilled, jumbled type: the heaps. <i>Stet</i> is the proofreader's "let it stand".</p>`);
  }

  // ------------------------------------------------------------ hints

  render_hints() {
    const g = this.host.game;
    const h = g && g.phase === 'play' ? (this.host.lastHint || hint(g)) : null;
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const waitText = (w) => w.outcome === 'clear' ? `clears the forme in ${plural(w.turns, 'turn')}, bonus +${w.bonus}`
      : w.outcome === 'death' ? `<b class="cheat">you are caught</b> in ${plural(w.turns, 'turn')} (${w.kills} crash first)`
        : w.outcome === 'stops' ? `the sorts come on for ${plural(w.turns, 'turn')}${w.kills ? ` (${w.kills} crash)` : ''}, then it stops`
          : w.outcome === 'refused' ? 'refused: a sort is next to you' : 'never ends';
    this.el('hints', 'left', 'Hint', h ? `
      <h2>Hint</h2>
      <div class="advice ${h.advice.tone}">${esc(h.advice.text.replace(/robots?/g, (m) => (m === 'robot' ? 'sort' : 'sorts')))}</div>
      ${h.bait ? `<p>Bait: walk <kbd>${esc(h.bait.path)}</kbd> to the blue circle; ${plural(h.bait.kills, 'sort')} crash on the way.</p>` : ''}
      <h3>Forecasts</h3>
      <table>
        <tr><td><kbd>w</kbd></td><td>${waitText(h.wait)}</td></tr>
        <tr><td><kbd>&gt;</kbd></td><td>${plural(h.stand.turns, 'turn')} before a sort is next to you${h.stand.kills ? `, ${h.stand.kills} crash meanwhile` : ''}</td></tr>
        <tr><td><kbd>t</kbd></td><td>${Math.round(h.teleportRisk * 100)} % chance to land where a sort reaches you</td></tr>
      </table>
      <h3>Moves</h3>
      <p>${h.options.map((o) => `<kbd title="${o.legal ? `${o.planKills} crash in the best plan` : 'refused'}" class="${o.legal ? '' : 'refused'}">${esc(o.key)}</kbd>`).join(' ')}</p>
      <p class="note">Hints read the sorts' certain future; they never change the game. Scores keep a small ✎.</p>` : '<h2>Hint</h2><p>No game in play.</p>');
  }

  // ------------------------------------------------------------ override

  render_override() {
    const g = this.host.game;
    const c = g ? g.cheats : {};
    const flag = (k, label, note) => `<div class="row"><label><input type="checkbox" data-c="${k}" ${c[k] ? 'checked' : ''}> ${label}</label> <span class="note">${note}</span></div>`;
    const e = this.el('override', 'side', 'Override', `
      <h2 class="cheat">Override</h2>
      <p class="note">Anything here stamps the run <b>CHEATED</b>: it is kept out of the apprenticeship, the Daily Sheet, the high scores and the replays.</p>
      ${flag('invulnerable', 'Invulnerable', 'a sort that would land on you stays put')}
      ${flag('safeTeleport', 'Safe teleports', 'never land within a sort’s reach')}
      ${flag('freezeRobots', 'Freeze the sorts', 'they stop moving')}
      <div class="row"><label>Reveal the next <input type="number" id="reveal" min="0" max="9" value="${c.revealTurns || 0}" style="width:3em"> turns</label> <span class="note">pencil paths if you stand still</span></div>
      <div class="row"><button id="skip">Skip this forme</button> <label>Forme <input type="number" id="lvl" min="1" max="99" value="${g ? g.level : 1}" style="width:3.5em"></label> <button id="setlvl">Set</button></div>
      ${g && g.cheated ? '<p class="cheat"><b>This run is stamped CHEATED.</b></p>' : ''}`);
    e.querySelectorAll('[data-c]').forEach((x) => { x.onchange = () => this.api.setOverride(x.dataset.c, x.checked); });
    e.querySelector('#reveal').onchange = (ev) => this.api.setOverride('revealTurns', Number(ev.target.value));
    e.querySelector('#skip').onclick = () => this.api.setOverride('skipLevel');
    e.querySelector('#setlvl').onclick = () => this.api.setOverride('setLevel', Number(e.querySelector('#lvl').value));
  }

  // The classic view after a death: the original prints its table over the field at row 1,
  // column 15, but only when the score made the table.
  classicScores(rows) {
    const placed = this.host.session?.lastRank ?? -1;
    if (placed < 0) return rows;
    const out = rows.slice();
    classicTableLines(this.host.session.scores().slice(0, 20)).forEach((l, i) => {
      const y = 1 + i;
      if (y > 22) return;
      out[y] = out[y].slice(0, 15) + l + out[y].slice(15 + l.length);
    });
    return out;
  }

  // ------------------------------------------------------------ replays

  replayViewer(result, rep, onClose) {
    const frames = result.frames;
    const st = { i: 0, playing: false, speed: 1 };
    this.replay = st;
    this.onReplayClose = onClose;
    const e = this.el('replay', 'dock', 'Replay', `
      <h2>Replay</h2>
      <p class="note">${esc(AI_NAME[rep.opts.ai] || 'Classic')} · seed ${rep.opts.seed} · ${frames.length - 1} turns · score ${rep.score}. Rebuilt from the seed and ${rep.log.length} keystrokes.</p>
      <div class="row"><button id="rp-back" aria-label="Step back">◀</button><button class="primary" id="rp-play">Play</button><button id="rp-fwd" aria-label="Step forward">▶</button>
      <label>Speed <select id="rp-speed"><option value="0.5">½×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select></label>
      <span id="rp-at" class="note"></span></div>
      <input id="rp-scrub" type="range" min="0" max="${frames.length - 1}" value="0" aria-label="Turn">
      <div class="row end"><button data-close>Back to the records</button></div>`);
    const show = (i) => {
      st.i = Math.max(0, Math.min(frames.length - 1, i));
      const f = frames[st.i];
      this.host.stage && this.host.stage.setFrame(f);
      e.querySelector('#rp-scrub').value = st.i;
      e.querySelector('#rp-at').textContent = `turn ${f.turn} · forme ${f.level} · score ${f.score}`;
      this.host.classic.show(f.screen, null);
    };
    const run = async () => {
      while (st.playing && st.i < frames.length - 1 && this.replay === st) {
        const f = frames[st.i + 1];
        const stage = this.host.stage;
        const newForme = f.events.some((x) => x.t === 'level') && st.i > 0;
        if (stage && this.settings.view !== 'classic' && !newForme) await stage.playTurn({ events: f.events, speed: 1 / st.speed, turn: f.turn });
        else await new Promise((r) => setTimeout(r, 120 / st.speed));
        if (this.replay !== st) return;
        st.i++;
        if (newForme || !stage) show(st.i);
        else {
          e.querySelector('#rp-scrub').value = st.i;
          e.querySelector('#rp-at').textContent = `turn ${f.turn} · forme ${f.level} · score ${f.score}`;
          this.host.classic.show(f.screen, null);
        }
      }
      st.playing = false;
      e.querySelector('#rp-play').textContent = 'Play';
    };
    e.querySelector('#rp-play').onclick = () => { st.playing = !st.playing; e.querySelector('#rp-play').textContent = st.playing ? 'Pause' : 'Play'; if (st.playing) run(); };
    e.querySelector('#rp-back').onclick = () => { st.playing = false; show(st.i - 1); };
    e.querySelector('#rp-fwd').onclick = () => { st.playing = false; show(st.i + 1); };
    e.querySelector('#rp-scrub').oninput = (ev) => { st.playing = false; show(Number(ev.target.value)); };
    e.querySelector('#rp-speed').onchange = (ev) => { st.speed = Number(ev.target.value); };
    e.hidden = false;
    this.open_.add('replay');
    e.querySelector('#rp-play').focus();
    show(0);
  }

  stopReplay() {
    if (!this.replay) return;
    this.replay.playing = false;
    this.replay = null;
    this.host.replaying = false;
    const done = this.onReplayClose;
    this.onReplayClose = null;
    done?.();
  }
}
