import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowingEyes, syncHalo, TOOTH } from './cellar-monsters';
import { contactShadow, eye, part, surface } from './kit';
import type { Creature } from './creature';
import { restPose } from './creature';
import { rimFor } from './rim';
import { buildHero } from '../hero/hero';
import type { HeroLook } from '../hero/look';
import { DEFAULT_LOOKS } from '../hero/look';
import { buildQuadruped } from './plans/quadruped';
import { UNICORN } from './species/quadrupeds';

/**
 * Creatures no plan describes: the mimic (a chest until it is not), the wall slipper (a barrel of
 * living stone), the spike dropper (a stalactite that falls on you), the centaur, and the ghost of
 * a fallen hero.
 */
const eyesOn = (
  parent: THREE.Object3D,
  colour: number,
  radius: number,
  at: [number, number, number][],
  shine: THREE.MeshStandardMaterial,
) => {
  for (const p of at) {
    const e = eye({
      radius,
      iris: colour,
      white: 0x140c08,
      irisSize: 1,
      shine,
      glowIris: true,
      halo: { material: shine.userData.halo as THREE.SpriteMaterial, size: 7 },
    });
    e.position.set(...p);
    parent.add(e);
  }
};

/** The mimic: an iron-bound chest; touched, the lid lifts on a row of teeth and a long tongue. */
export function buildMimic(): Creature {
  const root = new THREE.Group();
  const wood = surface({ colour: 0x6a4a2c, roughness: 0.8 });
  const iron = surface({ colour: 0x4a4440, roughness: 0.45, metalness: 0.7 });
  const box = new THREE.Group();
  box.add(part(new RoundedBoxGeometry(0.62, 0.34, 0.42, 3, 0.03), wood, [0, 0.17, 0]));
  for (const x of [-0.24, 0, 0.24])
    box.add(part(new THREE.BoxGeometry(0.04, 0.35, 0.43), iron, [x, 0.175, 0]));
  const lid = new THREE.Group();
  lid.position.set(0, 0.34, -0.21);
  lid.add(
    part(
      new THREE.CylinderGeometry(0.21, 0.21, 0.62, 16, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateX(Math.PI / 2),
      wood,
      [0, 0, 0.21],
    ),
  );
  for (const x of [-0.24, 0.24])
    lid.add(
      part(
        new THREE.CylinderGeometry(0.215, 0.215, 0.04, 16, 1, false, 0, Math.PI)
          .rotateZ(Math.PI / 2)
          .rotateX(Math.PI / 2),
        iron,
        [x, 0, 0.21],
      ),
    );
  const lower = new THREE.Group();
  for (let i = 0; i < 9; i += 1)
    lower.add(part(new THREE.ConeGeometry(0.022, 0.09, 6), TOOTH, [-0.26 + i * 0.065, 0.37, 0.18]));
  const upper = new THREE.Group();
  for (let i = 0; i < 9; i += 1)
    upper.add(
      part(new THREE.ConeGeometry(0.022, 0.09, 6).rotateX(Math.PI), TOOTH, [
        -0.24 + i * 0.065,
        -0.03,
        0.39,
      ]),
    );
  lid.add(upper);
  box.add(lower);
  const tongue = part(
    new THREE.CapsuleGeometry(0.05, 0.3, 4, 10).rotateX(Math.PI / 2.4),
    surface({ colour: 0x9a3a4a, roughness: 0.4 }),
    [0, 0.34, 0.15],
  );
  box.add(tongue);
  box.add(lid);
  const shine = glowingEyes(0xffd040);
  const peepers = new THREE.Group();
  eyesOn(
    peepers,
    0xffd040,
    0.03,
    [
      [-0.1, 0.36, 0.17],
      [0.1, 0.36, 0.17],
    ],
    shine,
  );
  box.add(peepers);
  root.add(box, contactShadow(0.34, 0.24));
  root.traverse((o) => (o.castShadow = true));
  const creature: Creature = {
    root,
    rim: rimFor('mimic'),
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  creature.update = (time, _dt, reduced) => {
    const p = creature.pose;
    // Disguised it is a chest; alert, the lid creaks up on teeth; attacking, it gapes.
    const open = Math.max(p.alert * 0.35, p.attack) * 0.9;
    lid.rotation.x = -open + (reduced ? 0 : Math.sin(time * 3) * 0.02 * p.alert);
    tongue.visible = open > 0.2;
    lower.visible = upper.visible = peepers.visible = open > 0.05;
    syncHalo(shine);
  };
  return creature;
}

/** The wall slipper: a squat barrel of living stone, three arms, a mouth on top, a ring of eyes. */
export function buildWallSlipper(): Creature {
  const root = new THREE.Group();
  const stone = surface({ colour: 0x6a6460, roughness: 0.95 });
  const dark = surface({ colour: 0x3a3634, roughness: 0.9 });
  const geometry = new THREE.CylinderGeometry(0.3, 0.36, 0.6, 16, 6);
  const pos = geometry.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const k = 1 + Math.sin(v.y * 19 + Math.atan2(v.z, v.x) * 5) * 0.05 + Math.cos(v.y * 7) * 0.04;
    pos.setXYZ(i, v.x * k, v.y, v.z * k);
  }
  geometry.computeVertexNormals();
  const body = part(geometry, stone, [0, 0.38, 0]);
  root.add(body);
  root.add(
    part(new THREE.TorusGeometry(0.18, 0.05, 8, 20), dark, [0, 0.69, 0]).rotateX(Math.PI / 2),
  );
  const arms: THREE.Group[] = [];
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.position.set(Math.sin(a) * 0.33, 0.5, Math.cos(a) * 0.33);
    arm.rotation.y = a;
    arm.add(part(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 8).translate(0, -0.14, 0), stone));
    for (let f = -1; f <= 1; f += 1)
      arm.add(
        part(new THREE.ConeGeometry(0.02, 0.09, 5).rotateX(Math.PI), dark, [f * 0.03, -0.32, 0.02]),
      );
    arm.rotation.x = 0.4;
    arms.push(arm);
    root.add(arm);
    root.add(
      part(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 8), stone, [
        Math.sin(a + 1) * 0.22,
        0.08,
        Math.cos(a + 1) * 0.22,
      ]),
    );
  }
  const shine = glowingEyes(0xffa040);
  const ring: [number, number, number][] = [];
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
    ring.push([Math.sin(a) * 0.3, 0.6, Math.cos(a) * 0.3]);
  }
  eyesOn(root, 0xffa040, 0.035, ring, shine);
  root.add(contactShadow(0.35, 0.35));
  root.traverse((o) => (o.castShadow = true));
  const creature: Creature = {
    root,
    rim: rimFor('wall-slipper'),
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  creature.update = (time, _dt, reduced) => {
    arms.forEach(
      (arm, i) =>
        (arm.rotation.x =
          0.4 - creature.pose.attack * 0.8 + (reduced ? 0 : Math.sin(time * 1.5 + i * 2) * 0.08)),
    );
    root.rotation.y = reduced ? 0 : Math.sin(time * 0.3) * 0.2;
    syncHalo(shine);
  };
  return creature;
}

/** The spike dropper: a stalactite of living rock, a small face at its point, until it falls. */
export function buildSpikeDropper(): Creature {
  const root = new THREE.Group();
  const rock = surface({ colour: 0x7a726a, roughness: 0.95 });
  const spike = new THREE.Group();
  const geometry = new THREE.ConeGeometry(0.16, 0.55, 12, 6).rotateX(Math.PI);
  const pos = geometry.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const k = 1 + Math.sin(v.y * 23 + Math.atan2(v.z, v.x) * 3) * 0.08;
    pos.setXYZ(i, v.x * k, v.y, v.z * k);
  }
  geometry.computeVertexNormals();
  spike.add(part(geometry, rock, [0, 0.3, 0]));
  const shine = glowingEyes(0xff6a3a);
  eyesOn(
    spike,
    0xff6a3a,
    0.022,
    [
      [-0.05, 0.18, 0.08],
      [0.05, 0.18, 0.08],
    ],
    shine,
  );
  for (let i = 0; i < 5; i += 1)
    spike.add(
      part(new THREE.ConeGeometry(0.008, 0.035, 4).rotateX(Math.PI), TOOTH, [
        -0.04 + i * 0.02,
        0.1,
        0.07,
      ]),
    );
  root.add(spike, contactShadow(0.12, 0.12));
  const creature: Creature = {
    root,
    rim: rimFor('spike-dropper'),
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  creature.update = (time, _dt, reduced) => {
    // Hidden, it hangs at the ceiling; alert, it drops to the floor point first.
    spike.position.y = (1 - creature.pose.alert) * 1.8;
    spike.rotation.z = reduced ? 0 : Math.sin(time * 2) * 0.03 * creature.pose.alert;
    syncHalo(shine);
  };
  return creature;
}

/** The centaur: a horse's body from the unicorn's plan, with a rider's torso rising from it. */
export function buildCentaur(): Creature {
  const horse = buildQuadruped({
    ...UNICORN,
    id: 'centaur',
    colour: 0x6a4a30,
    belly: 0x8a6a4a,
    back: 0x4a3220,
    head: { ...UNICORN.head, horns: 'none' },
    mane: 0,
    eyes: { colour: 0x8ad0ff },
  });
  // Hide the horse's own head; the torso takes its place.
  const torsoSkin = surface({ colour: 0xb07a52, roughness: 0.7 });
  const leather = surface({ colour: 0x4a3020, roughness: 0.85 });
  const upper = new THREE.Group();
  upper.position.set(0, 0.62, 0.22);
  upper.add(part(new THREE.CapsuleGeometry(0.11, 0.22, 6, 14), leather, [0, 0.15, 0]));
  upper.add(part(new THREE.SphereGeometry(0.09, 18, 14), torsoSkin, [0, 0.42, 0.02]));
  upper.add(
    part(
      new THREE.SphereGeometry(0.095, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      surface({ colour: 0x2a1a10, roughness: 0.9 }),
      [0, 0.44, 0],
    ),
  );
  for (const side of [1, -1]) {
    const arm = part(new THREE.CapsuleGeometry(0.035, 0.26, 4, 10), torsoSkin, [
      side * 0.15,
      0.12,
      0.05,
    ]);
    arm.rotation.z = side * 0.25;
    upper.add(arm);
  }
  const bow = part(
    new THREE.TorusGeometry(0.28, 0.012, 6, 24, Math.PI * 0.9),
    surface({ colour: 0x5a3e26, roughness: 0.6 }),
    [-0.2, 0.15, 0.12],
  );
  bow.rotation.set(0, Math.PI / 2, Math.PI / 2 - 0.45);
  upper.add(bow);
  const shine = horse.eyeshine;
  eyesOn(
    upper,
    0x8ad0ff,
    0.016,
    [
      [-0.03, 0.43, 0.085],
      [0.03, 0.43, 0.085],
    ],
    shine,
  );
  upper.traverse((o) => (o.castShadow = true));
  horse.root.add(upper);
  horse.root.traverse((o) => {
    if (o.name === 'head') o.scale.setScalar(0.001);
  });
  return horse;
}

/** A fallen hero's ghost: their own shape, pale and see-through, a hand's width off the floor. */
export function buildGhost(look: HeroLook = DEFAULT_LOOKS.caver): Creature {
  const hero = buildHero(look);
  hero.lantern.root.visible = false;
  const veil = new THREE.MeshStandardMaterial({
    color: 0xb8d0e8,
    emissive: 0x6a8ab0,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.38,
    roughness: 0.4,
    depthWrite: false,
  });
  hero.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // A ghost floats: no shadow pooled under its feet (veiled, that patch drew as a pale square).
    if (mesh.userData.contactShadow) {
      mesh.visible = false;
      return;
    }
    mesh.material = veil;
    mesh.castShadow = false;
  });
  const shine = glowingEyes(0xd0e8ff);
  const creature: Creature = {
    root: hero.root,
    rim: rimFor('ghost'),
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  creature.update = (time, dt, reduced) => {
    hero.root.position.y = 0.08 + (reduced ? 0 : Math.sin(time * 1.4) * 0.03);
    hero.pose.walk = creature.pose.walk;
    hero.update(time, dt, reduced);
    veil.opacity = 0.3 + (reduced ? 0 : Math.sin(time * 2.3) * 0.06) + creature.pose.attack * 0.2;
    syncHalo(shine);
  };
  return creature;
}
