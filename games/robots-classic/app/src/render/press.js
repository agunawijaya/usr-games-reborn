// The Death Proof in 3D: the steel cylinder of a proof press rolls across
// the forme, a sheet of paper is laid over the type behind it, then the
// proof is pulled — the sheet lifts off and turns to face you, printed side
// out (proof.js). About two seconds; with reduced motion, a short fade.

import * as THREE from 'three';
import { clock } from './clock.js';
import { paperCanvas, metalRough } from './textures.js';

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export class Press {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    const R = 2.3, L = 34;
    this.R = R;
    const cyl = new THREE.Group();
    const spin = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x7c8088, metalness: 0.95, roughness: 1, roughnessMap: metalRough(256, 71, 0.26, 0.12), envMapIntensity: 2 });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, 64, 1), steel);
    drum.rotation.x = Math.PI / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, L + 0.2), new THREE.MeshStandardMaterial({ color: 0x2a2b2f, metalness: 0.9, roughness: 0.35 }));
    bar.position.y = R;
    spin.add(drum, bar);
    for (const z of [-L / 2 - 0.4, L / 2 + 0.4]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R * 1.02, 0.8, 48), new THREE.MeshStandardMaterial({ color: 0x3b3d42, metalness: 0.9, roughness: 0.3 }));
      b.rotation.x = Math.PI / 2;
      b.position.z = z;
      spin.add(b);
    }
    spin.traverse((o) => { o.castShadow = true; });
    cyl.add(spin);
    cyl.visible = false;
    scene.add(cyl);
    this.cyl = cyl;
    this.spin = spin;
    // the sheet: back = blank paper (up while it lies on the type),
    // front = the proof (down, then turned toward you)
    this.sheet = new THREE.Group();
    const back = new THREE.CanvasTexture(paperCanvas(512, 256, 67));
    back.colorSpace = THREE.SRGBColorSpace;
    // Both faces start with stand-in maps (a blank pixel), so the shaders compiled while the
    // stage warms up are the ones the printed sheet uses; swapping in the real proof then costs
    // a texture upload, not a shader compile in the middle of the roll.
    const blank = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 1, 1);
      return new THREE.CanvasTexture(c);
    };
    this.backMat = new THREE.MeshStandardMaterial({ map: back, roughness: 0.95, bumpMap: blank(), bumpScale: 0 });
    const face = blank();
    face.colorSpace = THREE.SRGBColorSpace;
    this.frontMat = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.BackSide, map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0 });
    const geo = new THREE.PlaneGeometry(1, 1);
    this.sheetBack = new THREE.Mesh(geo, this.backMat);
    this.sheetFront = new THREE.Mesh(geo, this.frontMat);
    for (const m of [this.sheetBack, this.sheetFront]) { m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = true; this.sheet.add(m); }
    this.sheetFront.position.y = -0.003;
    this.sheet.visible = false;
    scene.add(this.sheet);
    this.anim = null;
    this.q0 = new THREE.Quaternion();
    this.q1 = new THREE.Quaternion();
    this.p0 = new THREE.Vector3();
    this.p1 = new THREE.Vector3();
  }

  hide() {
    this.cyl.visible = false;
    this.sheet.visible = false;
    this.sheet.scale.setScalar(1);
    if (this.stage.lampBase) this.stage.lamp.intensity = this.stage.lampBase;
    this.anim = null;
  }

  // proof: a canvas from printProof(). Resolves when the sheet faces you.
  // Make the proof's textures and upload them now, before anything moves, so the roll itself
  // never waits on the GPU. stage.death() and stage.pullProof() call this first.
  prepare(proof, bite) {
    if (this.prepared?.proof === proof) return;
    const t = new THREE.CanvasTexture(proof);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = -1; // the sheet's local x ends up pointing left when it faces you
    const b = bite ? new THREE.CanvasTexture(bite) : null;
    const r = this.stage.renderer;
    r.initTexture(t);
    if (b) r.initTexture(b);
    this.prepared = { proof, t, b };
  }

  // At load, dress the sheet with a tiny stand-in proof made exactly like a real one, so the
  // stage's warm-up compiles (and draws once) the very programs the press will use later.
  dressStandIn() {
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = 8; c.height = 4;
      return c;
    };
    this.prepare(mk(), mk());
    this.dress();
  }

  // Put the prepared proof on the sheet's two faces.
  dress() {
    const { t, b } = this.prepared;
    if (this.frontMat.map !== t) this.frontMat.map?.dispose();
    this.frontMat.map = t;
    this.frontMat.emissiveMap = t;
    if (b) {
      if (this.backMat.bumpMap !== b) this.backMat.bumpMap?.dispose();
      this.backMat.bumpMap = b;
      this.backMat.bumpScale = -2.5;
    } else this.backMat.bumpScale = 0;
  }

  play(proof, { reducedMotion = false, bite = null } = {}) {
    this.prepare(proof, bite);
    this.dress();
    const { t } = this.prepared;
    // the printed face reads under its own light when it faces you
    this.frontMat.emissive.setHex(0xffffff);
    this.frontMat.emissiveIntensity = 0;
    const w = 64, h = w * (proof.height / proof.width);
    this.w = w; this.h = h;
    for (const m of [this.sheetBack, this.sheetFront]) m.scale.set(w, h, 1);
    // start: lying face down on the type
    this.p0.set(0, 1.12, 0);
    this.q0.identity();
    // end: lifted a little toward the camera, turned to face it, scaled to
    // sit between the top bar and the footer
    const cam = this.stage.camera;
    const fwd = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    const target = this.stage.camBase.target;
    this.p1.copy(target).lerp(this.stage.camBase.pos, 0.18);
    const d = this.p1.distanceTo(this.stage.camBase.pos);
    const vh = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), hw = vh * cam.aspect;
    this.s1 = Math.min((2 * hw * d * 0.84) / w, (2 * vh * d * 0.74) / h);
    const m = new THREE.Matrix4().makeBasis(right.clone().negate(), fwd, up.clone().negate());
    this.q1.setFromRotationMatrix(m);
    this.sheet.position.copy(this.p0);
    this.sheet.quaternion.copy(this.q0);
    this.sheet.visible = true;
    this.cyl.visible = !reducedMotion;
    this.anim = { t0: clock.now(), reduced: reducedMotion, dur: reducedMotion ? 500 : 2400 };
    this.update(0, clock.now());
    return new Promise((r) => { this.anim.resolve = r; });
  }

  update(dt, now) {
    const a = this.anim;
    if (!a) return false;
    const t = (now - a.t0) / a.dur;
    let pull;
    if (a.reduced) {
      for (const mm of [this.sheetBack, this.sheetFront]) { mm.scale.x = this.w; mm.position.x = 0; }
      pull = clamp01(t);
    } else {
      // 0.00-0.06 hit-stop, 0.06-0.50 roll, 0.56-1.00 pull
      const roll = clamp01((t - 0.06) / 0.44);
      const x = -46 + ease(roll) * 92;
      this.cyl.position.set(x, this.R + 1.05, 0);
      this.spin.rotation.z = -(x + 46) / this.R;
      this.cyl.visible = roll > 0 && roll < 1;
      const cover = clamp01((x + this.w / 2) / this.w);
      for (const mm of [this.sheetBack, this.sheetFront]) {
        mm.scale.x = Math.max(0.001, this.w * cover);
        mm.position.x = -this.w / 2 + (this.w * cover) / 2;
      }
      this.sheet.visible = cover > 0.001;
      if (roll > 0 && roll < 1) this.stage.shake = Math.max(this.stage.shake, 0.16);
      pull = clamp01((t - 0.56) / 0.44);
    }
    const e = ease(pull);
    this.sheet.position.lerpVectors(this.p0, this.p1, e);
    this.sheet.position.y += Math.sin(Math.PI * e) * 5;
    this.sheet.quaternion.slerpQuaternions(this.q0, this.q1, e);
    this.sheet.scale.setScalar(1 + (this.s1 - 1) * e);
    this.frontMat.emissiveIntensity = 0.55 * e;
    this.stage.lamp.intensity = this.stage.lampBase * (1 - 0.85 * Math.min(1, t * 3));
    if (t >= 1) {
      const r = a.resolve;
      this.anim = null;
      r && r();
    }
    return true;
  }
}
