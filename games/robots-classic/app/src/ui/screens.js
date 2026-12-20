// The game menu and its pages, the pause menu, the results and the "leave?" question: proof
// sheets laid on the stone over the live forme. Everything here is DOM; the numbers come from
// the session (session.js), which owns the records.

import { hostedInHall } from '../desk/hall.mjs';
import { AI_NAME } from './panels.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const $ = (s) => document.querySelector(s);
const tick = (met) => `<span class="mark ${met ? 'met' : 'missed'}" aria-label="${met ? 'met' : 'not met'}">${met ? '✓' : '✗'}</span>`;

export class Screens {
  constructor(host, settings, api) {
    this.host = host;
    this.settings = settings;
    this.api = api;
    this.desk = $('#desk');
    this.pauseEl = $('#pause');
    this.resultsEl = $('#results');
    this.page = 'menu';
    this.confirming = null;
  }

  get session() { return this.host.session; }

  // ------------------------------------------------------------ keys

  /** Keys for whatever sheet is up; true when the key was used here. */
  handleKey(e) {
    if (this.confirming) {
      if (e.key === 'Escape') { e.preventDefault(); this.confirming(false); }
      return true;
    }
    if (this.host.panels.isOpen() && e.key === 'Escape' && this.host.mode !== 'play' && this.host.mode !== 'replay') {
      e.preventDefault();
      this.host.panels.closeAll();
      return true;
    }
    if (this.host.panels.isOpen() && this.host.mode !== 'play' && this.host.mode !== 'replay') return false;
    if (!this.pauseEl.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); this.api.resume(); }
      else this.arrowFocus(e, this.pauseEl);
      return true;
    }
    if (!this.resultsEl.hidden && this.host.mode === 'over') {
      const k = e.key;
      if (k === 'r' || k === 'R') { e.preventDefault(); this.api.playAgain(); }
      else if (k === 'h' || k === 'H') { e.preventDefault(); this.api.toHall(); }
      else if ((k === 'n' || k === 'N') && this.lastModel?.next) { e.preventDefault(); this.api.nextJob(); }
      else if (k === 'Escape' || k === 'g' || k === 'G') { e.preventDefault(); this.api.toGameMenu(); }
      else if (this.host.stage?.dying && k !== 'Tab') { this.host.stage.skipAhead(); }
      else this.arrowFocus(e, this.resultsEl);
      return true;
    }
    if (this.host.mode === 'desk') {
      if (e.key === 'Escape' && this.page !== 'menu') { e.preventDefault(); this.showDesk('menu'); return true; }
      this.arrowFocus(e, this.desk);
      return true;
    }
    return false;
  }

  arrowFocus(e, root) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...root.querySelectorAll('.menu button:not([disabled]), .jobs button:not([disabled])')];
    if (!items.length) return;
    e.preventDefault();
    const at = items.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown' ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
    items[at < 0 ? 0 : next].focus();
  }

  // ------------------------------------------------------------ the game menu

  showDesk(page = 'menu') {
    this.page = page;
    this.desk.hidden = false;
    this.desk.dataset.page = page;
    const render = { menu: () => this.menu(), jobs: () => this.jobs(), daily: () => this.daily(), daybook: () => this.daybook(), specimens: () => this.specimens(), records: () => this.records() }[page] ?? (() => this.menu());
    this.desk.innerHTML = render();
    this.bindDesk();
    const lead = this.desk.querySelector('[data-lead]') ?? this.desk.querySelector('button');
    lead?.focus({ preventScroll: true });
  }

  hideDesk() { this.desk.hidden = true; }

  titleBlock() {
    return `<header class="masthead">
        <h1><span class="plus" aria-hidden="true">+</span>Pied Type</h1>
        <p class="sub">robots(6), set in wood &amp; lead</p>
      </header>`;
  }

  menu() {
    const s = this.session;
    const next = s.nextJobInfo();
    const daily = s.dailyInfo();
    const career = s.careerInfo();
    const found = s.codexCount();
    return `<div class="desk-col">
      ${this.titleBlock()}
      <p class="rankline"><span class="rank">${esc(career.rank)}</span> · ${career.delivered} of ${career.total} jobs · ${career.marks} proof marks</p>
      <nav class="menu" aria-label="Game menu">
        <button class="lead" data-lead data-go="job" data-job="${esc(next.id)}">
          <span class="label">${career.delivered === 0 ? 'Start the apprenticeship' : career.delivered >= career.total ? 'Set a job again' : 'Next job'}</span>
          <span class="detail">Job ${next.number} · ${esc(next.name)}</span>
        </button>
        <button data-go="page" data-page="jobs"><span class="label">The apprenticeship</span><span class="detail">twelve jobs, three proof marks each</span></button>
        <button data-go="page" data-page="daily"><span class="label">The Daily Sheet</span><span class="detail">#${daily.number} · ${esc(daily.name)}${daily.done ? ` · done, ${daily.score} pts` : ''}</span></button>
        <button data-go="press"><span class="label">The Open press</span><span class="detail">any forme, the original's options</span></button>
        <button data-go="page" data-page="daybook"><span class="label">Day book</span><span class="detail">${s.ledger().length ? `${s.ledger().length} runs written up` : 'nothing written yet'}</span></button>
        <button data-go="page" data-page="specimens"><span class="label">Specimen book</span><span class="detail">${found.found} of ${found.total} pages</span></button>
        <button data-go="page" data-page="records"><span class="label">Records</span><span class="detail">high scores and replays</span></button>
        <button data-go="help"><span class="label">How to play</span></button>
        <button data-go="settings"><span class="label">Settings</span></button>
        ${hostedInHall ? '<button data-go="hall" class="hall"><span class="label">← Back to the Hall</span><span class="detail"><kbd>Esc</kbd></span></button>' : ''}
      </nav>
    </div>`;
  }

  pageShell(title, kicker, body) {
    return `<div class="desk-page">
      <div class="page-head">
        <button class="back" data-go="page" data-page="menu">← Game menu <kbd>Esc</kbd></button>
        <p class="kicker">${esc(kicker)}</p>
        <h2>${esc(title)}</h2>
      </div>
      <div class="page-body">${body}</div>
    </div>`;
  }

  jobs() {
    const s = this.session;
    const shelves = s.jobShelves();
    const career = s.careerInfo();
    const body = `<p class="lede">You start as the shop's printer's devil. Each job is a fixed forme everyone sets the same way; clear its formes to deliver it, and earn up to three proof marks on the way. Delivered jobs raise your rank: you are <b>${esc(career.rank)}</b>${career.nextRank ? `, ${career.toNext} more to ${esc(career.nextRank)}` : ''}.</p>
      ${shelves.map((shelf) => `<section class="shelf"><h3>${esc(shelf.name)}</h3><div class="jobs">${shelf.jobs.map((j) => `
        <button class="job-card ${j.delivered ? 'delivered' : ''}" ${j.open ? '' : 'disabled'} data-go="job" data-job="${esc(j.id)}" ${j.isNext ? 'data-lead' : ''}>
          <span class="num">${j.number}</span>
          <span class="name">${esc(j.name)}</span>
          <span class="idea">${esc(j.idea)}</span>
          <span class="meta">${esc(j.mode)} · ${j.goal}</span>
          <span class="marks">${j.open ? j.tasks.map((t) => `<span class="task" title="${esc(t.text)}">${t.met ? tick(true) : '<span class="mark open" aria-label="not yet">○</span>'}</span>`).join('') : '<span class="locked">locked</span>'}</span>
        </button>`).join('')}</div></section>`).join('')}`;
    return this.pageShell('The apprenticeship', `${career.delivered} of ${career.total} delivered · ${career.marks} of ${career.total * 3} marks`, body);
  }

  daily() {
    const d = this.session.dailyInfo();
    const body = `<div class="daily-card">
        <p class="kicker">Daily Sheet #${d.number} · ${esc(d.date)}</p>
        <h3>${esc(d.name)}</h3>
        <p>${esc(d.rule)}</p>
        <ul class="tasks">${d.tasks.map((t) => `<li>${d.done ? tick(t.met) : '<span class="mark open">○</span>'} ${esc(t.text)}</li>`).join('')}</ul>
        <p class="note">One life, the same sheet for everyone today, and no hints or Override. Your first run of the day is the one that counts; later runs are practice.</p>
        ${d.done ? `<div class="daily-result"><p><b>${d.score}</b> points · reached forme ${d.level}</p><p class="share-line" id="share-line">${esc(d.share)}</p><button data-go="share">Copy the share line</button></div>` : ''}
        <div class="row end"><button class="primary" data-lead data-go="daily">${d.done ? 'Practise the sheet' : 'Set today’s sheet'}</button></div>
      </div>
      ${d.history.length ? `<h3>Past sheets</h3><table class="ledger-table"><tr><th>#</th><th>Sheet</th><th>Forme</th><th>Score</th><th>Marks</th></tr>${d.history.map((h) => `<tr><td>${h.number}</td><td>${esc(h.name)}</td><td>${h.level}</td><td>${h.score}</td><td>${h.marks.map(tick).join('')}</td></tr>`).join('')}</table>` : ''}`;
    return this.pageShell('The Daily Sheet', 'one forme a day, for everyone', body);
  }

  daybook() {
    const ledger = this.session.ledger();
    const body = ledger.length
      ? ledger.map((entry) => `<article class="entry ${entry.cheated ? 'cheated' : ''}">
          <p class="kicker">${esc(entry.when)} · ${esc(entry.title)}</p>
          ${entry.lines.map((l) => `<p>${esc(l)}</p>`).join('')}
        </article>`).join('')
      : '<p class="lede">Nothing written up yet. Every run you finish is written here, newest first.</p>';
    return this.pageShell('Day book', ledger.length === 1 ? 'one run, written up' : `the last ${ledger.length} runs, written up`, body);
  }

  specimens() {
    const pages = this.session.codexPages();
    const body = `<div class="specimens">${pages.map((p) => p.found
      ? `<article class="specimen"><h3>${esc(p.title)}</h3>${p.text.map((t) => `<p>${esc(t)}</p>`).join('')}</article>`
      : `<article class="specimen hidden-page"><h3>· · ·</h3><p class="note">${esc(p.hint)}</p></article>`).join('')}</div>`;
    const n = pages.filter((p) => p.found).length;
    return this.pageShell('Specimen book', `${n} of ${pages.length} pages found`, body);
  }

  records() {
    const s = this.session;
    const table = s.scores();
    const stats = s.lifetime();
    const body = `<div class="records">
      <section><h3>High scores</h3>${table.length ? `<table class="ledger-table"><tr><th>#</th><th>Score</th><th>Name</th><th>Forme</th><th>Mode</th><th></th></tr>${table.map((e, i) => `
        <tr><td>${i + 1}</td><td><b>${e.score}</b></td><td>${esc(e.name || 'player')}${e.hinted ? ' <span class="tag" title="used the hint panel">✎</span>' : ''}</td><td>${e.level}</td><td>${esc(modeTag(e))}</td>
        <td>${e.replay ? `<button data-go="replay" data-i="${i}" aria-label="Watch replay ${i + 1}">▶ Watch</button>` : ''}</td></tr>`).join('')}</table>` : '<p class="note">None yet. Runs that used the Override are never recorded.</p>'}
      <p class="note">The forme is the one you were caught on. Every recorded run is also a replay: the seed and the keys you pressed.</p></section>
      <section><h3>The shop's tally</h3><table class="tally">
        <tr><td>Runs finished</td><td>${stats.runs}</td></tr>
        <tr><td>Formes cleared</td><td>${stats.formes}</td></tr>
        <tr><td>Sorts wrecked</td><td>${stats.wrecked}</td></tr>
        <tr><td>Longest chain</td><td>${stats.bestChain}</td></tr>
        <tr><td>Teleports</td><td>${stats.teleports}</td></tr>
      </table></section>
    </div>`;
    return this.pageShell('Records', 'scores, replays and the tally', body);
  }

  bindDesk() {
    for (const b of this.desk.querySelectorAll('[data-go]')) {
      b.addEventListener('click', () => this.go(b));
    }
  }

  go(b) {
    const where = b.dataset.go;
    if (where === 'page') { this.showDesk(b.dataset.page); this.host.session.markDeskPage?.(b.dataset.page); return; }
    if (where === 'job') return this.api.startJob(b.dataset.job);
    if (where === 'daily') return this.api.startDaily();
    if (where === 'press') return this.api.openPress();
    if (where === 'help') return this.host.panels.open('help');
    if (where === 'settings') return this.host.panels.open('settings');
    if (where === 'hall') return this.api.toHall();
    if (where === 'replay') return this.api.playReplay(this.session.scores()[Number(b.dataset.i)]?.replay);
    if (where === 'share') return this.copyShare();
  }

  async copyShare(text = this.session.dailyInfo().share) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { ok = false; }
    const line = document.getElementById('share-line');
    if (line && !ok) {
      const range = document.createRange();
      range.selectNodeContents(line);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
    this.flash(ok ? 'Copied the share line' : 'Selected: copy it with Ctrl+C');
  }

  flash(text) {
    const t = $('#toast');
    t.textContent = text;
    t.classList.add('on');
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => t.classList.remove('on'), 1800);
  }

  // ------------------------------------------------------------ pause

  showPause() {
    const s = this.session;
    const allowsCheats = s.allows('override');
    this.pauseEl.innerHTML = `<div class="sheet">
      <p class="kicker">${esc(s.label() || 'Open press')}</p>
      <h2 id="pause-title">Paused</h2>
      <nav class="menu" aria-label="Pause menu">
        <button data-p="resume" data-lead><span class="label">Resume</span><span class="detail"><kbd>Esc</kbd></span></button>
        ${s.allows('hints') ? `<button data-p="hints"><span class="label">${this.host.hintOn ? 'Hide the hint panel' : 'Show the hint panel'}</span><span class="detail"><kbd>\`</kbd></span></button>` : ''}
        <button data-p="view"><span class="label">View: ${{ modern: 'forme', classic: 'classic screen', split: 'split' }[this.settings.view]}</span><span class="detail"><kbd>v</kbd></span></button>
        ${allowsCheats ? '<button data-p="override"><span class="label">Override…</span><span class="detail">stamps the run CHEATED</span></button>' : ''}
        <button data-p="help"><span class="label">How to play</span><span class="detail"><kbd>?</kbd></span></button>
        <button data-p="settings"><span class="label">Settings</span></button>
        <button data-p="menu"><span class="label">Game menu</span></button>
        ${hostedInHall ? '<button data-p="hall"><span class="label">Back to the Hall</span></button>' : ''}
      </nav>
    </div>`;
    for (const b of this.pauseEl.querySelectorAll('[data-p]')) b.addEventListener('click', () => this.pauseAction(b.dataset.p));
    this.pauseEl.hidden = false;
    this.pauseEl.querySelector('[data-lead]').focus();
  }

  pauseAction(what) {
    const panels = this.host.panels;
    if (what === 'resume') return this.api.resume();
    if (what === 'menu') return this.api.toGameMenu();
    if (what === 'hall') return this.api.toHall();
    if (what === 'help' || what === 'settings') { panels.open(what); return; }
    this.api.resume();
    if (what === 'hints') window.__pied.ui('hints');
    if (what === 'view') window.__pied.ui('view');
    if (what === 'override') window.__pied.ui('override');
  }

  hidePause() { this.pauseEl.hidden = true; }

  /** "Leave this run?": resolves true to leave. */
  confirmLeave(where) {
    const s = this.session;
    const box = document.createElement('div');
    box.className = 'confirm';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-labelledby', 'confirm-q');
    box.innerHTML = `<p id="confirm-q"><b>Leave this ${s.kindWord()}?</b> ${esc(s.leaveNote())}</p>
      <div class="row end"><button data-c="stay">Keep setting</button><button class="primary" data-c="leave">${where === 'hall' ? 'Back to the Hall' : 'Game menu'}</button></div>`;
    (this.pauseEl.hidden ? document.body : this.pauseEl.querySelector('.sheet')).appendChild(box);
    box.querySelector('[data-c=stay]').focus();
    return new Promise((resolve) => {
      this.confirming = (leave) => { this.confirming = null; box.remove(); resolve(leave); if (!leave) this.pauseEl.querySelector('[data-lead]')?.focus(); };
      box.querySelector('[data-c=stay]').onclick = () => this.confirming(false);
      box.querySelector('[data-c=leave]').onclick = () => this.confirming(true);
    });
  }

  // ------------------------------------------------------------ results

  showResults(m) {
    this.lastModel = m;
    const stamp = m.cheated ? '<p class="stamp cheated">CHEATED · kept out of the records</p>' : '';
    const marks = m.tasks.length ? `<ul class="tasks">${m.tasks.map((t) => `<li>${tick(t.met)} ${esc(t.text)}</li>`).join('')}</ul>` : '';
    const news = [
      m.promoted ? `<li class="promo">Promoted: <b>${esc(m.rank)}</b></li>` : '',
      m.rankPlace >= 0 ? `<li>#${m.rankPlace + 1} on the high-score table</li>` : '',
      ...m.pages.map((p) => `<li>New in the specimen book: <b>${esc(p)}</b></li>`),
      ...m.packages.map((p) => `<li>Earned: <b>${esc(p)}</b></li>`),
    ].filter(Boolean).join('');
    this.resultsEl.innerHTML = `<div class="sheet">
      <p class="kicker">${esc(m.kicker)}</p>
      <h2 id="results-title">${esc(m.title)}</h2>
      ${stamp}
      <p class="verdict">${esc(m.line)}</p>
      <dl class="numbers">
        <div><dt>Score</dt><dd>${m.score}</dd></div>
        <div><dt>Formes cleared</dt><dd>${m.formes}</dd></div>
        <div><dt>Longest chain</dt><dd>${m.chain}</dd></div>
        <div><dt>Turns</dt><dd>${m.turns}</dd></div>
      </dl>
      ${marks}
      ${news ? `<ul class="news">${news}</ul>` : ''}
      ${m.share ? `<p class="share-line" id="share-line">${esc(m.share)}</p>` : ''}
      <nav class="menu actions" aria-label="What next">
        ${m.next ? `<button data-r="next" data-lead><span class="label">Next job: ${esc(m.next)}</span><span class="detail"><kbd>N</kbd></span></button>` : ''}
        <button data-r="again" ${m.next ? '' : 'data-lead'}><span class="label">${m.kind === 'daily' ? 'Practise the sheet' : 'Play again'}</span><span class="detail"><kbd>R</kbd></span></button>
        <button data-r="menu"><span class="label">Game menu</span><span class="detail"><kbd>Esc</kbd></span></button>
        ${hostedInHall ? '<button data-r="hall"><span class="label">Back to the Hall</span><span class="detail"><kbd>H</kbd></span></button>' : ''}
      </nav>
      <div class="row extras">
        ${m.share ? '<button data-r="share">Copy the share line</button>' : ''}
        ${m.replay ? '<button data-r="replay">Watch the replay</button>' : ''}
        ${this.host.lastProof ? '<button data-r="proof">Keep the proof</button>' : ''}
      </div>
    </div>`;
    const act = {
      next: () => this.api.nextJob(), again: () => this.api.playAgain(), menu: () => this.api.toGameMenu(), hall: () => this.api.toHall(),
      share: () => this.copyShare(m.share), replay: () => this.api.playReplay(m.replay), proof: () => this.keepProof(m),
    };
    for (const b of this.resultsEl.querySelectorAll('[data-r]')) b.addEventListener('click', () => act[b.dataset.r]());
    this.resultsEl.hidden = false;
    this.resultsEl.querySelector('[data-lead]').focus();
  }

  keepProof(m) {
    this.host.lastProof.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `pied-type-proof-${m.seed}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
  }

  hideResults() { this.resultsEl.hidden = true; this.resultsEl.replaceChildren(); this.lastModel = null; }
}

export function modeTag(e) {
  const t = [AI_NAME[e.ai] || 'Classic'];
  if (e.advance) t.push('-a');
  if (e.autoTeleport) t.push('-t');
  if (e.realTime) t.push('-r');
  if (e.autoBot) t.push('auto-bot');
  if (e.safeWait === false) t.push('original w');
  return t.join(' ');
}
