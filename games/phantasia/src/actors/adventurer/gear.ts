import {
  Color,
  DoubleSide,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PointLight,
  Quaternion,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
} from 'three';
import { asGlow, softDiscTexture } from '../../stage/layers';
import { paintedFigure } from '../painted';
import { MeshBuilder } from '../rig/mesh-builder';
import { blob, bump, line, ramp, surface, sweep } from '../rig/sculpt';
import type { Painter } from '../rig/skin-builder';
import type { FieldNoise } from '../../world/noise';
import type { PersonalMark } from './look';
import type { Palette } from './palette';

/** A carried thing built from matte, metal and glowing parts, ready to hang from a bone. */
export class Item {
  readonly matte = new MeshBuilder();
  readonly metal = new MeshBuilder();
  readonly group = new Group();
  private glowColour: Color | null = null;
  private glowSize = 0;
  private readonly glowAt = new Vector3();
  private readonly glowParts = new MeshBuilder();

  glow(geometry: BufferGeometry, colour: Color, haloAt: Vector3, haloSize: number): this {
    this.glowParts.add(geometry, colour);
    this.glowColour = colour;
    this.glowAt.copy(haloAt);
    this.glowSize = haloSize;
    return this;
  }

  finish(): Group {
    if (!this.matte.isEmpty) {
      const mesh = new Mesh(this.matte.build(), sharedMatte());
      mesh.castShadow = true;
      this.group.add(mesh);
    }
    if (!this.metal.isEmpty) {
      const mesh = new Mesh(this.metal.build(), sharedMetal());
      mesh.castShadow = true;
      this.group.add(mesh);
    }
    if (!this.glowParts.isEmpty && this.glowColour) {
      this.group.add(
        new Mesh(this.glowParts.build(), new MeshBasicMaterial({ vertexColors: true })),
      );
      const halo = new Sprite(
        asGlow(
          new SpriteMaterial({
            map: softDiscTexture(),
            color: this.glowColour,
            opacity: 0.55,
            depthTest: true,
          }),
        ),
      );
      halo.position.copy(this.glowAt);
      halo.scale.setScalar(this.glowSize);
      halo.name = 'halo';
      this.group.add(halo);
    }
    return this.group;
  }
}

let matte: MeshLambertMaterial | null = null;
let metal: MeshPhongMaterial | null = null;

/** One matte and one metal material serve every adventurer: colour lives in the vertices. */
function sharedMatte(): MeshLambertMaterial {
  matte ??= paintedFigure(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  return matte;
}

function sharedMetal(): MeshPhongMaterial {
  metal ??= paintedFigure(
    new MeshPhongMaterial({
      vertexColors: true,
      shininess: 46,
      specular: new Color(0x6a6a6a),
      side: DoubleSide,
    }),
  );
  return metal;
}

const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) =>
  new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(s, s, s),
  );

/** Metal that is brighter on its edges and faces to the sky: reads as steel through the brush. */
const steel =
  (pal: Palette): Painter =>
  (info, out) =>
    out.copy(pal.metal).multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.35);

/** A sword's hilt along +z: grip wrapped in leather, a curved guard, a round pommel. */
function hilt(item: Item, pal: Palette, scale: number): void {
  item.matte.add(
    sweep(line(new Vector3(0, 0, -0.065 * scale), new Vector3(0, 0, 0.065 * scale), 6), {
      sides: 8,
      radius: () => 0.016 * scale,
    }),
    (info, out) =>
      out.copy(pal.leatherDark).multiplyScalar(Math.sin(info.along * 40) > 0 ? 1.25 : 0.85),
  );
  item.metal.add(
    blob(
      new Vector3(0, 0, -0.085 * scale),
      new Vector3(0.026, 0.026, 0.024).multiplyScalar(scale),
      [10, 8],
    ),
    steel(pal),
  );
  item.metal.add(
    sweep(
      [
        new Vector3(0, -0.11, 0.06),
        new Vector3(0, -0.05, 0.075),
        new Vector3(0, 0.05, 0.075),
        new Vector3(0, 0.11, 0.06),
      ].map((p) => p.multiplyScalar(scale)),
      {
        sides: 8,
        radius: (t) => (0.011 + bump(t, 0, 1) * 0.005) * scale,
        capStart: true,
        capEnd: true,
      },
    ),
    steel(pal),
  );
}

export function sword(pal: Palette, scale = 1): Group {
  const item = new Item();
  hilt(item, pal, scale);
  const length = 0.8 * scale;
  item.metal.add(
    sweep(line(new Vector3(0, 0, 0.08 * scale), new Vector3(0, 0, 0.08 * scale + length), 12), {
      sides: 10,
      front: new Vector3(1, 0, 0),
      radius: (t, angle) => {
        const width = Math.max(
          0.0015,
          0.026 * scale * (t > 0.86 ? 1 - (t - 0.86) / 0.14 : 1 - t * 0.15),
        );
        // A flat lens: thin across the flat (x), the full width edge to edge (y).
        return (0.2 * width) / Math.sqrt(0.04 * Math.sin(angle) ** 2 + Math.cos(angle) ** 2);
      },
      capEnd: true,
    }),
    (info, out) => {
      const edge = Math.abs(info.normal.y);
      out.copy(pal.metal).multiplyScalar(0.95 + edge * 0.35);
      if (Math.abs(info.position.y) < 0.006 * scale && info.along < 0.8) out.multiplyScalar(0.7);
    },
  );
  return item.finish();
}

/** The sword sheathed: a leather scabbard with a steel throat and chape, the hilt above. */
export function sheathedSword(pal: Palette, scale = 1): Group {
  const item = new Item();
  hilt(item, pal, scale);
  const length = 0.82 * scale;
  item.matte.add(
    sweep(line(new Vector3(0, 0, 0.075 * scale), new Vector3(0, 0, 0.075 * scale + length), 8), {
      sides: 10,
      front: new Vector3(1, 0, 0),
      radius: (t, angle) => (0.012 + Math.abs(Math.sin(angle)) * 0.02) * scale * (1 - t * 0.25),
      capEnd: true,
    }),
    (info, out) => out.copy(pal.leatherDark).multiplyScalar(0.9 + info.normal.y * 0.15),
  );
  for (const at of [0.09, 0.84]) {
    item.metal.add(
      sweep(line(new Vector3(0, 0, at * scale), new Vector3(0, 0, (at + 0.05) * scale), 2), {
        sides: 10,
        front: new Vector3(1, 0, 0),
        radius: (_t, angle) => (0.015 + Math.abs(Math.sin(angle)) * 0.022) * scale,
      }),
      steel(pal),
    );
  }
  return item.finish();
}

/** A round shield facing +z: planks, a painted quartering, a steel rim and boss, rivets. */
export function roundShield(pal: Palette, mark: PersonalMark, radius = 0.32): Group {
  const item = new Item();
  const face = surface(
    48,
    10,
    (u, v, out) => {
      const angle = u * Math.PI * 2;
      const r = v * radius;
      out.set(Math.cos(angle) * r, Math.sin(angle) * r, 0.04 * (1 - v * v));
    },
    true,
  );
  item.matte.add(face, (info, out) => {
    const x = info.position.x;
    const y = info.position.y;
    const r = Math.hypot(x, y) / radius;
    const quarter = x > 0 !== y > 0;
    out.copy(quarter ? pal.cloak : pal.trim);
    if (r > 0.78) out.copy(pal.cloak).multiplyScalar(0.8);
    if (r > 0.74 && r < 0.79) out.copy(pal.trim);
    // Plank seams show through the paint, and the paint wears at the edge.
    const seam = Math.abs(Math.sin((x / radius) * Math.PI * 3.5)) < 0.06;
    if (seam) out.multiplyScalar(0.72);
    if (mark === 'scar' && Math.abs(y - x * 0.7 - 0.04) < 0.012 && r < 0.85) out.set(0xd8cfbf);
  });
  const back = surface(24, 4, (u, v, out) => {
    const angle = u * Math.PI * 2;
    out.set(Math.cos(angle) * v * radius, Math.sin(angle) * v * radius, -0.002);
  });
  item.matte.add(back, (info, out) =>
    out.copy(pal.wood).multiplyScalar(Math.abs(Math.sin(info.position.x * 40)) > 0.9 ? 0.6 : 0.85),
  );
  const rim: Vector3[] = [];
  for (let k = 0; k <= 48; k++) {
    const angle = (k / 48) * Math.PI * 2;
    rim.push(new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.003));
  }
  item.metal.add(sweep(rim, { sides: 8, radius: () => 0.014 }), steel(pal));
  item.metal.add(
    blob(new Vector3(0, 0, 0.04), new Vector3(0.075, 0.075, 0.05), [16, 10], (d, out) => {
      if (d.z < 0) out.z *= 0.1;
    }),
    (info, out) => out.copy(pal.metal).multiplyScalar(0.75 + Math.max(0, info.normal.z) * 0.5),
  );
  for (let k = 0; k < 12; k++) {
    const angle = (k / 12) * Math.PI * 2 + 0.13;
    item.metal.add(
      blob(
        new Vector3(Math.cos(angle) * radius * 0.9, Math.sin(angle) * radius * 0.9, 0.012),
        new Vector3(0.011, 0.011, 0.008),
        [6, 4],
      ),
      steel(pal),
    );
  }
  return item.finish();
}

/** Three overlapping steel lames over the shoulder, riveted, outward along +x. */
export function pauldron(pal: Palette, side: 1 | -1, size = 1): Group {
  const item = new Item();
  const lames: [number, number, number][] = [
    [0.11, 0.0, 0.55],
    [0.118, 0.42, 0.92],
    [0.126, 0.78, 1.22],
  ];
  for (const [radius, polarFrom, polarTo] of lames) {
    const r = radius * size;
    const lame = surface(18, 5, (u, v, out) => {
      const azimuth = -1.25 + u * 2.5;
      const polar = polarFrom + v * (polarTo - polarFrom);
      out.set(
        Math.sin(polar) * Math.cos(azimuth) * side * r,
        Math.cos(polar) * r,
        Math.sin(polar) * Math.sin(azimuth) * r,
      );
    });
    item.metal.add(lame, (info, out) => {
      out.copy(pal.metal).multiplyScalar(0.7 + Math.max(0, info.normal.y) * 0.45);
      if (info.along > 0.82) out.copy(pal.metalDark);
    });
  }
  for (let k = 0; k < 3; k++) {
    const azimuth = -0.8 + k * 0.8;
    item.metal.add(
      blob(
        new Vector3(
          Math.sin(0.5) * Math.cos(azimuth) * side * 0.112 * size,
          Math.cos(0.5) * 0.112 * size,
          Math.sin(0.5) * Math.sin(azimuth) * 0.112 * size,
        ),
        new Vector3(0.009, 0.009, 0.009),
        [6, 4],
      ),
      pal.metalDark,
    );
  }
  return item.finish();
}

/** A gnarled staff along +y, grip at the origin, roots cradling a glowing stone at the top. */
export function staff(pal: Palette, noise: FieldNoise, length = 1.95, below = 0.95): Group {
  const item = new Item();
  const shaft: Vector3[] = [];
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    shaft.push(
      new Vector3(
        (noise.at(t * 6, 1) - 0.5) * 0.04,
        -below + t * length,
        (noise.at(t * 6, 9) - 0.5) * 0.04,
      ),
    );
  }
  item.matte.add(
    sweep(shaft, {
      sides: 9,
      radius: (t, angle) => {
        const knot = bump(t, 0.3, 0.36) + bump(t, 0.68, 0.74) * 0.8;
        return 0.02 + knot * 0.012 * (1 + Math.sin(angle * 3)) + bump(t, 0.9, 1) * 0.012;
      },
      capStart: true,
    }),
    (info, out) => {
      out
        .copy(pal.wood)
        .lerp(pal.woodDark, Math.abs(Math.sin(info.around * 30 + info.along * 9)) * 0.5);
      if (Math.abs(info.position.y) < 0.09) out.copy(pal.leather);
    },
  );
  const top = shaft.at(-1)!;
  for (let k = 0; k < 4; k++) {
    const turn = (k / 4) * Math.PI * 2;
    const root: Vector3[] = [];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      const spread = Math.sin(t * Math.PI) * 0.06;
      root.push(
        top
          .clone()
          .add(
            new Vector3(
              Math.cos(turn + t * 1.6) * spread,
              t * 0.2,
              Math.sin(turn + t * 1.6) * spread,
            ),
          ),
      );
    }
    item.matte.add(
      sweep(root, { sides: 6, radius: (t) => 0.012 * (1 - t * 0.7), capEnd: true }),
      pal.woodDark,
    );
  }
  const stone = top.clone().add(new Vector3(0, 0.11, 0));
  const crystal = blob(stone, new Vector3(0.035, 0.07, 0.035), [5, 4]);
  item.glow(crystal, new Color(0xc6f2ff), stone, 0.55);
  return item.finish();
}

/** A small book on a strap: tooled cover, cream page edges, a brass clasp and a faint rune. */
export function book(pal: Palette): Group {
  const item = new Item();
  const cover = blob(new Vector3(0, 0, 0), new Vector3(0.085, 0.11, 0.028), [6, 4], (d, out) => {
    const squareness = 1 / Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z));
    out.multiplyScalar(1 + (squareness - 1) * 0.85);
  });
  item.matte.add(cover, (info, out) => {
    const edge = Math.abs(info.normal.z) < 0.5 && info.position.x > -0.07;
    out.copy(edge ? pal.shirt : pal.garment.clone().lerp(pal.leatherDark, 0.4));
    if (
      !edge &&
      Math.abs(info.position.x) < 0.035 &&
      Math.abs(info.position.y) < 0.05 &&
      info.normal.z > 0.5
    )
      out.copy(pal.trim);
  });
  item.metal.add(
    blob(new Vector3(0.088, 0, 0.0), new Vector3(0.012, 0.03, 0.03), [6, 4]),
    pal.trim.clone().multiplyScalar(0.8),
  );
  return item.finish();
}

/** A longbow along +y held at the grip; the string runs behind, towards the archer (-z). */
export function bow(pal: Palette, length = 1.6): Group {
  const item = new Item();
  const half = length / 2;
  const stave: Vector3[] = [];
  for (let k = 0; k <= 30; k++) {
    const t = k / 30;
    const y = -half + t * length;
    const bend = Math.pow(Math.abs(y / half), 1.8);
    const recurve = Math.pow(Math.max(0, Math.abs(y / half) - 0.88) / 0.12, 2) * 0.05;
    stave.push(new Vector3(0, y, -bend * 0.15 + recurve));
  }
  item.matte.add(
    sweep(stave, {
      sides: 8,
      front: new Vector3(0, 0, 1),
      radius: (t, angle) =>
        (0.01 + (1 - Math.abs(t - 0.5) * 2) * 0.014) * (Math.abs(Math.cos(angle)) > 0.6 ? 1 : 1.4),
      capStart: true,
      capEnd: true,
    }),
    (info, out) => {
      // Pale ash, so the bow reads against a dark cloak.
      out.copy(pal.wood).lerp(new Color(0xe3cfa4), 0.55);
      if (Math.abs(info.position.y) < 0.07) out.copy(pal.leatherDark);
      if (Math.abs(Math.abs(info.position.y) - 0.07) < 0.01) out.copy(pal.trim);
    },
  );
  item.matte.add(
    sweep(line(stave[1]!, stave.at(-2)!, 4), { sides: 4, radius: () => 0.0028 }),
    new Color(0xe9e2cf),
  );
  return item.finish();
}

/** A quiver along +y with six arrows showing their fletching. */
export function quiver(pal: Palette): Group {
  const item = new Item();
  item.matte.add(
    sweep(line(new Vector3(0, -0.28, 0), new Vector3(0, 0.26, 0), 6), {
      sides: 12,
      radius: (t) => 0.058 + t * 0.012,
      capStart: true,
    }),
    (info, out) => {
      out.copy(pal.leather);
      if (info.along > 0.9 || Math.abs(info.along - 0.35) < 0.03) out.copy(pal.trim);
    },
  );
  for (let k = 0; k < 6; k++) {
    const angle = k * 1.1;
    const x = Math.cos(angle) * 0.03;
    const z = Math.sin(angle) * 0.03;
    const tip = new Vector3(x * 1.4, 0.44 + (k % 3) * 0.02, z * 1.4);
    item.matte.add(
      sweep(line(new Vector3(x, 0.1, z), tip, 2), { sides: 4, radius: () => 0.004 }),
      pal.wood,
    );
    for (let f = 0; f < 3; f++) {
      const fin = surface(2, 3, (u, v, out) => {
        const a = (f / 3) * Math.PI * 2;
        out.set(
          tip.x + Math.cos(a) * u * 0.018,
          tip.y - 0.1 + v * 0.1,
          tip.z + Math.sin(a) * u * 0.018,
        );
      });
      item.matte.add(fin, k % 2 ? pal.trim : pal.cloak);
    }
  }
  return item.finish();
}

/** A bearded axe along +y: haft with a leather grip, a steel head at the top. */
export function axe(pal: Palette, length = 0.78): Group {
  const item = new Item();
  item.matte.add(
    sweep(line(new Vector3(0, -0.12, 0), new Vector3(0, length - 0.12, 0), 8), {
      sides: 8,
      radius: (t) => 0.019 - t * 0.003 + bump(t, 0, 0.06) * 0.008,
      capStart: true,
      capEnd: true,
    }),
    (info, out) => {
      out.copy(pal.wood);
      if (info.along < 0.28 && Math.sin(info.along * 120) > 0) out.copy(pal.leatherDark);
    },
  );
  const top = length - 0.2;
  const head = surface(10, 8, (u, v, out) => {
    const reach = 0.04 + u * 0.15;
    const beard = Math.pow(u, 1.6) * 0.1;
    const y = top - 0.05 + v * (0.1 + Math.pow(u, 1.3) * 0.06) - beard * (1 - v);
    out.set(0, y, reach);
  });
  const thickness = (z: number) => 0.014 * (1 - (Math.max(0, z - 0.06) / 0.14) * 0.8);
  for (const side of [1, -1]) {
    const shifted = head.clone();
    const positions = shifted.attributes.position!;
    for (let i = 0; i < positions.count; i++)
      positions.setX(i, side * thickness(positions.getZ(i)));
    shifted.computeVertexNormals();
    item.metal.add(shifted, (info, out) => {
      out.copy(pal.metal).multiplyScalar(0.75 + ramp(info.position.z, 0.13, 0.19) * 0.5);
    });
  }
  item.metal.add(
    blob(new Vector3(0, top, -0.03), new Vector3(0.024, 0.05, 0.04), [8, 6]),
    steel(pal),
  );
  return item.finish();
}

/** A halfling's pack: a stuffed body with a flap and pockets, a bedroll, a pot and a cup. */
export function backpack(pal: Palette, scale = 1): Group {
  const item = new Item();
  const box = (centre: Vector3, size: Vector3, squareness = 0.75) =>
    blob(centre, size, [14, 10], (d, out) => {
      const square = 1 / Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z));
      out.multiplyScalar(1 + (square - 1) * squareness);
    });
  item.matte.add(
    box(new Vector3(0, 0, 0), new Vector3(0.18, 0.22, 0.12).multiplyScalar(scale)),
    (info, out) => {
      out.copy(pal.wood.clone().lerp(pal.shirt, 0.35)).multiplyScalar(0.85 + info.normal.y * 0.15);
      if (Math.abs(info.position.x) > 0.13 * scale && info.normal.z < -0.5) out.multiplyScalar(0.8);
    },
  );
  item.matte.add(
    box(
      new Vector3(0, 0.12, -0.02).multiplyScalar(scale),
      new Vector3(0.19, 0.11, 0.13).multiplyScalar(scale),
      0.6,
    ),
    pal.leather,
  );
  for (const side of [1, -1]) {
    item.matte.add(
      box(
        new Vector3(side * 0.19, -0.05, -0.01).multiplyScalar(scale),
        new Vector3(0.04, 0.08, 0.07).multiplyScalar(scale),
      ),
      pal.leatherDark,
    );
  }
  item.matte.add(
    sweep(
      line(
        new Vector3(-0.22, 0.27, 0).multiplyScalar(scale),
        new Vector3(0.22, 0.27, 0).multiplyScalar(scale),
        6,
      ),
      {
        sides: 14,
        radius: () => 0.065 * scale,
        capStart: true,
        capEnd: true,
      },
    ),
    (info, out) =>
      out
        .copy(Math.sin(info.around * Math.PI * 8) > 0.2 ? pal.cloak : pal.shirt)
        .multiplyScalar(0.9),
  );
  item.metal.add(
    blob(
      new Vector3(0.21, -0.17, -0.06).multiplyScalar(scale),
      new Vector3(0.065, 0.05, 0.065).multiplyScalar(scale),
      [10, 6],
      (d, out) => {
        if (d.y > 0.3) out.y = 0.3 * 0.05 * scale;
      },
    ),
    pal.metalDark.clone().lerp(pal.metal, 0.4),
  );
  item.metal.add(
    sweep(
      line(
        new Vector3(-0.21, -0.2, -0.04).multiplyScalar(scale),
        new Vector3(-0.21, -0.12, -0.04).multiplyScalar(scale),
        2,
      ),
      {
        sides: 10,
        radius: () => 0.03 * scale,
        capStart: true,
      },
    ),
    pal.metal,
  );
  return item.finish();
}

/** A leather sling with a stone in its pouch, hanging from the hand. */
export function sling(pal: Palette): Group {
  const item = new Item();
  const cord = [new Vector3(0, 0, 0), new Vector3(0.02, -0.15, 0.03), new Vector3(0, -0.32, 0.01)];
  item.matte.add(sweep(cord, { sides: 4, radius: () => 0.005 }), pal.leatherDark);
  item.matte.add(
    blob(new Vector3(0, -0.34, 0.01), new Vector3(0.035, 0.03, 0.03), [8, 6]),
    pal.leather,
  );
  return item.finish();
}

/** A spear along +y: an ash shaft, a leaf blade, ribbons and charms tied below it. */
export function spear(pal: Palette, noise: FieldNoise, length = 2.0, below = 0.9): Group {
  const item = new Item();
  item.matte.add(
    sweep(line(new Vector3(0, -below, 0), new Vector3(0, length - below - 0.28, 0), 12), {
      sides: 8,
      radius: () => 0.017,
      capStart: true,
    }),
    (info, out) =>
      out.copy(pal.wood).multiplyScalar(1.1 + (noise.at(info.along * 20, 2) - 0.5) * 0.2),
  );
  const bladeBase = length - below - 0.3;
  item.metal.add(
    sweep(line(new Vector3(0, bladeBase, 0), new Vector3(0, bladeBase + 0.3, 0), 10), {
      sides: 8,
      front: new Vector3(1, 0, 0),
      radius: (t, angle) => {
        const width = 0.045 * Math.sin(Math.min(1, t * 1.25) * Math.PI) + 0.012 * (1 - t);
        return Math.abs(Math.sin(angle)) * width + 0.006;
      },
      capEnd: true,
    }),
    steel(pal),
  );
  const colours = [pal.trim, pal.cloak, pal.lining];
  for (let k = 0; k < 3; k++) {
    const ribbon = surface(2, 6, (u, v, out) => {
      const angle = k * 2.1;
      out.set(
        Math.cos(angle) * 0.02 + u * 0.025 * Math.cos(angle + 1.5),
        bladeBase - 0.02 - v * 0.24,
        Math.sin(angle) * 0.02 + Math.sin(v * 5 + k) * 0.03 * v,
      );
    });
    item.matte.add(ribbon, colours[k]!);
  }
  item.metal.add(
    blob(new Vector3(0, bladeBase - 0.04, 0), new Vector3(0.022, 0.03, 0.022), [8, 6]),
    pal.trim,
  );
  return item.finish();
}

/** A satchel for the right hip with a strap that runs across the chest. */
export function satchel(pal: Palette): Group {
  const item = new Item();
  item.matte.add(
    blob(new Vector3(0, 0, 0), new Vector3(0.12, 0.1, 0.05), [12, 8], (d, out) => {
      if (d.y > 0) out.y *= 0.7;
    }),
    (info, out) => out.copy(pal.leather).multiplyScalar(info.normal.y > 0.4 ? 0.75 : 1),
  );
  item.metal.add(
    blob(new Vector3(0, 0.02, 0.05), new Vector3(0.015, 0.02, 0.008), [6, 4]),
    pal.trim,
  );
  return item.finish();
}

/** A dwarf's helm: a riveted dome, a brow band, a nasal bar, cheek guards and a crest. */
export function helm(pal: Palette, headSize: number): Group {
  const item = new Item();
  const r = headSize * 1.13;
  const dome = surface(32, 12, (u, v, out) => {
    const azimuth = u * Math.PI * 2;
    const polar = v * 1.62;
    out.set(
      Math.sin(polar) * Math.sin(azimuth) * r * 0.95,
      Math.cos(polar) * r * 1.02,
      Math.sin(polar) * Math.cos(azimuth) * r,
    );
  });
  item.metal.add(dome, (info, out) => {
    out.copy(pal.metal).multiplyScalar(0.72 + Math.max(0, info.normal.y) * 0.45);
    if (Math.abs(Math.sin(info.around * Math.PI * 8)) < 0.08) out.multiplyScalar(0.7);
  });
  const band: Vector3[] = [];
  for (let k = 0; k <= 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    band.push(new Vector3(Math.sin(a) * r * 0.96, -0.02 * r, Math.cos(a) * r * 1.0));
  }
  item.metal.add(sweep(band, { sides: 6, radius: () => r * 0.075 }), (_i, out) =>
    out.copy(pal.trim).multiplyScalar(0.85),
  );
  item.metal.add(
    sweep(line(new Vector3(0, 0, r * 1.04), new Vector3(0, -r * 0.62, r * 1.07), 3), {
      sides: 6,
      front: new Vector3(0, 0, 1),
      radius: (_t, angle) => r * (0.035 + Math.abs(Math.sin(angle)) * 0.05),
      capEnd: true,
    }),
    steel(pal),
  );
  for (const side of [1, -1]) {
    const guard = surface(6, 6, (u, v, out) => {
      const azimuth = side * (0.85 + u * 0.75);
      const drop = v * r * 0.75;
      out.set(
        Math.sin(azimuth) * r * 1.0,
        -drop - 0.02 * r,
        Math.cos(azimuth) * r * (1.0 - v * 0.12),
      );
    });
    item.metal.add(guard, steel(pal));
  }
  item.metal.add(
    sweep(
      [
        new Vector3(0, r * 0.55, r * 0.85),
        new Vector3(0, r * 1.12, r * 0.2),
        new Vector3(0, r * 1.1, -r * 0.4),
        new Vector3(0, r * 0.6, -r * 0.9),
      ],
      {
        sides: 6,
        front: new Vector3(0, 1, 0),
        radius: (t, angle) => r * (0.03 + Math.abs(Math.cos(angle)) * 0.06 * bump(t, 0, 1)),
      },
    ),
    (_i, out) => out.copy(pal.trim).multiplyScalar(0.9),
  );
  return item.finish();
}

/** A traveller's floppy hat with a wide brim and a tall feather. */
export function hat(pal: Palette, headSize: number, noise: FieldNoise): Group {
  const item = new Item();
  const r = headSize * 1.12;
  const crown = surface(
    24,
    8,
    (u, v, out) => {
      const a = u * Math.PI * 2;
      const height = (1 - v * v) * r * 0.95;
      const radius = r * (0.95 - v * 0.25) * (1 + Math.sin(a * 2) * 0.04);
      out.set(
        Math.sin(a) * radius * (1 - v),
        height * 0.9 + r * 0.05,
        Math.cos(a) * radius * (1 - v),
      );
    },
    true,
  );
  item.matte.add(crown, (info, out) =>
    out.copy(pal.leather).multiplyScalar(0.85 + Math.max(0, info.normal.y) * 0.25),
  );
  const brim = surface(36, 4, (u, v, out) => {
    const a = u * Math.PI * 2;
    const radius = r * (0.95 + v * 0.95);
    const droop =
      Math.pow(v, 2) * r * (0.35 + noise.at(Math.cos(a) * 2 + 3, Math.sin(a) * 2) * 0.5) -
      (Math.cos(a) > 0.6 ? v * r * 0.2 : 0);
    out.set(Math.sin(a) * radius, r * 0.08 - droop, Math.cos(a) * radius);
  });
  item.matte.add(brim, (info, out) => out.copy(pal.leather).multiplyScalar(0.8 + info.along * 0.1));
  const bandRing: Vector3[] = [];
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    bandRing.push(new Vector3(Math.sin(a) * r * 0.96, r * 0.16, Math.cos(a) * r * 0.96));
  }
  item.matte.add(sweep(bandRing, { sides: 4, radius: () => r * 0.07 }), pal.cloak);
  item.group.add(
    feather(pal.trim, pal.cloak, 0.34)
      .translateX(r * 0.8)
      .translateY(r * 0.25)
      .rotateZ(-0.5)
      .rotateX(-0.4),
  );
  return item.finish();
}

/** A long feather: a curved vane on a quill, two-toned. */
export function feather(vane: Color, tip: Color, length: number): Group {
  const item = new Item();
  const blade = surface(6, 12, (u, v, out) => {
    const width = Math.sin(Math.min(1, v * 1.15) * Math.PI) * length * 0.12;
    const bend = v * v * length * 0.25;
    out.set((u - 0.5) * width, v * length, bend + Math.abs(u - 0.5) * 0.01);
  });
  item.matte.add(blade, (info, out) => {
    out.copy(vane).lerp(tip, ramp(info.along, 0.6, 0.9));
    if (Math.abs(info.around - 0.5) < 0.06) out.multiplyScalar(0.7);
  });
  return item.finish();
}

/** A small pennant on a pole, for a rival who flies their own colours. */
export function banner(pal: Palette): Group {
  const item = new Item();
  item.matte.add(
    sweep(line(new Vector3(0, 0, 0), new Vector3(0, 0.9, 0), 4), { sides: 6, radius: () => 0.01 }),
    pal.wood,
  );
  const flag = surface(8, 4, (u, v, out) => {
    const tail = u > 0.75 ? Math.abs(v - 0.5) * (u - 0.75) * 0.6 : 0;
    out.set(0, 0.86 - v * 0.22 * (1 - u * 0.3) - tail, -u * 0.34);
    out.x = Math.sin(u * 5) * 0.02;
  });
  item.matte.add(flag, (info, out) =>
    out.copy(info.along > 0.35 && info.along < 0.65 ? pal.trim : pal.cloak),
  );
  return item.finish();
}

/** A small iron lantern for the belt: four panes and a cap; it glows and lights the ground. */
export function beltLantern(): { group: Group; light: PointLight; glow: Group } {
  const item = new Item();
  const iron = new Color(0x2e2b28);
  item.matte.add(blob(new Vector3(0, 0, 0), new Vector3(0.06, 0.025, 0.06), [4, 3]), iron);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    item.matte.add(
      sweep(
        line(
          new Vector3(Math.cos(a) * 0.05, -0.01, Math.sin(a) * 0.05),
          new Vector3(Math.cos(a) * 0.05, -0.15, Math.sin(a) * 0.05),
          2,
        ),
        {
          sides: 4,
          radius: () => 0.006,
        },
      ),
      iron,
    );
  }
  item.matte.add(blob(new Vector3(0, -0.16, 0), new Vector3(0.055, 0.018, 0.055), [4, 3]), iron);
  item.matte.add(
    sweep([new Vector3(0, 0.02, 0), new Vector3(0, 0.07, 0.02), new Vector3(0, 0.09, 0)], {
      sides: 4,
      radius: () => 0.005,
    }),
    iron,
  );
  const group = item.finish();
  const glow = new Group();
  glow.add(
    new Mesh(
      new MeshBuilder()
        .add(
          blob(new Vector3(0, -0.085, 0), new Vector3(0.042, 0.06, 0.042), [4, 4]),
          new Color(0xffd48a),
        )
        .build(),
      new MeshBasicMaterial({ vertexColors: true }),
    ),
  );
  const halo = new Sprite(
    asGlow(new SpriteMaterial({ map: softDiscTexture(), color: 0xffb86a, opacity: 0.75 })),
  );
  halo.position.set(0, -0.085, 0);
  halo.scale.setScalar(0.7);
  glow.add(halo);
  group.add(glow);
  const light = new PointLight(0xffb469, 0, 10, 1.6);
  light.position.set(0, -0.085, 0);
  light.layers.enableAll();
  group.add(light);
  return { group, light, glow };
}

/** The crown of the Throne Hill: a gold circlet with five points, three stones and a soft glow. */
export function crown(headSize: number): Group {
  const item = new Item();
  const gold = new Color(0xe0b24a);
  // Sized to sit round the head at the brow, not to float above it.
  const r = headSize * 0.78;
  const ring: Vector3[] = [];
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    ring.push(new Vector3(Math.sin(a) * r, 0, Math.cos(a) * r));
  }
  const band = sweep(ring, {
    sides: 6,
    front: new Vector3(0, 1, 0),
    radius: (_t, angle) => (Math.abs(Math.cos(angle)) > 0.5 ? 0.03 : 0.012),
  });
  item.metal.add(band, (info, out) =>
    out.copy(gold).multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.35),
  );
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const base = new Vector3(Math.sin(a) * r, 0.02, Math.cos(a) * r);
    item.metal.add(
      sweep(
        line(
          base,
          base
            .clone()
            .add(new Vector3(0, 0.085, 0))
            .multiplyScalar(1)
            .setX(base.x * 1.04)
            .setZ(base.z * 1.04),
          3,
        ),
        {
          sides: 4,
          radius: (t) => 0.024 * (1 - t * 0.85),
          capEnd: true,
        },
      ),
      gold,
    );
    item.metal.add(
      blob(
        base
          .clone()
          .setY(0.115)
          .multiplyScalar(1)
          .setX(base.x * 1.05)
          .setZ(base.z * 1.05),
        new Vector3(0.012, 0.012, 0.012),
        [6, 4],
      ),
      gold,
    );
  }
  for (const [a, colour] of [
    [0, 0xc0283a],
    [1.2, 0x2a6ac0],
    [-1.2, 0x2a6ac0],
  ] as const) {
    item.matte.add(
      blob(
        new Vector3(Math.sin(a) * r * 1.06, 0.0, Math.cos(a) * r * 1.06),
        new Vector3(0.016, 0.02, 0.01),
        [8, 6],
      ),
      new Color(colour),
    );
  }
  const group = item.finish();
  const halo = new Sprite(
    asGlow(new SpriteMaterial({ map: softDiscTexture(), color: 0xffe2a0, opacity: 0.5 })),
  );
  halo.scale.setScalar(0.7);
  halo.position.y = 0.05;
  halo.name = 'halo';
  group.add(halo);
  return group;
}

export { place };

const REGAL_GOLD = new Color(0xd9a944);
const REGAL_STONE = new Color(0x9c1c2c);

/**
 * The ruler's sceptre, held upright at the fist: a gilt rod with banded collars, a grip wound
 * in red, and a small sunburst finial round a red stone, after the sun carved on the throne.
 * Built along +y with the fist at the origin.
 */
export function sceptre(scale = 1): Group {
  const item = new Item();
  const gilt = (info: { normal: Vector3 }, out: Color) =>
    out
      .copy(REGAL_GOLD)
      .multiplyScalar(0.78 + Math.max(0, info.normal.y) * 0.2 + Math.abs(info.normal.x) * 0.15);
  const bottom = -0.14 * scale;
  const top = 0.46 * scale;
  item.metal.add(
    sweep(line(new Vector3(0, bottom, 0), new Vector3(0, top, 0), 10), {
      sides: 10,
      radius: (t) => (0.011 + 0.004 * Math.sin(t * Math.PI)) * scale,
      capStart: true,
      capEnd: true,
    }),
    gilt,
  );
  // Collars: one at each end of the grip and one under the head.
  for (const y of [-0.06, 0.07, top / scale - 0.03]) {
    item.metal.add(
      blob(
        new Vector3(0, y * scale, 0),
        new Vector3(0.019, 0.012, 0.019).multiplyScalar(scale),
        [12, 6],
      ),
      gilt,
    );
  }
  // A grip wound in red cord between the lower collars.
  item.matte.add(
    sweep(line(new Vector3(0, -0.055 * scale, 0), new Vector3(0, 0.065 * scale, 0), 8), {
      sides: 10,
      radius: () => 0.0145 * scale,
    }),
    (info, out) =>
      out.copy(REGAL_STONE).multiplyScalar(0.7 + 0.25 * Math.abs(Math.sin(info.position.y * 900))),
  );
  item.metal.add(
    blob(
      new Vector3(0, bottom, 0),
      new Vector3(0.016, 0.016, 0.016).multiplyScalar(scale),
      [10, 6],
    ),
    gilt,
  );
  // The finial: a ring of short rays round a stone, facing front and back.
  const head = new Vector3(0, top + 0.05 * scale, 0);
  item.metal.add(blob(head, new Vector3(0.034, 0.034, 0.016).multiplyScalar(scale), [16, 8]), gilt);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const long = k % 2 === 0 ? 0.075 : 0.055;
    const from = head
      .clone()
      .add(new Vector3(Math.sin(a) * 0.03, Math.cos(a) * 0.03, 0).multiplyScalar(scale));
    const to = head
      .clone()
      .add(new Vector3(Math.sin(a) * long, Math.cos(a) * long, 0).multiplyScalar(scale));
    item.metal.add(
      sweep(line(from, to, 3), {
        sides: 5,
        radius: (t) => 0.006 * scale * (1 - t * 0.8),
        capEnd: true,
      }),
      gilt,
    );
  }
  for (const side of [1, -1]) {
    item.matte.add(
      blob(
        head.clone().setZ(side * 0.013 * scale),
        new Vector3(0.016, 0.016, 0.008).multiplyScalar(scale),
        [12, 6],
      ),
      (info, out) => out.copy(REGAL_STONE).multiplyScalar(0.85 + Math.max(0, info.normal.y) * 0.5),
    );
  }
  return item.finish();
}

/** The mantle's clasp at the throat: a gilt boss with a red stone, a short chain to each side. */
export function mantleClasp(scale = 1): Group {
  const item = new Item();
  const gilt = (info: { normal: Vector3 }, out: Color) =>
    out.copy(REGAL_GOLD).multiplyScalar(0.8 + Math.max(0, info.normal.z) * 0.25);
  item.metal.add(
    blob(new Vector3(0, 0, 0), new Vector3(0.03, 0.03, 0.012).multiplyScalar(scale), [16, 8]),
    gilt,
  );
  item.matte.add(
    blob(
      new Vector3(0, 0, 0.01 * scale),
      new Vector3(0.014, 0.014, 0.008).multiplyScalar(scale),
      [12, 6],
    ),
    (info, out) => out.copy(REGAL_STONE).multiplyScalar(0.85 + Math.max(0, info.normal.y) * 0.5),
  );
  for (const side of [1, -1]) {
    for (let k = 1; k <= 4; k++) {
      item.metal.add(
        blob(
          new Vector3(side * (0.03 + k * 0.02), -0.004 * k * k, -0.004 * k).multiplyScalar(scale),
          new Vector3(0.008, 0.008, 0.008).multiplyScalar(scale),
          [8, 4],
        ),
        gilt,
      );
    }
  }
  return item.finish();
}
