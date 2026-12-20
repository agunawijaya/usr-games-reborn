// Sound, synthesised with Web Audio (port ADR 002: no audio files).
// Muted by default; the first unmute also unlocks the AudioContext.
//
// The composing room at night:
//   bed      — room tone, a slow wall clock, and a low pressure drone that
//              swells as robots close in and as the level fills toward 40
//   you      — a maple sort: a dry wooden "tock"
//   robots   — lead sorts: a shower of tiny metallic ticks, brighter and
//              louder the nearer the closest one is
//   crashes  — robot + robot: a sharp double clack with a ringing tail,
//              pitched up a pentatonic step for every crash in a chain;
//              robot + scrap: a dull thunk and a rattle
//   teleport — pencil scratch, lift, drop
//   level    — a counter bell, then the new lead dropping in
//   death    — the press: a sub-bass thump, the cylinder's rumble, paper
//   refusal  — a soft knock (the original's ^G bell)

const PENTA = [0, 2, 4, 7, 9];

export class Sound {
  constructor(settings) {
    this.settings = settings;
    this.enabled = !!settings.sound;
    this.ctx = null;
    this.ready = false;
    this.level = 1; // the Hall's master level; 1 when the game runs on its own
  }

  // The Hall's volume and mute, as a multiplier on the designed mix.
  setLevel(level) {
    this.level = Math.max(0, Math.min(1, level));
    if (this.ctx) this.master.gain.setTargetAtTime(this.enabled ? 0.8 * this.level : 0, this.ctx.currentTime, 0.08);
  }

  // Paused: the room falls silent and picks up where it was on resume.
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.enabled && this.ctx.state === 'suspended') this.ctx.resume(); }

  // Create the graph on the first user gesture.
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.8 * this.level;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(ctx.destination);
      this.noise = this.makeNoise(2);
      this.brown = this.makeNoise(4, true);
      this.buildBed();
      this.ready = true;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    if (on) this.unlock();
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(on ? 0.8 * this.level : 0, t, 0.08);
    }
  }

  get on() { return this.enabled && this.ready && this.ctx.state === 'running'; }

  makeNoise(seconds, brown = false) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }

  src(buf, loop = false) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = loop;
    return s;
  }

  // ------------------------------------------------------------ the bed

  buildBed() {
    const ctx = this.ctx;
    // room tone
    const room = this.src(this.brown, true);
    const rf = ctx.createBiquadFilter();
    rf.type = 'lowpass';
    rf.frequency.value = 380;
    const rg = ctx.createGain();
    rg.gain.value = 0.05;
    room.connect(rf).connect(rg).connect(this.master);
    room.start();
    // pressure drone: two detuned sines and a filtered saw
    this.drone = ctx.createGain();
    this.drone.gain.value = 0;
    const df = ctx.createBiquadFilter();
    df.type = 'lowpass';
    df.frequency.value = 220;
    this.droneFilter = df;
    for (const [f, type, g] of [[55, 'sine', 0.5], [55.4, 'sine', 0.4], [82.4, 'sawtooth', 0.12]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og).connect(df);
      o.start();
    }
    df.connect(this.drone).connect(this.master);
    // the wall clock: tick, tock, once a second
    const clockTick = () => {
      if (!this.ctx) return;
      if (this.on) this.click(this.ctx.currentTime, this.tickTock ? 1500 : 1250, 0.012, 0.03);
      this.tickTock = !this.tickTock;
    };
    this.clockTimer = setInterval(clockTick, 1000);
  }

  setPressure(level, nearest) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const base = 0.02 + Math.min(level, 4) * 0.018;
    const near = nearest <= 1 ? 0.12 : nearest === 2 ? 0.08 : nearest <= 4 ? 0.03 : 0;
    this.drone.gain.setTargetAtTime(base + near, t, 0.4);
    this.droneFilter.frequency.setTargetAtTime(180 + near * 2200 + Math.min(level, 4) * 25, t, 0.4);
  }

  // ------------------------------------------------------------ voices

  env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  panner(x) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, (x - 30) / 34));
    return p;
  }

  // a filtered noise click
  click(t, freq, dur, gain, q = 3, out = this.master) {
    const ctx = this.ctx;
    const s = this.src(this.noise);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, 0.001, gain, dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 1.5, dur + 0.05);
  }

  tone(t, freq, dur, gain, type = 'sine', out = this.master, glide = 0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
    const g = ctx.createGain();
    this.env(g, t, 0.002, gain, dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // metal bar ring: inharmonic partials
  ring(t, f, dur, gain, out) {
    [[1, 1], [2.76, 0.45], [5.4, 0.22], [8.93, 0.1]].forEach(([k, a]) => this.tone(t, f * k, dur / k ** 0.3, gain * a, 'sine', out));
  }

  woodTock(t, gain = 0.3, x = 30) {
    const p = this.panner(x);
    p.connect(this.master);
    const k = 0.96 + Math.random() * 0.08;
    this.tone(t, 560 * k, 0.06, gain, 'sine', p, 0.85);
    this.tone(t, 1180 * k, 0.03, gain * 0.35, 'triangle', p);
    this.click(t, 2400 * k, 0.012, gain * 0.5, 2, p);
  }

  leadTick(t, gain, bright, x) {
    const p = this.panner(x);
    p.connect(this.master);
    this.click(t, 3200 + bright * 2600 + Math.random() * 500, 0.008, gain, 6, p);
    this.tone(t, 2900 + bright * 1400 + Math.random() * 300, 0.025, gain * 0.25, 'sine', p);
  }

  // ------------------------------------------------------------ game hooks

  // The stage is about to animate a turn: time the steps to its motion.
  turnStart({ plan }, game) {
    if (!this.on || !game) return;
    const now = performance.now(), t0 = this.ctx.currentTime;
    const at = (ms) => t0 + Math.max(0, (ms - now) / 1000);
    if (plan.player.kind === 'walk') this.woodTock(at(plan.t0 + plan.playerDur * 0.8), 0.28, plan.player.to.x);
    if (plan.player.kind === 'teleport') this.teleport(at(plan.t0), plan.playerDur / 1000, plan.player.to.x);
    const moves = plan.robots;
    if (!moves.length) return;
    let near = 99;
    for (const m of moves) near = Math.min(near, Math.max(Math.abs(m.to.y - game.my.y), Math.abs(m.to.x - game.my.x)));
    const bright = near <= 1 ? 1 : near <= 3 ? 0.6 : near <= 6 ? 0.3 : 0.05;
    const n = Math.min(moves.length, 14);
    const gain = (0.05 + bright * 0.05) / Math.sqrt(n / 4 + 1);
    for (let k = 0; k < n; k++) {
      const m = moves[Math.floor((k / n) * moves.length)];
      this.leadTick(at(plan.robotStart + plan.robotDur * (0.55 + Math.random() * 0.4)), gain, bright, m.to.x);
    }
    this.setPressure(game.level, near);
  }

  turn(events) {
    if (!this.on) return;
    if (events.some((e) => e.t === 'wait')) this.click(this.ctx.currentTime, 900, 0.05, 0.08, 1.5);
  }

  crash({ crash, chain, index }) {
    if (!this.on) return;
    const t = this.ctx.currentTime + index * 0.035;
    const p = this.panner(crash.x);
    p.connect(this.master);
    const step = Math.max(0, chain - 2);
    const semis = 12 * Math.floor(step / 5) + PENTA[step % 5];
    const f = 520 * 2 ** (Math.min(semis, 30) / 12);
    if (crash.onHeap) {
      this.tone(t, 95, 0.16, 0.35, 'sine', p, 0.7);
      this.click(t, 420, 0.09, 0.3, 1, p);
      for (let k = 0; k < 4; k++) this.click(t + 0.03 + k * 0.022 + Math.random() * 0.01, 2500 + Math.random() * 1500, 0.01, 0.07, 5, p);
      this.ring(t + 0.01, f * 0.5, 0.25, 0.05, p);
    } else {
      this.click(t, 2300, 0.02, 0.45, 2, p);
      this.click(t + 0.009, 1900, 0.025, 0.35, 2, p);
      this.tone(t, 180, 0.08, 0.2, 'sine', p, 0.6);
      this.ring(t + 0.004, f, 0.55, 0.09 + Math.min(crash.members.length, 4) * 0.015, p);
    }
  }

  teleport(t, dur, x) {
    const ctx = this.ctx;
    const p = this.panner(x);
    p.connect(this.master);
    // pencil scratch
    const s = this.src(this.noise);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(2200, t);
    f.frequency.exponentialRampToValueAtTime(6000, t + dur * 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.55);
    s.connect(f).connect(g).connect(p);
    s.start(t, Math.random(), dur);
    // the drop
    this.woodTock(t + dur * 0.95, 0.4, x);
  }

  land(x) {
    if (!this.on) return;
    this.leadTick(this.ctx.currentTime, 0.12, 0.3, x);
    this.tone(this.ctx.currentTime, 240 + Math.random() * 40, 0.05, 0.05, 'sine');
  }

  levelClear() {
    if (!this.on) return;
    const t = this.ctx.currentTime + 0.05;
    [[1, 0.25], [2.0, 0.1], [2.76, 0.12], [5.4, 0.05], [8.93, 0.025]].forEach(([k, a]) => this.tone(t, 1320 * k, 1.6 / k ** 0.4, a));
  }

  levelStart(game) {
    if (!this.ready || !game) return;
    this.setPressure(game.level, 99);
  }

  death(reduced) {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    // hit
    this.click(t, 1400, 0.03, 0.5, 1.5);
    this.tone(t, 70, 0.5, 0.6, 'sine', this.master, 0.5);
    if (reduced) return;
    // the cylinder rolls
    const s = this.src(this.brown, true);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 160;
    const g = ctx.createGain();
    const t0 = t + 0.66;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.15);
    g.gain.setValueAtTime(0.5, t0 + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);
    s.connect(f).connect(g).connect(this.master);
    s.start(t0);
    s.stop(t0 + 1.3);
    this.tone(t0 + 0.05, 48, 1.0, 0.35, 'sine', this.master, 0.9);
    // the proof is pulled: paper
    const p = this.src(this.noise);
    const pf = ctx.createBiquadFilter();
    pf.type = 'bandpass';
    pf.frequency.setValueAtTime(900, t0 + 1.4);
    pf.frequency.exponentialRampToValueAtTime(3200, t0 + 2.0);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.0001, t0 + 1.4);
    pg.gain.exponentialRampToValueAtTime(0.12, t0 + 1.55);
    pg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.1);
    p.connect(pf).connect(pg).connect(this.master);
    p.start(t0 + 1.4, 0, 0.8);
    this.drone.gain.setTargetAtTime(0, t0 + 1.2, 0.5);
  }

  beep(why) {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    if (this.settings.view === 'classic') this.tone(t, 880, 0.08, 0.08, 'square');
    else { this.tone(t, 210, 0.07, 0.22, 'sine', this.master, 0.8); this.click(t, 700, 0.02, 0.12, 2); }
  }
}
