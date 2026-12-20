// Pied Type — the host. It owns the game, feeds it keys and hands each turn to the views:
//   engine  (src/engine)   events per turn, exactly as the original's play_level runs
//   stage   (src/render)   the forme in 3D, animated
//   classic (classic.js)   the original 80 × 24 screen
//   audio   (audio.js)     synthesised sound
//   panels  (ui/panels.js) Open press setup, settings, help, hints, override, replays
//   screens (ui/screens.js) the game menu and its pages, pause, results
//   session (session.js)   the run around the game: career, Daily, records, the Hall
// Keys are queued like a terminal's typeahead and consumed by the engine as the original's
// getchar() would; the queue is flushed where the original calls flush_in() (a level start,
// after a teleport).

import {
  newGame, advance, tick, arrange as arrangeGame, predictSteps, dangerMap, simClone, simStep,
  setCheat, skipLevel, setLevel, overrideActive, liveRobots, screenRows, mustTelep, frameOf,
} from './engine/game.js';
import { runReplay } from './engine/replay.js';
import { hint } from './engine/hints.js';
import { translate, keyForDelta } from './input/keymap.js';
import { Classic } from './classic.js';
import { clock } from './render/clock.js';
import * as hall from './desk/hall.mjs';
import { loadSaved, save, migrate } from './desk/store.mjs';
import { Session } from './session.js';
import { Screens } from './ui/screens.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const MANUAL = params.has('manual');
if (MANUAL) { clock.manual = true; clock.t = 1000; }

// ------------------------------------------------------------- settings

migrate();
const systemReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)');

export const settings = {
  view: 'modern', preview: true, danger: true, palette: 'standard', contrast: false, quality: 'auto',
  sound: false, motion: 'system', jump: false, name: 'player', appearance: 'auto',
  ...loadSaved('settings', () => ({})),
};
for (const key of ['view', 'quality', 'palette']) if (params.get(key)) settings[key] = params.get(key);
if (params.get('contrast')) settings.contrast = params.get('contrast') === '1';
if (params.get('motion')) settings.motion = params.get('motion') === 'reduce' ? 'reduce' : 'full';
if (params.get('theme')) settings.appearance = params.get('theme');

export function saveSettings() { save('settings', settings); }

// The Hall's word wins over the system's while the game runs inside it.
const outside = { reduced: null, appearance: null, soundLevel: null };
export const reducedMotion = () =>
  settings.motion === 'reduce' || (settings.motion === 'system' && (outside.reduced ?? !!systemReduced?.matches));
export const appearance = () =>
  settings.appearance === 'light' || settings.appearance === 'dark'
    ? settings.appearance
    : outside.appearance ?? (systemDark && !systemDark.matches ? 'light' : 'dark');

// ------------------------------------------------------------- state

export const host = {
  game: null,
  stage: null,
  classic: null,
  audio: null,
  panels: null,
  screens: null,
  session: null,
  mode: 'desk', // desk | play | over | replay
  attract: false,
  paused: false,
  queue: [],
  pumping: false,
  hover: null,
  hintOn: false,
  lastHint: null,
  rtTimer: 0,
  gameOver: null,
  replaying: false,
  webgl: true,
  lastSpec: null,
};

const classic = new Classic($('#classic'), $('#term'), $('#cursor'));
host.classic = classic;

// ------------------------------------------------------------- boot

async function boot() {
  applyAppearance();
  applyBodyClasses();
  const fontReady = document.fonts
    ? Promise.race([
        Promise.all([
          document.fonts.load('64px "Alfa Slab One"', '+@*'),
          document.fonts.load('16px "IBM Plex Mono"'),
          document.fonts.load('600 32px "Caveat"'),
        ]),
        new Promise((r) => setTimeout(r, 2500)),
      ])
    : Promise.resolve();
  await fontReady;
  host.webgl = hasWebGL2();
  const quality = pickQuality();
  if (host.webgl) {
    try {
      const { Stage } = await import('./render/renderer.js');
      host.stage = new Stage($('#scene'), { quality, palette: paletteName(), reducedMotion: reducedMotion(), appearance: appearance() });
      await host.stage.init();
      host.stage.on('crash', onCrash);
      host.stage.on('land', ({ x }) => audible() && host.audio.land(x));
      host.stage.on('turnStart', (t) => audible() && host.audio.turnStart(t, host.game));
      // Key art for the Hall: the first frame of play drawn in this visit, sent in the same task
      // as the render call (a WebGL canvas may be cleared once the browser has shown it).
      host.stage.on('drawn', () => {
        if (host.posterSent || host.mode !== 'play' || host.attract || !host.game || host.game.turn < 1) return;
        host.posterSent = true;
        hall.offerPoster(host.stage.canvas);
      });
      host.quality = quality;
      const { warmProofPaper } = await import('./render/renderer.js');
      (window.requestIdleCallback ?? ((f) => setTimeout(f, 1500)))(() => warmProofPaper());
    } catch (err) {
      console.error('WebGL stage failed; the classic view takes over', err);
      host.stage = null;
      host.webgl = false;
    }
  }
  if (!host.webgl) { settings.view = 'classic'; document.body.classList.add('no-webgl'); }
  try {
    const { Sound } = await import('./audio.js');
    host.audio = new Sound(settings);
  } catch (err) { console.warn('audio unavailable', err); }
  const { Panels } = await import('./ui/panels.js');
  host.panels = new Panels(host, settings, { startFree, saveSettings, applySettings, setOverride, playReplay });
  host.session = new Session(host, settings);
  host.screens = new Screens(host, settings, {
    startJob, startDaily, openPress: () => host.panels.open('setup'), startFree, playReplay,
    resume, toGameMenu, toHall, playAgain, nextJob, applySettings, saveSettings,
  });
  bindInput();
  bindHall();
  applySettings();
  window.addEventListener('resize', layout);
  layout();
  const start = params.get('start');
  if (start === 'free') startFree(optionsFromUrl());
  else if (start === 'daily') startDaily();
  else if (start === 'job') startJob(params.get('job'));
  else showDesk();
  window.__ready = true;
}

function hasWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

function pickQuality() {
  if (settings.quality !== 'auto') return settings.quality;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'lite';
  } catch { /* no renderer name: assume a GPU */ }
  return window.devicePixelRatio > 1.5 && Math.min(screen.width, screen.height) < 800 ? 'low' : 'high';
}

const paletteName = () => (settings.contrast ? 'contrast' : settings.palette);

function optionsFromUrl() {
  const o = {};
  if (params.get('w') === 'risky') o.safeWait = false;
  if (params.get('seed')) o.seed = Number(params.get('seed'));
  if (params.get('ai')) o.ai = params.get('ai');
  if (params.get('a')) o.startLevel = 4;
  if (params.get('t')) o.autoTeleport = true;
  if (params.get('A')) o.autoBot = true;
  if (params.get('r')) o.realTime = true;
  return o;
}

function bindHall() {
  hall.onHallPause(() => pause({ quiet: true }), () => { if (host.paused && host.pausedQuietly) resume(); });
  // Inside the Hall the sound follows its volume and mute, as every game there does; the
  // player's own m still works for the rest of the visit.
  hall.onHallSound((level) => {
    outside.soundLevel = level;
    if (!host.audio) return;
    host.audio.setLevel(level);
    if (!host.soundChosenHere) { settings.sound = level > 0; applySettings(); }
  });
  hall.onHallMotion((reduced) => { outside.reduced = reduced; applySettings(); });
  hall.onHallAppearance((mode) => { outside.appearance = mode; applyAppearance(); });
  systemReduced?.addEventListener?.('change', () => applySettings());
  systemDark?.addEventListener?.('change', () => applyAppearance());
}

// ------------------------------------------------------------- the desk and its attract game

// Behind the game menu the auto-bot plays quietly on the forme, so the menu sits on a live
// shop rather than a still. It never makes a sound, never reaches the records, and skips the
// press: when it is caught the forme is simply re-set.
export function showDesk(page = 'menu') {
  stopTimers();
  host.mode = 'desk';
  host.paused = false;
  clock.resume();
  host.gameOver = null;
  host.replaying = false;
  host.panels?.closeAll();
  host.screens.hidePause();
  host.screens.hideResults();
  document.body.classList.add('on-desk');
  document.body.classList.remove('playing');
  hall.setOnGameMenu(page === 'menu');
  host.screens.showDesk(page);
  layout();
  startAttract();
}

function startAttract() {
  host.attract = true;
  const seed = (Math.random() * 2 ** 31) >>> 0;
  host.game = newGame({ seed, autoBot: true, safeWait: true, ai: 'classic' });
  host.queue.length = 0;
  if (host.stage) {
    host.stage.clearDeath();
    host.stage.resetChain();
    host.stage.setPressure(host.game.level);
    host.stage.setFrame(frameOf(host.game));
    host.stage.setOverlay(null);
  }
  updateHud();
  if (!MANUAL) pump();
}

// ------------------------------------------------------------- runs

/** Starts any run: what the session should record and the engine's options. */
function beginRun(spec) {
  stopTimers();
  host.attract = false;
  host.mode = 'play';
  host.paused = false;
  clock.resume();
  host.lastSpec = spec;
  host.panels?.closeAll();
  host.screens.hideDesk();
  host.screens.hidePause();
  host.screens.hideResults();
  document.body.classList.remove('on-desk');
  document.body.classList.add('playing');
  hall.setOnGameMenu(false);
  layout();
  const seed = spec.options.seed ?? ((Math.random() * 2 ** 31) >>> 0);
  // The safe w is the page's default (owner decision, port ADR 005); the original's risky w is
  // one option away in the Open press.
  const opts = { safeWait: true, ...spec.options, seed, jump: settings.jump };
  host.game = newGame(opts);
  host.queue.length = 0;
  host.hintOn = false;
  host.gameOver = null;
  host.replaying = false;
  host.lastProof = null;
  host.session.begin(spec, host.game);
  if (host.stage) {
    host.stage.clearDeath();
    host.stage.resetChain();
    host.stage.setPressure(host.game.level);
    if (MANUAL || reducedMotion() || settings.view === 'classic') host.stage.setFrame(frameOf(host.game));
    else { host.stage.levelTransition(frameOf(host.game), {}); showSlug(host.game, []); }
  }
  if (audible()) host.audio.levelStart(host.game, true);
  host.panels.onGameStart(host.game);
  $('#badge').hidden = true;
  $('#b-hint').setAttribute('aria-pressed', 'false');
  afterChange();
  pump();
}

export function startFree(options = {}) {
  beginRun({ kind: 'free', name: 'Open press', options });
}

export function startJob(id) {
  const spec = host.session.jobSpec(id);
  if (spec) beginRun(spec);
  else showDesk('jobs');
}

export function startDaily() {
  beginRun(host.session.dailySpec());
}

function playAgain() {
  if (!host.lastSpec) return showDesk();
  if (host.lastSpec.kind === 'daily') return startDaily();
  beginRun(host.lastSpec);
}

function nextJob() {
  const spec = host.session.nextJobSpec();
  if (spec) beginRun(spec);
  else showDesk('jobs');
}

// ------------------------------------------------------------- the turn loop

const auto = (g) => g.waiting || g.running || g.count > 0 || g.opts.autoBot;

export async function pump() {
  if (host.pumping || !host.game || host.replaying || host.paused) return;
  host.pumping = true;
  try {
    for (let guard = 0; guard < 100000; guard++) {
      const g = host.game;
      if (g.phase !== 'play' || host.paused) break;
      if (host.mode === 'play' && host.session.finished) break;
      const wasAuto = auto(g);
      const cornered = host.attract ? false : mustTelep(g);
      const r = advance(g, () => (host.queue.length ? host.queue.shift() : null));
      noticeEvents(r.events);
      if (!host.attract) host.session.turn(r.events, g, { cornered });
      if (r.status === 'blocked') { idle(); break; }
      await showTurn(r, wasAuto || auto(g), g);
      if (host.game !== g) break;
      if (r.status === 'over' || r.status === 'quit') break;
      if (host.mode === 'play' && host.session.finished) break;
    }
  } finally {
    host.pumping = false;
  }
}

function noticeEvents(events) {
  if (host.attract) return;
  for (const e of events) {
    if (e.t === 'beep') {
      if (audible()) host.audio.beep(e.why);
      classic.bell();
      toast(
        e.why === 'unsafeWait' ? 'Not safe to wait: a sort is next to you'
          : e.why === 'unsafe' ? (e.dy === 0 && e.dx === 0 ? 'Not safe to stay: a sort is next to you' : 'That square is covered: a sort would reach you')
            : `${JSON.stringify(String.fromCharCode(e.c))} is not a command`,
      );
    } else if (e.t === 'prompt') {
      if (e.text) toast('Really quit?  y / n', 60000); else hideToast();
    } else if (e.t === 'countDropped') {
      toast('Run blocked: the rest of the count is dropped (the original would hang here)');
    } else if (e.t === 'waitStop') {
      toast('Wait stopped: a sort is about to reach you. Your move');
    }
  }
}

async function showTurn(r, isAuto, g) {
  const ev = r.events;
  const after = frameOf(g);
  const speed = speedFor(isAuto, g);
  const tp = ev.find((e) => e.t === 'teleport');
  if (tp) host.queue.length = 0; // flush_in() after a teleport (move.c:185)
  if (!host.attract) {
    updateClassic(tp ? { y: 22, x: 62, text: 'Teleport!' } : null);
    if (audible()) host.audio.turn(ev, g, speed);
    announce(ev, g);
  }
  const rob = ev.find((e) => e.t === 'robots');
  if (rob && !rob.killed) host.stage && host.stage.resetChain();
  if (host.stage && settings.view !== 'classic') {
    await host.stage.playTurn({ events: ev, speed, turn: g.turn });
  } else if (!(isAuto && g.opts.jump)) {
    await wait(tp ? 1000 : isAuto ? 90 : 0); // the original sleeps a second on a teleport
  }
  if (host.game !== g) return;
  const clear = ev.find((e) => e.t === 'levelClear');
  const over = ev.find((e) => e.t === 'gameOver');
  if (host.attract) {
    if (over) await attractCaught();
    else if (clear && host.stage) await host.stage.levelTransition(after, { reducedMotion: true });
    return;
  }
  if (clear && host.session.finished) { await delivered(ev, after); return; }
  if (clear) await levelChange(ev, after);
  if (over) await death(over, after, ev);
  if (ev.some((e) => e.t === 'quit')) finishRun('quit');
  if (!clear && !over && tp && host.stage) host.stage.setFrame(after, { keepStains: true });
  afterChange();
}

function speedFor(isAuto, g) {
  if (host.attract) return 0.8;
  if (isAuto && g.opts.jump) return 0.12;
  let s = isAuto ? 0.55 : 1;
  if (host.queue.length >= 2) s *= 0.5;
  if (reducedMotion()) s *= 0.8;
  return s;
}

async function attractCaught() {
  await wait(900);
  if (host.mode === 'desk' && host.attract) startAttract();
}

async function levelChange(ev, after) {
  const bonus = ev.filter((e) => e.t === 'bonus');
  const lv = ev.find((e) => e.t === 'level');
  host.queue.length = 0; // flush_in() at the start of play_level
  if (audible()) host.audio.levelClear(bonus);
  showSlug(host.game, bonus);
  if (host.stage && settings.view !== 'classic') {
    await host.stage.levelTransition(after, { reducedMotion: reducedMotion() });
  } else if (host.stage) { host.stage.setPressure(lv.level); host.stage.setFrame(after); }
  if (audible()) host.audio.levelStart(host.game, false);
}

// The job's last forme is cleared: the press pulls a clean proof of the forme as it stood, with
// the client's "passed" stamp instead of an epitaph.
async function delivered(ev, after) {
  host.queue.length = 0;
  stopTimers();
  const bonus = ev.filter((e) => e.t === 'bonus');
  if (audible()) host.audio.levelClear(bonus);
  const before = host.session.lastFormeFrame() ?? after;
  if (host.stage && settings.view !== 'classic') {
    const { printProof, printBite, FONT_TYPE } = await import('./render/renderer.js');
    const frame = { ...before, epitaph: null };
    host.lastProof = printProof(frame, { font: FONT_TYPE, pal: host.stage.pencil, stamp: 'PASSED', meta: proofMeta(host.game, before.level) });
    const bite = printBite(frame, { font: FONT_TYPE });
    await host.stage.pullProof(host.lastProof, { reducedMotion: reducedMotion(), bite });
  }
  finishRun('delivered');
}

async function death(over, after, ev = []) {
  host.queue.length = 0;
  stopTimers();
  if (audible()) host.audio.death(reducedMotion());
  const g = host.game;
  host.gameOver = { score: g.score, level: over.level, at: over.at };
  const rob = ev.find((e) => e.t === 'robots');
  const killers = rob ? rob.moves.filter((m) => m.fate === 'kill').map((m) => m.from) : [];
  if (host.stage) {
    const { printProof, printBite, FONT_TYPE } = await import('./render/renderer.js');
    const cheated = g.cheated || overrideActive(g);
    host.lastProof = printProof({ ...after, epitaph: over.at }, {
      font: FONT_TYPE, pal: host.stage.pencil, stamp: cheated ? 'CHEATED' : null, meta: proofMeta(g, over.level),
    });
    const bite = printBite({ ...after, epitaph: over.at }, { font: FONT_TYPE });
    if (settings.view !== 'classic') await host.stage.death(over, killers, host.lastProof, { reducedMotion: reducedMotion(), bite });
  }
  finishRun('over');
}

function proofMeta(g, level) {
  const name = host.session.label();
  return `${name ? `${name} · ` : ''}forme ${level} · score ${g.score} · seed ${g.opts.seed}${g.opts.ai !== 'classic' ? ` · ${g.opts.ai === 'hunter' ? 'hunter-killer' : 'coordinated'}` : ''}`;
}

function finishRun(how) {
  if (host.mode !== 'play') return;
  stopTimers();
  host.mode = 'over';
  host.hover = null;
  hideToast();
  host.panels.closeAll();
  const model = host.session.finish(how, host.game);
  if (!model) return;
  if (host.stage && how === 'quit') host.stage.setOverlay(null);
  host.screens.showResults(model);
  // slide the forme (and a printed proof) into the space left of the results sheet
  if (host.stage && window.innerWidth > 900) {
    const sheet = $('#results').getBoundingClientRect();
    host.stage.easeMargins({ right: window.innerWidth - sheet.left + 16 });
  }
  afterChange();
}

function idle() {
  afterChange();
  const g = host.game;
  clearTimeout(host.rtTimer);
  if (g.opts.realTime && g.phase === 'play' && !host.paused && host.mode === 'play') {
    host.rtTimer = setTimeout(async () => {
      if (host.pumping || host.paused || host.game !== g || g.phase !== 'play') return;
      const cornered = mustTelep(g);
      const r = tick(g);
      if (r.ignored) return;
      host.session.turn(r.events, g, { cornered });
      host.pumping = true;
      try { await showTurn(r, false, g); } finally { host.pumping = false; }
      pump();
    }, 3000);
  }
}

function stopTimers() {
  clearTimeout(host.rtTimer);
}

function afterChange() {
  updateHud();
  updateClassic();
  refreshOverlay();
  if (host.panels) host.panels.refresh(host.game);
}

// ------------------------------------------------------------- pause

export function pause({ quiet = false } = {}) {
  if (host.mode !== 'play' || host.paused) return;
  host.paused = true;
  host.pausedQuietly = quiet;
  clock.pause();
  clearTimeout(host.rtTimer);
  host.audio?.suspend?.();
  if (!quiet) host.screens.showPause();
}

export function resume() {
  if (!host.paused) return;
  host.paused = false;
  host.pausedQuietly = false;
  host.screens.hidePause();
  clock.resume();
  host.audio?.resume?.();
  pump();
  if (!host.pumping) idle();
}

/** Leaves the run for the game menu; a run still going counts as a quit (asked first). */
async function toGameMenu() {
  if (host.mode === 'play' && !(await host.screens.confirmLeave('menu'))) return;
  if (host.mode === 'play') host.session.abandon(host.game);
  if (host.replaying) host.panels.close('replay');
  showDesk();
}

async function toHall() {
  if (host.mode === 'play' && !(await host.screens.confirmLeave('hall'))) return;
  if (host.mode === 'play') host.session.abandon(host.game);
  hall.leaveForHall();
}

// ------------------------------------------------------------- views

function updateClassic(overlay = null) {
  if (settings.view === 'modern' && host.webgl) return;
  const g = host.game;
  if (!g) return;
  let rows = screenRows(g);
  if (host.gameOver && host.panels.classicScores) rows = host.panels.classicScores(rows);
  classic.show(rows, { y: g.scr.y, x: g.scr.x, visible: g.phase === 'play' && g.awaitingKey }, overlay);
}

function refreshOverlay() {
  const st = host.stage, g = host.game;
  if (!st || !g) return;
  if (g.phase !== 'play' || host.attract || host.mode !== 'play') { st.setOverlay(null); return; }
  let py = g.my.y, px = g.my.x;
  if (host.hover) { py = host.hover.y; px = host.hover.x; }
  const o = { from: { ...g.my } };
  if (settings.danger) o.danger = dangerMap(g);
  if (settings.preview) {
    o.pred = predictSteps(g, py, px);
    const n = g.cheats.revealTurns;
    if (n > 0) {
      const sim = simClone(g);
      sim.my.y = py; sim.my.x = px;
      simStep(sim, 0, 0, { checked: false });
      o.reveal = [];
      for (let k = 1; k < n + 1 && sim.numRobots > 0 && !sim.dead; k++) {
        o.reveal.push(predictSteps(sim, sim.my.y, sim.my.x));
        simStep(sim, 0, 0, { checked: false });
      }
    }
  }
  if (host.hintOn) {
    host.lastHint = hint(g);
    if (host.lastHint && host.lastHint.bait) o.bait = host.lastHint.bait;
    host.session.hinted();
  }
  st.setOverlay(o);
}

function updateHud() {
  const g = host.game;
  if (!g || host.attract) return;
  const lv = g.phase === 'over' ? g.level - 1 : g.level;
  // a delivered job stops on the forme it finished; the engine has already locked up the next
  const done = host.session.finished;
  $('#f-level').textContent = done ? `Forme ${lv - 1} · delivered` : `Forme ${lv}`;
  $('#f-robots').textContent = done ? '' : `${g.numRobots} sort${g.numRobots === 1 ? '' : 's'}`;
  $('#f-score').textContent = `Score ${g.score}`;
  $('#f-goal').textContent = host.session.goalLine(g);
  $('#f-wait').textContent = g.phase !== 'play' ? '' : g.waiting ? `waiting · bonus ${g.waitBonus}` : g.waitBonus ? `bonus ${g.waitBonus}` : '';
  $('#f-count').textContent = g.gm === 'digits' || (g.count > 0 && !host.pumping) ? `${g.count}_` : '';
  const tags = [];
  if (g.opts.ai !== 'classic') tags.push(g.opts.ai === 'hunter' ? 'Hunter-killer' : 'Coordinated');
  if (g.opts.startLevel > 1) tags.push('-a');
  if (g.opts.autoTeleport) tags.push('-t');
  if (g.opts.realTime) tags.push('-r');
  if (g.opts.autoBot) tags.push('auto-bot');
  if (!g.opts.safeWait) tags.push('original w');
  tags.push(`seed ${g.opts.seed}`);
  $('#f-mode').textContent = tags.join(' · ');
  $('#job-line').innerHTML = host.session.jobLine();
  $('#badge').hidden = !overrideActive(g) && !g.cheated;
}

function applyBodyClasses() {
  const b = document.body;
  b.classList.remove('view-modern', 'view-classic', 'view-split');
  b.classList.add(`view-${host.webgl === false ? 'classic' : settings.view}`);
  b.classList.toggle('hc', settings.contrast);
  b.classList.toggle('pal-colorblind', settings.palette === 'colorblind');
  b.classList.toggle('reduce-motion', reducedMotion());
}

function applyAppearance() {
  const mode = appearance();
  document.documentElement.dataset.theme = mode;
  if (host.stage) host.stage.setAppearance(mode);
}

export function applySettings() {
  applyBodyClasses();
  applyAppearance();
  if (host.stage) {
    host.stage.setPalette(paletteName());
    host.stage.setReducedMotion(reducedMotion());
  }
  if (host.audio) host.audio.setEnabled(settings.sound);
  $('#b-view').textContent = { modern: 'Forme', classic: 'Classic', split: 'Split' }[settings.view];
  $('#b-preview').setAttribute('aria-pressed', String(settings.preview));
  $('#b-sound').setAttribute('aria-pressed', String(settings.sound));
  $('#b-sound').textContent = settings.sound ? 'Sound on' : 'Sound off';
  layout();
  afterChange();
}

function resultsMargin() {
  const el = $('#results');
  if (el.hidden || window.innerWidth <= 900) return 0;
  return window.innerWidth - el.getBoundingClientRect().left + 16;
}

function layout() {
  const box = $('#classic');
  const w = window.innerWidth, h = window.innerHeight;
  if (settings.view === 'classic' || !host.webgl) classic.fit(Math.min(w - 24, 1400), h - 130);
  else if (settings.view === 'split') classic.fit(w - 24, h * 0.43 - 56);
  if (host.stage) {
    host.stage.margins = document.body.classList.contains('on-desk')
      ? { top: 40, bottom: 40, left: w > 900 ? Math.min(w * 0.42, 760) : 0, right: 24 }
      : settings.view === 'split' ? { top: 6, bottom: 6 } : { top: 60, bottom: 58, right: resultsMargin() };
    host.stage.resize();
  }
  box.style.transform = settings.view === 'classic' ? 'translate(-50%, -50%)' : settings.view === 'split' ? 'translateX(-50%)' : '';
  updateClassic();
}

// ------------------------------------------------------------- input

function bindInput() {
  window.addEventListener('keydown', onKey);
  const cv = $('#scene');
  cv.addEventListener('pointermove', (e) => {
    const g = host.game;
    if (!host.stage || !g || g.phase !== 'play' || host.mode !== 'play' || host.paused) return;
    const c = host.stage.pick(e.clientX, e.clientY);
    const near = c && Math.max(Math.abs(c.y - g.my.y), Math.abs(c.x - g.my.x)) <= 1 ? c : null;
    if ((near && (!host.hover || near.y !== host.hover.y || near.x !== host.hover.x)) || (!near && host.hover)) {
      host.hover = near;
      cv.classList.toggle('aiming', !!near);
      if (!host.pumping) refreshOverlay();
    }
  });
  cv.addEventListener('pointerleave', () => { if (host.hover) { host.hover = null; refreshOverlay(); } });
  cv.addEventListener('click', (e) => {
    const g = host.game;
    if (!host.stage || !g || g.phase !== 'play' || host.mode !== 'play' || host.paused) return;
    const c = host.stage.pick(e.clientX, e.clientY);
    if (!c) return;
    const k = keyForDelta(c.y - g.my.y, c.x - g.my.x);
    if (k) feed(k.charCodeAt(0));
  });
  for (const b of document.querySelectorAll('[data-key]')) b.addEventListener('click', () => feed(b.dataset.key.charCodeAt(0)));
  $('#b-pause').addEventListener('click', () => pause());
  $('#b-view').addEventListener('click', () => ui('view'));
  $('#b-preview').addEventListener('click', () => ui('preview'));
  $('#b-sound').addEventListener('click', () => ui('mute'));
  $('#b-help').addEventListener('click', () => ui('help'));
  $('#b-hint').addEventListener('click', () => ui('hints'));
}

function onKey(e) {
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.key !== 'Escape') return;
  if (host.screens.handleKey(e)) return; // the desk, pause, results and confirmations
  if (host.mode !== 'play' && host.mode !== 'replay') return;
  const panelOpen = host.panels.isOpen();
  if (e.key === 'Escape' && !panelOpen && host.mode === 'play') {
    e.preventDefault();
    const g = host.game;
    // ESC still cancels a count, as in the original; otherwise it pauses
    if (g && (g.gm === 'digits' || g.count > 0 || g.gm === 'query')) feed(27);
    else pause();
    return;
  }
  const t = translate(e, { panelOpen });
  if (!t) return;
  e.preventDefault();
  if (host.audio && settings.sound) host.audio.unlock();
  if (t.ui) { ui(t.ui); return; }
  if (host.mode !== 'play') return;
  if (host.stage && host.stage.dying) { host.stage.skipAhead(); return; }
  feed(t.game);
}

export function feed(byte) {
  const g = host.game;
  if (!g || g.phase !== 'play' || host.replaying || host.paused || host.mode !== 'play') return;
  if (host.queue.length < 24) host.queue.push(byte);
  if (host.stage && host.stage.animating && host.queue.length > 1) host.stage.skipAhead();
  pump();
}

function ui(action) {
  switch (action) {
    case 'view': {
      const order = host.webgl ? ['modern', 'classic', 'split'] : ['classic'];
      settings.view = order[(order.indexOf(settings.view) + 1) % order.length];
      saveSettings();
      applySettings();
      break;
    }
    case 'preview': settings.preview = !settings.preview; saveSettings(); applySettings(); break;
    case 'mute': host.soundChosenHere = true; settings.sound = !settings.sound; saveSettings(); applySettings(); if (settings.sound && host.audio) host.audio.unlock(); break;
    case 'hints':
      if (!host.session.allows('hints')) { toast('No hints on the Daily Sheet: everyone sets it bare'); break; }
      host.hintOn = !host.hintOn;
      $('#b-hint').setAttribute('aria-pressed', String(host.hintOn));
      host.panels.toggle('hints', host.hintOn);
      refreshOverlay();
      break;
    case 'override':
      if (!host.session.allows('override')) { toast('The Override is shut on the Daily Sheet'); break; }
      host.panels.toggle('override');
      break;
    case 'help': host.panels.toggle('help'); break;
    case 'status': announceStatus(); break;
    case 'close': host.panels.closeAll(); if (host.hintOn) ui('hints'); break;
  }
}

// ------------------------------------------------------------- override

function setOverride(key, value) {
  const g = host.game;
  if (!g || g.phase !== 'play' || host.mode !== 'play') return;
  host.session.cheated();
  if (key === 'skipLevel' || key === 'setLevel') {
    const r = key === 'skipLevel' ? skipLevel(g) : setLevel(g, value);
    if (host.stage) host.stage.setFrame(frameOf(g));
    host.queue.length = 0;
    if (r && r.status === 'over') death(r.events.find((e) => e.t === 'gameOver'), frameOf(g));
  } else setCheat(g, key, value);
  afterChange();
}

// ------------------------------------------------------------- replays

function playReplay(rep) {
  if (!rep) return;
  stopTimers();
  host.attract = false;
  host.mode = 'replay';
  host.replaying = true;
  host.screens.hideDesk();
  host.screens.hideResults();
  document.body.classList.remove('on-desk');
  document.body.classList.add('playing', 'replaying');
  hall.setOnGameMenu(false);
  layout();
  host.panels.replayViewer(runReplay(rep), rep, () => {
    document.body.classList.remove('replaying');
    showDesk('records');
  });
}

// ------------------------------------------------------------- feedback

// The level card: a slug of type set above the forme while it is re-set.
let slugTimer = 0;
function showSlug(g, bonus) {
  const el = $('#slug');
  if (!el) return;
  const n = g.numRobots;
  el.innerHTML = `<span class="lv">Forme ${g.level}</span><span class="n">${n} sorts</span>` +
    bonus.map((b) => `<span class="b">${b.kind === 'wait' ? 'Wait' : 'Advance'} bonus +${b.amount}</span>`).join('') +
    (n >= 40 ? '<span class="full">full forme</span>' : '');
  el.classList.add('on');
  clearTimeout(slugTimer);
  slugTimer = setTimeout(() => el.classList.remove('on'), reducedMotion() ? 1400 : 2200);
}

let toastTimer = 0;
export function toast(text, ms = 1800) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}
function hideToast() { $('#toast').classList.remove('on'); }

let comboTimer = 0;
function onCrash(evt) {
  if (host.attract) return;
  const { chain, at } = evt;
  const el = $('#combo');
  if (chain >= 2) {
    el.innerHTML = `×${chain}${chain >= 6 ? '<small>stet!</small>' : ''}`;
    el.style.left = `${at.x}px`;
    el.style.top = `${at.y}px`;
    el.classList.add('on');
    clearTimeout(comboTimer);
    comboTimer = setTimeout(() => el.classList.remove('on'), 1300);
  }
  if (audible()) host.audio.crash(evt);
  // the count drops as the sorts hit, not when the turn's animation ends
  if (evt.index === 0) updateHud();
}

const audible = () => !!host.audio && !host.attract;

function announce(ev, g) {
  const parts = [];
  const mv = ev.find((e) => e.t === 'move');
  if (mv) parts.push(`moved ${dirName(mv.to.y - mv.from.y, mv.to.x - mv.from.x)}`);
  if (ev.some((e) => e.t === 'teleport')) parts.push('teleported');
  const rob = ev.find((e) => e.t === 'robots');
  if (rob && rob.killed) parts.push(`${rob.killed} sort${rob.killed > 1 ? 's' : ''} wrecked`);
  if (ev.some((e) => e.t === 'levelClear')) parts.push('forme cleared');
  if (ev.some((e) => e.t === 'gameOver')) parts.push('a sort caught you');
  if (parts.length) $('#live').textContent = `${parts.join(', ')}. ${g.numRobots} left, score ${g.score}.`;
}

function dirName(dy, dx) {
  return { '-1,-1': 'up-left', '-1,0': 'up', '-1,1': 'up-right', '0,-1': 'left', '0,1': 'right', '1,-1': 'down-left', '1,0': 'down', '1,1': 'down-right' }[`${dy},${dx}`] || 'nowhere';
}

function announceStatus() {
  const g = host.game;
  if (!g) return;
  const near = liveRobots(g).map((r) => ({ ...r, d: Math.max(Math.abs(r.y - g.my.y), Math.abs(r.x - g.my.x)) })).sort((a, b) => a.d - b.d).slice(0, 3);
  const txt = `Forme ${g.level}, ${g.numRobots} sorts, score ${g.score}. You are at row ${g.my.y}, column ${g.my.x}. ` +
    near.map((r) => `A sort ${r.d} square${r.d > 1 ? 's' : ''} ${dirName(Math.sign(r.y - g.my.y), Math.sign(r.x - g.my.x))}`).join('. ') + '.';
  $('#live').textContent = txt;
  toast(txt, 4000);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------- test and capture hooks

window.__pied = {
  host, settings, clock, startFree, startJob, startDaily, showDesk, feed, pump, frameOf, pause, resume,
  arrange(spec) {
    arrangeGame(host.game, spec);
    if (host.stage) host.stage.setFrame(frameOf(host.game));
    afterChange();
  },
  keys(str) { for (const c of str) host.queue.push(c.charCodeAt(0)); return pump(); },
  // one engine turn without waiting for its animation (screenshots)
  turnNoWait(str) {
    for (const c of str) host.queue.push(c.charCodeAt(0));
    const g = host.game;
    const cornered = mustTelep(g);
    const r = advance(g, () => (host.queue.length ? host.queue.shift() : null));
    noticeEvents(r.events);
    host.session.turn(r.events, g, { cornered });
    if (r.status !== 'blocked' && host.stage) return host.stage.playTurn({ events: r.events, speed: 1, turn: g.turn });
    return null;
  },
  step(ms) { if (host.stage) host.stage.step(ms); },
  // Manual clock: step it in small chunks, yielding between them so the turn loop, the press
  // and the level changes (all promise chains on that clock) carry on as they would live.
  async settle(ms = 1000, chunk = 16) {
    for (let t = 0; t < ms; t += chunk) {
      if (host.stage) host.stage.step(chunk);
      await new Promise((r) => setTimeout(r, 0));
    }
  },
  setView(v) { settings.view = v; applySettings(); },
  setTheme(mode) { settings.appearance = mode; applyAppearance(); },
  ui,
  refresh: afterChange,
};

boot();
