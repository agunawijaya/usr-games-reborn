// Particles: wood chips, ink droplets (which leave spots on the lead when
// they land) and dust puffs. Simple ballistic motion, instanced.

import * as THREE from 'three';
import { mulberry } from './noise.js';

const G = -14;

export class Fx {
  constructor(scene, { onDroplet } = {}) {
    this.rand = mulberry(7);
    this.onDroplet = onDroplet;
    this.scale = 1;
    const chipGeo = new THREE.BoxGeometry(0.05, 0.012, 0.03);
    this.chips = new THREE.InstancedMesh(chipGeo, new THREE.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.2, metalness: 1, envMapIntensity: 2.5 }), 400);
    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshPhysicalMaterial({ color: 0xcf3a2c, roughness: 0.2, clearcoat: 0.8 }), 300);
    for (const m of [this.chips, this.drops]) {
      m.castShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      scene.add(m);
    }
    // dust: soft points, sprite drawn on a canvas at load
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const sprite = new THREE.CanvasTexture(c);
    this.dustN = 240;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.dustN * 3), 3));
    geo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(this.dustN), 1));
    geo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(this.dustN), 1));
    this.dust = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: { map: { value: sprite }, color: { value: new THREE.Color(0x9a948a) }, scale: { value: 300 } },
      vertexShader: `attribute float alpha; attribute float size; varying float vA; uniform float scale;
        void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 color; varying float vA;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(color, t.a * vA); if (gl_FragColor.a < 0.01) discard; }`,
      transparent: true, depthWrite: false,
    }));
    this.dust.frustumCulled = false;
    scene.add(this.dust);
    this.P = { chips: [], drops: [], dust: [] };
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
  }

  setInk(hex) { this.drops.material.color.setHex(hex); }

  // A robot-robot crash: chips + droplets + a puff. power ~ number of robots.
  crash(x, z, power, heapHit) {
    const r = this.rand;
    // Reduced motion: no flying chips; the ink drops still land (they become the stains), fewer.
    const n = this.calm ? 0 : Math.round((heapHit ? 3 : 7) * Math.min(3, power) * this.scale);
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, sp = 1.5 + r() * 3.5;
      this.P.chips.push({ x: x + (r() - 0.5) * 0.3, y: 0.6 + r() * 0.4, z: z + (r() - 0.5) * 0.3, vx: Math.cos(a) * sp, vy: 2 + r() * 4, vz: Math.sin(a) * sp, rx: r() * 6, ry: r() * 6, wx: (r() - 0.5) * 30, wy: (r() - 0.5) * 30, life: 1.4 + r() * 0.8, age: 0 });
    }
    const d = Math.round((heapHit ? 5 : 12) * Math.min(3, power) * this.scale * (this.calm ? 0.4 : 1));
    for (let k = 0; k < d; k++) {
      const a = r() * Math.PI * 2, sp = 1 + r() * 4;
      this.P.drops.push({ x, y: 0.9, z, vx: Math.cos(a) * sp, vy: 1 + r() * 3.5, vz: Math.sin(a) * sp, life: 3, age: 0, r: 0.4 + r() * 0.8 });
    }
    this.puff(x, z, heapHit ? 10 : 6, heapHit ? 1.2 : 0.8);
  }

  puff(x, z, n, size = 1) {
    const r = this.rand;
    n = Math.round(n * this.scale);
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, sp = 0.4 + r() * 1.2;
      this.P.dust.push({ x: x + Math.cos(a) * 0.3, y: 0.1 + r() * 0.3, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * sp, vy: 0.3 + r() * 0.6, vz: Math.sin(a) * sp, life: 0.9 + r() * 0.8, age: 0, s: (0.6 + r() * 0.8) * size });
    }
  }

  clear() { this.P.chips.length = this.P.drops.length = this.P.dust.length = 0; }

  update(dt) {
    const { m, q, e, v, s } = this;
    const step = (list, fn) => {
      let w = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.age += dt;
        if (p.age < p.life && fn(p) !== false) list[w++] = p;
      }
      list.length = w;
    };
    step(this.P.chips, (p) => {
      p.vy += G * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.wx * dt; p.ry += p.wy * dt;
      if (p.y < 0.015) { p.y = 0.015; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; p.wx *= 0.5; p.wy *= 0.5; }
    });
    step(this.P.drops, (p) => {
      p.vy += G * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) { if (this.onDroplet) this.onDroplet(p.x, p.z, 0.05 + p.r * 0.05); return false; }
    });
    step(this.P.dust, (p) => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 1 - dt * 2.5; p.vz *= 1 - dt * 2.5; p.vy *= 1 - dt * 1.5;
    });
    const C = this.P.chips;
    this.chips.count = Math.min(C.length, 400);
    for (let i = 0; i < this.chips.count; i++) {
      const p = C[i];
      const k = Math.min(1, (p.life - p.age) * 3);
      m.compose(v.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.rx, p.ry, 0)), s.set(k, k, k));
      this.chips.setMatrixAt(i, m);
    }
    this.chips.instanceMatrix.needsUpdate = true;
    const D = this.P.drops;
    this.drops.count = Math.min(D.length, 300);
    for (let i = 0; i < this.drops.count; i++) {
      const p = D[i];
      const k = p.r;
      m.compose(v.set(p.x, p.y, p.z), q.identity(), s.set(k, k * 1.3, k));
      this.drops.setMatrixAt(i, m);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    const pos = this.dust.geometry.attributes.position, al = this.dust.geometry.attributes.alpha, sz = this.dust.geometry.attributes.size;
    const U = this.P.dust;
    for (let i = 0; i < this.dustN; i++) {
      if (i < U.length) {
        const p = U[i];
        const t = p.age / p.life;
        pos.setXYZ(i, p.x, p.y, p.z);
        al.setX(i, 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.4)) * (1 - t));
        sz.setX(i, p.s * (0.5 + t * 1.5));
      } else al.setX(i, 0);
    }
    pos.needsUpdate = al.needsUpdate = sz.needsUpdate = true;
  }

  get busy() { return this.P.chips.length + this.P.drops.length + this.P.dust.length > 0; }
}
