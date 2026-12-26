import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Dice } from '../../engine/dice';
import { carvedStone } from '../textures/surfaces';
import { lathe, taperedTube } from '../creatures/kit';
import { envSurface, mesh } from './materials';

/**
 * The Old catacomb: carved niches with sealed urns and candles long dead, worn sarcophagi, roots
 * breaking through the walls. No bones anywhere; what lies here is sealed away. Props face +z from a
 * north wall.
 */
const stone = () => envSurface({ maps: carvedStone(), roughness: 0.9 });
const paleStone = () => envSurface({ colour: 0xb8ac94, roughness: 0.92 });
const wax = () => envSurface({ colour: 0xe8dcc0, roughness: 0.6 });
const soot = () => envSurface({ colour: 0x1a1612, roughness: 0.9 });

/** A sealed urn: a turned clay body, a lid, a dark wax seal over the join. */
export function urn(dice: Dice, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const clay = envSurface({
    colour: [0x8a5a3a, 0x6a6a5a, 0x5a4a3a, 0x9a8a6a][dice.rn2(4)]!,
    roughness: 0.75,
  });
  const profile: [number, number][] = [
    [0, 0],
    [0.05, 0],
    [0.07, 0.03],
    [0.09, 0.1],
    [0.085, 0.16],
    [0.05, 0.2],
    [0.045, 0.22],
    [0.055, 0.235],
  ];
  g.add(
    mesh(
      lathe(
        profile.map(([r, y]) => [r * scale, y * scale]),
        18,
      ),
      clay,
    ),
  );
  g.add(
    mesh(new THREE.CylinderGeometry(0.058 * scale, 0.05 * scale, 0.02 * scale, 16), clay, [
      0,
      0.245 * scale,
      0,
    ]),
  );
  g.add(
    mesh(
      new THREE.SphereGeometry(0.02 * scale, 8, 6),
      envSurface({ colour: 0x5a1a18, roughness: 0.4 }),
      [0, 0.26 * scale, 0],
    ),
  );
  return g;
}

/** A candle stub in a puddle of old wax, its wick black. */
export function deadCandle(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const h = 0.05 + dice.rn2(5) * 0.02;
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.012, 12), wax(), [0, 0.006, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.02, h, 10), wax(), [0, h / 2, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.012, 4), soot(), [0, h + 0.006, 0]));
  return g;
}

/** A row of niches cut into the north wall, each holding an urn or candles, the backs sooted. */
export function nicheWall(dice: Dice, width: number): THREE.Group {
  const g = new THREE.Group();
  const frame = stone();
  const count = Math.max(1, Math.floor(width / 0.7));
  for (let i = 0; i < count; i += 1) {
    const x = (i - (count - 1) / 2) * 0.7;
    for (const y of [0.45, 1.25]) {
      // A shallow arched recess: dark back, a stone lip and sill.
      g.add(
        mesh(
          new THREE.BoxGeometry(0.5, 0.48, 0.04),
          envSurface({ colour: 0x14110e, roughness: 1 }),
          [x, y + 0.24, -0.02],
        ),
      );
      g.add(
        mesh(
          new THREE.CylinderGeometry(0.25, 0.25, 0.04, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(
            Math.PI / 2,
          ),
          envSurface({ colour: 0x14110e, roughness: 1 }),
          [x, y + 0.48, -0.02],
        ),
      );
      g.add(mesh(new RoundedBoxGeometry(0.58, 0.05, 0.16, 2, 0.01), frame, [x, y, 0.06]));
      g.add(mesh(new THREE.TorusGeometry(0.27, 0.03, 6, 16, Math.PI), frame, [x, y + 0.48, 0.02]));
      for (const sx of [-0.27, 0.27])
        g.add(mesh(new THREE.BoxGeometry(0.05, 0.48, 0.06), frame, [x + sx, y + 0.24, 0.02]));
      const contents = dice.rn2(4);
      if (contents === 0)
        g.add(
          urn(dice)
            .translateX(x)
            .translateY(y + 0.025)
            .translateZ(0.04),
        );
      else if (contents === 1)
        for (let c = 0; c < 3; c += 1)
          g.add(
            deadCandle(dice)
              .translateX(x - 0.12 + c * 0.12)
              .translateY(y + 0.025)
              .translateZ(0.06),
          );
      else if (contents === 2) {
        g.add(
          urn(dice, 0.7)
            .translateX(x - 0.1)
            .translateY(y + 0.025)
            .translateZ(0.04),
        );
        g.add(
          deadCandle(dice)
            .translateX(x + 0.12)
            .translateY(y + 0.025)
            .translateZ(0.07),
        );
      }
    }
  }
  return g;
}

/** A stone sarcophagus: a carved lid with a worn relief of folded hands and a sword, sealed. */
export function sarcophagus(): THREE.Group {
  const g = new THREE.Group();
  const s = stone();
  g.add(mesh(new RoundedBoxGeometry(0.7, 0.5, 1.6, 3, 0.03), s, [0, 0.25, 0]));
  g.add(mesh(new RoundedBoxGeometry(0.76, 0.1, 1.68, 3, 0.03), s, [0, 0.55, 0]));
  // The relief: a long sword down the lid, a shield shape at the head end.
  g.add(mesh(new RoundedBoxGeometry(0.04, 0.02, 0.9, 2, 0.008), paleStone(), [0, 0.61, -0.1]));
  g.add(mesh(new RoundedBoxGeometry(0.22, 0.02, 0.04, 2, 0.008), paleStone(), [0, 0.61, 0.3]));
  g.add(
    mesh(
      new THREE.CylinderGeometry(0.16, 0.12, 0.025, 3).rotateY(Math.PI),
      paleStone(),
      [0, 0.61, 0.55],
    ),
  );
  // Carved panels on the long sides.
  for (const x of [-0.355, 0.355])
    for (const z of [-0.45, 0, 0.45])
      g.add(mesh(new RoundedBoxGeometry(0.02, 0.28, 0.36, 2, 0.008), paleStone(), [x, 0.27, z]));
  return g;
}

/** An iron candle stand, its candles burnt to nothing long ago. */
export function candleStand(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const iron = envSurface({ colour: 0x2a2624, roughness: 0.6, metalness: 0.6 });
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.1, 8), iron, [0, 0.55, 0]));
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const foot = mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 6), iron, [
      Math.cos(a) * 0.08,
      0.05,
      Math.sin(a) * 0.08,
    ]);
    foot.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    g.add(foot);
  }
  g.add(mesh(new THREE.TorusGeometry(0.14, 0.01, 6, 20).rotateX(Math.PI / 2), iron, [0, 1.1, 0]));
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    g.add(
      deadCandle(dice)
        .translateX(Math.cos(a) * 0.14)
        .translateY(1.1)
        .translateZ(Math.sin(a) * 0.14),
    );
  }
  return g;
}

/** A weathered statue of a hooded figure with its hands together, worn almost smooth. */
export function hoodedStatue(): THREE.Group {
  const g = new THREE.Group();
  const s = paleStone();
  g.add(mesh(new RoundedBoxGeometry(0.46, 0.2, 0.46, 2, 0.02), stone(), [0, 0.1, 0]));
  g.add(
    mesh(
      lathe(
        [
          [0, 0.2],
          [0.2, 0.2],
          [0.17, 0.6],
          [0.13, 1.0],
          [0.15, 1.12],
          [0.11, 1.3],
          [0, 1.4],
        ],
        18,
      ),
      s,
    ),
  );
  g.add(mesh(new THREE.SphereGeometry(0.12, 16, 12), s, [0, 1.32, 0.03]));
  g.add(
    mesh(
      new THREE.SphereGeometry(0.1, 12, 10),
      envSurface({ colour: 0x1a1612, roughness: 1 }),
      [0, 1.3, 0.08],
    ),
  );
  g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), s, [0, 0.95, 0.15]));
  return g;
}

/**
 * Roots that have found the catacomb: they break through the top of a wall and trail down its
 * face, kinked and thinning, with a few strays lying over the top. Built against a north wall at
 * z = 0, as wide as `span`. (There is no ceiling to hang them from: the camera looks in from above.)
 */
export function wallRoots(dice: Dice, span: number): THREE.Group {
  const g = new THREE.Group();
  const bark = envSurface({ colour: 0x7a5e44, roughness: 0.9 });
  const strands = 3 + dice.rn2(4);
  const top = 2.3;
  const r = () => dice.rn2(1000) / 1000;
  for (let i = 0; i < strands; i += 1) {
    const x0 = (r() - 0.5) * span;
    const reach = 0.7 + r() * 1.1;
    const points: THREE.Vector3[] = [
      new THREE.Vector3(x0 + (r() - 0.5) * 0.1, top + 0.02, -0.35 - r() * 0.3),
    ];
    points.push(new THREE.Vector3(x0, top + 0.03, -0.02));
    let x = x0;
    const steps = 4 + dice.rn2(3);
    for (let k = 1; k <= steps; k += 1) {
      x += (r() - 0.5) * 0.18;
      // Hugging the face, bulging off it a little where the root has thickened.
      points.push(new THREE.Vector3(x, top - (reach * k) / steps, 0.025 + r() * 0.04));
    }
    const thick = 0.022 + r() * 0.018;
    g.add(
      mesh(
        taperedTube(points, (t) => thick * (1 - t * 0.8), steps * 6, 6),
        bark,
      ),
    );
    // Hair roots at the tip.
    const tip = points[points.length - 1]!;
    for (let h = 0; h < 3; h += 1) {
      const len = 0.08 + r() * 0.1;
      const hair = mesh(
        new THREE.CylinderGeometry(0.002, 0.005, len, 4).translate(0, -len / 2, 0),
        bark,
        [tip.x, tip.y, tip.z],
      );
      hair.rotation.z = (r() - 0.5) * 0.9;
      hair.castShadow = false;
      g.add(hair);
    }
  }
  return g;
}

/** Glow-moss on a stone: the catacomb's only light, faint blue-green. */
export function glowMoss(): { group: THREE.Group; glow: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const glow = new THREE.MeshStandardMaterial({
    color: 0x5ab8a0,
    emissive: 0x3ac8a0,
    emissiveIntensity: 0.9,
    roughness: 0.9,
  });
  for (let i = 0; i < 9; i += 1) {
    const blob = mesh(
      new THREE.SphereGeometry(0.05 + (i % 3) * 0.02, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      glow,
      [Math.sin(i * 2.3) * 0.2, 0, Math.cos(i * 2.3) * 0.15],
    );
    blob.scale.y = 0.4;
    g.add(blob);
  }
  return { group: g, glow };
}
