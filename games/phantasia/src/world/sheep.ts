import { Color, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import type { Rng } from '@usr-games/kit';
import { ShapeBuilder } from './builder';
import { FieldNoise } from './noise';
import { applySway } from './wind';

/**
 * Hill sheep: a heavy fleece of lumpy wool, a black face with a pale muzzle, black legs. They
 * graze with their heads down, look up now and then, and take a slow step; by night they lie
 * down in the grass.
 */

const WOOL = new Color(0xe6e0d0);
const WOOL_SHADE = new Color(0x9a9282);
const FACE = new Color(0x2a2624);
const MUZZLE = new Color(0x8a8078);
const lumps = new FieldNoise('fleece');

interface Grazer {
  group: Group;
  head: Group;
  phase: number;
  lying: boolean;
}

function fleece(builder: ShapeBuilder, rng: Rng): void {
  // The fleece is many overlapping lumps, so it reads as wool and not as a ball.
  for (let k = 0; k < 9; k++) {
    const z = -0.32 + (k % 5) * 0.16;
    const y = 0.62 + (k < 5 ? 0 : 0.1);
    builder.clump(
      new Vector3(rng.float(-0.04, 0.04), y + rng.float(-0.03, 0.03), z),
      rng.float(0.22, 0.27),
      0.85,
      rng,
      (info, out) => {
        const p = info.position;
        out.copy(WOOL).lerp(WOOL_SHADE, Math.max(0, -info.outward.y) * 0.6 + lumps.at(p.x * 14, p.z * 14 + p.y * 9) * 0.25);
      },
      0,
      2,
    );
  }
  for (const [x, z] of [
    [0.1, 0.25],
    [-0.1, 0.25],
    [0.1, -0.3],
    [-0.1, -0.3],
  ] as const) {
    builder.tube(
      [new Vector3(x, 0.45, z), new Vector3(x, 0.22, z + 0.01), new Vector3(x, 0, z + 0.02)],
      [0.035, 0.026, 0.024],
      (_info, out) => out.copy(FACE),
      { sides: 6 },
    );
  }
}

function headOf(rng: Rng): Mesh {
  const builder = new ShapeBuilder();
  builder.clump(new Vector3(0, 0.03, 0.02), 0.1, 1, rng, (_info, out) => out.copy(WOOL), 0, 1);
  builder.tube(
    [new Vector3(0, 0, 0.06), new Vector3(0, -0.04, 0.17), new Vector3(0, -0.07, 0.24)],
    [0.07, 0.06, 0.045],
    (info, out) => out.copy(FACE).lerp(MUZZLE, info.along > 0.8 ? 0.6 : 0),
    { sides: 10 },
  );
  for (const side of [-1, 1]) {
    builder.tube(
      [new Vector3(side * 0.06, 0.02, 0.08), new Vector3(side * 0.15, 0.0, 0.06)],
      [0.025, 0.012],
      (_info, out) => out.copy(FACE),
      { sides: 5 },
    );
  }
  return new Mesh(builder.build(), applySway(new MeshLambertMaterial({ vertexColors: true }), 'foliage'));
}

export class Flock {
  readonly group = new Group();
  private readonly grazers: Grazer[] = [];

  constructor(spots: [number, number][], height: (x: number, z: number) => number, rng: Rng) {
    for (const [x, z] of spots) {
      const body = new ShapeBuilder();
      fleece(body, rng);
      const sheep = new Group();
      sheep.add(new Mesh(body.build(), applySway(new MeshLambertMaterial({ vertexColors: true }), 'foliage')));
      const head = new Group();
      head.position.set(0, 0.72, 0.4);
      head.add(headOf(rng));
      sheep.add(head);
      sheep.position.set(x, height(x, z) - 0.02, z);
      sheep.rotation.y = rng.float(0, Math.PI * 2);
      sheep.scale.setScalar(rng.float(0.9, 1.1));
      sheep.traverse((child) => {
        if (child instanceof Mesh) child.castShadow = true;
      });
      this.group.add(sheep);
      this.grazers.push({ group: sheep, head, phase: rng.float(0, 20), lying: false });
    }
  }

  setNight(night: boolean): void {
    for (const grazer of this.grazers) {
      grazer.lying = night;
      // Lying down: legs folded under, so the fleece sits on the grass.
      grazer.group.children[0]!.position.y = night ? -0.38 : 0;
      grazer.head.position.y = night ? 0.4 : 0.72;
    }
  }

  update(now: number): void {
    for (const grazer of this.grazers) {
      if (grazer.lying) {
        grazer.head.rotation.x = 0.1;
        continue;
      }
      // Mostly grazing, head down; every so often the head comes up to look about.
      const cycle = (now + grazer.phase) % 11;
      const looking = cycle > 8 ? Math.sin(((cycle - 8) / 3) * Math.PI) : 0;
      grazer.head.rotation.x = 0.95 * (1 - looking) - 0.1 * looking;
      grazer.head.rotation.y = looking * Math.sin(now * 0.8 + grazer.phase) * 0.5;
    }
  }
}
