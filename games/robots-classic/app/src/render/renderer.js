// The stage: renderer, camera, light, and turn playback.
// The engine state drives everything: the host hands over the events of a
// turn and the frame after it; the stage turns them into motion, ink and
// pencil, and resolves when the turn has been shown.

import * as THREE from 'three';
import { clock } from './clock.js';
import { buildForme, cellX, cellZ } from './forme.js';
import { Sorts, PLAYER_H } from './sorts.js';
import { Marks, splat, droplet, PENCIL } from './marks.js';
import { Fx } from './fx.js';
import { Post } from './post.js';
import { Press } from './press.js';
export { printProof, printBite, warmProofPaper } from './proof.js';

const QUALITY = {
  high: { ratio: 2, shadow: 4096, shadows: true, post: true, fx: 1 },
  low: { ratio: 1, shadow: 2048, shadows: true, post: false, fx: 0.6 },
  lite: { ratio: 0.6, shadow: 1024, shadows: false, post: false, fx: 0.35, cheap: true },
};


// The two appearances are two lighting rigs on the same shop, not one
// derived from the other (owner decision 2026-12-12):
//   dark  — the night shop: a warm work lamp rakes from the upper left, the
//           compositor's lamp pools round you, the room falls into shadow;
//   light — the same shop at dawn: pale low sun through the window on the
//           right is the key (cooler than the night lamp's amber), long crisp
//           shadows rake across the sheet, blue sky fills them, the room is
//           lit evenly and the work lamp is only a small warm accent.
// setPressure() dims each rig from these values as the formes fill up.
const RIGS = {
  dark: {
    background: 0x0b0a09, fog: 0.011, exposure: 1.25, envIntensity: 0.55,
    key: { color: 0xffdcb4, intensity: 3.4, pos: [-38, 36, -24] },
    fill: { color: 0xa9bddb, intensity: 0.7, pos: [38, 22, 20] },
    hemi: { sky: 0x59606c, ground: 0x2a2119, intensity: 0.75 },
    lamp: { color: 0xffd9a8, intensity: 420 },
  },
  light: {
    background: 0xb3afa7, fog: 0.0035, exposure: 0.8, envIntensity: 0.42,
    key: { color: 0xfff0dc, intensity: 4.0, pos: [46, 24, -8] },
    fill: { color: 0xb2c4de, intensity: 0.55, pos: [-36, 20, 22] },
    hemi: { sky: 0xc9cdd3, ground: 0x7a6a52, intensity: 0.8 },
    lamp: { color: 0xffd6a0, intensity: 120 },
  },
};

export const FONT_TYPE = '"Alfa Slab One", "Rockwell", "Georgia", serif';

function makeEnvironment(renderer, dawn = false) {
  // the room as the metal sorts see it, for reflections only: dark with a
  // cool window and a warm lamp at night; at dawn the walls and the window
  // carry most of the light
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: dawn ? 0x4a4f58 : 0x0d0b09, side: THREE.BackSide }));
  scene.add(room);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(22, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.66, 0.85).multiplyScalar(dawn ? 3.2 : 1.6) }));
  win.position.set(29.9, 8, 6);
  win.rotation.y = -Math.PI / 2;
  scene.add(win);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.78, 0.52).multiplyScalar(dawn ? 3 : 9) }));
  lamp.position.set(-18, 16, -14);
  scene.add(lamp);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  return env;
}

export class Stage {
  constructor(canvas, { quality = 'high', palette = 'standard', reducedMotion = false, appearance = 'dark' } = {}) {
    this.appearance = RIGS[appearance] ? appearance : 'dark';
    this.canvas = canvas;
    this.q = QUALITY[quality] ? quality : 'high';
    this.palette = palette;
    this.reducedMotion = reducedMotion;
    this.timeScale = 1;
    this.margins = { top: 52, bottom: 46 };
    this.overlay = null;
    this.ghosts = [];
    this.transient = [];
    this.chain = 0;
    this.listeners = {};
    this.shake = 0;
    this.push = 0;
    this.pushTarget = new THREE.Vector3();
    this.idleFrames = 0;
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...a) { for (const f of this.listeners[ev] || []) f(...a); }

  async init() {
    const Q = QUALITY[this.q];
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.ratio));
    r.shadowMap.enabled = Q.shadows;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.25;
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = r;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0a09);
    scene.fog = new THREE.FogExp2(0x0b0a09, 0.011);
    this.scene = scene;

    // light: warm work lamp raking from the upper left, cool window fill
    const key = new THREE.DirectionalLight(0xffdcb4, 3.4);
    key.position.set(-38, 36, -24);
    key.castShadow = Q.shadows;
    key.shadow.mapSize.set(Q.shadow, Q.shadow);
    const sc = key.shadow.camera;
    sc.left = -38; sc.right = 38; sc.top = 22; sc.bottom = -22; sc.near = 10; sc.far = 120;
    key.shadow.bias = -0.0003;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3;
    scene.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xa9bddb, 0.7);
    fill.position.set(38, 22, 20);
    scene.add(fill);
    this.fill = fill;
    this.hemi = new THREE.HemisphereLight(0x59606c, 0x2a2119, 0.75);
    scene.add(this.hemi);
    // the compositor's lamp: a pool of warm light that follows you
    const lamp = new THREE.SpotLight(0xffd9a8, 420, 45, 0.3, 0.9, 2);
    lamp.position.set(0, 14, 4);
    lamp.castShadow = false;
    scene.add(lamp, lamp.target);
    this.key = key;
    this.lamp = lamp;
    this.lampBase = lamp.intensity;
    this.lampPos = new THREE.Vector3();
    this.envs = {};
    this.applyRig();

    this.camera = new THREE.PerspectiveCamera(24, 1, 1, 500);
    this.camBase = { pos: new THREE.Vector3(), target: new THREE.Vector3() };

    this.forme = buildForme(scene, this.q);
    this.sorts = new Sorts(scene, FONT_TYPE, this.palette);
    this.marks = new Marks(this.forme.marks, FONT_TYPE);
    this.pencil = PENCIL[this.palette];
    this.marks.setPalette(this.palette);
    this.fx = new Fx(scene, { onDroplet: (x, z, r) => { droplet(this.forme.stains, this.pencil, x, z, r); this.stainDirty = true; } });
    this.fx.scale = Q.fx;
    this.fx.calm = this.reducedMotion;
    this.post = Q.post ? new Post(r) : null;
    this.press = new Press(scene, this);

    if (Q.cheap) this.cheapen();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    // Compile every shader now, including the ones first used mid-game
    // (particles, the press), so a cold D3D11 compile never stalls a crash.
    const hidden = [this.press.cyl, this.press.sheet];
    this.press.dressStandIn();
    hidden.forEach((o) => { o.visible = true; });
    const counts = [this.fx.chips, this.fx.drops].map((m) => { const c = m.count; m.count = 1; return c; });
    // On High the scene is drawn into the post pass's linear target without tone mapping, and
    // three keys its programs on that: compile for the target the frames will really use.
    const tm = r.toneMapping;
    if (this.post) { r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.post.rt); }
    if (r.compileAsync) await r.compileAsync(scene, this.camera);
    else r.compile(scene, this.camera);
    r.toneMapping = tm;
    r.setRenderTarget(null);
    // one real draw builds what compiling alone does not (the shadow-depth variants)
    if (this.post) this.post.render(scene, this.camera); else r.render(scene, this.camera);
    hidden.forEach((o) => { o.visible = false; });
    [this.fx.chips, this.fx.drops].forEach((m, i) => { m.count = counts[i]; });
    this.last = clock.now();
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      // paused: nothing moves, but a change of look or size still redraws
      if (clock.paused) { if (this.dirty) this.draw(); } else if (!clock.manual) this.frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return this;
  }

  // Lite (no GPU): no reflections, Lambert shading, one ambient fill.
  cheapen() {
    const scene = this.scene;
    scene.environment = null;
    const conv = (m) => {
      if (!m || !(m.isMeshStandardMaterial)) return m;
      const l = new THREE.MeshLambertMaterial({ map: m.map, color: m.color, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, side: m.side, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, emissive: m.emissive, emissiveMap: m.emissiveMap });
      m.dispose();
      return l;
    };
    scene.traverse((o) => {
      if (!o.isMesh || o === this.press.sheetFront || o === this.press.sheetBack) return;
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    // keep the palette hooks pointing at the new ink materials
    const s = this.sorts;
    s.robotMat.ink = s.robotGlyph.material[0]; s.robotMat.inkWall = s.robotGlyph.material[1];
    s.playerMat.ink = s.player.children[1].material[0]; s.playerMat.inkWall = s.player.children[1].material[1];
    s.bandMat = s.band.material;
    this.fx.drops.material = conv(this.fx.drops.material);
    this.fx.chips.material = conv(this.fx.chips.material);
    this.applyRig();
  }

  // ------------------------------------------------------------ framing

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    if (this.post) this.post.setSize(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
    this.camera.aspect = w / h;
    this.frameCamera();
    this.dirty = true;
  }

  // Fit the chase (plus a margin) into the viewport between the top bar and
  // the footer, at a fixed product-shot pitch.
  frameCamera() {
    const cam = this.camera;
    const { outerW, outerH } = this.forme.size;
    const pitch = THREE.MathUtils.degToRad(this.pitch || 64);
    const h = this.canvas.clientHeight || window.innerHeight;
    const w = this.canvas.clientWidth || window.innerWidth;
    const top = 1 - (2 * this.margins.top) / h, bot = -1 + (2 * this.margins.bottom) / h;
    // The game menu keeps a column on the left. Rather than turn the camera (which would skew
    // the forme), shift the lens: render a window of a wider picture whose centre sits in the
    // middle of the free space, and fit the forme into that space.
    const L = this.margins.left || 0, R = this.margins.right || 0;
    if (L !== R) {
      // the virtual picture's centre lands in the middle of the free space between L and w - R
      const full = w + Math.abs(L - R);
      cam.aspect = full / h;
      cam.setViewOffset(full, h, R > L ? R - L : 0, 0, w, h);
    } else {
      cam.aspect = w / h;
      cam.clearViewOffset();
    }
    const left = -1 + (2 * L) / w, right = 1 - (2 * R) / w;
    const corners = [];
    // fit the forme and its furniture; the iron chase may run off the edges
    const fw = this.forme.size.W / 2 + 1.1, fh = this.forme.size.H / 2 + 1.1;
    for (const x of [-fw, fw]) for (const z of [-fh, fh]) corners.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 1.1, z));
    let tz = 0, tx = 0, d = 110;
    const v = new THREE.Vector3();
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    for (let it = 0; it < 40; it++) {
      cam.position.set(tx, Math.sin(pitch) * d, tz + Math.cos(pitch) * d);
      cam.lookAt(tx, 0, tz);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of corners) { v.copy(c).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const sx = (x1 - x0) / (right - left - 0.04), sy = (y1 - y0) / (top - bot - 0.02);
      const s = Math.max(sx, sy);
      d = Math.min(400, Math.max(20, d * Math.pow(s, 0.8)));
      // centre vertically between the bars: moving the target toward the
      // camera (+z) lifts the picture, so step against the error
      const mid = (y0 + y1) / 2, want = (top + bot) / 2;
      tz -= ((mid - want) * d * half / Math.sin(pitch)) * 0.6;
    }
    this.camBase.pos.copy(cam.position);
    this.camBase.target.set(tx, 0, tz);
    // a camera pulled back for the game menu would see the room's haze thicken; keep it as near
    this.fogScale = Math.min(1, 105 / d);
    this.scene.fog.density = RIGS[this.appearance].fog * this.fogScale;
  }

  // Glide the framing to new margins (the results sheet sliding in, the game menu's column).
  easeMargins(target, ms = 420) {
    if (this.reducedMotion || ms <= 0) { this.margins = { ...this.margins, ...target }; this.frameCamera(); this.dirty = true; return; }
    this.marginAnim = { from: { ...this.margins }, to: { ...this.margins, ...target }, t0: clock.now(), ms };
    this.dirty = true;
  }

  stepMargins(now) {
    const a = this.marginAnim;
    const k = Math.min(1, (now - a.t0) / a.ms), e = k * k * (3 - 2 * k);
    const m = {};
    for (const key of new Set([...Object.keys(a.from), ...Object.keys(a.to)])) m[key] = (a.from[key] || 0) + ((a.to[key] || 0) - (a.from[key] || 0)) * e;
    this.margins = m;
    this.frameCamera();
    if (k >= 1) this.marginAnim = null;
  }

  worldToScreen(y, x, h = 1) {
    const v = new THREE.Vector3(cellX(x), h, cellZ(y)).project(this.camera);
    const w = this.canvas.clientWidth, hh = this.canvas.clientHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * hh };
  }

  // Screen point -> square under it (or null).
  pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5), p)) return null;
    const x = Math.round(p.x + 30), y = Math.round(p.z + 11.5);
    if (x < 1 || x > 59 || y < 1 || y > 22) return null;
    return { y, x };
  }

  // ------------------------------------------------------------ settings

  setPalette(name) {
    this.palette = name;
    this.pencil = PENCIL[name];
    this.sorts.setPalette(name);
    this.marks.setPalette(name);
    this.fx.setInk(this.sorts.pal.robot);
    this.redrawOverlay();
  }

  setReducedMotion(on) { this.reducedMotion = on; this.fx.calm = on; this.shake = on ? 0 : this.shake; }

  // ------------------------------------------------------------ state

  // Show a frame instantly (new game, level start, replay scrub).
  setFrame(frame, { keepStains = false } = {}) {
    this.sorts.place(frame);
    this.frameNow = frame;
    if (!keepStains) {
      this.forme.stains.ctx.clearRect(0, 0, this.forme.stains.canvas.width, this.forme.stains.canvas.height);
      // heaps that already exist get their splats
      for (const h of frame.heaps) splat(this.forme.stains, this.pencil, h.x, h.y, 0.9 + Math.min(3, h.n) * 0.1, h.y * 64 + h.x);
      this.forme.stains.tex.needsUpdate = true;
      this.ghosts = [];
    }
    this.transient = [];
    this.fx.clear();
    this.press.hide();
    this.dirty = true;
    this.redrawOverlay();
  }

  // What the pencil shows between turns.
  setOverlay(o) {
    this.overlay = o;
    this.redrawOverlay();
  }

  redrawOverlay(now = clock.now()) {
    const m = this.marks;
    m.clear();
    const o = this.overlay;
    for (const g of this.ghosts) m.ghost(g.x, g.y, g.alpha);
    if (o && !this.anim) {
      if (o.danger) m.danger(o.danger, o.dangerAlpha, o.from);
      if (o.pred) m.preview(o.pred, { alpha: o.previewAlpha ?? 0.85, reveal: o.reveal || [], near: o.from });
      if (o.bait) m.bait(o.from, o.bait);
    }
    for (const t of this.transient) t.draw(m, now);
    m.commit();
    this.dirty = true;
  }

  // ------------------------------------------------------------ a turn

  // turn = { events, after (frame), speed (1 = normal, <1 faster), turn (int) }
  playTurn(turn) {
    const ev = turn.events;
    const mv = ev.find((e) => e.t === 'move');
    const tp = ev.find((e) => e.t === 'teleport');
    const rob = ev.find((e) => e.t === 'robots');
    const k = Math.max(0.15, turn.speed ?? 1) * (this.reducedMotion ? 0.7 : 1);
    const kills = rob ? rob.killed : 0;
    const big = kills >= 3 || (rob && rob.waiting && this.chain + kills >= 4 && kills > 0);
    const slow = big && !this.reducedMotion && turn.speed >= 0.4 ? Math.min(2.4, 1.3 + kills * 0.18) : 1;
    const now = clock.now();
    const player = tp ? { kind: 'teleport', from: tp.from, to: tp.to } : mv ? { kind: 'walk', from: mv.from, to: mv.to } : { kind: 'stay' };
    const playerDur = (tp ? (this.reducedMotion ? 0.25 : 0.95) : 0.2) * 1000 * k;
    const robotStart = now + (tp ? playerDur * 0.92 : mv ? 90 * k : 0);
    const robotDur = 240 * k * (big ? 1.25 : 1);
    const impact = 0.78;
    const fallDur = 330 * k * slow;
    const plan = {
      t0: now, turn: turn.turn || 0, player, playerDur,
      robots: rob ? rob.moves.map((m) => ({ ...m })) : [],
      robotStart, robotDur, impact, fallDur,
    };
    this.sorts.animate(plan);
    const tImpact = robotStart + robotDur * impact;
    const end = Math.max(now + playerDur, rob && rob.moves.length ? tImpact + (kills ? fallDur + 60 * k : robotDur * (1 - impact)) : now + playerDur);
    this.anim = { plan, end, crashesDone: false, rob, tImpact, slow, big, tp };
    if (tp) {
      this.ghosts.push({ y: tp.from.y, x: tp.from.x, alpha: 0.5, turns: 4 });
      const t0 = now;
      const dur = playerDur * 0.8;
      this.transient.push({ until: now + playerDur + 350, draw: (m, t) => m.moveMark(tp.from, tp.to, Math.min(1, (t - t0) / dur)) });
    }
    if (big && !this.reducedMotion) { this.push = 1; this.pushTarget.set(0, 0, 0); for (const c of rob.crashes) this.pushTarget.add(new THREE.Vector3(cellX(c.x), 0, cellZ(c.y))); this.pushTarget.divideScalar(Math.max(1, rob.crashes.length)); }
    this.emit('turnStart', { plan, rob, tp, big, slow });
    return new Promise((resolve) => { this.anim.resolve = resolve; });
  }

  finishTurn() {
    const a = this.anim;
    if (!a) return;
    if (!a.crashesDone) this.doCrashes(a, clock.now());
    this.sorts.finish();
    this.anim = null;
    for (const g of this.ghosts) { g.turns--; g.alpha *= 0.62; }
    this.ghosts = this.ghosts.filter((g) => g.turns > 0);
    const done = a.resolve;
    this.redrawOverlay();
    done && done();
  }

  // Impact: ink, chips, dust, pencil, and the chain count.
  doCrashes(a, now) {
    a.crashesDone = true;
    const rob = a.rob;
    if (!rob || !rob.crashes.length) { if (rob && !rob.killed) this.chain = 0; return; }
    rob.crashes.forEach((c, n) => {
      const x = cellX(c.x), z = cellZ(c.y);
      this.fx.crash(x, z, c.members.length, c.onHeap);
      splat(this.forme.stains, this.pencil, c.x, c.y, c.onHeap ? 0.7 : 0.9 + c.members.length * 0.12, c.y * 64 + c.x + (this.chain + n) * 1000);
      const t0 = now + n * 40;
      this.transient.push({ until: now + 900, draw: (m, t) => m.deleatur(c.x, c.y, Math.max(0, Math.min(1, (t - t0) / 260)), c.x * 5 + c.y) });
      this.chain += c.members.length;
      this.emit('crash', { crash: c, chain: this.chain, index: n, at: this.worldToScreen(c.y, c.x, 1.2) });
    });
    this.forme.stains.tex.needsUpdate = true;
    this.shake = Math.min(1, 0.25 + rob.killed * 0.12) * (this.reducedMotion ? 0 : 1);
  }

  resetChain() { this.chain = 0; }

  // A promise on the animation clock (manual in screenshot runs).
  after(ms) {
    return new Promise((r) => { (this.timers ||= []).push({ at: clock.now() + ms, r }); this.dirty = true; });
  }

  // ------------------------------------------------------------ level change

  // Rising pressure: the room dims a step per level up to the 40-robot cap,
  // so by level 4 the lamp pool round you is most of the light.
  setPressure(level) {
    this.pressure = Math.min(Math.max(level, 1), 4) - 1; // 0..3
    const p = this.pressure, rig = RIGS[this.appearance];
    this.key.intensity = rig.key.intensity * (1 - p * 0.09);
    this.hemi.intensity = rig.hemi.intensity * (1 - p * (this.appearance === 'light' ? 0.06 : 0.12));
    this.lamp.intensity = this.lampBase = rig.lamp.intensity * (1 + p * 0.1);
    this.dirty = true;
  }

  setAppearance(mode) {
    if (!RIGS[mode] || mode === this.appearance) return;
    this.appearance = mode;
    this.applyRig();
  }

  applyRig() {
    const rig = RIGS[this.appearance];
    const r = this.renderer, scene = this.scene;
    scene.background.setHex(rig.background);
    scene.fog.color.setHex(rig.background);
    scene.fog.density = rig.fog * (this.fogScale ?? 1);
    const dawn = this.appearance === 'light';
    this.envs[this.appearance] ||= makeEnvironment(r, dawn);
    if (!QUALITY[this.q].cheap) scene.environment = this.envs[this.appearance];
    scene.environmentIntensity = rig.envIntensity;
    r.toneMappingExposure = rig.exposure;
    this.key.color.setHex(rig.key.color);
    this.key.position.set(...rig.key.pos);
    this.fill.color.setHex(rig.fill.color);
    this.fill.intensity = rig.fill.intensity;
    this.fill.position.set(...rig.fill.pos);
    this.hemi.color.setHex(rig.hemi.sky);
    this.hemi.groundColor.setHex(rig.hemi.ground);
    this.lamp.color.setHex(rig.lamp.color);
    this.setPressure((this.pressure ?? 0) + 1);
    if (QUALITY[this.q].cheap) this.hemi.intensity *= 1.4;
  }

  // Put the Death Proof away (new game, or the game-over strip closed).
  clearDeath({ keepKnock = false } = {}) {
    this.press.hide();
    this.dying = false;
    if (!keepKnock) this.sorts.knock = null;
    this.dirty = true;
  }

  levelTransition(frame, { reducedMotion = false } = {}) {
    this.clearDeath();
    this.transient = [];
    this.overlay = null;
    this.redrawOverlay();
    this.setPressure(frame.level);
    if (reducedMotion) {
      this.setFrame(frame);
      return this.after(250);
    }
    const now = clock.now();
    this.sorts.beginTransition(frame, now, {
      onLand: (y, x) => { this.fx.puff(cellX(x), cellZ(y), 3, 0.7); this.emit('land', { y, x }); },
    });
    this.fadeStains = { t0: now, dur: 600 };
    this.fx.clear();
    this.ghosts = [];
    return new Promise((r) => { this.transResolve = () => { this.frameNow = frame; this.redrawOverlay(); r(); }; });
  }

  // ------------------------------------------------------------ death

  // over = the engine's gameOver event; proofCanvas from printProof().
  async death(over, killers, proofCanvas, { reducedMotion = false, bite = null } = {}) {
    this.press.prepare(proofCanvas, bite);
    const now = clock.now();
    const from = killers[0] || { y: over.at.y - 1, x: over.at.x };
    this.sorts.knockPlayer(from, now);
    splat(this.forme.stains, { ...this.pencil, ink: this.pencil.black, inkDark: this.pencil.black }, over.at.x, over.at.y, 1.1, 991);
    splat(this.forme.stains, this.pencil, over.at.x, over.at.y, 0.7, 992);
    this.forme.stains.tex.needsUpdate = true;
    this.fx.crash(cellX(over.at.x), cellZ(over.at.y), 2, false);
    this.shake = reducedMotion ? 0 : 0.8;
    this.overlay = null;
    this.redrawOverlay();
    this.dying = true;
    await this.after(reducedMotion ? 60 : 520);
    await this.press.play(proofCanvas, { reducedMotion, bite });
    this.dying = false;
  }

  // A delivered job: no knock, no epitaph; the press pulls a clean proof of the forme.
  async pullProof(proofCanvas, { reducedMotion = false, bite = null } = {}) {
    this.press.prepare(proofCanvas, bite);
    this.overlay = null;
    this.redrawOverlay();
    this.dying = true;
    await this.after(reducedMotion ? 60 : 380);
    await this.press.play(proofCanvas, { reducedMotion, bite });
    this.dying = false;
  }

  // ------------------------------------------------------------ frame loop

  // Manual clock (screenshots, tests): advance by ms and draw one frame.
  step(ms) { clock.t += ms; this.dirty = true; this.frame(); }

  frame() {
    const t = clock.now();
    const dt = Math.max(0, Math.min(0.05, (t - this.last) / 1000));
    this.last = t;
    const now = t;
    const a = this.anim;
    let busy = false;
    if (a) {
      busy = true;
      if (!a.crashesDone && now >= a.tImpact) this.doCrashes(a, now);
      if (now >= a.end) this.finishTurn();
    }
    if (this.anim) this.sorts.flush(now);
    if (this.timers && this.timers.length) {
      busy = true;
      const due = this.timers.filter((x) => x.at <= now);
      this.timers = this.timers.filter((x) => x.at > now);
      for (const x of due) x.r();
    }
    if (this.sorts.trans) {
      busy = true;
      if (this.sorts.stepTransition(now) && this.transResolve) { const r = this.transResolve; this.transResolve = null; r(); }
    }
    if (this.sorts.knock) { this.sorts.flush(now); if (now - this.sorts.knock.t0 < 700) busy = true; }
    if (this.fadeStains) {
      const k = Math.min(1, (now - this.fadeStains.t0) / this.fadeStains.dur);
      this.forme.stains.mesh.material.opacity = 1 - k;
      if (k >= 1) {
        this.forme.stains.ctx.clearRect(0, 0, this.forme.stains.canvas.width, this.forme.stains.canvas.height);
        this.forme.stains.tex.needsUpdate = true;
        this.forme.stains.mesh.material.opacity = 1;
        this.fadeStains = null;
      }
      busy = true;
    }
    if (this.transient.length) {
      this.transient = this.transient.filter((x) => x.until > now);
      this.redrawOverlay(now);
      busy = true;
    }
    // Every landing ink drop dirties the stain canvas; uploading it is a canvas-to-GPU copy that
    // stalls the frame. While drops are still landing, upload at most every 90 ms; once they
    // have all landed, upload the last of them at once.
    if (this.stainDirty && (!this.fx.busy || now - (this.stainAt || 0) > 90)) {
      this.forme.stains.tex.needsUpdate = true;
      this.stainDirty = false;
      this.stainAt = now;
    }
    if (this.fx.busy) { this.fx.update(dt); busy = true; }
    if (this.press.update(dt, now)) busy = true;
    if (this.marginAnim) { this.stepMargins(now); busy = true; }

    // the lamp follows you, softly
    const pp = this.sorts.playerWorld(new THREE.Vector3());
    this.lampPos.lerp(pp, 1 - Math.exp(-dt * 6));
    this.lamp.position.set(this.lampPos.x - 2.5, 14, this.lampPos.z + 3.5);
    this.lamp.target.position.set(this.lampPos.x, 0.5, this.lampPos.z);
    this.lamp.target.updateMatrixWorld();

    // camera: base + chain push-in + shake
    const cam = this.camera;
    const target = this.camBase.target.clone();
    const pos = this.camBase.pos.clone();
    if (this.push > 0.001) {
      const p = this.pushEase = (this.pushEase || 0) + (this.push - (this.pushEase || 0)) * (1 - Math.exp(-dt * 4));
      target.lerp(this.pushTarget, 0.35 * p);
      pos.lerp(this.pushTarget.clone().add(new THREE.Vector3(0, 30, 22)), 0.18 * p);
      if (!this.anim) this.push *= Math.exp(-dt * 2.5);
      busy = true;
    }
    if (this.shake > 0.001) {
      const s = this.shake * 0.12;
      pos.x += (Math.random() - 0.5) * s; pos.y += (Math.random() - 0.5) * s; target.x += (Math.random() - 0.5) * s * 0.5;
      this.shake *= Math.exp(-dt * 9);
      busy = true;
    }
    cam.position.copy(pos);
    cam.lookAt(target);
    if (Math.abs(this.lampPos.x - pp.x) + Math.abs(this.lampPos.z - pp.z) > 0.01) busy = true;

    // render on demand: keep drawing while anything moves, then idle
    if (busy || this.dirty || this.idleFrames < 3) {
      if (!busy && !this.dirty) this.idleFrames++; else this.idleFrames = 0;
      this.draw();
    }
    this.emit('frame', dt);
  }

  draw() {
    this.dirty = false;
    if (this.post) this.post.render(this.scene, this.camera, { focus: this.pushEase || 0, focusPoint: this.pushTarget });
    else this.renderer.render(this.scene, this.camera);
    this.frames = (this.frames || 0) + 1;
    this.emit('drawn');
  }

  // Skip the rest of the current turn's animation (keys are waiting).
  skipAhead() {
    if (this.anim) { this.anim.end = Math.min(this.anim.end, clock.now()); }
    // skip the rest of the Death Proof: jump the press to its last frame
    if (this.press.anim) this.press.anim.t0 = clock.now() - this.press.anim.dur;
  }

  get animating() { return !!this.anim; }
}
