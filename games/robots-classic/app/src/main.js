// Pied Type — the hero-frame harness (prompt 16 §3 step 1). This is not the
// playable game yet: it boots the 3D stage on a staged board, exposes
// `window.__hero` so a screenshot script can arrange a scene, run a turn and
// trigger the Death Proof, and nothing else. The desk (career, chronicle,
// codex, quests), input handling and the Hall bridge are built in the next
// stage, once the owner has approved these frames.

import { newGame, advance, arrange as arrangeGame, frameOf, dangerMap, predictSteps } from './engine/game.js';
import { clock } from './render/clock.js';

const params = new URLSearchParams(location.search);
if (params.has('manual')) { clock.manual = true; clock.t = 1000; }

const canvas = document.getElementById('scene');
let game = newGame({ seed: Number(params.get('seed')) || 5, ai: params.get('ai') || 'classic', safeWait: params.get('w') !== 'risky' });
let stage = null;

async function boot() {
  const { Stage } = await import('./render/renderer.js');
  stage = new Stage(canvas, { quality: 'high', palette: 'standard', reducedMotion: false });
  await stage.init();
  stage.setFrame(frameOf(game));
  stage.setPressure(game.level);
  setTheme(document.documentElement.dataset.theme || 'dark');
  updateHud();
  window.__heroReady = true;
}

function updateHud() {
  const level = document.getElementById('level-pill');
  const score = document.getElementById('score-pill');
  if (level) level.textContent = `Level ${game.level}`;
  if (score) score.textContent = `Score ${game.score}`;
}

// Two genuinely different lighting designs, not one derived from the other:
//   dark  — the night shop. Almost everything comes from the compositor's
//           lamp; the hemisphere fill is kept low on purpose so the lamp's
//           pool of warm light actually reads as a pool, with the rest of
//           the forme falling into shadow toward the edges.
//   light — the workshop with every lamp on. The hemisphere fill is raised
//           well above the spot lamp's own contribution, so the floor is
//           lit evenly top to bottom and the "pool" mostly disappears —
//           that loss of pooling *is* the second mood, not a filter over
//           the first one. Tone-mapping exposure is kept modest in both:
//           pushed higher, it blows the cream paper texture out to flat
//           white before it ever reaches the screen.
function setTheme(mode) {
  document.documentElement.dataset.theme = mode;
  if (!stage) return;
  if (mode === 'light') {
    stage.scene.background.setHex(0x8f99a6);
    stage.scene.fog.color.setHex(0x8f99a6);
    stage.scene.fog.density = 0.004;
    stage.key.intensity = 2.2;
    stage.key.color.setHex(0xe7eeff);
    stage.hemi.intensity = 1.55;
    stage.hemi.color.setHex(0xd7dee6);
    stage.hemi.groundColor?.setHex(0x8b8f96);
    stage.lamp.intensity = stage.lampBase = 220;
    stage.renderer.toneMappingExposure = 1.0;
  } else {
    stage.scene.background.setHex(0x0a0807);
    stage.scene.fog.color.setHex(0x0a0807);
    stage.scene.fog.density = 0.015;
    stage.key.intensity = 3.4;
    stage.key.color.setHex(0xffdcb4);
    stage.hemi.intensity = 0.7;
    stage.hemi.color.setHex(0x463a28);
    stage.hemi.groundColor?.setHex(0x201810);
    stage.lamp.intensity = stage.lampBase = 520;
    stage.renderer.toneMappingExposure = 1.3;
  }
  stage.dirty = true;
  stage.step(0);
}

// Push the pencil-ghost preview and the danger hatching onto the overlay,
// the way the game will once its input layer exists.
function showOverlay() {
  if (!stage) return;
  const pred = predictSteps(game, game.my.y, game.my.x);
  stage.setOverlay({ danger: dangerMap(game), dangerAlpha: 0.8, from: game.my, pred, previewAlpha: 0.85 });
}

// Advance the manual clock in small steps, yielding to the microtask queue
// between each one. Stage's animations resolve through chained promises
// (a timer firing, then a `.then` that starts the next stage) — those
// continuations only run once the current synchronous job ends, so a plain
// `for` loop that never yields would step the clock past every deadline
// without ever letting the animation actually advance to its next stage.
async function pump(steps, chunk = 16) {
  for (let i = 0; i < steps; i++) {
    if (stage) stage.step(chunk);
    await Promise.resolve();
  }
}

async function runTurn(keyStr) {
  const queue = Array.from(keyStr, (c) => c.charCodeAt(0));
  const r = advance(game, () => (queue.length ? queue.shift() : null));
  if (r.status === 'blocked' || !stage) return r;
  const robots = r.events.find((e) => e.t === 'robots');
  const promise = stage.playTurn({ events: r.events, speed: 1, turn: game.turn });
  for (let i = 0; i < 200 && stage.animating; i++) { stage.step(16); await Promise.resolve(); }
  await promise;
  if (robots) showOverlay();
  updateHud();
  return r;
}

// Run `w` turns until the game ends, then play the Death Proof — the scene
// the prompt calls "the press rolling the forme, your last position printed".
async function runToDeath(maxTurns = 60) {
  let r;
  for (let i = 0; i < maxTurns; i++) {
    r = await runTurn('w');
    if (r.status === 'over') break;
  }
  const over = r.events.find((e) => e.t === 'gameOver');
  if (!over) return false;
  const killers = []; // the robot(s) that stepped onto your square this turn
  const { printProof, printBite, FONT_TYPE } = await import('./render/renderer.js');
  const frame = frameOf(game);
  const proof = printProof(frame, { font: FONT_TYPE, pal: { ink: '207,58,44', black: '20,18,16' }, meta: `Level ${frame.level} · Score ${frame.score}` });
  const bite = printBite(frame, { font: FONT_TYPE });
  const deathPromise = stage.death(over, killers, proof, { bite });
  await pump(400, 16); // ~6.4s manual time: covers the knock, the hit-stop and the full 2.4s press roll, with slack
  await deathPromise;
  return true;
}

window.__hero = {
  game,
  arrange(spec) {
    arrangeGame(game, spec);
    if (stage) { stage.setFrame(frameOf(game)); showOverlay(); }
    updateHud();
  },
  showOverlay,
  step(ms) { if (stage) stage.step(ms); },
  settle(ms = 1200, chunk = 16) { return pump(Math.ceil(ms / chunk), chunk); },
  turnNoWait(str) { return runTurn(str); },
  runToDeath,
  setTheme,
  ready: () => !!stage,
};

boot();
