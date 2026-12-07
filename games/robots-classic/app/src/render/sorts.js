// The type: sorts with an extruded, inked glyph on top. The robots are
// cast type metal (machines, literally) and you are carved maple.
//   robots  — 40 instanced lead sorts, red '+'; a dead robot's instance
//             stays where it fell and becomes part of the pie (the heap)
//   you     — one maple wood-type sort, black '@', a little taller
//   elite   — a brass band that follows the Hunter-killer's sort
// A sort moves by "walking": it tips onto its leading bottom edge and hops
// a square, the way you shift a heavy block across a bench.

import * as THREE from 'three';
import { clock } from './clock.js';
import { glyphRelief, roundedBox } from './glyphs.js';
import { mapleEndGrain, mapleSideGrain, typeMetal } from './textures.js';
import { cellX, cellZ } from './forme.js';
import { hash2 } from './noise.js';

export const SORT_W = 0.78;
export const ROBOT_H = 0.92;
export const PLAYER_H = 1.04;

const up = new THREE.Vector3(0, 1, 0);
const tmpM2 = new THREE.Matrix4();
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(1, 1, 1);
const tmpA = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpE = new THREE.Euler();

export const PALETTES = {
  standard: { robot: 0xcf3a2c, robotEdge: 0x7d2a22, robotCreep: [190, 52, 40], player: 0x15161b, playerEdge: 0x24211f, playerCreep: [26, 24, 28], elite: 0xb38f47 },
  colorblind: { robot: 0xd55e00, robotEdge: 0x7a3a0c, robotCreep: [213, 94, 0], player: 0x15161b, playerEdge: 0x24211f, playerCreep: [26, 24, 28], elite: 0x56b4e9 },
  contrast: { robot: 0xff2a1a, robotEdge: 0x8a0f08, robotCreep: [255, 42, 26], player: 0x000000, playerEdge: 0x000000, playerCreep: [0, 0, 0], elite: 0xffd400 },
};

// The face of a well-used sort: end grain, stained by years of ink that
// squeezed out round the glyph and crept over the edges. (A clean red cross
// on a pale block would read as a first-aid kit, not as type.)
function faceTexture(ch, font, fill, creep, grains) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.drawImage(grains.map.image, 0, 0, S, S);
  const ink = `rgb(${creep.join(',')})`;
  // edge creep
  g.save();
  g.filter = 'blur(10px)';
  g.strokeStyle = ink;
  g.globalAlpha = 0.55;
  g.lineWidth = 34;
  g.strokeRect(0, 0, S, S);
  g.restore();
  // haze round the glyph
  g.save();
  g.font = `${Math.round(S * 0.78)}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const m = g.measureText(ch);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const k = (fill / SORT_W) * S / Math.max(w, h);
  g.translate(S / 2, S / 2);
  g.scale(k, k);
  const x = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  g.fillStyle = ink;
  for (const [blur, a] of [[26, 0.42], [9, 0.38], [3, 0.3]]) {
    g.filter = `blur(${blur / k}px)`;
    g.globalAlpha = a;
    g.fillText(ch, x, y);
  }
  g.restore();
  // speckle
  g.fillStyle = ink;
  for (let i = 0; i < 500; i++) {
    const r = hash2(i, 1, 7), q = hash2(i, 2, 7);
    g.globalAlpha = 0.15 + hash2(i, 3, 7) * 0.35;
    g.fillRect(r * S, q * S, 1 + hash2(i, 4, 7) * 3, 1 + hash2(i, 5, 7) * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// metal: false = maple wood type (you), true = cast type metal (robots)
function sortMaterials(inkHex, edgeHex, creep, grains, ch, font, fill, metal = false) {
  let sideMat, top, bottom;
  if (metal) {
    const side = typeMetal(256, 31, creep);
    const face = typeMetal(256, 37, null);
    sideMat = new THREE.MeshStandardMaterial({ map: side.map, roughnessMap: side.roughnessMap, normalMap: side.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1, metalness: 0.4, envMapIntensity: 1.8 });
    top = new THREE.MeshStandardMaterial({ map: faceTexture(ch, font, fill, creep, face), roughnessMap: face.roughnessMap, roughness: 1, metalness: 0.3, envMapIntensity: 1.5 });
    bottom = new THREE.MeshStandardMaterial({ color: 0x3a3b3e, roughness: 0.6, metalness: 0.6 });
  } else {
    const side = mapleSideGrain(256, 9, creep);
    sideMat = new THREE.MeshStandardMaterial({ map: side.map, roughnessMap: side.roughnessMap, normalMap: side.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1 });
    top = new THREE.MeshStandardMaterial({ map: faceTexture(ch, font, fill, creep, grains), roughnessMap: grains.roughnessMap, normalMap: grains.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1 });
    bottom = new THREE.MeshStandardMaterial({ color: 0x6d5236, roughness: 0.9 });
  }
  const ink = new THREE.MeshPhysicalMaterial({ color: inkHex, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.25, metalness: 0 });
  const inkWall = new THREE.MeshStandardMaterial({ color: edgeHex, roughness: 0.55 });
  return { body: [sideMat, sideMat, top, bottom, sideMat, sideMat], glyph: [ink, inkWall], ink, inkWall, sideMat };
}

function bodyGeometry(h) {
  const g = roundedBox(SORT_W, h, SORT_W, 0.045, 2);
  g.translate(0, h / 2, 0);
  return g;
}

function glyphGeometry(ch, font, h, fill) {
  const g = glyphRelief(ch, font, { fill, depth: 0.045, bevel: 0.012 });
  g.translate(0, h - 0.004, 0);
  return g;
}

// Where fallen sort #k of a heap lies (deterministic per square).
function heapPose(y, x, k, out) {
  const r = (n) => hash2(y * 64 + x, k * 7 + n, 99);
  const cx = cellX(x), cz = cellZ(y);
  const yaw = r(1) * Math.PI * 2;
  const side = r(2) < 0.5 ? 1 : -1;
  let px, py, pz, rollX, rollZ;
  if (k === 0) {
    px = (r(3) - 0.5) * 0.18; pz = (r(4) - 0.5) * 0.18;
    rollX = side * Math.PI / 2; rollZ = 0; py = SORT_W / 2;
  } else if (k === 1) {
    px = (r(3) - 0.5) * 0.5; pz = (r(4) - 0.5) * 0.5;
    rollX = side * (Math.PI / 2 - 0.35); rollZ = (r(5) - 0.5) * 0.4; py = SORT_W / 2 + 0.08;
  } else {
    px = (r(3) - 0.5) * 0.42; pz = (r(4) - 0.5) * 0.42;
    rollX = side * (Math.PI / 2 - 0.2 - r(6) * 0.6); rollZ = (r(5) - 0.5) * 0.9;
    py = SORT_W / 2 + 0.3 + Math.min(k - 2, 3) * 0.28;
  }
  tmpE.set(rollX, yaw, rollZ, 'YXZ');
  out.q.setFromEuler(tmpE);
  // lying on its side the sort's centre is at py; its origin is the bottom centre
  tmpV.set(0, -ROBOT_H / 2, 0).applyQuaternion(out.q);
  out.p.set(cx + px + tmpV.x, py + tmpV.y, cz + pz + tmpV.z);
  return out;
}

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t * t;
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

// Walk pose: tip on the leading bottom edge and hop. Writes into m.
function walkMatrix(fx, fz, tx, tz, t, h, lift, lean, m, twist = 0) {
  const e = easeInOut(t);
  const x = fx + (tx - fx) * e, z = fz + (tz - fz) * e;
  const dx = tx - fx, dz = tz - fz;
  const len = Math.hypot(dx, dz);
  const s = Math.sin(Math.PI * t);
  tmpQ.identity();
  tmpP.set(0, 0, 0);
  if (len > 1e-6) {
    const ux = dx / len, uz = dz / len;
    tmpA.set(uz, 0, -ux); // axis: horizontal, perpendicular to the move
    tmpQ.setFromAxisAngle(tmpA, lean * s);
    tmpP.set(ux * SORT_W / 2, 0, uz * SORT_W / 2); // leading bottom edge
  }
  if (twist) tmpQ.multiply(tmpQ2.setFromAxisAngle(up, twist * s));
  // translate(pos) * translate(pivot) * R * translate(-pivot)
  tmpV.copy(tmpP).negate().applyQuaternion(tmpQ).add(tmpP);
  m.compose(tmpV.set(x + tmpV.x, lift * s + tmpV.y, z + tmpV.z), tmpQ, tmpS);
  return m;
}

export class Sorts {
  constructor(scene, font, palette = 'standard') {
    this.scene = scene;
    this.font = font;
    this.grains = mapleEndGrain(512, 3);
    const pal = PALETTES[palette];
    this.pal = pal;
    this.robotMat = sortMaterials(pal.robot, pal.robotEdge, pal.robotCreep, this.grains, '+', font, 0.66, true);
    this.playerMat = sortMaterials(pal.player, pal.playerEdge, pal.playerCreep, this.grains, '@', font, 0.7);
    const rb = bodyGeometry(ROBOT_H), rg = glyphGeometry('+', font, ROBOT_H, 0.66);
    this.robotBody = new THREE.InstancedMesh(rb, this.robotMat.body, 40);
    this.robotGlyph = new THREE.InstancedMesh(rg, this.robotMat.glyph, 40);
    for (const m of [this.robotBody, this.robotGlyph]) {
      m.castShadow = m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      scene.add(m);
    }
    const tint = new THREE.Color();
    for (let i = 0; i < 40; i++) {
      const k = 0.86 + hash2(i, 3, 5) * 0.2;
      this.robotBody.setColorAt(i, tint.setRGB(k, k, k * (0.99 + hash2(i, 4, 5) * 0.03)));
    }
    this.player = new THREE.Group();
    const pb = new THREE.Mesh(bodyGeometry(PLAYER_H), this.playerMat.body);
    const pg = new THREE.Mesh(glyphGeometry('@', font, PLAYER_H, 0.7), this.playerMat.glyph);
    for (const m of [pb, pg]) { m.castShadow = m.receiveShadow = true; this.player.add(m); }
    this.player.matrixAutoUpdate = false;
    scene.add(this.player);
    // the Hunter-killer's brass band
    const bandMat = new THREE.MeshStandardMaterial({ color: pal.elite, metalness: 0.85, roughness: 0.3, emissive: pal.elite, emissiveIntensity: 0.35 });
    // a brass ferrule binding the top of the sort: a square frame round the
    // '+', so the elite reads by shape as well as colour
    const o = (SORT_W + 0.2) / 2, i = SORT_W / 2 - 0.015;
    const ring = new THREE.Shape([new THREE.Vector2(-o, -o), new THREE.Vector2(o, -o), new THREE.Vector2(o, o), new THREE.Vector2(-o, o)]);
    ring.holes.push(new THREE.Path([new THREE.Vector2(-i, -i), new THREE.Vector2(-i, i), new THREE.Vector2(i, i), new THREE.Vector2(i, -i)]));
    const ferrule = new THREE.ExtrudeGeometry(ring, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    ferrule.rotateX(-Math.PI / 2);
    this.band = new THREE.Mesh(ferrule, bandMat);
    this.band.castShadow = true;
    this.band.matrixAutoUpdate = false;
    this.band.visible = false;
    scene.add(this.band);
    this.bandMat = bandMat;
    this.vis = Array.from({ length: 40 }, () => ({ state: 'none', m: new THREE.Matrix4() }));
    this.heapCount = new Map();
    this.pv = { m: new THREE.Matrix4(), y: 0, x: 0 };
    this.elite = -1;
    this.clock = 0;
  }

  setPalette(name) {
    const pal = PALETTES[name];
    this.pal = pal;
    if (this.bandMat.emissive) this.bandMat.emissive.setHex(pal.elite);
    this.robotMat.ink.color.setHex(pal.robot);
    this.robotMat.inkWall.color.setHex(pal.robotEdge);
    this.playerMat.ink.color.setHex(pal.player);
    this.playerMat.inkWall.color.setHex(pal.playerEdge);
    this.bandMat.color.setHex(pal.elite);
  }

  // Put everything where a frame says, no animation.
  place(frame) {
    this.knock = null;
    this.trans = null;
    this.heapCount.clear();
    for (const v of this.vis) v.state = 'none';
    for (const r of frame.robots) {
      const v = this.vis[r.i];
      v.state = 'alive';
      v.y = r.y; v.x = r.x;
      v.m.makeTranslation(cellX(r.x), 0, cellZ(r.y));
    }
    // heap pieces: give each heap its count of fallen sorts from free slots
    let slot = 0;
    const pose = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
    for (const h of frame.heaps) {
      for (let k = 0; k < h.n; k++) {
        while (slot < 40 && this.vis[slot].state !== 'none') slot++;
        if (slot >= 40) break;
        const v = this.vis[slot];
        v.state = 'fallen';
        heapPose(h.y, h.x, k, pose);
        v.m.compose(pose.p, pose.q, tmpS);
      }
      this.heapCount.set(h.y * 64 + h.x, h.n);
    }
    this.elite = frame.elite ?? -1;
    this.pv.y = frame.my.y; this.pv.x = frame.my.x;
    this.pv.m.makeTranslation(cellX(frame.my.x), 0, cellZ(frame.my.y));
    this.anim = null;
    this.flush();
  }

  // Animate one turn. plan = { player, robots, t0, dur }, see Stage.playTurn.
  animate(plan) {
    this.anim = plan;
    for (const r of plan.robots) {
      const v = this.vis[r.i];
      if (r.fate === 'crash' || r.fate === 'scrap') {
        const key = r.to.y * 64 + r.to.x;
        const k = this.heapCount.get(key) || 0;
        this.heapCount.set(key, k + 1);
        r.pose = heapPose(r.to.y, r.to.x, k, { p: new THREE.Vector3(), q: new THREE.Quaternion() });
      }
      v.plan = r;
    }
  }

  robotMatrix(i, now) {
    const v = this.vis[i];
    const a = this.anim, r = v.plan;
    if (!a || !r || v.state !== 'alive') return v.m;
    const t = clamp01((now - a.robotStart) / a.robotDur);
    const lean = 0.2 + hash2(i, 9, 1) * 0.08;
    const stagger = hash2(i, a.turn, 3) * 0.12;
    const tt = clamp01((t - stagger) / (1 - stagger));
    const fx = cellX(r.from.x), fz = cellZ(r.from.y);
    let tx = cellX(r.to.x), tz = cellZ(r.to.y);
    if (r.fate === 'crash' || r.fate === 'scrap') {
      // stop short of the centre (they meet there), then fall into the pie
      const hit = a.impact;
      if (tt < hit) {
        const k = tt / hit;
        const sx = fx + (tx - fx) * 0.8, sz = fz + (tz - fz) * 0.8;
        return walkMatrix(fx, fz, sx, sz, k, ROBOT_H, 0.05, lean, v.m);
      }
      const k = clamp01((now - (a.robotStart + a.robotDur * hit)) / a.fallDur);
      const e = easeIn(k);
      const sx = fx + (tx - fx) * 0.8, sz = fz + (tz - fz) * 0.8;
      tmpQ.identity().slerp(r.pose.q, Math.min(1, e * 1.05));
      tmpV.set(sx + (r.pose.p.x - sx) * easeOut(k), r.pose.p.y * e + Math.sin(Math.PI * k) * 0.25, sz + (r.pose.p.z - sz) * easeOut(k));
      return v.m.compose(tmpV, tmpQ, tmpS);
    }
    if (r.via) {
      // the elite's two hops
      const vx = cellX(r.via.x), vz = cellZ(r.via.y);
      if (tt < 0.5) return walkMatrix(fx, fz, vx, vz, tt * 2, ROBOT_H, 0.12, lean, v.m);
      return walkMatrix(vx, vz, tx, tz, tt * 2 - 1, ROBOT_H, 0.12, lean, v.m);
    }
    return walkMatrix(fx, fz, tx, tz, tt, ROBOT_H, 0.06, lean, v.m, (i % 2 ? 1 : -1) * 0.06);
  }

  playerMatrix(now) {
    const a = this.anim;
    const p = a && a.player;
    if (!p || p.kind === 'stay') return this.pv.m;
    const t = clamp01((now - a.t0) / a.playerDur);
    const fx = cellX(p.from.x), fz = cellZ(p.from.y), tx = cellX(p.to.x), tz = cellZ(p.to.y);
    if (p.kind === 'walk') return walkMatrix(fx, fz, tx, tz, t, PLAYER_H, 0.1, 0.28, this.pv.m);
    if (p.kind === 'teleport') {
      // lift, glide along the move-mark, drop
      const lift = 2.4;
      const up1 = clamp01(t / 0.25), glide = clamp01((t - 0.25) / 0.5), down = clamp01((t - 0.75) / 0.25);
      const e = easeInOut(glide);
      const x = fx + (tx - fx) * e, z = fz + (tz - fz) * e;
      const y = lift * easeOut(up1) * (1 - easeIn(down)) + Math.sin(Math.PI * e) * 1.2;
      tmpQ.setFromAxisAngle(up, (1 - Math.abs(2 * e - 1)) * 0.5);
      return this.pv.m.compose(tmpV.set(x, y, z), tmpQ, tmpS);
    }
    return this.pv.m;
  }

  finish() {
    const a = this.anim;
    if (!a) return;
    for (const r of a.robots) {
      const v = this.vis[r.i];
      if (r.fate === 'crash' || r.fate === 'scrap') { v.state = 'fallen'; v.m.compose(r.pose.p, r.pose.q, tmpS); }
      else if (r.fate === 'kill') { v.state = 'alive'; v.m.makeTranslation(cellX(r.to.x), 0, cellZ(r.to.y)); }
      else { v.m.makeTranslation(cellX(r.to.x), 0, cellZ(r.to.y)); }
      v.y = r.to.y; v.x = r.to.x;
      v.plan = null;
    }
    if (a.player && a.player.kind !== 'stay') {
      this.pv.y = a.player.to.y; this.pv.x = a.player.to.x;
      this.pv.m.makeTranslation(cellX(a.player.to.x), 0, cellZ(a.player.to.y));
    }
    this.anim = null;
    this.flush();
  }

  // ---------------------------------------------------------- level change
  // Distribute the old forme (every sort flies back up into the dark case)
  // and set the new one: the new robots drop in over a fixed spread, so more
  // robots means a denser, louder clatter — the pressure rising to 40.
  beginTransition(frame, now, { outDur = 650, spread = 760, fall = 240, onLand } = {}) {
    const outBy = new Map(), inBy = new Map();
    for (let i = 0; i < 40; i++) {
      const v = this.vis[i];
      if (v.state === 'none') continue;
      const a = hash2(i, frame.level, 11) * Math.PI * 2;
      outBy.set(i, { m0: v.m.clone(), delay: hash2(i, frame.level, 12) * 260, vx: Math.cos(a) * 4, vz: -10 - hash2(i, 1, 13) * 8, ax: new THREE.Vector3(hash2(i, 2, 14) - 0.5, hash2(i, 3, 14) - 0.5, hash2(i, 4, 14) - 0.5).normalize() });
    }
    const n = frame.robots.length;
    const order = frame.robots.map((r, k) => ({ r, key: hash2(r.i, frame.level, 15) })).sort((a, b) => a.key - b.key);
    order.forEach(({ r }, k) => inBy.set(r.i, { y: r.y, x: r.x, delay: outDur + (k / Math.max(1, n)) * spread, h0: 2.6 + hash2(r.i, 5, 16) * 1.6, yaw: (hash2(r.i, 6, 16) - 0.5) * 0.8 }));
    this.trans = {
      t0: now, outBy, inBy, outDur, spread, fall, onLand, landed: new Set(), frame,
      player: { m0: this.pv.m.clone(), to: frame.my, delay: outDur + spread * 0.55 },
      total: outDur + spread + fall + 220,
    };
    this.anim = null;
  }

  transRobot(i, now) {
    const T = this.trans, t = now - T.t0;
    const o = T.outBy.get(i), n = T.inBy.get(i);
    if (n && t >= n.delay) {
      const k = clamp01((t - n.delay) / T.fall);
      let y = n.h0 * (1 - k * k);
      if (k >= 1) {
        if (!T.landed.has(i)) { T.landed.add(i); T.onLand && T.onLand(n.y, n.x, i); }
        const s = (t - n.delay - T.fall) / 160;
        y = s < 1 ? Math.sin(Math.PI * s) * 0.12 * (1 - s) : 0;
      }
      tmpQ.setFromAxisAngle(up, n.yaw * (1 - Math.min(1, k * 1.2)));
      return tmpM.compose(tmpV.set(cellX(n.x), y, cellZ(n.y)), tmpQ, tmpS);
    }
    if (o && t >= o.delay) {
      const k = clamp01((t - o.delay) / 620);
      if (k >= 1) return tmpM.makeScale(0, 0, 0);
      tmpV.setFromMatrixPosition(o.m0);
      tmpQ.setFromRotationMatrix(o.m0);
      tmpQ2.setFromAxisAngle(o.ax, k * 5);
      tmpQ.premultiply(tmpQ2);
      tmpV.x += o.vx * k; tmpV.y += 16 * k * k + 3 * k; tmpV.z += o.vz * k;
      return tmpM.compose(tmpV, tmpQ, tmpS);
    }
    if (o) return o.m0;
    return tmpM.makeScale(0, 0, 0);
  }

  transPlayer(now) {
    const T = this.trans, p = T.player, t = now - T.t0;
    const fx = tmpA.setFromMatrixPosition(p.m0).x, fz = tmpA.z;
    const tx = cellX(p.to.x), tz = cellZ(p.to.y);
    if (t < T.outDur) {
      const k = easeOut(clamp01(t / T.outDur));
      return this.pv.m.compose(tmpV.set(fx, k * 3.2, fz), tmpQ.identity(), tmpS);
    }
    const k = clamp01((t - T.outDur) / (p.delay + T.fall - T.outDur));
    const e = easeInOut(k);
    const y = 3.2 * (1 - easeIn(k));
    return this.pv.m.compose(tmpV.set(fx + (tx - fx) * e, y, fz + (tz - fz) * e), tmpQ.identity(), tmpS);
  }

  // Returns true when the transition has finished (and the new frame is placed).
  stepTransition(now) {
    const T = this.trans;
    if (!T) return true;
    if (now - T.t0 >= T.total) {
      const f = T.frame;
      this.trans = null;
      this.place(f);
      return true;
    }
    this.flush(now);
    return false;
  }

  // ---------------------------------------------------------- your death
  // A robot has landed on your square: your sort is knocked over, away from it.
  knockPlayer(from, now) {
    const dx = this.pv.x - from.x, dy = this.pv.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dy / len, 0, -dx / len), Math.PI / 2 - 0.12);
    const p0 = new THREE.Vector3(cellX(this.pv.x), 0, cellZ(this.pv.y));
    tmpV.set(0, -PLAYER_H / 2, 0).applyQuaternion(q);
    const p1 = new THREE.Vector3(p0.x + (dx / len) * 0.55 + tmpV.x, SORT_W / 2 + tmpV.y, p0.z + (dy / len) * 0.55 + tmpV.z);
    this.knock = { t0: now, q, p0, p1 };
  }

  knockMatrix(now) {
    const K = this.knock;
    const k = clamp01((now - K.t0 - 90) / 380);
    const e = easeIn(k);
    tmpQ.identity().slerp(K.q, e);
    tmpV.lerpVectors(K.p0, K.p1, easeOut(k));
    tmpV.y = K.p0.y + (K.p1.y - K.p0.y) * e + Math.sin(Math.PI * k) * 0.35;
    return this.pv.m.compose(tmpV, tmpQ, tmpS);
  }

  flush(now = clock.now()) {
    const hide = tmpM2.makeScale(0, 0, 0);
    for (let i = 0; i < 40; i++) {
      const v = this.vis[i];
      const m = this.trans ? this.transRobot(i, now) : v.state === 'none' ? hide : this.robotMatrix(i, now);
      this.robotBody.setMatrixAt(i, m);
      this.robotGlyph.setMatrixAt(i, m);
    }
    this.robotBody.instanceMatrix.needsUpdate = true;
    this.robotGlyph.instanceMatrix.needsUpdate = true;
    if (this.robotBody.instanceColor) this.robotBody.instanceColor.needsUpdate = true;
    this.player.matrix.copy(this.trans ? this.transPlayer(now) : this.knock ? this.knockMatrix(now) : this.playerMatrix(now));
    this.player.matrixWorldNeedsUpdate = true;
    const e = this.elite >= 0 ? this.vis[this.elite] : null;
    this.band.visible = !!e && e.state === 'alive' && !this.trans;
    if (this.band.visible) {
      this.band.matrix.copy(this.robotMatrix(this.elite, now)).multiply(tmpM.makeTranslation(0, ROBOT_H - 0.19, 0));
      this.band.matrixWorldNeedsUpdate = true;
    }
  }

  // World position of your sort right now (for the lamp and the camera).
  playerWorld(out) {
    return out.setFromMatrixPosition(this.player.matrix);
  }
}
