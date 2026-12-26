import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Dice } from '../../engine/dice';
import { oldWood, rustyIron } from '../textures/surfaces';
import { envSurface, mesh } from './materials';

/**
 * The Boiler works below the cellar: riveted iron, a cold boiler, valves and gauges, coal heaps,
 * catwalk grating over darkness and steam still leaking from somewhere. Built against a north wall
 * facing +z, like the cellar's props.
 */
const iron = () => envSurface({ maps: rustyIron(0x3a4a44), roughness: 0.7, metalness: 0.55 });
const darkIron = () => envSurface({ colour: 0x24221f, roughness: 0.6, metalness: 0.6 });
const brass = () => envSurface({ colour: 0xb08a3e, roughness: 0.3, metalness: 0.9 });
const coal = () => envSurface({ colour: 0x14120f, roughness: 0.45, metalness: 0.15 });

/** A cold boiler: a riveted drum on brick feet, a firebox door, a pressure gauge, pipes away. */
export function coldBoiler(): THREE.Group {
  const g = new THREE.Group();
  const body = iron();
  const drum = mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.5, 28).rotateZ(Math.PI / 2),
    body,
    [0, 0.85, 0],
  );
  g.add(drum);
  for (const x of [-0.75, 0.75])
    g.add(
      mesh(
        new THREE.SphereGeometry(0.55, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(
          x > 0 ? -Math.PI / 2 : Math.PI / 2,
        ),
        body,
        [x, 0.85, 0],
      ),
    );
  // Seams of rivets ring the drum.
  const rivet = darkIron();
  for (const x of [-0.5, 0, 0.5])
    for (let i = 0; i < 22; i += 1) {
      const a = (i / 22) * Math.PI * 2;
      g.add(
        mesh(new THREE.SphereGeometry(0.018, 6, 4), rivet, [
          x,
          0.85 + Math.sin(a) * 0.56,
          Math.cos(a) * 0.56,
        ]),
      );
    }
  // Brick saddle feet.
  for (const x of [-0.55, 0.55])
    g.add(
      mesh(
        new RoundedBoxGeometry(0.32, 0.42, 0.9, 2, 0.02),
        envSurface({ colour: 0x6a3a2a, roughness: 0.95 }),
        [x, 0.21, 0],
      ),
    );
  // Firebox door on the front end: hinged, with a cold dark grate.
  const door = new THREE.Group();
  door.position.set(-0.32, 0.6, 0.53);
  door.add(mesh(new RoundedBoxGeometry(0.34, 0.26, 0.04, 2, 0.01), darkIron(), [0, 0, 0]));
  for (let i = 0; i < 4; i += 1)
    door.add(mesh(new THREE.BoxGeometry(0.24, 0.018, 0.02), coal(), [0, -0.08 + i * 0.055, 0.025]));
  door.add(
    mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.06, 8).rotateX(Math.PI / 2),
      brass(),
      [0.13, 0, 0.04],
    ),
  );
  g.add(door);
  // The pressure gauge, its needle on zero.
  const gauge = new THREE.Group();
  gauge.position.set(0.28, 1.25, 0.42);
  gauge.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 20).rotateX(Math.PI / 2), brass()));
  gauge.add(
    mesh(
      new THREE.CircleGeometry(0.085, 20),
      envSurface({ colour: 0xe8dcc0, roughness: 0.4 }),
      [0, 0, 0.021],
    ),
  );
  const needle = mesh(
    new THREE.BoxGeometry(0.006, 0.07, 0.004),
    envSurface({ colour: 0x8a1a10, roughness: 0.5 }),
    [0, -0.02, 0.025],
  );
  needle.rotation.z = 2.1;
  gauge.add(needle);
  g.add(gauge);
  // Pipes rise from the top into the dark.
  for (const x of [-0.3, 0.35])
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 12), iron(), [x, 1.9, -0.1]));
  g.add(
    mesh(
      new THREE.TorusGeometry(0.12, 0.06, 8, 12, Math.PI / 2),
      iron(),
      [0.47, 2.5, -0.1],
    ).rotateZ(0),
  );
  return g;
}

/** A manifold of valves and gauges on a pipe running along the wall. */
export function valveManifold(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  g.add(
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 14).rotateZ(Math.PI / 2), iron(), [0, 1.1, 0]),
  );
  for (let i = 0; i < 3; i += 1) {
    const x = -0.45 + i * 0.45;
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 12), iron(), [x, 0.55, 0]));
    const wheel = new THREE.Group();
    wheel.position.set(x, 0.7, 0.1);
    wheel.add(
      mesh(
        new THREE.TorusGeometry(0.09, 0.012, 6, 18),
        envSurface({ colour: dice.rn2(2) ? 0x8a2a1e : 0x2a5a8a, roughness: 0.5, metalness: 0.4 }),
      ),
    );
    for (let k = 0; k < 3; k += 1)
      wheel.add(
        mesh(new THREE.BoxGeometry(0.17, 0.01, 0.01), darkIron(), [0, 0, 0]).rotateZ(
          (k / 3) * Math.PI,
        ),
      );
    wheel.rotation.z = dice.rn2(10) * 0.3;
    g.add(wheel);
    if (i !== 1) {
      const gauge = mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.03, 16).rotateX(Math.PI / 2),
        brass(),
        [x, 1.28, 0.06],
      );
      g.add(gauge);
      g.add(
        mesh(
          new THREE.CircleGeometry(0.045, 16),
          envSurface({ colour: 0xe0d4b8, roughness: 0.4 }),
          [x, 1.28, 0.077],
        ),
      );
    }
  }
  return g;
}

/** A heap of coal against the wall, a shovel left standing in it. */
export function coalHeap(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const lump = coal();
  for (let i = 0; i < 70; i += 1) {
    const r = Math.sqrt(dice.rn2(1000) / 1000) * 0.5;
    const a = dice.rn2(1000) * 0.00628;
    const h = (0.5 - r) * 0.7;
    const rock = mesh(new THREE.DodecahedronGeometry(0.04 + dice.rn2(5) * 0.008, 0), lump, [
      Math.cos(a) * r,
      Math.max(0.02, h * (dice.rn2(100) / 100)),
      Math.sin(a) * r * 0.7,
    ]);
    rock.rotation.set(dice.rn2(6), dice.rn2(6), 0);
    g.add(rock);
  }
  g.add(mesh(new THREE.ConeGeometry(0.48, 0.32, 12), lump, [0, 0.12, -0.05]));
  const shovel = new THREE.Group();
  shovel.add(
    mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.9, 6),
      envSurface({ maps: oldWood('dark'), roughness: 0.8 }),
      [0, 0.45, 0],
    ),
  );
  shovel.add(mesh(new RoundedBoxGeometry(0.2, 0.24, 0.02, 2, 0.01), darkIron(), [0, -0.02, 0]));
  shovel.position.set(0.2, 0.15, 0.1);
  shovel.rotation.set(0.25, 0, -0.3);
  g.add(shovel);
  return g;
}

/** A pair of dented iron lockers, one door ajar. */
export function lockers(): THREE.Group {
  const g = new THREE.Group();
  const paint = envSurface({ maps: rustyIron(0x4a5a5e), roughness: 0.6, metalness: 0.4 });
  for (const x of [-0.22, 0.22]) {
    g.add(mesh(new RoundedBoxGeometry(0.42, 1.5, 0.4, 2, 0.015), paint, [x, 0.75, 0]));
    for (let i = 0; i < 4; i += 1)
      g.add(
        mesh(new THREE.BoxGeometry(0.26, 0.012, 0.01), darkIron(), [x, 1.3 - i * 0.035, 0.205]),
      );
  }
  const door = mesh(new RoundedBoxGeometry(0.4, 1.4, 0.02, 2, 0.008), paint, [0.42, 0.75, 0.2]);
  door.rotation.y = -0.8;
  g.add(door);
  return g;
}

/** An oil drum, its top dented, a dark drip running down the side. */
export function oilDrum(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const paint = envSurface({
    maps: rustyIron(dice.rn2(2) ? 0x5a2a1e : 0x2a3a5a),
    roughness: 0.55,
    metalness: 0.5,
  });
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.78, 20), paint, [0, 0.39, 0]));
  for (const y of [0.15, 0.4, 0.65])
    g.add(
      mesh(new THREE.TorusGeometry(0.245, 0.012, 6, 24).rotateX(Math.PI / 2), darkIron(), [
        0,
        y,
        0,
      ]),
    );
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), darkIron(), [0.12, 0.79, 0.05]));
  g.add(
    mesh(
      new THREE.BoxGeometry(0.03, 0.4, 0.005),
      envSurface({ colour: 0x0e0c0a, roughness: 0.1 }),
      [0.05, 0.55, 0.243],
    ),
  );
  return g;
}

/**
 * A steam leak: a cracked pipe stub and puffs that rise and fade, sprites on their own clock.
 * The group is dynamic; the floor view ticks it through `userData.tick`.
 */
export function steamLeak(): THREE.Group {
  const g = new THREE.Group();
  g.userData.dynamic = true;
  g.add(
    mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.5, 12).rotateX(Math.PI / 2),
      iron(),
      [0, 1.3, 0.1],
    ),
  );
  const puff = new THREE.SpriteMaterial({
    color: 0xd8dce0,
    map: softPuff(),
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  const puffs: THREE.Sprite[] = [];
  for (let i = 0; i < 8; i += 1) {
    const s = new THREE.Sprite(puff.clone());
    g.add(s);
    puffs.push(s);
  }
  g.userData.tick = (time: number) => {
    puffs.forEach((s, i) => {
      const t = (time * 0.4 + i / puffs.length) % 1;
      s.position.set(Math.sin(i * 1.7 + time) * 0.05 * t, 1.3 + t * 0.9, 0.35 + t * 0.15);
      s.scale.setScalar(0.12 + t * 0.5);
      (s.material as THREE.SpriteMaterial).opacity = 0.28 * (1 - t) * Math.min(1, t * 6);
    });
  };
  return g;
}

let puffTexture: THREE.DataTexture | null = null;
/** A soft round puff, drawn in code: bright in the middle, gone at the edge. */
function softPuff(): THREE.DataTexture {
  if (puffTexture) return puffTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const r = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
      const a = Math.max(0, 1 - r) ** 2;
      data.set([255, 255, 255, Math.round(a * 255)], (y * size + x) * 4);
    }
  puffTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  puffTexture.needsUpdate = true;
  return puffTexture;
}

/** A steel I-beam girder across the ceiling, a chain and hook hanging from it. */
export function girder(length: number, hook: boolean): THREE.Group {
  const g = new THREE.Group();
  const steel = darkIron();
  g.add(mesh(new THREE.BoxGeometry(length, 0.03, 0.18), steel, [0, 0.12, 0]));
  g.add(mesh(new THREE.BoxGeometry(length, 0.03, 0.18), steel, [0, -0.12, 0]));
  g.add(mesh(new THREE.BoxGeometry(length, 0.24, 0.03), steel, [0, 0, 0]));
  for (let x = -length / 2 + 0.2; x < length / 2; x += 0.3)
    g.add(mesh(new THREE.SphereGeometry(0.012, 5, 4), brass(), [x, 0.135, 0.06]));
  if (hook) {
    const chain = new THREE.Group();
    for (let i = 0; i < 9; i += 1) {
      const link = mesh(new THREE.TorusGeometry(0.03, 0.008, 5, 10), steel, [
        0,
        -0.16 - i * 0.05,
        0,
      ]);
      link.rotation.y = i % 2 ? Math.PI / 2 : 0;
      chain.add(link);
    }
    chain.add(
      mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 14, Math.PI * 1.3), steel, [0, -0.66, 0]),
    );
    g.add(chain);
  }
  return g;
}

/** Catwalk grating laid over a corridor tile: a frame and bars, darkness showing beneath. */
export function catwalkGrate(alongX: boolean): THREE.Group {
  const g = new THREE.Group();
  const steel = envSurface({ colour: 0x3a3836, roughness: 0.5, metalness: 0.7 });
  const pit = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x020202 }),
  );
  pit.position.y = 0.004;
  g.add(pit);
  for (let i = 0; i < 11; i += 1) {
    const bar = mesh(new THREE.BoxGeometry(alongX ? 1 : 0.018, 0.02, alongX ? 0.018 : 1), steel, [
      alongX ? 0 : -0.45 + i * 0.09,
      0.03,
      alongX ? -0.45 + i * 0.09 : 0,
    ]);
    g.add(bar);
  }
  for (const s of [-0.49, 0.49])
    g.add(
      mesh(new THREE.BoxGeometry(alongX ? 1 : 0.03, 0.05, alongX ? 0.03 : 1), steel, [
        alongX ? 0 : s,
        0.03,
        alongX ? s : 0,
      ]),
    );
  return g;
}

/** A caged work lamp hung from a bracket; the floor view lights the nearest one. */
export function cagedLamp(): { group: THREE.Group; glass: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffd8a0,
    emissive: 0xffb050,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  g.add(mesh(new THREE.SphereGeometry(0.07, 14, 10), glass, [0, 0, 0]));
  for (let i = 0; i < 6; i += 1)
    g.add(
      mesh(new THREE.TorusGeometry(0.085, 0.005, 4, 12).rotateY((i / 6) * Math.PI), darkIron()),
    );
  g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 5), darkIron(), [0, 0.25, 0]));
  return { group: g, glass };
}
