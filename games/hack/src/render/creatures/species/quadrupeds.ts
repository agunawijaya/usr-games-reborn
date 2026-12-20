import * as THREE from 'three';
import { part, surface } from '../kit';
import { onBone } from '../cellar-monsters';
import { pair } from '../../sculpt/anatomy';
import { pose } from '../../sculpt/sculpted';
import { leatherWing } from '../plans/wing';
import type { QuadSpec } from '../plans/quadruped';

/**
 * The four-legged cast below the cellar. Each is a description for the quadruped plan: what makes
 * the animal read at gameplay distance is its stance, its head and one signature part.
 */
export const JAGUAR: QuadSpec = {
  id: 'jaguar',
  shoulder: 0.42,
  length: 1.25,
  girth: 1.15,
  depth: 1.2,
  slope: 0.97,
  legThickness: 1.3,
  colour: 0xb8823c,
  belly: 0xe6d2a8,
  back: 0x9a6a2c,
  spots: { colour: 0x2a1a10, count: 46, size: 0.035, seed: 7 },
  head: {
    size: 1.2,
    snout: 0.38,
    pitch: 0.15,
    ears: 'round',
    teeth: 'fangs',
    snoutColour: 0xd8c098,
  },
  neck: { length: 0.75, up: 0.3, thickness: 1.3 },
  tail: { length: 1.15, thickness: 0.75, up: -0.35 },
  coat: 'short',
  eyes: { colour: 0xf0c040, slit: true, size: 1.1 },
};

/** The stag lion: a lion's body, a long horse-like face that grins too wide, and short antlers. */
export const STAG_LION: QuadSpec = {
  id: 'stag-lion',
  shoulder: 0.62,
  length: 1.05,
  girth: 1.15,
  depth: 1.15,
  slope: 0.82,
  legThickness: 1.15,
  colour: 0x9a7448,
  belly: 0xc8b08a,
  back: 0x6a4a2c,
  head: {
    size: 1.15,
    snout: 1.4,
    pitch: 0.45,
    ears: 'small',
    horns: 'antlers',
    hornColour: 0xc8b89a,
    teeth: 'fangs',
    snoutColour: 0x4a3626,
  },
  neck: { length: 1.1, up: 0.6, thickness: 1.2 },
  mane: 1.2,
  tail: { length: 0.8, tuft: 1.4 },
  coat: 'short',
  eyes: { colour: 0xff7a2a },
};

export const UNICORN: QuadSpec = {
  id: 'unicorn',
  shoulder: 0.74,
  length: 1.05,
  girth: 0.95,
  depth: 1.2,
  legThickness: 0.85,
  colour: 0xe8e4dc,
  belly: 0xf4f0ea,
  back: 0xd8d2c8,
  head: {
    size: 1.0,
    snout: 1.55,
    pitch: 0.95,
    ears: 'pointed',
    horns: 'single',
    hornColour: 0xf0d890,
    teeth: 'none',
    snoutColour: 0xd8d0c4,
  },
  neck: { length: 1.45, up: 1.05, thickness: 1.05 },
  mane: 1.0,
  hooves: true,
  // A horse's tail hangs and flows; no lion's tuft.
  tail: { length: 0.75, thickness: 1.6, up: -1.2 },
  coat: 'short',
  furColour: 0xf8f8ff,
  eyes: { colour: 0x6ab0ff, size: 0.9 },
};

/** The thornback bear: a bear's bulk and hump with a ridge of dark thorns and a hooked beak. */
export const THORNBACK_BEAR: QuadSpec = {
  id: 'thornback-bear',
  shoulder: 0.72,
  length: 0.9,
  girth: 1.6,
  depth: 1.25,
  slope: 0.94,
  legThickness: 1.7,
  colour: 0x4a3626,
  belly: 0x6a5240,
  back: 0x3a2a1e,
  hump: 1.4,
  head: {
    size: 1.35,
    snout: 0.45,
    pitch: 0.35,
    ears: 'round',
    teeth: 'none',
    beak: 1,
    snoutColour: 0x2a2420,
  },
  neck: { length: 0.6, up: 0.25, thickness: 1.5 },
  tail: { length: 0.15, thickness: 1.2 },
  coat: 'shaggy',
  eyes: { colour: 0xffb030, size: 1.1 },
  extras(s, k) {
    const thorn = surface({ colour: 0x1c1814, roughness: 0.5 });
    for (let i = 0; i < 9; i += 1) {
      const z = k.chestZ * 0.8 - i * k.girth * 0.12;
      const t = part(
        new THREE.ConeGeometry(k.girth * 0.035, k.girth * (0.22 - Math.abs(i - 3) * 0.015), 6),
        thorn,
        onBone(s, i < 4 ? 'chest' : 'pelvis', 0, k.backY + k.girth * 0.12, z),
      );
      t.rotation.x = -0.5;
      (i < 4 ? s.bones.chest! : s.bones.pelvis!).add(t);
    }
    // A hooked beak where a bear's nose would be.
    const beak = part(
      new THREE.ConeGeometry(k.girth * 0.06, k.girth * 0.16, 8),
      surface({ colour: 0x2a2018, roughness: 0.4 }),
      onBone(s, 'head', 0, k.snoutTip[1], k.snoutTip[2] - k.girth * 0.02),
    );
    beak.rotation.x = Math.PI / 2 + 0.6;
    s.bones.head!.add(beak);
  },
};

/** The rust nibbler: a low armoured grazer with feathery feelers that taste metal from afar. */
export const RUST_NIBBLER: QuadSpec = {
  id: 'rust-nibbler',
  shoulder: 0.42,
  length: 1.1,
  girth: 1.45,
  depth: 1.1,
  legThickness: 1.2,
  sprawl: 0.25,
  colour: 0xa8582a,
  belly: 0x6a3a20,
  back: 0xc8743a,
  head: { size: 0.9, snout: 0.7, ears: 'none', teeth: 'none', snoutColour: 0x7a4020 },
  neck: { length: 0.5, up: 0.1 },
  tail: { length: 0.6, thickness: 1.6, up: 0 },
  coat: 'hide',
  roughness: 0.55,
  eyes: { colour: 0x7aff5a, size: 0.9 },
  parts: (k) => [
    // Overlapping plates down the back, like a woodlouse made of old iron.
    ...[0, 1, 2, 3, 4].map((i) => ({
      shape: {
        kind: 'ellipsoid' as const,
        c: [0, k.backY + k.girth * 0.05, k.chestZ - i * k.girth * 0.14] as [number, number, number],
        r: [k.girth * 0.24, k.girth * 0.1, k.girth * 0.1] as [number, number, number],
      },
      bone: i < 2 ? 'chest' : 'pelvis',
      colour: i % 2 ? 0xb8642e : 0x9a4a22,
      blend: k.girth * 0.02,
    })),
  ],
  extras(s, k) {
    const feeler = surface({ colour: 0xd8a060, roughness: 0.6 });
    for (const side of [1, -1]) {
      const g = new THREE.Group();
      g.position.set(
        ...onBone(
          s,
          'head',
          side * k.girth * 0.06,
          k.head[1] + k.girth * 0.08,
          k.head[2] + k.girth * 0.05,
        ),
      );
      for (let i = 0; i < 6; i += 1) {
        const plume = part(new THREE.ConeGeometry(k.girth * 0.02, k.girth * 0.12, 5), feeler, [
          side * i * k.girth * 0.03,
          i * k.girth * 0.05,
          i * k.girth * 0.04,
        ]);
        plume.rotation.set(0.8, 0, side * 0.6);
        g.add(plume);
      }
      g.name = `feeler${side > 0 ? 'L' : 'R'}`;
      s.bones.head!.add(g);
    }
  },
  animate(s, creature, time, reduced) {
    for (const name of ['feelerL', 'feelerR']) {
      const f = s.bones.head!.getObjectByName(name);
      if (f)
        f.rotation.z = reduced
          ? 0
          : Math.sin(time * 4 + (name === 'feelerL' ? 0 : 1.3)) *
            0.25 *
            (0.4 + creature.pose.alert);
    }
  },
};

/** The wumpus: a heap of shaggy grey fur on stubby legs, with a wide, patient mouth. */
export const WUMPUS: QuadSpec = {
  id: 'wumpus',
  shoulder: 0.62,
  length: 0.8,
  girth: 2.0,
  depth: 1.35,
  legThickness: 1.9,
  colour: 0x6a6660,
  belly: 0x4a4642,
  back: 0x8a8680,
  hump: 1.8,
  head: { size: 1.8, snout: 0.4, pitch: 0.2, ears: 'small', teeth: 'tusks', snoutColour: 0x3a3634 },
  neck: { length: 0.55, up: 0.1, thickness: 1.8 },
  tail: { length: 0.1 },
  coat: 'shaggy',
  eyes: { colour: 0xffe070, size: 0.8 },
};

/** The chameleon: low, splayed, a curled tail and turret eyes; its colours drift (see animate). */
export const CHAMELEON: QuadSpec = {
  id: 'chameleon',
  shoulder: 0.3,
  length: 1.3,
  girth: 1.1,
  sprawl: 0.6,
  colour: 0x5a8a3a,
  belly: 0xa8c870,
  back: 0x3a6a2a,
  head: { size: 1.2, snout: 0.5, ears: 'none', teeth: 'none', snoutColour: 0x6a9a4a },
  neck: { length: 0.3, up: 0.25 },
  tail: { length: 1.3, thickness: 0.8, up: 0.3 },
  coat: 'scales',
  eyes: { colour: 0xffd040, size: 1.4 },
  parts: (k) =>
    pair((side) => ({
      shape: {
        kind: 'ellipsoid',
        c: [side * k.girth * 0.11, k.head[1] + k.girth * 0.04, k.head[2] + k.girth * 0.02],
        r: [k.girth * 0.07, k.girth * 0.07, k.girth * 0.07],
      },
      bone: 'head',
      colour: 0x6a9a4a,
      blend: k.girth * 0.03,
    })),
  animate(s, creature, time, reduced) {
    // Its colour drifts slowly between moss and rust: it never quite matches the floor.
    const material = s.mesh.material as THREE.MeshStandardMaterial;
    const t = reduced ? 0 : (Math.sin(time * 0.4) + 1) / 2;
    material.color.setRGB(1 - t * 0.2, 1 - t * 0.35 + creature.pose.hurt * 0.2, 1 - t * 0.5);
  },
};

/** The dragon's body; the wings, spines and the ember in its throat are added in extras. */
export const DRAGON: QuadSpec = {
  id: 'dragon',
  shoulder: 0.9,
  length: 1.15,
  girth: 1.35,
  depth: 1.15,
  slope: 0.95,
  legThickness: 1.5,
  colour: 0x4a2a2a,
  belly: 0xb8865a,
  back: 0x2e1a1c,
  head: {
    size: 1.0,
    snout: 1.3,
    pitch: 0.3,
    ears: 'none',
    horns: 'curled',
    hornColour: 0x2a2220,
    teeth: 'fangs',
    snoutColour: 0x3a2222,
  },
  neck: { length: 1.8, up: 0.85, thickness: 1.05 },
  tail: { length: 1.4, thickness: 1.4, up: -0.45 },
  coat: 'scales',
  roughness: 0.45,
  eyes: { colour: 0xffa020, slit: true, size: 1.1 },
  extras(s, k) {
    const membrane = surface({ colour: 0x3a1e1e, roughness: 0.75, side: THREE.DoubleSide });
    const boneMat = surface({ colour: 0x2a1818, roughness: 0.5 });
    for (const side of [1, -1] as const) {
      const wing = leatherWing(k.size * 1.55, side, membrane, boneMat, 4);
      wing.name = side > 0 ? 'wingL' : 'wingR';
      wing.position.set(...onBone(s, 'chest', side * k.girth * 0.12, k.backY, k.chestZ * 0.8));
      wing.rotation.set(0.2, side * 0.25, 0);
      s.bones.chest!.add(wing);
    }
    // A ridge of spines from the skull down to the tail.
    const spine = surface({ colour: 0x1e1214, roughness: 0.5 });
    for (let i = 0; i < 7; i += 1) {
      const z = k.chestZ - i * k.girth * 0.14;
      const bone = i < 3 ? 'chest' : 'pelvis';
      const t = part(
        new THREE.ConeGeometry(k.girth * 0.03, k.girth * 0.12, 5),
        spine,
        onBone(s, bone, 0, k.backY + k.girth * 0.04, z),
      );
      t.rotation.x = -0.4;
      s.bones[bone]!.add(t);
    }
    // An ember glow deep in the throat: the warning before the breath.
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(k.size * 0.05, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff6a1a, toneMapped: false }),
    );
    ember.name = 'ember';
    ember.position.set(
      ...onBone(s, 'jaw', 0, k.snoutTip[1] - k.size * 0.06, k.snoutTip[2] - k.size * 0.18),
    );
    s.bones.jaw!.add(ember);
  },
  animate(s, creature, time, reduced) {
    const beat = reduced ? 0 : Math.sin(time * (creature.pose.attack > 0 ? 6 : 1.2));
    for (const [name, side] of [
      ['wingL', 1],
      ['wingR', -1],
    ] as const) {
      const w = s.bones.chest!.getObjectByName(name);
      if (w) w.rotation.z = side * (0.15 + beat * 0.25 + creature.pose.alert * 0.2);
    }
    const ember = s.bones.jaw!.getObjectByName('ember');
    if (ember)
      ember.scale.setScalar(
        0.5 + creature.pose.attack * 1.5 + (reduced ? 0 : Math.sin(time * 9) * 0.1),
      );
    pose(s, 'jaw', 0.15 + creature.pose.attack * 0.6);
  },
};

export const QUADRUPEDS: Readonly<Record<string, QuadSpec>> = {
  jaguar: JAGUAR,
  leocrotta: STAG_LION,
  unicorn: UNICORN,
  owlbear: THORNBACK_BEAR,
  'rust monster': RUST_NIBBLER,
  wumpus: WUMPUS,
  chameleon: CHAMELEON,
  dragon: DRAGON,
};
