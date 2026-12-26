import * as THREE from 'three';
import { lathe } from '../creatures/kit';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Dice } from '../../engine/dice';
import type { ShopKind, TrapKind } from '../../engine/types';
import { oldWood } from '../textures/surfaces';
import { potionBottle } from '../props/items';
import { envSurface, mesh } from './materials';

/**
 * The special places a floor can hold: shops with shelves and a counter, the vault, a beehive,
 * a morgue, a swamp, a zoo; and the traps the hero has found. Props face +z from a north wall.
 */
const wood = (tone: 'dark' | 'pale' = 'dark') =>
  envSurface({ maps: oldWood(tone), roughness: 0.8 });
const iron = () => envSurface({ colour: 0x3a3634, roughness: 0.45, metalness: 0.75 });
const brass = () => envSurface({ colour: 0xb08a3e, roughness: 0.3, metalness: 0.9 });
const coin = () => envSurface({ colour: 0xe0ac38, roughness: 0.3, metalness: 0.9 });

/** Goods on a shelf, by what the shop sells: bottles, books, blades, bread, rings in trays. */
function goods(kind: ShopKind, dice: Dice, width: number): THREE.Group {
  const g = new THREE.Group();
  const count = Math.floor(width / 0.12);
  for (let i = 0; i < count; i += 1) {
    const x = -width / 2 + 0.06 + i * 0.12;
    const pick =
      kind === 'general' ? (['potions', 'books', 'food', 'weapons'] as const)[dice.rn2(4)]! : kind;
    if (pick === 'potions') {
      const p = potionBottle(
        (['round', 'tall', 'flask'] as const)[dice.rn2(3)]!,
        [0x3aa0c8, 0xc83a5a, 0x8ac83a, 0xc8a03a, 0x8a5ac8][dice.rn2(5)]!,
        0.3,
      );
      p.root.scale.setScalar(0.65);
      p.root.position.set(x, 0, 0);
      g.add(p.root);
    } else if (pick === 'books' || pick === 'armour') {
      const book = mesh(
        new RoundedBoxGeometry(0.04, 0.14 + dice.rn2(4) * 0.015, 0.11, 1, 0.005),
        envSurface({
          colour: [0x6a2a24, 0x2a4a6a, 0x3a5a2a, 0x6a5a2a][dice.rn2(4)]!,
          roughness: 0.7,
        }),
        [x, 0.075, 0],
      );
      book.rotation.z = (dice.rn2(5) - 2) * 0.05;
      g.add(book);
    } else if (pick === 'food') {
      g.add(
        mesh(
          new THREE.SphereGeometry(0.045, 12, 8),
          envSurface({ colour: [0xa8323a, 0xe08a2a, 0xb88a52][dice.rn2(3)]!, roughness: 0.6 }),
          [x, 0.045, 0],
        ),
      );
    } else if (pick === 'weapons') {
      const blade = mesh(
        new RoundedBoxGeometry(0.02, 0.3, 0.05, 1, 0.004),
        envSurface({ colour: 0xb8bcc2, roughness: 0.3, metalness: 0.9 }),
        [x, 0.15, 0],
      );
      blade.rotation.z = 0.15;
      g.add(blade);
    } else {
      // Rings and wands sit in small velvet trays.
      g.add(
        mesh(
          new RoundedBoxGeometry(0.1, 0.02, 0.08, 1, 0.005),
          envSurface({ colour: 0x3a1a2a, roughness: 0.9 }),
          [x, 0.01, 0],
        ),
      );
      if (pick === 'rings')
        g.add(
          mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12), brass(), [x, 0.025, 0]).rotateX(
            Math.PI / 2,
          ),
        );
      else
        g.add(
          mesh(
            new THREE.CylinderGeometry(0.006, 0.006, 0.09, 6),
            envSurface({ colour: 0xd8d0b8, roughness: 0.4 }),
            [x, 0.025, 0],
          ).rotateZ(Math.PI / 2),
        );
    }
  }
  return g;
}

/** A tall shelf of goods against a wall. */
export function shopShelf(kind: ShopKind, dice: Dice, width = 0.9): THREE.Group {
  const g = new THREE.Group();
  const board = wood('pale');
  for (const x of [-width / 2, width / 2])
    g.add(mesh(new THREE.BoxGeometry(0.04, 1.6, 0.3), board, [x, 0.8, 0]));
  for (let i = 0; i < 4; i += 1) {
    const y = 0.15 + i * 0.45;
    g.add(mesh(new THREE.BoxGeometry(width, 0.03, 0.3), board, [0, y, 0]));
    if (i < 3)
      g.add(
        goods(kind, dice, width - 0.08)
          .translateY(y + 0.015)
          .translateZ(0.02),
      );
  }
  return g;
}

/** The counter by the door, with the brass bell and a ledger. */
export function shopCounter(): THREE.Group {
  // A low counter (the keeper stands behind it and must be seen over it): panelled front, a pale
  // top, and the keeper's things on it: ledger and quill, a dish of coins, a brass balance, the bell.
  // The lamp stands at the +x end (see `counterLamp`).
  const g = new THREE.Group();
  const length = 0.86;
  g.add(mesh(new RoundedBoxGeometry(length, 0.5, 0.3, 2, 0.02), wood('dark'), [0, 0.25, 0]));
  for (const x of [-0.27, 0, 0.27])
    g.add(mesh(new RoundedBoxGeometry(0.22, 0.32, 0.02, 1, 0.006), wood('pale'), [x, 0.26, 0.152]));
  g.add(
    mesh(new RoundedBoxGeometry(length + 0.06, 0.04, 0.36, 2, 0.01), wood('pale'), [0, 0.52, 0]),
  );
  const ledger = new THREE.Group();
  ledger.add(
    mesh(
      new RoundedBoxGeometry(0.2, 0.025, 0.14, 1, 0.004),
      envSurface({ colour: 0x5a2a1a, roughness: 0.8 }),
      [0, 0.0125, 0],
    ),
  );
  ledger.add(
    mesh(
      new THREE.BoxGeometry(0.18, 0.012, 0.12),
      envSurface({ colour: 0xe8dcc0, roughness: 0.9 }),
      [0.004, 0.026, 0],
    ),
  );
  const quill = mesh(
    new THREE.CylinderGeometry(0.003, 0.012, 0.16, 5),
    envSurface({ colour: 0xf0ece0, roughness: 0.7 }),
    [0.06, 0.05, 0.01],
  );
  quill.rotation.set(0.2, 0, -1.2);
  ledger.add(quill);
  ledger.position.set(-0.22, 0.54, 0.02);
  ledger.rotation.y = 0.15;
  g.add(ledger);
  const scale = new THREE.Group();
  scale.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.02, 12), brass(), [0, 0.01, 0]));
  scale.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), brass(), [0, 0.09, 0]));
  scale.add(mesh(new THREE.BoxGeometry(0.2, 0.008, 0.01), brass(), [0, 0.17, 0]));
  for (const side of [-1, 1]) {
    scale.add(
      mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.07, 4), brass(), [side * 0.095, 0.135, 0]),
    );
    scale.add(
      mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.012, 12), brass(), [side * 0.095, 0.1, 0]),
    );
  }
  scale.position.set(0.12, 0.54, -0.03);
  g.add(scale);
  const dish = new THREE.Group();
  dish.add(
    mesh(
      new THREE.CylinderGeometry(0.05, 0.035, 0.015, 14),
      envSurface({ colour: 0x6a5a4a, roughness: 0.6 }),
      [0, 0.008, 0],
    ),
  );
  for (let i = 0; i < 5; i += 1)
    dish.add(
      mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 10), coin(), [
        Math.sin(i * 2.4) * 0.02,
        0.018 + i * 0.003,
        Math.cos(i * 2.4) * 0.02,
      ]),
    );
  dish.position.set(-0.04, 0.54, 0.07);
  g.add(dish);
  const bell = new THREE.Group();
  bell.add(
    mesh(new THREE.SphereGeometry(0.04, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), brass(), [0, 0, 0]),
  );
  bell.add(mesh(new THREE.SphereGeometry(0.008, 8, 6), brass(), [0, 0.042, 0]));
  bell.position.set(-0.36, 0.545, 0.08);
  g.add(bell);
  return g;
}

/**
 * The keeper's oil lamp, standing on the counter: a brass font, a glass chimney and a steady
 * flame. Its light is the shop's, and it is in front of the keeper, so their face is lit.
 */
export function counterLamp(): { group: THREE.Group; glass: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffe0b0,
    emissive: 0xffb050,
    emissiveIntensity: 1.4,
    roughness: 0.1,
    transparent: true,
    opacity: 0.75,
  });
  g.add(
    mesh(
      lathe([
        [0.045, 0],
        [0.05, 0.01],
        [0.03, 0.025],
        [0.012, 0.04],
        [0.05, 0.07],
        [0.05, 0.085],
        [0.022, 0.1],
      ]),
      brass(),
    ),
  );
  const chimney = mesh(
    lathe([
      [0.022, 0.1],
      [0.034, 0.13],
      [0.034, 0.16],
      [0.016, 0.21],
      [0.016, 0.25],
    ]),
    glass,
    [0, 0, 0],
    [0, 0, 0],
    { cast: false, receive: false },
  );
  g.add(chimney);
  const flame = mesh(
    new THREE.SphereGeometry(0.012, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe8b0 }),
    [0, 0.135, 0],
    [0, 0, 0],
    { cast: false, receive: false },
  );
  flame.scale.y = 2.2;
  g.add(flame);
  return { group: g, glass };
}

/**
 * The shop's board: a small A-frame standing outside the door, painted in the shop's colour with
 * a simple mark of what is sold. Low, so it never hangs between the camera and the room.
 */
export function shopSign(kind: ShopKind): THREE.Group {
  const g = new THREE.Group();
  const colours: Record<ShopKind, number> = {
    rings: 0x8a5ac8,
    wands: 0x3a8ac8,
    weapons: 0x8a8a8a,
    food: 0xc88a3a,
    books: 0x8a3a2a,
    potions: 0x3ac8a0,
    armour: 0x6a6a7a,
    general: 0xc8a050,
  };
  const board = wood('dark');
  const paint = envSurface({ colour: colours[kind], roughness: 0.6 });
  const cream = envSurface({ colour: 0xe8dcc0, roughness: 0.7 });
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.add(mesh(new RoundedBoxGeometry(0.36, 0.5, 0.025, 2, 0.008), board, [0, 0.25, 0]));
    leaf.add(mesh(new RoundedBoxGeometry(0.28, 0.36, 0.006, 2, 0.004), paint, [0, 0.27, 0.015]));
    // The mark: a bottle, a book, a blade, a loaf, a ring, a wand, a helm or a coin, in cream.
    leaf.add(shopMark(kind, cream).translateY(0.27).translateZ(0.02));
    leaf.position.z = side * 0.09;
    leaf.rotation.x = side * 0.2;
    leaf.rotation.y = side > 0 ? 0 : Math.PI;
    g.add(leaf);
  }
  return g;
}

function shopMark(kind: ShopKind, cream: THREE.Material): THREE.Object3D {
  const g = new THREE.Group();
  switch (kind) {
    case 'potions':
      g.add(mesh(new THREE.SphereGeometry(0.05, 12, 8).scale(1, 1, 0.2), cream, [0, -0.03, 0]));
      g.add(mesh(new THREE.BoxGeometry(0.025, 0.06, 0.01), cream, [0, 0.04, 0]));
      break;
    case 'books':
      g.add(mesh(new THREE.BoxGeometry(0.12, 0.09, 0.01), cream).rotateZ(0.1));
      break;
    case 'weapons':
      g.add(mesh(new THREE.BoxGeometry(0.018, 0.16, 0.01), cream).rotateZ(0.6));
      g.add(mesh(new THREE.BoxGeometry(0.07, 0.015, 0.01), cream, [-0.03, -0.04, 0]).rotateZ(0.6));
      break;
    case 'food':
      g.add(mesh(new THREE.SphereGeometry(0.06, 12, 8).scale(1.3, 0.7, 0.2), cream));
      break;
    case 'rings':
      g.add(mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 18), cream));
      break;
    case 'wands':
      g.add(mesh(new THREE.BoxGeometry(0.014, 0.15, 0.01), cream).rotateZ(-0.5));
      g.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), cream, [0.04, 0.06, 0]));
      break;
    case 'armour':
      g.add(
        mesh(
          new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1, 0.2),
          cream,
        ),
      );
      break;
    default:
      g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 16).rotateX(Math.PI / 2), cream));
  }
  return g;
}

/** A vault's gold: low heaps of coins against the walls, a strongbox, the floor gleaming. */
export function vaultHoard(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const gold = envSurface({ colour: 0xe0ac38, roughness: 0.3, metalness: 0.9 });
  for (let i = 0; i < 40; i += 1) {
    const r = Math.sqrt(dice.rn2(1000) / 1000) * 0.4;
    const a = dice.rn2(628) / 100;
    g.add(
      mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 12), gold, [
        Math.cos(a) * r,
        0.005 + dice.rn2(6) * 0.01 * (0.4 - r),
        Math.sin(a) * r,
      ]).rotateX((dice.rn2(10) - 5) * 0.1),
    );
  }
  g.add(mesh(new RoundedBoxGeometry(0.34, 0.24, 0.24, 2, 0.02), iron(), [0.3, 0.12, -0.3]));
  return g;
}

/** Honeycomb in panels on the wall of a beehive room, oozing a little light. */
export function honeycomb(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const wax = envSurface({ colour: 0xd8a030, roughness: 0.4, emissive: 0x6a3a08 });
  for (let row = 0; row < 6; row += 1)
    for (let col = 0; col < 5; col += 1) {
      if (dice.rn2(5) === 0) continue;
      const cell = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 6).rotateX(Math.PI / 2), wax, [
        (col - 2) * 0.13 + (row % 2) * 0.065,
        0.3 + row * 0.115,
        0,
      ]);
      g.add(cell);
    }
  return g;
}

/** A small weathered gravestone with a rounded top: the morgue's rows, no bones anywhere. */
export function gravestone(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const stone = envSurface({
    colour: [0x8a867e, 0x6a6660, 0x9a9488][dice.rn2(3)]!,
    roughness: 0.95,
  });
  g.add(mesh(new RoundedBoxGeometry(0.34, 0.36, 0.08, 2, 0.02), stone, [0, 0.18, 0]));
  g.add(
    mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.08, 16, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateY(Math.PI / 2),
      stone,
      [0, 0.36, 0],
    ),
  );
  g.rotation.z = (dice.rn2(9) - 4) * 0.03;
  return g;
}

/** Reeds and sedge for a swamp's edges. */
export function reeds(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const reed = envSurface({ colour: 0x5a6a3a, roughness: 0.8 });
  for (let i = 0; i < 12; i += 1) {
    const h = 0.3 + dice.rn2(10) * 0.05;
    const r = mesh(new THREE.CylinderGeometry(0.004, 0.01, h, 4).translate(0, h / 2, 0), reed, [
      (dice.rn2(100) / 100 - 0.5) * 0.4,
      0,
      (dice.rn2(100) / 100 - 0.5) * 0.4,
    ]);
    r.rotation.set((dice.rn2(10) - 5) * 0.05, 0, (dice.rn2(10) - 5) * 0.05);
    g.add(r);
  }
  return g;
}

/** Straw on the floor of a zoo, where something has been kept. */
export function straw(dice: Dice): THREE.Group {
  const g = new THREE.Group();
  const s = envSurface({ colour: 0xb89a5a, roughness: 0.95 });
  for (let i = 0; i < 30; i += 1) {
    const blade = mesh(new THREE.BoxGeometry(0.12, 0.004, 0.006), s, [
      (dice.rn2(100) / 100 - 0.5) * 0.8,
      0.003,
      (dice.rn2(100) / 100 - 0.5) * 0.8,
    ]);
    blade.rotation.y = dice.rn2(628) / 100;
    g.add(blade);
  }
  return g;
}

/** A found trap, as it lies on its tile. */
export function trapModel(kind: TrapKind): THREE.Group {
  const g = new THREE.Group();
  const dark = envSurface({ colour: 0x1a1614, roughness: 0.6 });
  switch (kind) {
    case 'bearTrap': {
      g.add(
        mesh(
          new THREE.TorusGeometry(0.16, 0.012, 6, 24).rotateX(Math.PI / 2),
          iron(),
          [0, 0.012, 0],
        ),
      );
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const tooth = mesh(new THREE.ConeGeometry(0.012, 0.05, 4), iron(), [
          Math.cos(a) * 0.16,
          0.035,
          Math.sin(a) * 0.16,
        ]);
        tooth.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
        g.add(tooth);
      }
      g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 12), iron(), [0, 0.008, 0]));
      break;
    }
    case 'arrowTrap':
    case 'dartTrap': {
      // A pressure plate in the floor, and slits in it where the shot comes from.
      g.add(
        mesh(
          new RoundedBoxGeometry(0.4, 0.015, 0.4, 1, 0.004),
          envSurface({ colour: 0x4a4640, roughness: 0.8 }),
          [0, 0.008, 0],
        ),
      );
      for (let i = 0; i < 3; i += 1)
        g.add(mesh(new THREE.BoxGeometry(0.2, 0.002, 0.012), dark, [0, 0.016, -0.08 + i * 0.08]));
      break;
    }
    case 'trapDoor': {
      g.add(mesh(new RoundedBoxGeometry(0.6, 0.02, 0.6, 1, 0.005), wood('dark'), [0, 0.01, 0]));
      for (const z of [-0.2, 0.2])
        g.add(mesh(new THREE.BoxGeometry(0.62, 0.006, 0.04), iron(), [0, 0.021, z]));
      g.add(
        mesh(
          new THREE.TorusGeometry(0.04, 0.008, 6, 12).rotateX(Math.PI / 2),
          iron(),
          [0.2, 0.024, 0],
        ),
      );
      break;
    }
    case 'teleporter': {
      const glow = new THREE.MeshStandardMaterial({
        color: 0xb8a0ff,
        emissive: 0x8a6aff,
        emissiveIntensity: 1.2,
        roughness: 0.3,
        transparent: true,
        opacity: 0.85,
      });
      g.add(
        mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 40).rotateX(Math.PI / 2), glow, [0, 0.01, 0]),
      );
      g.add(
        mesh(new THREE.TorusGeometry(0.2, 0.008, 6, 32).rotateX(Math.PI / 2), glow, [0, 0.01, 0]),
      );
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        g.add(
          mesh(new THREE.BoxGeometry(0.04, 0.004, 0.012), glow, [
            Math.cos(a) * 0.25,
            0.012,
            Math.sin(a) * 0.25,
          ]).rotateY(-a),
        );
      }
      g.userData.glow = glow;
      break;
    }
    case 'pit': {
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x030202 }),
      );
      hole.position.y = 0.006;
      g.add(hole);
      g.add(
        mesh(
          new THREE.TorusGeometry(0.33, 0.03, 6, 24).rotateX(Math.PI / 2),
          envSurface({ colour: 0x4a4038, roughness: 0.95 }),
          [0, 0.01, 0],
        ),
      );
      break;
    }
    case 'sleepingGas': {
      g.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.03, 12), iron(), [0, 0.015, 0]));
      for (let i = 0; i < 5; i += 1)
        g.add(
          mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.031, 6), dark, [
            Math.cos(i * 1.26) * 0.07,
            0.016,
            Math.sin(i * 1.26) * 0.07,
          ]),
        );
      break;
    }
    case 'piercer': {
      // A crack in the ceiling high above, and pale dust sifting from it onto the floor.
      g.add(
        mesh(
          new THREE.CircleGeometry(0.2, 16).rotateX(-Math.PI / 2),
          envSurface({ colour: 0x8a847a, roughness: 1, transparent: true, opacity: 0.5 }),
          [0, 0.004, 0],
        ),
      );
      break;
    }
  }
  g.traverse((o) => (o.castShadow = false));
  return g;
}
