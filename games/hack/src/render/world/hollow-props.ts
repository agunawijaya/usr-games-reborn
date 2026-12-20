import * as THREE from 'three';
import type { Dice } from '../../engine/dice';
import { envSurface, mesh } from './materials';
import { lathe } from '../creatures/kit';

/**
 * The Deep hollows: natural cave, wet stalagmites and stalactites, clusters of glowing fungus and
 * crystals that are the only light down here, boulders and a cold stream. And, on the last floor,
 * the Wizard's sanctum.
 */
// Boulders and crystal roots have no UVs worth mapping: plain stone.
const rock = () => envSurface({ colour: 0x56545a, roughness: 0.85 });

/** A boulder, cracked and half-buried. */
export function boulder(dice: Dice, size: number): THREE.Mesh {
  const geometry = new THREE.IcosahedronGeometry(size, 2);
  const pos = geometry.getAttribute('position');
  const v = new THREE.Vector3();
  const seed = dice.rn2(100);
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const k = 1 + Math.sin(v.x * 9 + seed) * 0.08 + Math.cos(v.y * 7 + v.z * 5) * 0.07;
    pos.setXYZ(i, v.x * k, v.y * k * 0.75, v.z * k);
  }
  geometry.computeVertexNormals();
  return mesh(geometry, rock(), [0, size * 0.5, 0]);
}

/**
 * A wet stalagmite: flowstone rings narrowing to a rounded tip with a drop of water on it, banded
 * cream and ochre where the minerals settled, glossy so the lantern runs down it.
 */
export function wetStalagmite(dice: Dice, height: number): THREE.Mesh {
  const seed = dice.rn2(1000) / 100;
  const base = height * (0.2 + dice.rn2(5) * 0.02);
  const profile: [number, number][] = [];
  const rings = 14;
  for (let i = 0; i <= rings; i += 1) {
    const t = i / rings;
    const flow = 1 + Math.sin(t * 26 + seed) * 0.07 * (1 - t);
    const flare = 1 + Math.max(0, 0.25 - t) * 1.6;
    profile.push([Math.max(0.006, base * (1 - t) ** 1.25 * flow * flare), t * height]);
  }
  profile.push([0.004, height + 0.008]);
  const geometry = lathe(profile, 14);
  const pos = geometry.getAttribute('position');
  const colours = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const cream = new THREE.Color(0x9a8e7a);
  const ochre = new THREE.Color(0x6a5440);
  const mud = new THREE.Color(0x2e2a26);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const angle = Math.atan2(v.z, v.x);
    const k = 1 + Math.sin(angle * 3 + v.y * 9 + seed) * 0.09 + Math.sin(angle * 7 - seed) * 0.04;
    pos.setXYZ(i, v.x * k, v.y, v.z * k);
    const band = 0.5 + 0.5 * Math.sin(v.y * 38 + seed + Math.sin(angle * 2) * 0.6);
    c.copy(cream).lerp(ochre, band * 0.55);
    c.lerp(mud, THREE.MathUtils.clamp(1 - v.y / (height * 0.25), 0, 1) * 0.6);
    colours.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const stone = envSurface({ colour: 0xffffff, roughness: 0.2, vertexColors: true });
  const g = mesh(geometry, stone);
  const drop = mesh(
    new THREE.SphereGeometry(0.012, 8, 6),
    envSurface({ colour: 0xd8e4e8, roughness: 0.02 }),
    [0, height + 0.012, 0],
  );
  drop.scale.y = 1.4;
  drop.castShadow = false;
  g.add(drop);
  return g;
}

/** Two or three wet stalagmites leaning together, one tall and the rest smaller. */
export function wetStalagmites(dice: Dice, tallest: number): THREE.Group {
  const g = new THREE.Group();
  const count = 1 + dice.rn2(3);
  for (let i = 0; i < count; i += 1) {
    const h = tallest * (i === 0 ? 1 : 0.35 + dice.rn2(5) * 0.1);
    const s = wetStalagmite(dice, h);
    s.position.set(
      i === 0 ? 0 : (dice.rn2(100) / 100 - 0.5) * 0.3,
      0,
      i === 0 ? 0 : (dice.rn2(100) / 100 - 0.5) * 0.22,
    );
    s.rotation.set(
      (dice.rn2(100) / 100 - 0.5) * 0.12,
      dice.rn2(100) / 16,
      (dice.rn2(100) / 100 - 0.5) * 0.12,
    );
    g.add(s);
  }
  return g;
}

/** A radial glow drawn in code, shared by every halo. */
let haloTexture: THREE.DataTexture | null = null;
function haloMap(): THREE.DataTexture {
  if (haloTexture) return haloTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const a = Math.max(0, 1 - d) ** 2.2;
      data.set([255, 255, 255, Math.round(a * 255)], (y * size + x) * 4);
    }
  haloTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  haloTexture.needsUpdate = true;
  return haloTexture;
}

/** A soft haze of light around a glowing thing, so it reads as a light even without bloom. */
export function glowHalo(colour: number, size: number, strength = 0.5): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloMap(),
      color: colour,
      transparent: true,
      opacity: strength,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.scale.set(size, size, 1);
  sprite.renderOrder = 3;
  return sprite;
}

/**
 * Crystals growing out of the rock: six-sided shards with pointed tips fanning from a stony base,
 * dim at the root and bright at the points. Built pointing up; the caller tilts it off the wall.
 */
export function crystalGrowth(
  dice: Dice,
  colour: number,
): { group: THREE.Group; glow: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const tint = new THREE.Color(colour);
  const core = new THREE.MeshStandardMaterial({
    color: tint.clone().multiplyScalar(0.6),
    emissive: colour,
    emissiveIntensity: 0.32,
    roughness: 0.08,
    metalness: 0.05,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: tint.clone().lerp(new THREE.Color(0xffffff), 0.4),
    emissive: colour,
    emissiveIntensity: 1.7,
    roughness: 0.06,
  });
  const base = new THREE.IcosahedronGeometry(0.16, 1);
  const bp = base.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < bp.count; i += 1) {
    v.fromBufferAttribute(bp, i);
    const k = 1 + Math.sin(v.x * 23 + v.z * 17) * 0.15;
    bp.setXYZ(i, v.x * k * 1.4, v.y * k * 0.55, v.z * k * 1.2);
  }
  base.computeVertexNormals();
  g.add(mesh(base, rock(), [0, 0.03, 0]));
  const shards = 7 + dice.rn2(6);
  for (let i = 0; i < shards; i += 1) {
    const len = 0.14 + dice.rn2(10) * 0.045 * (i === 0 ? 1.6 : 1);
    const r = 0.025 + dice.rn2(4) * 0.01 + (i === 0 ? 0.02 : 0);
    const shard = new THREE.Group();
    const body = mesh(
      new THREE.CylinderGeometry(r, r * 1.08, len, 6).translate(0, len / 2, 0),
      core,
    );
    const tip = mesh(new THREE.ConeGeometry(r, r * 2.6, 6).translate(0, len + r * 1.3, 0), glow);
    body.castShadow = false;
    tip.castShadow = false;
    shard.add(body, tip);
    const spread = i === 0 ? 0.1 : 0.35 + dice.rn2(10) * 0.07;
    const around = (i / shards) * Math.PI * 2 + dice.rn2(10) * 0.1;
    shard.position.set(Math.cos(around) * 0.07, 0.05, Math.sin(around) * 0.06);
    shard.rotation.set(Math.sin(around) * spread, dice.rn2(6), -Math.cos(around) * spread);
    g.add(shard);
  }
  g.add(glowHalo(colour, 1.0, 0.2).translateY(0.3));
  return { group: g, glow };
}

/**
 * A crowd of glowing mushrooms on a mossy hump: pale caps on thin stalks, their gills lit from
 * within, tall ones at the back and buttons in front.
 */
export function fungusCrowd(
  dice: Dice,
  colour = 0x4ae8c0,
): { group: THREE.Group; glow: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const tint = new THREE.Color(colour);
  const glow = new THREE.MeshStandardMaterial({
    color: tint.clone().lerp(new THREE.Color(0xffffff), 0.5),
    emissive: colour,
    emissiveIntensity: 1.9,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const cap = new THREE.MeshStandardMaterial({
    color: tint.clone().lerp(new THREE.Color(0xe8f0e8), 0.7),
    emissive: colour,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const stalk = envSurface({ colour: 0xd8e0d0, roughness: 0.7 });
  const hump = new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  hump.scale(1.3, 0.35, 1);
  g.add(mesh(hump, envSurface({ colour: 0x2e3a2a, roughness: 0.95 })));
  const count = 9 + dice.rn2(8);
  for (let i = 0; i < count; i += 1) {
    const back = dice.rn2(100) / 100;
    const x = (dice.rn2(100) / 100 - 0.5) * 0.42;
    const z = (back - 0.5) * 0.24;
    const h = 0.02 + (1 - back) * 0.08 + dice.rn2(4) * 0.015;
    const r = 0.018 + dice.rn2(5) * 0.009 + (1 - back) * 0.01;
    const ground = 0.06 * Math.max(0, 1 - Math.hypot(x / 0.26, z / 0.2) ** 2);
    const s = mesh(new THREE.CylinderGeometry(r * 0.18, r * 0.25, h, 6), stalk, [
      x,
      ground + h / 2,
      z,
    ]);
    s.castShadow = false;
    s.rotation.z = (dice.rn2(100) / 100 - 0.5) * 0.3;
    g.add(s);
    const top = mesh(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), cap, [
      x,
      ground + h,
      z,
    ]);
    top.scale.y = 0.5;
    top.castShadow = false;
    g.add(top);
    const gills = mesh(new THREE.CircleGeometry(r * 0.96, 12).rotateX(Math.PI / 2), glow, [
      x,
      ground + h - 0.001,
      z,
    ]);
    gills.castShadow = false;
    g.add(gills);
  }
  g.add(glowHalo(colour, 1.1, 0.28).translateY(0.12));
  return { group: g, glow };
}
