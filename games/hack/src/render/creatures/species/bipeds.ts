import * as THREE from 'three';
import { part, surface } from '../kit';
import { onBone } from '../cellar-monsters';
import { pose } from '../../sculpt/sculpted';
import type { BipedSpec } from '../plans/biped';

/**
 * Everything below the cellar that walks on two legs (or floats where legs would be). A short
 * description each: build, head, garment and one thing in the hand.
 */
const shade = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();

export const BIPEDS: Readonly<Record<string, BipedSpec>> = {
  gnome: {
    id: 'gnome',
    height: 0.55,
    bulk: 1.1,
    headSize: 1.35,
    head: 'human',
    skin: 0xc89070,
    clothes: { shirt: 0x5a6a3a, trousers: 0x4a3a2a, hood: 0x8a2a24, belt: 0x2a1a10 },
    beard: 0xd8d0c4,
    ears: 'pointed',
    feet: 'boots',
    prop: 'pick',
    eyes: { colour: 0x9ad0ff, size: 0.9 },
  },
  hobgoblin: {
    id: 'hobgoblin',
    height: 0.82,
    bulk: 1.15,
    hunch: 0.25,
    headSize: 1.2,
    head: 'goblin',
    skin: 0x7a6a3a,
    face: 0x6a5a30,
    clothes: { shirt: 0x5a3a22, loincloth: 0x3a2a1a, belt: 0x2a1a10 },
    ears: 'big',
    feet: 'bare',
    hands: 'claws',
    prop: 'club',
    eyes: { colour: 0xffc040 },
  },
  kobold: {
    id: 'kobold',
    height: 0.62,
    bulk: 0.9,
    hunch: 0.35,
    headSize: 1.2,
    head: 'dog',
    skin: 0x8a5a3a,
    face: 0x9a6a46,
    clothes: { loincloth: 0x4a4a3a },
    ears: 'pointed',
    horns: 'short',
    hornColour: 0xd8c8a0,
    feet: 'talons',
    hands: 'claws',
    tail: { length: 1.2 },
    prop: 'spear',
    eyes: { colour: 0xff6a2a },
  },
  leprechaun: {
    id: 'leprechaun',
    height: 0.5,
    bulk: 1,
    headSize: 1.45,
    head: 'human',
    skin: 0xe8b890,
    clothes: { shirt: 0x2e6a3a, trousers: 0x2e5a32, belt: 0x1a1410 },
    beard: 0xc8582a,
    ears: 'pointed',
    feet: 'boots',
    prop: 'sack',
    eyes: { colour: 0x6aff8a, size: 1.1 },
    extras(s, k) {
      // A tall green hat with a buckle: the silhouette says who it is from across a room.
      const felt = surface({ colour: 0x2a5a30, roughness: 0.85 });
      const hat = new THREE.Group();
      hat.add(
        part(new THREE.CylinderGeometry(k.headR * 1.55, k.headR * 1.55, k.headR * 0.12, 18), felt),
      );
      hat.add(
        part(new THREE.CylinderGeometry(k.headR * 0.8, k.headR * 0.95, k.headR * 1.3, 16), felt, [
          0,
          k.headR * 0.65,
          0,
        ]),
      );
      hat.add(
        part(
          new THREE.BoxGeometry(k.headR * 0.5, k.headR * 0.4, k.headR * 0.05),
          surface({ colour: 0xd8b040, metalness: 0.8, roughness: 0.3 }),
          [0, k.headR * 0.3, k.headR * 0.92],
        ),
      );
      hat.position.set(...onBone(s, 'head', 0, k.head[1] + k.headR * 0.8, k.head[2]));
      hat.rotation.z = 0.12;
      s.bones.head!.add(hat);
    },
  },
  homunculus: {
    id: 'pocket-sprite',
    height: 0.32,
    float: 0.6,
    headSize: 1.5,
    head: 'imp',
    skin: 0x6a8a4a,
    ears: 'big',
    feet: 'none',
    hands: 'claws',
    wings: 'bat',
    wingColour: 0x3a4a2a,
    eyes: { colour: 0xffe040, size: 1.3 },
  },
  imp: {
    id: 'imp',
    height: 0.48,
    float: 0.25,
    headSize: 1.35,
    head: 'imp',
    skin: 0x9a2a1e,
    face: 0x7a2218,
    horns: 'curl',
    ears: 'pointed',
    feet: 'talons',
    hands: 'claws',
    tail: { length: 1.6, thickness: 0.6 },
    wings: 'bat',
    wingColour: 0x4a1410,
    eyes: { colour: 0xffd040, size: 1.2 },
  },
  quasit: {
    id: 'mischief-sprite',
    height: 0.46,
    hunch: 0.4,
    headSize: 1.3,
    head: 'imp',
    skin: 0x4a5a6a,
    horns: 'long',
    ears: 'big',
    feet: 'talons',
    hands: 'claws',
    arms: 1.25,
    tail: { length: 1.4, thickness: 0.5 },
    eyes: { colour: 0xb8ff4a, size: 1.2 },
  },
  orc: {
    id: 'orc',
    height: 0.95,
    bulk: 1.3,
    hunch: 0.2,
    head: 'pig',
    skin: 0x5a6a3a,
    face: 0x6a7a44,
    clothes: { shirt: 0x4a3a2a, trousers: 0x3a3024, belt: 0x1a1410 },
    ears: 'pointed',
    feet: 'boots',
    prop: 'axe',
    eyes: { colour: 0xff3a1a },
  },
  zombie: {
    id: 'zombie',
    height: 1.0,
    bulk: 0.95,
    hunch: 0.45,
    head: 'human',
    skin: 0x7a8a6a,
    clothes: { shirt: 0x5a5a6a, trousers: 0x3a3a44 },
    hair: 0x3a3428,
    feet: 'boots',
    eyes: { colour: 0xd8f0a0, glow: true },
    animate(s, creature) {
      // Arms held out in front, the shamble everyone knows.
      pose(s, 'shoulderL', -1.25 - creature.pose.attack * 0.3, 0, 0.1);
      pose(s, 'shoulderR', -1.2 - creature.pose.attack * 0.4, 0, -0.1);
      pose(s, 'head', 0.15, 0, 0.25);
    },
  },
  nymph: {
    id: 'thief-fairy',
    height: 0.46,
    float: 0.35,
    bulk: 0.8,
    headSize: 1.35,
    head: 'human',
    skin: 0xc8e0b0,
    clothes: { robe: 0x2a4a2a, hood: 0x1e3a22 },
    feet: 'none',
    wings: 'insect',
    wingColour: 0xa8f0c8,
    prop: 'sack',
    eyes: { colour: 0x8affb0, size: 1.3 },
  },
  nurse: {
    id: 'healing-fairy',
    height: 0.48,
    float: 0.35,
    bulk: 0.8,
    headSize: 1.35,
    head: 'human',
    skin: 0xf0d0c0,
    hair: 0xf0e8d8,
    clothes: { robe: 0xe8f0f0, belt: 0x6ac0a8 },
    feet: 'none',
    wings: 'insect',
    wingColour: 0xf8f0ff,
    prop: 'staff',
    eyes: { colour: 0x8ae0ff, size: 1.2 },
  },
  tengu: {
    id: 'tengu',
    height: 0.95,
    bulk: 0.95,
    head: 'crow',
    skin: 0x1e1c22,
    face: 0x3a3430,
    clothes: { robe: 0x6a2a2a, belt: 0xd8b040 },
    feet: 'talons',
    hands: 'claws',
    wings: 'bat',
    wingColour: 0x1a1820,
    eyes: { colour: 0xffa020 },
  },
  wraith: {
    id: 'wraith',
    height: 1.15,
    float: 0.12,
    bulk: 0.95,
    hunch: 0.3,
    head: 'hood',
    skin: 0x14141a,
    clothes: { robe: 0x1a1a22, hood: 0x16161c },
    feet: 'none',
    hands: 'claws',
    arms: 1.2,
    eyes: { colour: 0x9ad0ff, size: 1.4, glow: true },
    animate(s, creature, time, reduced) {
      // The hem never quite settles: the whole figure sways like cloth in a draught.
      if (!reduced) s.root.rotation.z = Math.sin(time * 1.3) * 0.04;
      pose(s, 'shoulderL', -0.9 - creature.pose.alert * 0.5, 0, 0.2);
      pose(s, 'shoulderR', -0.8 - creature.pose.attack * 1.2, 0, -0.2);
    },
  },
  troll: {
    id: 'troll',
    height: 1.55,
    bulk: 1.25,
    arms: 1.45,
    armThickness: 1.15,
    hunch: 0.55,
    head: 'brute',
    skin: 0x4a6a4a,
    face: 0x5a7a52,
    clothes: { loincloth: 0x4a3a2a },
    hair: 0x2a3a22,
    ears: 'pointed',
    feet: 'bare',
    hands: 'big',
    prop: 'club',
    eyes: { colour: 0xffd060 },
  },
  yeti: {
    id: 'yeti',
    height: 1.35,
    bulk: 1.5,
    arms: 1.3,
    armThickness: 1.4,
    hunch: 0.35,
    head: 'ape',
    skin: 0xe8ecf0,
    face: 0x8a96a8,
    feet: 'bare',
    hands: 'big',
    eyes: { colour: 0x6ad0ff },
    coat: { length: 0.04, tipLift: 1.2, density: 240, droop: 0.6, comb: [0, -1, -0.2] },
  },
  stalker: {
    id: 'stalker',
    height: 1.35,
    bulk: 0.9,
    arms: 1.2,
    hunch: 0.2,
    head: 'human',
    skin: 0x8a9ab0,
    feet: 'bare',
    hands: 'claws',
    eyes: { colour: 0xd0e8ff, size: 0.8 },
    roughness: 0.2,
  },
  'umber hulk': {
    id: 'gloom-digger',
    height: 1.45,
    bulk: 1.55,
    arms: 1.2,
    armThickness: 1.5,
    hunch: 0.45,
    head: 'beetle',
    skin: 0x2a2420,
    face: 0x3a302a,
    feet: 'talons',
    hands: 'big',
    roughness: 0.4,
    eyes: { colour: 0xff8a2a, size: 1.4, glow: true },
    extras(s, k) {
      // Mandibles like a pair of pickaxes: what it digs with, and what it bites with.
      const chitin = surface({ colour: 0x1a1614, roughness: 0.3 });
      for (const side of [1, -1]) {
        const m = part(
          new THREE.ConeGeometry(k.headR * 0.18, k.headR * 1.1, 6),
          chitin,
          onBone(
            s,
            'jaw',
            side * k.headR * 0.45,
            k.head[1] - k.headR * 0.5,
            k.head[2] + k.headR * 1.1,
          ),
        );
        m.rotation.set(Math.PI / 2, 0, side * 0.5);
        s.bones.jaw!.add(m);
      }
    },
  },
  vampire: {
    id: 'vampire',
    height: 1.15,
    bulk: 0.95,
    head: 'human',
    skin: 0xd8d4e0,
    clothes: { shirt: 0x1a1a22, trousers: 0x1a1a1e, cape: 0x3a0e18, longSleeves: true },
    hair: 0x14121a,
    ears: 'pointed',
    feet: 'boots',
    eyes: { colour: 0xff3a3a, glow: true },
    extras(s, k) {
      // A high stiff collar that frames the face from behind.
      const collar = part(
        new THREE.CylinderGeometry(
          k.headR * 1.5,
          k.headR * 0.9,
          k.headR * 1.6,
          16,
          1,
          true,
          Math.PI * 0.75,
          Math.PI * 1.5,
        ),
        surface({ colour: 0x4a1020, roughness: 0.7, side: THREE.DoubleSide }),
        onBone(s, 'chest', 0, k.shoulderY + k.headR * 0.6, -k.headR * 0.2),
      );
      s.bones.chest!.add(collar);
    },
  },
  zruty: {
    id: 'ridge-brute',
    height: 1.6,
    bulk: 1.7,
    arms: 1.15,
    armThickness: 1.6,
    hunch: 0.35,
    head: 'brute',
    skin: 0x6a5a4a,
    face: 0x5a4a3a,
    feet: 'bare',
    hands: 'big',
    roughness: 0.95,
    eyes: { colour: 0xff6a1a },
    parts: (k) =>
      [0, 1, 2, 3, 4].map((i) => ({
        shape: {
          kind: 'ellipsoid' as const,
          c: [0, k.chestY + k.height * 0.08 - i * k.height * 0.05, -k.height * 0.08] as [
            number,
            number,
            number,
          ],
          r: [k.height * 0.05, k.height * 0.035, k.height * 0.04] as [number, number, number],
        },
        bone: 'chest',
        colour: shade(0x6a5a4a, 0.7),
        blend: k.height * 0.01,
      })),
  },
  ettin: {
    id: 'two-headed-giant',
    height: 1.9,
    bulk: 1.55,
    arms: 1.1,
    armThickness: 1.3,
    head: 'brute',
    twoHeads: true,
    headSize: 0.95,
    skin: 0x9a7a5a,
    face: 0x8a6a4a,
    clothes: { shirt: 0x5a4a3a, loincloth: 0x3a2e22, belt: 0x1a1410 },
    hair: 0x3a2a1a,
    feet: 'bare',
    hands: 'big',
    prop: 'club',
    eyes: { colour: 0xffb040 },
  },
  demon: {
    id: 'ember-fiend',
    height: 1.5,
    bulk: 1.35,
    hunch: 0.2,
    head: 'demon',
    skin: 0x3a1410,
    face: 0x2a0e0a,
    horns: 'long',
    hornColour: 0x1a1210,
    ears: 'pointed',
    feet: 'hooves',
    hands: 'claws',
    tail: { length: 2, thickness: 0.8 },
    wings: 'bat',
    wingColour: 0x2a0a08,
    eyes: { colour: 0xffa020, size: 1.2, glow: true },
    // Embers glow in the cracks of its hide.
    parts: (k) =>
      [0, 1, 2, 3, 4, 5].map((i) => ({
        shape: {
          kind: 'ellipsoid' as const,
          c: [
            Math.sin(i * 2.1) * k.height * 0.08,
            k.chestY + Math.cos(i * 1.3) * k.height * 0.08,
            k.height * 0.07,
          ] as [number, number, number],
          r: [k.height * 0.012, k.height * 0.05, k.height * 0.01] as [number, number, number],
        },
        bone: '',
        colour: 0xff6a1a,
        paint: true,
      })),
  },
  minotaur: {
    id: 'minotaur',
    height: 1.7,
    bulk: 1.6,
    armThickness: 1.4,
    hunch: 0.25,
    head: 'bull',
    skin: 0x4a3022,
    face: 0x3a261c,
    horns: 'bull',
    hornColour: 0xd8c8a8,
    clothes: { loincloth: 0x6a3a22, belt: 0x2a1a10 },
    feet: 'hooves',
    hands: 'big',
    prop: 'axe',
    eyes: { colour: 0xff4a1a },
    coat: { length: 0.02, tipLift: 1.3, density: 300, droop: 0.3, comb: [0, -0.5, -0.5] },
  },
  shopkeeper: {
    id: 'shopkeeper',
    height: 1.0,
    bulk: 1.2,
    headSize: 1.2,
    head: 'human',
    skin: 0xd09a72,
    hair: 0x8a8a8e,
    hairStyle: 'balding',
    beard: 0x8a8a8e,
    clothes: { shirt: 0x5a3a2a, trousers: 0x2a2a3a, apron: 0xc8b48e, belt: 0x2a1a10 },
    feet: 'boots',
    eyes: { colour: 0x4a3426 },
    extras(s, k) {
      // Little round spectacles that flash in the lantern light.
      const wire = surface({ colour: 0xd8b860, metalness: 0.9, roughness: 0.25 });
      for (const side of [1, -1]) {
        const lens = part(
          new THREE.TorusGeometry(k.headR * 0.22, k.headR * 0.03, 6, 16),
          wire,
          onBone(
            s,
            'head',
            side * k.headR * 0.36,
            k.head[1] + k.headR * 0.12,
            k.head[2] + k.headR * 0.92,
          ),
        );
        s.bones.head!.add(lens);
      }
    },
  },
  'wizard of Yendor': {
    id: 'wizard-of-yendor',
    height: 1.45,
    float: 0.08,
    bulk: 1.05,
    head: 'hood',
    skin: 0x1a1022,
    clothes: { robe: 0x2a1a4a, hood: 0x22143e, belt: 0xd8b040 },
    feet: 'none',
    hands: 'claws',
    prop: 'staff',
    eyes: { colour: 0xc8a0ff, size: 1.3, glow: true },
    extras(s, k) {
      // Stars sewn into the robe catch no light; they make their own.
      const star = new THREE.MeshBasicMaterial({ color: 0xe8d8ff, toneMapped: false });
      for (let i = 0; i < 14; i += 1) {
        const a = i * 2.39;
        const y = k.float + k.height * 0.08 + (i / 14) * k.height * 0.45;
        const r = k.height * (0.19 - (i / 14) * 0.09);
        const dot = new THREE.Mesh(new THREE.OctahedronGeometry(k.height * 0.008), star);
        dot.position.set(...onBone(s, 'hips', Math.sin(a) * r, y, Math.cos(a) * r));
        s.bones.hips!.add(dot);
      }
    },
  },
  cockatrice: {
    id: 'cockatrice',
    height: 0.48,
    bulk: 1.2,
    legs: 0.8,
    hunch: 0.5,
    headSize: 1.2,
    head: 'bird',
    skin: 0x8a9a5a,
    face: 0xd8b040,
    feet: 'talons',
    arms: 0.4,
    tail: { length: 2.2, thickness: 0.9 },
    wings: 'bat',
    wingColour: 0x6a7a3a,
    eyes: { colour: 0xffe040, size: 1.2 },
  },
};
