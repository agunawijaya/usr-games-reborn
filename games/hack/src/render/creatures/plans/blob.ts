import * as THREE from 'three';
import { glowingEyes, syncHalo } from '../cellar-monsters';
import { contactShadow, eye, part, surface } from '../kit';
import type { Creature } from '../creature';
import { restPose } from '../creature';
import { rimFor } from '../rim';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Things without a skeleton: the oozes, the jelly block, the fog cloud, the lights and spheres,
 * the floating eye, the violet fungus and the floor trapper. Each is a mesh whose vertices are
 * pushed by noise in the vertex shader (so it quivers and breathes), a material that suits it
 * (translucent, glowing, frosted, velvety), and a few solid parts inside or on it.
 */
export type BlobKind = 'ooze' | 'cube' | 'cloud' | 'light' | 'sphere' | 'eye' | 'fungus' | 'rug';

export interface BlobSpec {
  id: string;
  kind: BlobKind;
  size: number;
  colour: number;
  /** Second colour: the ooze's core, the fungus caps, the eye's iris. */
  accent?: number;
  opacity?: number;
  glow?: number;
  /** How much the surface heaves. */
  wobble?: number;
  eyes?: { colour: number; count: number };
}

/** A material whose vertices breathe: noise along the normal, animated by time. */
function heaving(
  shared: THREE.MeshStandardMaterial,
  amount: number,
  time: { value: number },
): THREE.MeshStandardMaterial {
  // Its own copy: the surface cache shares materials, and each blob keeps its own clock.
  const base = shared.clone();
  base.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uHeave = { value: amount };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uHeave;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float heave = sin(position.x * 9.0 + uTime * 2.1) * sin(position.y * 7.0 + uTime * 1.7) * sin(position.z * 8.0 + uTime * 2.6);
        transformed += normal * heave * uHeave;`,
      );
  };
  base.customProgramCacheKey = () => `heave-${amount.toFixed(3)}`;
  return base;
}

export function buildBlob(spec: BlobSpec): Creature {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const time = { value: 0 };
  const S = spec.size;
  const rim = rimFor(spec.id);
  const shine = glowingEyes(spec.eyes?.colour ?? spec.accent ?? spec.colour);
  const wobble = spec.wobble ?? 0.03;
  let pulse: (t: number) => void = () => undefined;

  switch (spec.kind) {
    case 'ooze': {
      // A slumped dome of jelly with a darker core and bubbles rising through it.
      const jelly = heaving(
        surface({
          colour: spec.colour,
          roughness: 0.12,
          transparent: true,
          opacity: spec.opacity ?? 0.72,
          emissive: spec.colour,
          emissiveIntensity: spec.glow ?? 0.25,
        }),
        S * wobble,
        time,
      );
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(S * 0.5, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.62),
        jelly,
      );
      dome.scale.set(1.15, 0.72, 1);
      dome.position.y = -S * 0.08;
      body.add(dome);
      body.add(
        part(
          new THREE.SphereGeometry(S * 0.2, 20, 14),
          surface({
            colour: spec.accent ?? spec.colour,
            roughness: 0.4,
            emissive: spec.accent ?? spec.colour,
            emissiveIntensity: 0.6,
          }),
          [0, S * 0.12, 0],
        ),
      );
      const bubbles = new THREE.Group();
      for (let i = 0; i < 8; i += 1)
        bubbles.add(
          part(
            new THREE.SphereGeometry(S * (0.025 + (i % 3) * 0.012), 8, 6),
            surface({ colour: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.5 }),
            [Math.sin(i * 2.4) * S * 0.25, 0, Math.cos(i * 2.4) * S * 0.25],
          ),
        );
      body.add(bubbles);
      pulse = (t) =>
        bubbles.children.forEach((b, i) => (b.position.y = ((t * 0.12 + i / 8) % 1) * S * 0.32));
      break;
    }
    case 'cube': {
      // The jelly block: a wobbling cube of clear jelly with things it has swallowed hanging inside.
      const jelly = heaving(
        surface({
          colour: spec.colour,
          roughness: 0.08,
          transparent: true,
          opacity: spec.opacity ?? 0.42,
          emissive: spec.colour,
          emissiveIntensity: 0.15,
        }),
        S * wobble,
        time,
      );
      const cube = new THREE.Mesh(new RoundedBoxGeometry(S, S, S, 6, S * 0.12), jelly);
      cube.position.y = S * 0.5;
      body.add(cube);
      const boot = part(
        new THREE.BoxGeometry(S * 0.14, S * 0.22, S * 0.28),
        surface({ colour: 0x3a2a1a, roughness: 0.8 }),
        [-S * 0.2, S * 0.4, 0.05],
      );
      boot.rotation.set(0.4, 0.6, 0.3);
      body.add(boot);
      for (let i = 0; i < 5; i += 1)
        body.add(
          part(
            new THREE.CylinderGeometry(S * 0.035, S * 0.035, S * 0.01, 12),
            surface({ colour: 0xe0ac38, metalness: 0.9, roughness: 0.3 }),
            [S * (0.1 + i * 0.04), S * (0.25 + i * 0.09), S * (-0.1 + i * 0.05)],
          ),
        );
      body.add(
        part(
          new THREE.CylinderGeometry(S * 0.05, S * 0.06, S * 0.25, 10),
          surface({ colour: 0x5a8a6a, roughness: 0.1, transparent: true, opacity: 0.8 }),
          [S * 0.18, S * 0.65, -S * 0.15],
        ),
      );
      break;
    }
    case 'cloud': {
      // Fog: overlapping soft puffs that drift and turn, slightly lit from within.
      const puff = surface({
        colour: spec.colour,
        roughness: 1,
        transparent: true,
        opacity: spec.opacity ?? 0.35,
        emissive: spec.colour,
        emissiveIntensity: 0.25,
      }).clone();
      puff.depthWrite = false;
      for (let i = 0; i < 9; i += 1) {
        const p = new THREE.Mesh(
          new THREE.IcosahedronGeometry(S * (0.22 + (i % 3) * 0.06), 2),
          heaving(puff.clone(), S * 0.04, time),
        );
        p.position.set(
          Math.sin(i * 2.4) * S * 0.25,
          S * (0.3 + (i % 4) * 0.1),
          Math.cos(i * 2.4) * S * 0.25,
        );
        body.add(p);
      }
      pulse = (t) => (body.rotation.y = t * 0.15);
      break;
    }
    case 'light': {
      // The yellow light: a bright core in a soft corona that throbs; it lights what is near it.
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(S * 0.18, 20, 14),
        new THREE.MeshBasicMaterial({ color: spec.colour, toneMapped: false }),
      );
      core.position.y = S * 0.6;
      body.add(core);
      const corona = new THREE.Mesh(
        new THREE.SphereGeometry(S * 0.32, 20, 14),
        new THREE.MeshBasicMaterial({
          color: spec.colour,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      corona.position.y = S * 0.6;
      body.add(corona);
      const glow = new THREE.PointLight(spec.colour, 2, S * 4, 2);
      glow.position.y = S * 0.6;
      body.add(glow);
      pulse = (t) => {
        const k = 1 + Math.sin(t * 5) * 0.12;
        corona.scale.setScalar(k);
        glow.intensity = 1.6 + Math.sin(t * 5) * 0.4;
      };
      break;
    }
    case 'sphere': {
      // The freezing sphere: a faceted ball of ice with frost spikes and a cold heart.
      const ice = surface({
        colour: spec.colour,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: 0.85,
        emissive: spec.accent ?? spec.colour,
        emissiveIntensity: 0.4,
      });
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(S * 0.3, 1), ice);
      ball.position.y = S * 0.55;
      body.add(ball);
      for (let i = 0; i < 14; i += 1) {
        const dir = new THREE.Vector3(
          Math.sin(i * 2.4) * Math.cos(i * 0.7),
          Math.cos(i * 1.3),
          Math.cos(i * 2.4) * Math.sin(i * 0.9),
        ).normalize();
        const spike = part(new THREE.ConeGeometry(S * 0.04, S * 0.22, 5), ice);
        spike.position
          .copy(dir.clone().multiplyScalar(S * 0.33))
          .add(new THREE.Vector3(0, S * 0.55, 0));
        spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        body.add(spike);
      }
      pulse = (t) => (ball.rotation.y = t * 0.6);
      break;
    }
    case 'eye': {
      // The floating eye: one great eye in a lidded, leathery ball, drifting at head height.
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(S * 0.3, 32, 20),
        surface({ colour: spec.colour, roughness: 0.6 }),
      );
      ball.position.y = S * 0.75;
      body.add(ball);
      const big = eye({
        radius: S * 0.2,
        iris: spec.accent ?? 0x3a6aff,
        white: 0xc8b0a8,
        irisSize: 0.6,
        shine,
        glowIris: true,
        halo: { material: shine.userData.halo as THREE.SpriteMaterial, size: 5 },
      });
      big.position.set(0, S * 0.78, S * 0.17);
      body.add(big);
      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(S * 0.31, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.32),
        surface({ colour: spec.colour, roughness: 0.65 }),
      );
      lid.position.y = S * 0.75;
      lid.rotation.x = 0.6;
      body.add(lid);
      pulse = (t) => {
        body.position.y = Math.sin(t * 1.3) * S * 0.05;
        lid.rotation.x = 0.6 + Math.max(0, Math.sin(t * 0.7) - 0.97) * 12;
      };
      break;
    }
    case 'fungus': {
      // The violet fungus: a clump of velvety caps on twisted stalks, tendrils that reach.
      const flesh = surface({ colour: spec.colour, roughness: 0.9 });
      const caps = surface({
        colour: spec.accent ?? spec.colour,
        roughness: 0.75,
        emissive: spec.accent ?? spec.colour,
        emissiveIntensity: 0.25,
      });
      for (let i = 0; i < 6; i += 1) {
        const h = S * (0.3 + (i % 3) * 0.16);
        const x = Math.sin(i * 2.1) * S * 0.18;
        const z = Math.cos(i * 2.1) * S * 0.18;
        body.add(part(new THREE.CylinderGeometry(S * 0.035, S * 0.06, h, 8), flesh, [x, h / 2, z]));
        const r = S * (0.12 + (i % 2) * 0.05);
        const cap = part(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), caps, [
          x,
          h,
          z,
        ]);
        cap.scale.y = 0.6;
        body.add(cap);
        // Pale gills under the cap, and a few spots on top that glow faintly.
        body.add(
          part(
            new THREE.CircleGeometry(r * 0.95, 16).rotateX(Math.PI / 2),
            surface({ colour: 0xc8a8c8, roughness: 0.9, side: THREE.DoubleSide }),
            [x, h - r * 0.02, z],
          ),
        );
        for (let d = 0; d < 3; d += 1)
          body.add(
            part(
              new THREE.SphereGeometry(r * 0.12, 6, 4),
              surface({ colour: 0xf0d0ff, emissive: 0xc890ff, emissiveIntensity: 0.6 }),
              [
                x + Math.sin(d * 2.1 + i) * r * 0.5,
                h + r * 0.45,
                z + Math.cos(d * 2.1 + i) * r * 0.5,
              ],
            ),
          );
      }
      const tendrils = new THREE.Group();
      for (let i = 0; i < 4; i += 1) {
        const t = part(
          new THREE.CylinderGeometry(S * 0.008, S * 0.025, S * 0.75, 6).translate(0, S * 0.37, 0),
          flesh,
          [Math.sin(i * 1.6) * S * 0.2, S * 0.05, Math.cos(i * 1.6) * S * 0.2],
        );
        t.rotation.set(0.9, i * 1.6, 0);
        tendrils.add(t);
      }
      body.add(tendrils);
      pulse = (t) =>
        tendrils.children.forEach((c, i) => (c.rotation.x = 0.9 + Math.sin(t * 1.5 + i) * 0.25));
      break;
    }
    case 'rug': {
      // The floor trapper: a broad, mottled skin flat on the floor that rises at the edges to wrap.
      // An irregular, mottled hide that matches the floor, its rim lined with small teeth.
      const hide = heaving(surface({ colour: spec.colour, roughness: 0.95 }), S * 0.02, time);
      const outline = new THREE.Shape();
      for (let i = 0; i <= 24; i += 1) {
        const a = (i / 24) * Math.PI * 2;
        const r = S * (0.5 + Math.sin(a * 3) * 0.06 + Math.cos(a * 5) * 0.04);
        if (i === 0) outline.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else outline.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const sheet = new THREE.Mesh(
        new THREE.ExtrudeGeometry(outline, {
          depth: S * 0.05,
          bevelEnabled: true,
          bevelSize: S * 0.03,
          bevelThickness: S * 0.02,
          bevelSegments: 2,
          curveSegments: 4,
        }).rotateX(-Math.PI / 2),
        hide,
      );
      sheet.position.y = S * 0.01;
      body.add(sheet);
      for (let i = 0; i < 18; i += 1) {
        const a = (i / 18) * Math.PI * 2;
        const r = S * (0.5 + Math.sin(a * 3) * 0.06 + Math.cos(a * 5) * 0.04);
        body.add(
          part(
            new THREE.ConeGeometry(S * 0.012, S * 0.05, 4),
            surface({ colour: 0xd8ccb0, roughness: 0.4 }),
            [Math.cos(a) * r, S * 0.08, -Math.sin(a) * r],
          ),
        );
      }
      pulse = (t) => (sheet.scale.y = 1 + Math.sin(t * 0.8) * 0.3);
      break;
    }
  }
  if (spec.eyes && spec.kind !== 'eye') {
    for (let i = 0; i < spec.eyes.count; i += 1) {
      const e = eye({
        radius: S * 0.04,
        iris: spec.eyes.colour,
        white: 0x140c08,
        shine,
        glowIris: true,
        halo: { material: shine.userData.halo as THREE.SpriteMaterial, size: 7 },
      });
      e.position.set(Math.sin(i * 2.1) * S * 0.18, S * (0.32 + (i % 2) * 0.06), S * 0.33);
      body.add(e);
    }
  }
  if (spec.kind !== 'light' && spec.kind !== 'cloud') root.add(contactShadow(S * 0.45, S * 0.45));
  const creature: Creature = {
    root,
    rim,
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  creature.update = (t, dt, reduced) => {
    time.value = reduced ? 0 : t;
    if (!reduced) pulse(t);
    const p = creature.pose;
    // Attack is a lunge-swell; hurt a shudder.
    body.scale.set(1 + p.attack * 0.12, 1 - p.attack * 0.08 + p.hurt * 0.05, 1 + p.attack * 0.12);
    body.rotation.z = p.hurt * Math.sin(t * 40) * 0.05;
    syncHalo(shine);
  };
  return creature;
}
