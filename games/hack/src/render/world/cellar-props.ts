import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { lathe, sculpt, taperedTube, wobble } from '../creatures/kit';
import { cardboard, mattressTicking, oldWood, rustyIron } from '../textures/surfaces';
import { envSurface, mesh } from './materials';

/**
 * The Old cellar's junk, prop by prop. Every prop is modelled as the object it is (a box has
 * flaps and a sag, a chair has a missing leg, a jar has murky contents), because the owner asked
 * for no lazy shapes standing in for real things. Props are placed with their base on y = 0.
 */

const cardboardMaterial = () => envSurface({ maps: cardboard(), roughness: 0.95 });
const woodMaterial = (tone: 'dark' | 'pale' = 'dark') =>
  envSurface({ maps: oldWood(tone), roughness: 0.85 });
const ironMaterial = (paint = 0x3b4a4a) => envSurface({ maps: rustyIron(paint) });

/** A cardboard box, a little crushed, with its top flaps open or folded. */
export function cardboardBox(
  w: number,
  h: number,
  d: number,
  seed: number,
  open = false,
): THREE.Group {
  const group = new THREE.Group();
  const material = cardboardMaterial();
  const body = mesh(
    sculpt(new RoundedBoxGeometry(w, h, d, 3, 0.012), (p) => {
      // Sagging sides and a crushed corner: old boxes are never square.
      const sag = (1 - Math.abs(p.y / (h / 2))) * 0.012;
      p.x += Math.sign(p.x) * sag * (wobble(seed) - 0.3);
      p.z += Math.sign(p.z) * sag * (wobble(seed + 1) - 0.3);
      if (p.y > 0 && p.x > 0 && p.z > 0) p.y -= 0.03 * wobble(seed + 2);
    }),
    material,
    [0, h / 2, 0],
  );
  group.add(body);
  const flapMaterial = envSurface({ maps: cardboard(), roughness: 0.95, side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    const flap = mesh(new THREE.BoxGeometry(w * 0.98, 0.006, d / 2), flapMaterial, [
      0,
      h,
      side * d * 0.25,
    ]);
    if (open) {
      flap.position.z = side * d * 0.5;
      flap.position.y = h;
      flap.geometry.translate(0, 0, side * d * 0.25);
      flap.rotation.x = side * (0.9 + wobble(seed + side) * 0.6);
    }
    group.add(flap);
  }
  group.rotation.y = (wobble(seed + 5) - 0.5) * 0.4;
  return group;
}

/** A stack of boxes leaning against each other, the classic heap in the corner. */
export function boxHeap(seed: number): THREE.Group {
  const heap = new THREE.Group();
  heap.add(cardboardBox(0.58, 0.42, 0.48, seed));
  const top = cardboardBox(0.46, 0.34, 0.4, seed + 1, true);
  top.position.set(0.04, 0.42, 0.02);
  top.rotation.y += 0.3;
  heap.add(top);
  const side = cardboardBox(0.36, 0.3, 0.34, seed + 2);
  side.position.set(-0.46, 0, 0.18);
  heap.add(side);
  const fallen = cardboardBox(0.3, 0.24, 0.28, seed + 3, true);
  fallen.position.set(0.42, 0.14, 0.32);
  fallen.rotation.set(0, 0.9, Math.PI / 2 - 0.1);
  heap.add(fallen);
  return heap;
}

/** An old mattress leaning against the wall, sagging in the middle. */
export function mattress(): THREE.Group {
  const group = new THREE.Group();
  const geometry = sculpt(new RoundedBoxGeometry(1.3, 0.16, 1.7, 6, 0.07), (p) => {
    // Lumpy and sagging: a sine dip down the length and soft bulges between the tufts.
    p.y +=
      Math.sin((p.z / 1.7 + 0.5) * Math.PI) * -0.05 + Math.sin(p.x * 9) * Math.sin(p.z * 7) * 0.008;
  });
  const material = envSurface({ maps: mattressTicking(), roughness: 0.95 });
  const pad = mesh(geometry, material, [0, 0.85, 0.06], [-1.38, 0, 0]);
  group.add(pad);
  // Piping round the edge.
  const edge = mesh(
    new THREE.TorusGeometry(0.66, 0.018, 6, 48),
    envSurface({ colour: 0x8a8070, roughness: 0.9 }),
    [0, 0.85, 0.06],
    [-1.38 + Math.PI / 2, 0, 0],
  );
  edge.scale.set(1, 1.3, 1);
  group.add(edge);
  return group;
}

/** A kitchen chair with a broken back leg, tipped against the junk. */
export function brokenChair(): THREE.Group {
  const group = new THREE.Group();
  const wood = woodMaterial('pale');
  const seat = mesh(new RoundedBoxGeometry(0.42, 0.04, 0.4, 2, 0.012), wood, [0, 0.44, 0]);
  group.add(seat);
  const leg = (x: number, z: number, length: number) =>
    mesh(new THREE.CylinderGeometry(0.018, 0.014, length, 10), wood, [x, 0.44 - length / 2, z]);
  group.add(
    leg(0.17, 0.16, 0.44),
    leg(-0.17, 0.16, 0.44),
    leg(0.17, -0.16, 0.44),
    leg(-0.17, -0.16, 0.22),
  );
  for (const x of [0.17, -0.17])
    group.add(mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.46, 10), wood, [x, 0.68, -0.17]));
  for (const y of [0.62, 0.76, 0.88])
    group.add(mesh(new RoundedBoxGeometry(0.36, 0.035, 0.02, 2, 0.008), wood, [0, y, -0.17]));
  // The snapped-off leg lies on the floor next to it.
  group.add(
    mesh(
      new THREE.CylinderGeometry(0.018, 0.012, 0.22, 10),
      wood,
      [0.3, 0.018, -0.25],
      [Math.PI / 2, 0.6, Math.PI / 2],
    ),
  );
  // Missing the back-left leg, the chair rests tilted.
  group.rotation.z = 0.12;
  group.rotation.x = -0.08;
  return group;
}

/** Paint tins, one on its side with a dried drip. Plain colours, no labels or brands. */
export function paintTins(): THREE.Group {
  const group = new THREE.Group();
  const tins: { x: number; z: number; r: number; h: number; colour: number; lying?: boolean }[] = [
    { x: 0, z: 0, r: 0.11, h: 0.2, colour: 0x6f7a80 },
    { x: 0.23, z: 0.07, r: 0.09, h: 0.16, colour: 0x8a6a3a },
    { x: 0.05, z: 0.22, r: 0.1, h: 0.18, colour: 0x5a6b5a },
    { x: 0.32, z: -0.18, r: 0.09, h: 0.17, colour: 0x7a7468, lying: true },
  ];
  for (const t of tins) {
    const tin = new THREE.Group();
    const iron = ironMaterial(t.colour);
    tin.add(mesh(new THREE.CylinderGeometry(t.r, t.r, t.h, 24), iron, [0, t.h / 2, 0]));
    tin.add(
      mesh(
        new THREE.TorusGeometry(t.r * 0.97, 0.008, 6, 24),
        iron,
        [0, t.h, 0],
        [Math.PI / 2, 0, 0],
      ),
    );
    tin.add(
      mesh(
        new THREE.TorusGeometry(t.r * 0.97, 0.006, 6, 24),
        iron,
        [0, 0.004, 0],
        [Math.PI / 2, 0, 0],
      ),
    );
    // A drip of the paint inside, dried down the side.
    tin.add(
      mesh(
        taperedTube(
          [
            new THREE.Vector3(t.r, t.h, 0),
            new THREE.Vector3(t.r + 0.004, t.h * 0.7, 0.01),
            new THREE.Vector3(t.r + 0.003, t.h * 0.45, 0.02),
          ],
          (s) => 0.012 * (1 - s) + 0.004,
          8,
          6,
        ),
        envSurface({ colour: t.colour, roughness: 0.4 }),
      ),
    );
    const handle = mesh(
      new THREE.TorusGeometry(t.r * 0.95, 0.003, 4, 20, Math.PI),
      ironMaterial(0x444444),
      [0, t.h, 0],
      [0, 0, 0.3],
    );
    tin.add(handle);
    tin.position.set(t.x, 0, t.z);
    if (t.lying) {
      tin.rotation.set(0, 0.8, Math.PI / 2);
      tin.position.y = t.r;
      group.add(
        mesh(
          new THREE.CircleGeometry(0.16, 24),
          envSurface({ colour: t.colour, roughness: 0.35 }),
          [t.x + 0.2, 0.003, t.z + 0.12],
          [-Math.PI / 2, 0, 0],
          { cast: false },
        ),
      );
    }
    group.add(tin);
  }
  return group;
}

/** Old bottles: green and brown glass, one tipped over. Empty: nothing to drink here. */
export function oldBottles(seed: number): THREE.Group {
  const group = new THREE.Group();
  const shapes = [
    [
      [0.0, 0],
      [0.045, 0.0],
      [0.048, 0.02],
      [0.048, 0.16],
      [0.03, 0.2],
      [0.016, 0.24],
      [0.016, 0.27],
      [0.019, 0.275],
      [0.0, 0.276],
    ],
    [
      [0.0, 0],
      [0.055, 0.0],
      [0.056, 0.12],
      [0.022, 0.16],
      [0.018, 0.2],
      [0.021, 0.205],
      [0.0, 0.206],
    ],
    [
      [0.0, 0],
      [0.038, 0.0],
      [0.04, 0.2],
      [0.035, 0.22],
      [0.014, 0.26],
      [0.014, 0.3],
      [0.0, 0.302],
    ],
  ] as const;
  const colours = [0x2f5a32, 0x5a3a18, 0x3a4a3a, 0x6a4a1a];
  for (let i = 0; i < 5; i += 1) {
    const shape = shapes[i % shapes.length]!;
    const glass = envSurface({
      colour: colours[(i + seed) % colours.length]!,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    const bottle = mesh(
      lathe(
        shape.map(([r, y]) => [r, y] as [number, number]),
        20,
      ),
      glass,
      [i * 0.1 - 0.15 + wobble(seed + i) * 0.04, 0, (i % 2) * 0.09 + wobble(seed + i + 3) * 0.05],
    );
    if (i === 4) {
      bottle.rotation.set(Math.PI / 2, 0, 0.7);
      bottle.position.y = 0.045;
      bottle.position.x += 0.12;
    }
    bottle.castShadow = false;
    group.add(bottle);
  }
  return group;
}

/** A bicycle wheel leaning on the wall: tyre, rim, hub and 24 spokes. */
export function bicycleWheel(): THREE.Group {
  const wheel = new THREE.Group();
  wheel.add(
    mesh(
      new THREE.TorusGeometry(0.34, 0.028, 10, 48),
      envSurface({ colour: 0x1b1a18, roughness: 0.85 }),
    ),
  );
  wheel.add(mesh(new THREE.TorusGeometry(0.31, 0.012, 6, 48), ironMaterial(0x8a8a86)));
  wheel.add(
    mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.07, 14),
      ironMaterial(0x6a6a66),
      [0, 0, 0],
      [Math.PI / 2, 0, 0],
    ),
  );
  const spoke = envSurface({ colour: 0x9a9a96, roughness: 0.35, metalness: 0.9 });
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const side = i % 2 ? 0.025 : -0.025;
    const points = [
      new THREE.Vector3(Math.cos(a + 0.3) * 0.02, Math.sin(a + 0.3) * 0.02, side),
      new THREE.Vector3(Math.cos(a) * 0.305, Math.sin(a) * 0.305, 0),
    ];
    wheel.add(
      mesh(
        taperedTube(points, () => 0.0022, 2, 4),
        spoke,
        [0, 0, 0],
        [0, 0, 0],
        { cast: true, receive: false },
      ),
    );
  }
  const group = new THREE.Group();
  wheel.position.y = 0.37;
  wheel.rotation.set(-0.22, 0.35, 0);
  group.add(wheel);
  return group;
}

/** A wooden shelf unit with jars of something long forgotten. */
export function jarShelf(width: number): THREE.Group {
  const group = new THREE.Group();
  const wood = woodMaterial('dark');
  for (const y of [0.32, 0.78, 1.24, 1.7])
    group.add(mesh(new RoundedBoxGeometry(width, 0.035, 0.34, 2, 0.008), wood, [0, y, 0]));
  for (const x of [-width / 2 + 0.025, width / 2 - 0.025]) {
    group.add(mesh(new RoundedBoxGeometry(0.05, 1.78, 0.34, 2, 0.01), wood, [x, 0.89, 0]));
  }
  const contents = [0x6a5a2a, 0x8a3a2a, 0x4a5a2a, 0xa08a4a, 0x3a2a2a];
  let k = 0;
  for (const y of [0.34, 0.8, 1.26]) {
    for (let x = -width / 2 + 0.14; x < width / 2 - 0.1; x += 0.15 + wobble(k) * 0.05) {
      k += 1;
      if (wobble(k + 40) > 0.82) continue;
      const jar = new THREE.Group();
      const h = 0.14 + wobble(k + 7) * 0.08;
      jar.add(
        mesh(
          new THREE.CylinderGeometry(0.05, 0.05, h * 0.75, 16),
          envSurface({ colour: contents[k % contents.length]!, roughness: 0.7 }),
          [0, h * 0.375, 0],
          [0, 0, 0],
          { cast: false },
        ),
      );
      jar.add(
        mesh(
          lathe(
            [
              [0.0, 0],
              [0.058, 0],
              [0.06, 0.02],
              [0.06, h],
              [0.045, h + 0.02],
              [0.045, h + 0.035],
              [0.0, h + 0.036],
            ],
            18,
          ),
          envSurface({ colour: 0xd8e4d8, roughness: 0.06, transparent: true, opacity: 0.3 }),
          [0, 0, 0],
          [0, 0, 0],
          { cast: false },
        ),
      );
      jar.add(
        mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16), ironMaterial(0x6a5a3a), [
          0,
          h + 0.04,
          0,
        ]),
      );
      jar.position.set(x, y + 0.018, (wobble(k + 2) - 0.5) * 0.12);
      group.add(jar);
    }
  }
  // Dust sheets of cobweb between the uprights and the top shelf.
  return group;
}

/** A run of rusty pipe along a wall with brackets, a flange joint and a valve wheel. */
export function pipeRun(length: number, radius: number, valve: boolean): THREE.Group {
  const group = new THREE.Group();
  const iron = ironMaterial(0x4a3a30);
  group.add(
    mesh(
      new THREE.CylinderGeometry(radius, radius, length, 18),
      iron,
      [0, 0, 0],
      [0, 0, Math.PI / 2],
    ),
  );
  for (let x = -length / 2 + 0.4; x < length / 2; x += 1.1) {
    group.add(
      mesh(
        new THREE.TorusGeometry(radius + 0.01, 0.012, 6, 18),
        ironMaterial(0x2a2a28),
        [x, 0, 0],
        [0, Math.PI / 2, 0],
      ),
    );
    group.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.12), ironMaterial(0x2a2a28), [x, 0, -0.07]));
  }
  group.add(
    mesh(
      new THREE.CylinderGeometry(radius * 1.7, radius * 1.7, 0.04, 18),
      iron,
      [length * 0.18, 0, 0],
      [0, 0, Math.PI / 2],
    ),
  );
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    group.add(
      mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6),
        ironMaterial(0x2a2a28),
        [length * 0.18, Math.cos(a) * radius * 1.4, Math.sin(a) * radius * 1.4],
        [0, 0, Math.PI / 2],
      ),
    );
  }
  if (valve) {
    const stem = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), iron, [
      -length * 0.22,
      radius + 0.06,
      0,
    ]);
    group.add(stem);
    const wheel = new THREE.Group();
    wheel.position.set(-length * 0.22, radius + 0.12, 0);
    wheel.add(
      mesh(
        new THREE.TorusGeometry(0.07, 0.01, 6, 24),
        envSurface({ colour: 0x7a2a1e, roughness: 0.6 }),
        [0, 0, 0],
        [Math.PI / 2, 0, 0],
      ),
    );
    for (let i = 0; i < 3; i += 1)
      wheel.add(
        mesh(
          new THREE.BoxGeometry(0.14, 0.01, 0.012),
          envSurface({ colour: 0x7a2a1e, roughness: 0.6 }),
          [0, 0, 0],
          [0, (i * Math.PI) / 3, 0],
        ),
      );
    group.add(wheel);
  }
  // A slow drip hangs under the flange: a bead of water that the scene animates.
  const drip = mesh(
    new THREE.SphereGeometry(0.012, 10, 8),
    envSurface({ colour: 0x9ab0b8, roughness: 0.05, metalness: 0.2 }),
    [length * 0.18, -radius * 1.7 - 0.01, 0],
    [0, 0, 0],
    { cast: false },
  );
  drip.name = 'drip';
  drip.userData.dynamic = true;
  group.add(drip);
  return group;
}

/** A bare bulb on a cord. `broken` leaves a jagged stump of glass around the filament. */
export function hangingBulb(
  drop: number,
  broken: boolean,
): { group: THREE.Group; glass: THREE.MeshStandardMaterial; filament: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  group.add(
    mesh(
      new THREE.CylinderGeometry(0.006, 0.006, drop, 6),
      envSurface({ colour: 0x1a1a18, roughness: 0.6 }),
      [0, -drop / 2, 0],
    ),
  );
  group.add(
    mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.06, 14), ironMaterial(0x5a4a3a), [
      0,
      -drop - 0.03,
      0,
    ]),
  );
  const glass = new THREE.MeshStandardMaterial({
    color: 0xfff6e0,
    roughness: 0.1,
    transparent: true,
    opacity: 0.45,
    emissive: 0xffd890,
    emissiveIntensity: 0,
  });
  const bulbShape = broken
    ? sculpt(
        lathe(
          [
            [0.02, 0],
            [0.04, -0.02],
            [0.05, -0.05],
            [0.045, -0.075],
          ],
          16,
        ),
        (p) => {
          p.y -= Math.max(0, Math.sin(Math.atan2(p.z, p.x) * 5)) * 0.02 * (p.y < -0.06 ? 1 : 0);
        },
      )
    : lathe(
        [
          [0.02, 0],
          [0.04, -0.02],
          [0.05, -0.06],
          [0.04, -0.095],
          [0.0, -0.105],
        ],
        18,
      );
  const bulb = new THREE.Mesh(bulbShape, glass);
  bulb.position.y = -drop - 0.06;
  bulb.material.side = THREE.DoubleSide;
  group.add(bulb);
  const filament = new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false });
  group.add(
    mesh(
      new THREE.TorusGeometry(0.012, 0.0025, 4, 12, Math.PI),
      filament,
      [0, -drop - 0.1, 0],
      [0, 0, Math.PI],
      { cast: false },
    ),
  );
  return { group, glass, filament };
}

let webTexture: THREE.CanvasTexture | null = null;

/** The web drawn once: radial threads from one corner, sagging spiral rings, a few broken. */
function webPattern(): THREE.CanvasTexture {
  if (webTexture) return webTexture;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  // An alpha map is read from its colour, not its alpha: paint grey levels on black.
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = '#f2f2f2';
  g.lineCap = 'round';
  // u runs across the fan (0 to 1), v runs out from the corner (0 at the corner).
  // Threads are drawn thick: at gameplay distance a whole web is a few dozen pixels, and thin
  // lines would average away to nothing in the texture's smaller mip levels.
  g.fillStyle = '#141414';
  g.fillRect(0, 0, size, size);
  const spokes = 9;
  g.lineWidth = 7;
  for (let i = 0; i <= spokes; i += 1) {
    const x = (i / spokes) * size;
    g.beginPath();
    g.moveTo(size / 2 + (x - size / 2) * 0.02, 0);
    g.lineTo(x, size);
    g.stroke();
  }
  g.lineWidth = 5;
  for (let ring = 1; ring <= 9; ring += 1) {
    const v = (ring / 9.6) * size;
    g.beginPath();
    for (let i = 0; i <= spokes; i += 1) {
      const t = i / spokes;
      // Skip a few spans: an old web has holes in it.
      if (wobble(ring * 13 + i) > 0.86) {
        g.moveTo(t * size, v);
        continue;
      }
      const sag = Math.sin(t * Math.PI * spokes) * 6;
      if (i === 0) g.moveTo(t * size, v);
      else g.quadraticCurveTo((t - 0.5 / spokes) * size, v + Math.abs(sag), t * size, v);
    }
    g.stroke();
  }
  // Dust caught in the threads near the corner.
  const dust = g.createLinearGradient(0, 0, 0, size);
  dust.addColorStop(0, 'rgba(255,255,255,0.35)');
  dust.addColorStop(0.45, 'rgba(255,255,255,0.08)');
  dust.addColorStop(1, 'rgba(255,255,255,0)');
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = dust;
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'source-over';
  webTexture = new THREE.CanvasTexture(canvas);
  return webTexture;
}

/**
 * A cobweb as a real sheet in the room: a fan of silk slung from a corner (or from any anchor)
 * between two directions, sagging in the middle under its own dust, with loose strands hanging
 * from it. It catches the lantern like the real thing; it is never a flat overlay.
 */
export function cobweb(size: number, dirX: number, dirZ: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cobweb';
  group.userData.dynamic = true;
  const from = new THREE.Vector3(dirX, -0.25, 0).normalize();
  const to = new THREE.Vector3(0, -0.25, dirZ).normalize();
  const down = new THREE.Vector3(dirX * 0.45, -1, dirZ * 0.45).normalize();
  const columns = 12;
  const rows = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const direction = new THREE.Vector3();
  for (let j = 0; j <= rows; j += 1) {
    const v = j / rows;
    for (let i = 0; i <= columns; i += 1) {
      const u = i / columns;
      // Sweep from one wall to the other, dipping towards the corner's downward line midway.
      direction
        .copy(from)
        .lerp(to, u)
        .lerp(down, Math.sin(u * Math.PI) * 0.45)
        .normalize();
      const reach = size * v * (0.85 + wobble(seed + i) * 0.25);
      const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * size * 0.12;
      positions.push(direction.x * reach, direction.y * reach - sag, direction.z * reach);
      uvs.push(u, 1 - v);
    }
  }
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      const a = j * (columns + 1) + i;
      indices.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const silk = envSurface({
    colour: 0xc8c2b4,
    roughness: 0.5,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  // The clone leaves the memory layer's shader patch behind on purpose: remembered silk would
  // glow like a lit sheet. Webs are shown or hidden by the floor view instead.
  const material = silk.clone();
  material.alphaMap = webPattern();
  material.depthWrite = false;
  // Silk catches the faintest light: a slight sheen of its own keeps webs readable in the dark.
  material.emissive.setHex(0x4a4842);
  material.emissiveIntensity = 0.55;
  material.opacity = 1;
  const sheet = new THREE.Mesh(geometry, material);
  sheet.castShadow = false;
  sheet.renderOrder = 3;
  group.add(sheet);
  // Loose strands hanging from the lower edge, swaying in the draught.
  const strandMaterial = new THREE.LineBasicMaterial({
    color: 0xb8b4a8,
    transparent: true,
    opacity: 0.18,
  });
  const strands: THREE.Vector3[] = [];
  for (let k = 0; k < 4; k += 1) {
    const u = 0.15 + k * 0.23;
    direction
      .copy(from)
      .lerp(to, u)
      .lerp(down, Math.sin(u * Math.PI) * 0.45)
      .normalize();
    const start = direction.clone().multiplyScalar(size * 0.92);
    strands.push(
      start,
      start.clone().add(new THREE.Vector3(0, -size * (0.1 + wobble(seed + k * 7) * 0.15), 0)),
    );
  }
  group.add(
    new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(strands), strandMaterial),
  );
  return group;
}

/** An old travelling trunk with iron bands, its lid shut. */
export function trunk(): THREE.Group {
  const group = new THREE.Group();
  const wood = woodMaterial('dark');
  const iron = ironMaterial(0x2a2a28);
  group.add(mesh(new RoundedBoxGeometry(0.7, 0.36, 0.42, 3, 0.02), wood, [0, 0.18, 0]));
  const lid = mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.7, 20, 1, false, 0, Math.PI),
    wood,
    [0, 0.36, 0],
    [0, 0, Math.PI / 2],
  );
  lid.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  lid.scale.set(1, 1, 0.45);
  group.add(lid);
  for (const x of [-0.25, 0.25]) {
    group.add(mesh(new RoundedBoxGeometry(0.05, 0.37, 0.43, 2, 0.008), iron, [x, 0.185, 0]));
  }
  group.add(
    mesh(
      new RoundedBoxGeometry(0.08, 0.07, 0.02, 2, 0.006),
      ironMaterial(0x8a6a2a),
      [0, 0.32, 0.215],
    ),
  );
  return group;
}

/** A slumped sack of something long forgotten, tied at the neck. */
export function sack(seed: number): THREE.Group {
  const group = new THREE.Group();
  const cloth = envSurface({ colour: 0x9a8462, roughness: 0.95 });
  const body = mesh(
    sculpt(new THREE.SphereGeometry(0.2, 24, 18), (p) => {
      p.y *= 1.1;
      if (p.y < 0) p.y *= 0.55;
      p.x += Math.sin(p.y * 12 + seed) * 0.012;
    }),
    cloth,
    [0, 0.13, 0],
  );
  group.add(body);
  group.add(mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 14), cloth, [0.01, 0.36, 0]));
  group.add(
    mesh(
      new THREE.TorusGeometry(0.052, 0.01, 6, 16),
      envSurface({ colour: 0x4a3a22, roughness: 0.9 }),
      [0.01, 0.33, 0],
      [Math.PI / 2, 0, 0],
    ),
  );
  group.rotation.z = (wobble(seed) - 0.5) * 0.25;
  return group;
}

/** Planks leaning against a wall, one slipped sideways. */
export function leaningPlanks(): THREE.Group {
  const group = new THREE.Group();
  const wood = woodMaterial('pale');
  for (let i = 0; i < 4; i += 1) {
    const length = 1.4 + wobble(i + 30) * 0.5;
    const plank = mesh(new RoundedBoxGeometry(0.16, length, 0.035, 2, 0.008), wood, [
      i * 0.17 - 0.25,
      length / 2 - 0.05,
      0.12 + i * 0.015,
    ]);
    plank.rotation.x = -0.18;
    plank.rotation.z = (wobble(i + 3) - 0.5) * 0.12 + (i === 3 ? 0.35 : 0);
    group.add(plank);
  }
  return group;
}

/** A dented tin bucket. */
export function bucket(): THREE.Group {
  const group = new THREE.Group();
  const tin = ironMaterial(0x7a7a72);
  group.add(
    mesh(
      lathe(
        [
          [0, 0],
          [0.12, 0],
          [0.15, 0.26],
          [0.152, 0.27],
          [0.14, 0.27],
          [0.11, 0.02],
          [0, 0.02],
        ],
        24,
      ),
      tin,
    ),
  );
  group.add(
    mesh(
      new THREE.TorusGeometry(0.15, 0.006, 4, 24, Math.PI),
      ironMaterial(0x4a4a46),
      [0, 0.27, 0],
      [0, 0, 0.4],
    ),
  );
  return group;
}

/** A broom with half its bristles gone, leaning on the wall. */
export function broom(): THREE.Group {
  const group = new THREE.Group();
  group.add(
    mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.3, 8), woodMaterial('pale'), [0, 0.7, 0]),
  );
  group.add(
    mesh(
      new THREE.CylinderGeometry(0.06, 0.1, 0.2, 14),
      envSurface({ colour: 0x8a7440, roughness: 1 }),
      [0, 0.06, 0],
    ),
  );
  group.rotation.set(-0.25, 0, 0.12);
  return group;
}

/** A coil of old rope on the floor. */
export function ropeCoil(): THREE.Group {
  const group = new THREE.Group();
  const rope = envSurface({ colour: 0x8a7a5a, roughness: 1 });
  for (let i = 0; i < 4; i += 1) {
    group.add(
      mesh(
        new THREE.TorusGeometry(0.16 - i * 0.015, 0.02, 8, 28),
        rope,
        [0, 0.02 + i * 0.03, 0],
        [Math.PI / 2, 0, i * 0.3],
      ),
    );
  }
  return group;
}

/** A loose pile of old bricks. */
export function brickPile(seed: number): THREE.Group {
  const group = new THREE.Group();
  const brick = envSurface({ colour: 0x7a3e2c, roughness: 0.95 });
  for (let i = 0; i < 9; i += 1) {
    const layer = i < 5 ? 0 : i < 8 ? 1 : 2;
    const b = mesh(
      new RoundedBoxGeometry(0.2, 0.06, 0.1, 2, 0.01),
      brick,
      [(wobble(seed + i) - 0.5) * 0.35, 0.03 + layer * 0.06, (wobble(seed + i * 3) - 0.5) * 0.25],
      [0, wobble(seed + i * 5) * 3, layer > 1 ? 0.3 : 0],
    );
    group.add(b);
  }
  return group;
}

/**
 * The ceiling we never draw still has its joists and a pipe run: beams at the very top of the
 * frame give the room a lid and the light something to catch on.
 */
export function joist(length: number): THREE.Group {
  const group = new THREE.Group();
  group.add(
    mesh(new RoundedBoxGeometry(length, 0.16, 0.12, 2, 0.01), woodMaterial('dark'), [0, 0, 0]),
  );
  for (let x = -length / 2 + 0.6; x < length / 2; x += 1.4) {
    group.add(
      mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), ironMaterial(0x2a2a28), [
        x,
        -0.09,
        0.03,
      ]),
    );
  }
  return group;
}

/**
 * Where the lantern and the eye are, for the water's glint. One shared set: there is one lantern
 * and one camera; the scene updates them every frame (`updatePuddles`).
 */
const puddleLight = {
  uLight: { value: new THREE.Vector3(0, 1, 0) },
  uLightColour: { value: new THREE.Color(0xffb060) },
  uEye: { value: new THREE.Vector3(0, 5, 5) },
  uTime: { value: 0 },
};

/** Objects the puddle mirrors leave out of their reflection. */
export const notInMirrors = new Set<THREE.Object3D>();

export function updatePuddles(
  light: THREE.Vector3,
  colour: THREE.Color,
  eye: THREE.Vector3,
  time: number,
): void {
  puddleLight.uLight.value.copy(light);
  puddleLight.uLightColour.value.copy(colour);
  puddleLight.uEye.value.copy(eye);
  puddleLight.uTime.value = time;
}

const puddleVertex = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vReflect; varying vec2 vLocal; varying vec3 vWorld;
  void main() {
    vReflect = textureMatrix * vec4(position, 1.0);
    vLocal = uv * 2.0 - 1.0;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const puddleFragment = /* glsl */ `
  uniform vec3 color; uniform sampler2D tDiffuse; uniform float uMirror; uniform float uSeed;
  uniform vec3 uLight; uniform vec3 uLightColour; uniform vec3 uEye; uniform float uTime;
  varying vec4 vReflect; varying vec2 vLocal; varying vec3 vWorld;
  void main() {
    // A ragged shoreline, but a clean one: the edge itself is crisp.
    float angle = atan(vLocal.y, vLocal.x);
    float shore = 1.0 + 0.09 * sin(angle * 3.0 + uSeed) + 0.05 * sin(angle * 7.0 + uSeed * 2.0);
    float r = length(vLocal) / shore;
    if (r > 1.0) discard;
    float edge = 1.0 - smoothstep(0.955, 1.0, r);
    // Almost still water: a very slow, very small swell.
    vec3 normal = normalize(vec3(sin(vWorld.x * 7.0 + uTime * 0.6) * 0.012, 1.0, sin(vWorld.z * 8.0 - uTime * 0.5) * 0.012));
    vec3 toEye = normalize(uEye - vWorld);
    vec3 toLight = normalize(uLight - vWorld);
    vec3 water = vec3(0.012, 0.016, 0.017);
    if (uMirror > 0.5) {
      // Four taps soften the low-resolution reflection, so it reads as water, not noise.
      vec4 c = vReflect;
      c.xy += normal.xz * 0.5 * c.w;
      float spread = 0.004 * c.w;
      vec3 reflected = (texture2DProj(tDiffuse, c + vec4(spread, 0.0, 0.0, 0.0)).rgb
        + texture2DProj(tDiffuse, c - vec4(spread, 0.0, 0.0, 0.0)).rgb
        + texture2DProj(tDiffuse, c + vec4(0.0, spread, 0.0, 0.0)).rgb
        + texture2DProj(tDiffuse, c - vec4(0.0, spread, 0.0, 0.0)).rgb) * 0.25;
      water += reflected * color * 0.55;
    }
    // The lantern's glint: a sharp highlight where the light would bounce into the eye.
    float glint = pow(max(dot(reflect(-toLight, normal), toEye), 0.0), 260.0);
    float sheen = pow(max(dot(reflect(-toLight, normal), toEye), 0.0), 18.0) * 0.08;
    float falloff = 1.0 / (1.0 + dot(uLight - vWorld, uLight - vWorld) * 0.6);
    water += uLightColour * (glint * 6.0 + sheen) * falloff;
    // A thin bright lip where the water meets the floor.
    float lip = smoothstep(0.86, 0.97, r) * (1.0 - smoothstep(0.97, 1.0, r));
    water += uLightColour * lip * 0.05 * falloff;
    gl_FragColor = vec4(water, edge * 0.97);
  }
`;

const puddleShader = {
  name: 'DeepwickPuddle',
  uniforms: {
    color: { value: null as THREE.Color | null },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: null as THREE.Matrix4 | null },
    uMirror: { value: 1 },
    uSeed: { value: 0 },
  },
  vertexShader: puddleVertex,
  fragmentShader: puddleFragment,
};

/** The darker, wetter ring of concrete round a pool. */
function wetHalo(seed: number): THREE.Mesh {
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(1.28, 48),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      alphaMap: haloMask(),
    }),
  );
  halo.rotation.z = seed;
  halo.position.z = -0.001;
  return halo;
}

let haloTexture: THREE.CanvasTexture | null = null;
function haloMask(): THREE.CanvasTexture {
  if (haloTexture) return haloTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  const gradient = g.createRadialGradient(64, 64, 30, 64, 64, 64);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(0.6, '#aaa');
  gradient.addColorStop(1, '#000');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  haloTexture = new THREE.CanvasTexture(canvas);
  return haloTexture;
}

/**
 * A puddle: still, dark water with a clean ragged edge and a wet halo, that glints with the
 * lantern. `mirror` (High only, one per room) adds a real reflection of the room.
 */
export function puddle(rx: number, rz: number, seed: number, mirror = true): THREE.Object3D {
  const geometry = new THREE.CircleGeometry(1, 64);
  let pool: THREE.Mesh;
  if (mirror) {
    pool = new Reflector(geometry, {
      textureWidth: 384,
      textureHeight: 384,
      color: 0xb8c4bc,
      shader: puddleShader,
      clipBias: 0.003,
    });
    // Still water and a slow camera: refreshing the mirror every other frame cannot be seen,
    // and halves the cost of rendering the room twice.
    const refresh = pool.onBeforeRender.bind(pool);
    let frame = 0;
    pool.onBeforeRender = (...args) => {
      frame += 1;
      if (frame % 2 === 0) return;
      // Things that only make sense seen directly (dust motes) stay out of the reflection.
      for (const hidden of notInMirrors) hidden.visible = false;
      refresh(...args);
      for (const hidden of notInMirrors) hidden.visible = true;
    };
  } else {
    pool = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: {
          ...puddleShader.uniforms,
          color: { value: new THREE.Color(0xb8c4bc) },
          tDiffuse: { value: null },
          textureMatrix: { value: new THREE.Matrix4() },
          uMirror: { value: 0 },
          uSeed: { value: 0 },
        },
        vertexShader: puddleVertex,
        fragmentShader: puddleFragment,
      }),
    );
  }
  const material = pool.material as THREE.ShaderMaterial;
  Object.assign(material.uniforms, puddleLight);
  material.uniforms.uSeed!.value = seed;
  material.transparent = true;
  material.depthWrite = false;
  pool.renderOrder = 1;
  const group = new THREE.Group();
  const flat = new THREE.Group();
  flat.rotation.x = -Math.PI / 2;
  flat.scale.set(rx, rz, 1);
  flat.add(pool, wetHalo(seed));
  pool.position.z = 0.004;
  group.add(flat);
  group.position.y = 0.002;
  return group;
}

/** A heavy timber door frame with the door hanging open on one hinge. */
export function doorway(alongX: boolean, cutHeight?: number, closed = false): THREE.Group {
  const group = new THREE.Group();
  const wood = woodMaterial('dark');
  if (cutHeight !== undefined) {
    // Only the stumps of the posts show where the wall is cut away for the camera.
    for (const side of [-1, 1])
      group.add(
        mesh(new RoundedBoxGeometry(0.12, cutHeight, 0.26, 2, 0.02), wood, [
          side * 0.44,
          cutHeight / 2,
          0,
        ]),
      );
    if (!alongX) group.rotation.y = Math.PI / 2;
    return group;
  }
  for (const side of [-1, 1])
    group.add(mesh(new RoundedBoxGeometry(0.12, 1.9, 0.26, 2, 0.02), wood, [side * 0.44, 0.95, 0]));
  group.add(mesh(new RoundedBoxGeometry(1.0, 0.14, 0.28, 2, 0.02), wood, [0, 1.92, 0]));
  const leaf = new THREE.Group();
  leaf.position.set(-0.38, 0, 0.1);
  const planks = mesh(
    new RoundedBoxGeometry(0.76, 1.78, 0.05, 2, 0.01),
    woodMaterial('pale'),
    [0.38, 0.9, 0],
  );
  leaf.add(planks);
  for (const y of [0.35, 1.45])
    leaf.add(mesh(new THREE.BoxGeometry(0.7, 0.07, 0.03), ironMaterial(0x2a2a28), [0.38, y, 0.04]));
  leaf.add(
    mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 16), ironMaterial(0x2a2a28), [0.68, 0.95, 0.06]),
  );
  // A closed door stands shut in its frame; the floor view swings it open when it is walked into.
  leaf.rotation.y = closed ? 0 : -1.25;
  leaf.name = 'door-leaf';
  leaf.userData.dynamic = true;
  group.add(leaf);
  if (!alongX) group.rotation.y = Math.PI / 2;
  return group;
}

/** Scattered rubble and grit, so floors never look freshly swept. */
export function rubble(count: number, spread: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const material = envSurface({ colour: 0x6a645a, roughness: 0.95 });
  for (let i = 0; i < count; i += 1) {
    const size = 0.015 + wobble(seed + i) * 0.035;
    const stone = mesh(
      new THREE.DodecahedronGeometry(size, 0),
      material,
      [(wobble(seed + i * 3) - 0.5) * spread, size * 0.5, (wobble(seed + i * 5) - 0.5) * spread],
      [wobble(i) * 3, wobble(i + 1) * 3, 0],
    );
    stone.castShadow = size > 0.03;
    group.add(stone);
  }
  return group;
}

/** A wooden crate with slats and corner irons. */
export function crate(size: number): THREE.Group {
  const group = new THREE.Group();
  const wood = woodMaterial('pale');
  group.add(
    mesh(
      new RoundedBoxGeometry(size, size, size, 2, 0.015),
      envSurface({ colour: 0x2a1e14, roughness: 1 }),
      [0, size / 2, 0],
    ),
  );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      const y = 0.06 + (i * (size - 0.12)) / 3;
      group.add(
        mesh(new RoundedBoxGeometry(size + 0.01, size / 5, 0.025, 2, 0.006), wood, [
          0,
          y + size * 0.02,
          (side * size) / 2,
        ]),
      );
      group.add(
        mesh(new RoundedBoxGeometry(0.025, size / 5, size + 0.01, 2, 0.006), wood, [
          (side * size) / 2,
          y + size * 0.02,
          0,
        ]),
      );
    }
  }
  group.add(
    mesh(new RoundedBoxGeometry(size + 0.02, 0.025, size + 0.02, 2, 0.006), wood, [0, size, 0]),
  );
  return group;
}
