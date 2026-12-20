import * as THREE from 'three';
import { glowingEyes, syncHalo } from '../cellar-monsters';
import { contactShadow, eye, part, surface } from '../kit';
import type { Creature } from '../creature';
import { restPose } from '../creature';
import { rimFor } from '../rim';

/**
 * Jointed creatures with hard shells: the giant ant, the giant beetle, the killer bee, the scorpion,
 * the sting fly. They are rigid by nature, so they are built as jointed parts rather than sculpted:
 * glossy chitin plates, legs in three segments that step in alternating tripods, feelers, and the
 * signature part (pincers, a stinger, wings that blur).
 */
export interface InsectSpec {
  id: string;
  /** Body length, head to tail, in tiles. */
  length: number;
  colour: number;
  accent?: number;
  legs: 6 | 8;
  /** Head, thorax and abdomen sizes against the length. */
  head?: number;
  thorax?: number;
  abdomen?: number;
  pincers?: boolean;
  stinger?: 'tail' | 'abdomen' | 'none';
  wings?: boolean;
  mandibles?: boolean;
  /** Raises the body: flyers hover, scorpions stand tall. */
  hover?: number;
  stripes?: number;
  eyes: { colour: number; size?: number };
}

export function buildInsect(spec: InsectSpec): Creature {
  const root = new THREE.Group();
  const L = spec.length;
  const chitin = surface({ colour: spec.colour, roughness: 0.28, metalness: 0.1 });
  const dark = surface({
    colour: new THREE.Color(spec.colour).multiplyScalar(0.45).getHex(),
    roughness: 0.35,
  });
  const accent = surface({ colour: spec.accent ?? spec.colour, roughness: 0.35 });
  const body = new THREE.Group();
  body.position.y = L * (0.16 + (spec.hover ?? 0));
  root.add(body);
  const head = new THREE.Group();
  const hr = L * 0.11 * (spec.head ?? 1);
  head.position.z = L * 0.32;
  head.add(part(new THREE.SphereGeometry(hr, 20, 14).scale(1, 0.85, 1.05), chitin));
  body.add(head);
  const thorax = part(
    new THREE.SphereGeometry(L * 0.12 * (spec.thorax ?? 1), 20, 14).scale(1, 0.85, 1.2),
    chitin,
    [0, 0, L * 0.12],
  );
  body.add(thorax);
  const tail = new THREE.Group();
  tail.position.z = -L * 0.05;
  const ar = L * 0.18 * (spec.abdomen ?? 1);
  const abdomen = new THREE.Mesh(
    new THREE.SphereGeometry(ar, 24, 16).scale(0.85, 0.75, 1.25).translate(0, 0, -ar * 1.1),
    chitin,
  );
  abdomen.castShadow = true;
  tail.add(abdomen);
  for (let i = 0; i < (spec.stripes ?? 0); i += 1) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(ar * (0.8 - Math.abs(i - spec.stripes! / 2) * 0.08), ar * 0.1, 6, 20),
      accent,
    );
    band.position.z = -ar * (0.5 + i * 0.4);
    band.scale.set(0.85, 0.75, 1);
    tail.add(band);
  }
  body.add(tail);
  // Eyes: big compound domes that catch the lantern.
  const shine = glowingEyes(spec.eyes.colour);
  for (const side of [1, -1]) {
    const e = eye({
      radius: hr * 0.42 * (spec.eyes.size ?? 1),
      iris: spec.eyes.colour,
      white: 0x140c08,
      irisSize: 1,
      shine,
      glowIris: true,
      halo: { material: shine.userData.halo as THREE.SpriteMaterial, size: 5 },
    });
    e.position.set(side * hr * 0.62, hr * 0.28, hr * 0.5);
    e.rotation.y = side * 0.9;
    head.add(e);
  }
  // Feelers.
  for (const side of [1, -1]) {
    const feeler = part(
      new THREE.CylinderGeometry(hr * 0.04, hr * 0.06, hr * 2.2, 5).translate(0, hr * 1.1, 0),
      dark,
      [side * hr * 0.3, hr * 0.6, hr * 0.6],
    );
    feeler.rotation.set(0.9, 0, side * -0.5);
    feeler.name = `feeler${side}`;
    head.add(feeler);
  }
  if (spec.mandibles)
    for (const side of [1, -1]) {
      const m = part(new THREE.ConeGeometry(hr * 0.16, hr * 0.9, 6).rotateX(Math.PI / 2), dark, [
        side * hr * 0.35,
        -hr * 0.45,
        hr * 1.1,
      ]);
      m.rotation.y = side * -0.5;
      m.name = `mandible${side}`;
      head.add(m);
    }
  // Legs: three segments each, coxa to tarsus, splayed out and down.
  const legs: THREE.Group[] = [];
  const pairs = spec.legs / 2;
  for (let i = 0; i < pairs; i += 1) {
    for (const side of [1, -1]) {
      const leg = new THREE.Group();
      leg.position.set(
        side * L * 0.07,
        -L * 0.02,
        L * (0.18 - i * (0.14 / Math.max(1, pairs - 1)) - 0.02),
      );
      leg.rotation.y = side * (0.3 - i * 0.35);
      const upper = new THREE.Group();
      upper.rotation.z = side * -0.6;
      upper.add(
        part(
          new THREE.CylinderGeometry(L * 0.012, L * 0.016, L * 0.22, 6)
            .translate(0, L * 0.11, 0)
            .rotateZ((-side * Math.PI) / 2),
          chitin,
        ),
      );
      const lower = new THREE.Group();
      lower.position.x = side * L * 0.22;
      lower.rotation.z = side * 1.5;
      lower.add(
        part(
          new THREE.CylinderGeometry(L * 0.006, L * 0.012, L * 0.28, 6)
            .translate(0, L * 0.14, 0)
            .rotateZ((-side * Math.PI) / 2),
          dark,
        ),
      );
      upper.add(lower);
      leg.add(upper);
      body.add(leg);
      legs.push(leg);
    }
  }
  // Pincers, stinger and wings.
  const claws: THREE.Group[] = [];
  if (spec.pincers)
    for (const side of [1, -1]) {
      const arm = new THREE.Group();
      arm.position.set(side * L * 0.08, 0, L * 0.3);
      arm.rotation.y = side * -0.4;
      arm.add(
        part(
          new THREE.CylinderGeometry(L * 0.02, L * 0.025, L * 0.25, 6)
            .translate(0, L * 0.125, 0)
            .rotateX(Math.PI / 2),
          chitin,
        ),
      );
      const claw = part(new THREE.SphereGeometry(L * 0.06, 14, 10).scale(0.8, 0.6, 1.4), chitin, [
        0,
        0,
        L * 0.3,
      ]);
      arm.add(claw);
      const finger = part(
        new THREE.ConeGeometry(L * 0.02, L * 0.12, 6).rotateX(Math.PI / 2),
        dark,
        [side * L * 0.03, 0, L * 0.4],
      );
      arm.add(finger);
      claws.push(arm);
      body.add(arm);
    }
  let stinger: THREE.Group | null = null;
  if (spec.stinger === 'tail') {
    // The scorpion's tail: segments curling up over the back to a hooked sting.
    stinger = new THREE.Group();
    stinger.position.z = -ar * 2.1;
    let parent: THREE.Object3D = stinger;
    for (let i = 0; i < 5; i += 1) {
      const seg = new THREE.Group();
      seg.position.z = i === 0 ? 0 : -L * 0.09;
      seg.rotation.x = -0.45;
      seg.add(part(new THREE.SphereGeometry(L * 0.045, 12, 8).scale(1, 1, 1.4), chitin));
      parent.add(seg);
      parent = seg;
    }
    const sting = part(
      new THREE.ConeGeometry(L * 0.025, L * 0.12, 6),
      surface({ colour: 0x2a1a10, roughness: 0.3 }),
      [0, L * 0.02, -L * 0.08],
    );
    sting.rotation.x = -2.2;
    parent.add(sting);
    tail.add(stinger);
  } else if (spec.stinger === 'abdomen') {
    tail.add(
      part(new THREE.ConeGeometry(ar * 0.12, ar * 0.5, 6).rotateX(-Math.PI / 2), dark, [
        0,
        0,
        -ar * 2.45,
      ]),
    );
  }
  const wings: THREE.Mesh[] = [];
  if (spec.wings) {
    const membrane = surface({
      colour: 0xd8e8f0,
      roughness: 0.1,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      emissive: 0xa8c8d8,
      emissiveIntensity: 0.2,
    });
    for (const side of [1, -1]) {
      const w = new THREE.Mesh(
        new THREE.SphereGeometry(L * 0.22, 16, 8)
          .scale(1, 0.05, 0.38)
          .translate(side * L * 0.2, 0, 0),
        membrane,
      );
      w.position.set(0, L * 0.09, L * 0.1);
      wings.push(w);
      body.add(w);
    }
  }
  root.add(contactShadow(L * 0.25, L * 0.4));
  root.traverse((o) => (o.castShadow = true));
  const creature: Creature = {
    root,
    rim: rimFor(spec.id),
    pose: restPose(),
    eyeshine: shine,
    update: () => undefined,
  };
  let phase = 0;
  creature.update = (time, dt, reduced) => {
    const p = creature.pose;
    phase += dt * 14 * p.walk;
    // Alternating tripods: legs 0, 3, 4 step together, then 1, 2, 5.
    legs.forEach((leg, i) => {
      const group = (i + Math.floor(i / 2)) % 2;
      leg.rotation.x = Math.sin(phase + group * Math.PI) * 0.35 * p.walk;
    });
    body.position.y =
      L * (0.16 + (spec.hover ?? 0)) + (spec.wings && !reduced ? Math.sin(time * 3) * L * 0.04 : 0);
    head.rotation.x = -p.attack * 0.3 + p.alert * 0.1;
    claws.forEach(
      (c, i) => (c.rotation.x = -p.attack * 0.6 + (reduced ? 0 : Math.sin(time * 2 + i) * 0.05)),
    );
    if (stinger) stinger.rotation.x = -p.attack * 0.8 - p.alert * 0.2;
    tail.rotation.x = spec.stinger === 'abdomen' ? p.attack * 0.6 : 0;
    wings.forEach(
      (w, i) => (w.rotation.z = reduced ? 0.2 : Math.sin(time * 55 + i * Math.PI) * 0.6),
    );
    head.children.forEach((c) => {
      if (c.name.startsWith('mandible'))
        c.rotation.y = (c.name.endsWith('-1') ? 1 : -1) * (0.5 - p.attack * 0.4);
    });
    body.rotation.z = p.hurt * Math.sin(time * 40) * 0.08;
    syncHalo(shine);
  };
  return creature;
}
