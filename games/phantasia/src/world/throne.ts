import { Color, Group, Mesh, MeshLambertMaterial, MeshPhongMaterial, Vector3 } from 'three';
import { MeshBuilder } from '../actors/rig/mesh-builder';
import { blob, bump, line, ramp, sweep } from '../actors/rig/sculpt';
import type { PaintInfo } from '../actors/rig/skin-builder';
import { FieldNoise } from './noise';
import type { StonePaint } from './props';

/** A closed loop of points round `centre`, facing +z. */
function ring(centre: Vector3, radius: number, steps: number): Vector3[] {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const a = (k / steps) * Math.PI * 2;
    return centre.clone().add(new Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
  });
}

/** Where a seated figure's hips rest on the throne, above its foot. */
export const THRONE_SEAT_HEIGHT = 0.7;
/** The top of the footstool in front of the seat, where a seated ruler's feet rest. */
export const THRONE_FOOTSTOOL_HEIGHT = 0.3;
/** How far forward of the seat's middle its front edge is: a knee short of it rests on the seat. */
export const THRONE_SEAT_FRONT = 0.24;

const wear = new FieldNoise('throne');

/** Radius of a rectangle `wide` × `deep` (half sizes) with softened corners, at `angle` from +z. */
function rectangle(wide: number, deep: number, angle: number, soft = 0.012): number {
  const s = Math.abs(Math.sin(angle));
  const c = Math.abs(Math.cos(angle));
  return (
    Math.min(wide / Math.max(s, 1e-4), deep / Math.max(c, 1e-4)) -
    soft * Math.pow(Math.min(s, c) * 2, 2)
  );
}

/**
 * The empty throne on the Throne Hill: one block of pale stone, its high back arched, carved
 * with a sunburst, the arm scrolls edged with old gold. Lichen on the arms, moss
 * at the foot, a faded cushion on the seat.
 */
export function buildThrone(paint: StonePaint, cushion: Color): Group {
  const stone = new MeshBuilder();
  const gold = new MeshBuilder();
  const goldColour = new Color(0xd6a840);
  const shade = (info: PaintInfo, out: Color, groove = 0) => {
    const p = info.position;
    out
      .copy(paint.stone)
      .lerp(paint.stoneDark, wear.at(p.x * 5 + p.y * 3, p.z * 5 + p.y * 2) * 0.4);
    const blotch = wear.fbm(p.x * 4 + p.y * 3, p.z * 4 - p.y * 2, 3);
    if (blotch > 0.66) out.lerp(paint.lichen, Math.min(1, (blotch - 0.66) * 4) * 0.4);
    // Moss only in a thin line where the grass meets the plinth: the dais reads as stone.
    out.lerp(paint.moss, ramp(0.12 - p.y, 0, 0.1) * 0.5);
    out.lerp(paint.stoneDark.clone().multiplyScalar(0.5), groove * 0.7);
    out.multiplyScalar(0.88 + Math.max(0, info.normal.y) * 0.16);
  };
  const block = (centre: Vector3, wide: number, tall: number, deep: number, sides = 32) =>
    sweep(
      line(centre.clone().setY(centre.y - tall / 2), centre.clone().setY(centre.y + tall / 2), 3),
      {
        sides,
        radius: (_t, angle) => rectangle(wide, deep, angle),
        capStart: true,
        capEnd: true,
      },
    );

  const plain = (info: PaintInfo, out: Color) => shade(info, out);
  const gilt = (info: PaintInfo, out: Color) =>
    out
      .copy(goldColour)
      .multiplyScalar(0.7 + Math.max(0, info.normal.y) * 0.25 + Math.max(0, info.normal.z) * 0.2);

  // A stepped plinth, the lower step mossy where the grass meets it.
  stone.add(block(new Vector3(0, 0.06, -0.05), 0.9, 0.12, 0.78), plain);
  stone.add(block(new Vector3(0, 0.15, -0.05), 0.8, 0.08, 0.68), plain);
  // A low footstool before the seat, so short and tall rulers alike sit with their feet flat.
  stone.add(
    block(new Vector3(0, THRONE_FOOTSTOOL_HEIGHT / 2, 0.43), 0.56, THRONE_FOOTSTOOL_HEIGHT, 0.36),
    plain,
  );
  // The seat, with a sunk panel on its front and a small carved ring in it.
  stone.add(block(new Vector3(0, 0.41, 0), 0.6, 0.44, 0.46), (info, out) => {
    const panel =
      info.normal.z > 0.7 &&
      Math.abs(info.position.x) < 0.46 &&
      Math.abs(info.position.y - 0.41) < 0.14;
    const edge =
      panel &&
      (Math.abs(Math.abs(info.position.x) - 0.46) < 0.02 ||
        Math.abs(Math.abs(info.position.y - 0.41) - 0.14) < 0.02);
    shade(info, out, edge ? 1 : 0);
  });
  stone.add(
    sweep(ring(new Vector3(0, 0.41, 0.47), 0.085, 28), { sides: 8, radius: () => 0.016 }),
    plain,
  );
  // Front legs: short columns ending in carved paws on the plinth.
  for (const side of [1, -1]) {
    stone.add(
      sweep(line(new Vector3(side * 0.56, 0.19, 0.42), new Vector3(side * 0.56, 0.62, 0.42), 6), {
        sides: 14,
        radius: (t) => 0.06 + bump(t, 0, 0.25) * 0.02 + bump(t, 0.75, 1) * 0.015,
        capEnd: true,
      }),
      plain,
    );
    for (let toe = 0; toe < 3; toe++) {
      stone.add(
        blob(
          new Vector3(side * 0.56 + (toe - 1) * 0.045, 0.215, 0.5),
          new Vector3(0.028, 0.035, 0.045),
          [8, 6],
        ),
        plain,
      );
    }
  }

  const backBottom = 0.6;
  const backTop = 2.75;
  const archFrom = 2.3;
  const back = sweep(line(new Vector3(0, backBottom, -0.36), new Vector3(0, backTop, -0.36), 90), {
    sides: 64,
    radius: (t, angle) => {
      const y = backBottom + t * (backTop - backBottom);
      const arch =
        y > archFrom ? Math.sqrt(Math.max(0.02, 1 - Math.pow((y - archFrom) / 0.45, 2))) : 1;
      const corner = Math.pow(Math.abs(Math.sin(angle * 2)), 4);
      // Worn edges: the corners of the slab chipped and rounded by weather.
      return rectangle(0.56 * arch, 0.12, angle) - corner * wear.fbm(angle * 6, y * 7, 3) * 0.025;
    },
    capStart: true,
    capEnd: true,
  });
  stone.add(back, (info, out) => {
    shade(info, out);
    if (
      info.normal.z > 0.6 &&
      Math.abs(Math.abs(info.position.x) - 0.36) < 0.016 &&
      info.position.y < 2.15
    )
      out.lerp(paint.stoneDark, 0.55);
  });
  // A raised border round the face of the back, following the arch.
  const face = -0.24;
  const border: Vector3[] = [];
  for (let k = 0; k <= 40; k++) {
    const t = k / 40;
    if (t < 0.3) border.push(new Vector3(-0.48, 0.72 + (t / 0.3) * (archFrom - 0.72), face));
    else if (t < 0.7) {
      const a = Math.PI - ((t - 0.3) / 0.4) * Math.PI;
      border.push(new Vector3(Math.cos(a) * 0.48, archFrom + Math.sin(a) * 0.4, face));
    } else border.push(new Vector3(0.48, archFrom - ((t - 0.7) / 0.3) * (archFrom - 0.72), face));
  }
  stone.add(sweep(border, { sides: 8, radius: () => 0.022 }), plain);
  // A sunburst cut into the back, in the throne's own stone: rays from the point where a seated
  // head rests, so the coronation's light seems to come from the stone itself. Carved, not gilt:
  // a gold device there read as a sticker behind the crown.
  const burst = new Vector3(0, 1.95, face + 0.008);
  for (let k = 0; k < 15; k++) {
    const a = Math.PI * (0.06 + (k / 14) * 0.88);
    const long = k % 2 === 0;
    const from = burst.clone().add(new Vector3(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0));
    const to = burst
      .clone()
      .add(new Vector3(Math.cos(a) * (long ? 0.36 : 0.25), Math.sin(a) * (long ? 0.36 : 0.25), 0));
    stone.add(
      sweep(line(from, to, 4), {
        sides: 6,
        radius: (t) => (long ? 0.016 : 0.011) * (1 - t * 0.7),
        capEnd: true,
      }),
      plain,
    );
  }
  // Carved leaves along the inside of the arch.
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.1 + (k / 8) * 0.8);
    const at = new Vector3(Math.cos(a) * 0.36, archFrom + Math.sin(a) * 0.3, face + 0.01);
    stone.add(
      blob(at, new Vector3(0.035, 0.06, 0.018), [8, 6], (d, out) => {
        const turn = a - Math.PI / 2;
        const x = out.x * Math.cos(turn) - out.y * Math.sin(turn);
        const y = out.x * Math.sin(turn) + out.y * Math.cos(turn);
        out.x = x;
        out.y = y;
      }),
      plain,
    );
  }
  // Orbs on short necks where the arch springs, and one at its crown.
  for (const [x, y] of [
    [-0.56, archFrom],
    [0.56, archFrom],
    [0, backTop + 0.02],
  ] as const) {
    stone.add(
      sweep(line(new Vector3(x, y - 0.02, -0.36), new Vector3(x, y + 0.08, -0.36), 3), {
        sides: 10,
        radius: (t) => 0.05 - t * 0.02,
      }),
      plain,
    );
    stone.add(
      blob(new Vector3(x, y + 0.15, -0.36), new Vector3(0.09, 0.09, 0.09), [14, 10]),
      plain,
    );
  }
  // Arms: a rounded rail on a carved post, ending in a stone scroll edged with gold.
  for (const side of [1, -1]) {
    stone.add(block(new Vector3(side * 0.66, 0.6, -0.04), 0.06, 0.5, 0.32), plain);
    stone.add(
      sweep(line(new Vector3(side * 0.66, 0.88, -0.32), new Vector3(side * 0.66, 0.88, 0.34), 8), {
        sides: 12,
        radius: (_t, angle) => 0.06 * (Math.cos(angle) > 0 ? 1 : 0.92),
      }),
      plain,
    );
    const scroll = Array.from({ length: 22 }, (_, k) => {
      const a = (k / 21) * Math.PI * 2.4;
      const r = 0.11 * (1 - k / 30);
      return new Vector3(side * 0.66, 0.8 + Math.sin(a) * r, 0.36 + Math.cos(a) * r);
    });
    stone.add(
      sweep(scroll, { sides: 10, radius: (t) => 0.055 * (1 - t * 0.5), capEnd: true }),
      plain,
    );
    gold.add(
      sweep(
        scroll.map((p) => p.clone().add(new Vector3(side * 0.05, 0, 0))),
        { sides: 6, radius: (t) => 0.012 * (1 - t * 0.5) },
      ),
      gilt,
    );
  }
  const pad = new MeshBuilder().add(
    blob(new Vector3(0, 0.67, 0.02), new Vector3(0.52, 0.07, 0.42), [24, 10], (d, out) => {
      const square = 1 / Math.max(Math.abs(d.x), Math.abs(d.z), 0.3);
      out.x *= Math.min(1.25, 0.8 + square * 0.12);
      out.z *= Math.min(1.25, 0.8 + square * 0.12);
    }),
    (info, out) => {
      out.copy(cushion).multiplyScalar(0.8 + Math.max(0, info.normal.y) * 0.25);
      if (Math.abs(info.normal.y) < 0.35) out.copy(goldColour).multiplyScalar(0.75);
    },
  );

  const group = new Group();
  const stoneMesh = new Mesh(stone.build(), new MeshLambertMaterial({ vertexColors: true }));
  const goldMesh = new Mesh(
    gold.build(),
    new MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x8a6a2a }),
  );
  const padMesh = new Mesh(pad.build(), new MeshLambertMaterial({ vertexColors: true }));
  for (const mesh of [stoneMesh, goldMesh, padMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
