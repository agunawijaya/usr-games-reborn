import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  POTION_APPEARANCES,
  RING_APPEARANCES,
  SCROLL_APPEARANCES,
  WAND_APPEARANCES,
} from '../../data/appearances';
import { OBJECTS } from '../../data/objects.generated';
import { lathe, part, surface, taperedTube } from '../creatures/kit';
import { camera, pickAxe } from '../hero/outfits';
import { potionBottle } from './items';

/**
 * Items as they lie on the cellar floor. An unidentified item is built from this run's look only
 * (a bottle's shape and colour, a scroll's seal, a wand's material), never from what it is.
 * Every model sits on y = 0 inside a tile's middle, small enough to share the tile with a body.
 */
const BY_KEY = new Map(OBJECTS.map((o) => [o.key, o]));
const POTIONS = new Map(POTION_APPEARANCES.map((a) => [a.key, a]));
const SCROLLS = new Map(SCROLL_APPEARANCES.map((a) => [a.key, a]));
const WANDS = new Map(WAND_APPEARANCES.map((a) => [a.key, a]));
const RINGS = new Map(RING_APPEARANCES.map((a) => [a.key, a]));

const brass = () => surface({ colour: 0xb08a3e, roughness: 0.35, metalness: 0.85 });
const iron = () => surface({ colour: 0x7a7e84, roughness: 0.4, metalness: 0.85 });
const wood = () => surface({ colour: 0x6a4a2e, roughness: 0.75 });

/** A stable small number from a string, for seal colours and the like. */
function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function scroll(appearance: string | undefined): THREE.Group {
  const group = new THREE.Group();
  const paper = surface({ colour: 0xe0cfa6, roughness: 0.9 });
  const roll = part(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 16), paper, [0, 0.035, 0]);
  roll.rotation.z = Math.PI / 2;
  group.add(roll);
  // The loose end lies flat, curling at its edge.
  group.add(part(new RoundedBoxGeometry(0.2, 0.006, 0.09, 2, 0.003), paper, [0, 0.004, 0.06]));
  const seals = [0x8e1f1f, 0x2a4e7a, 0x2e6a3a, 0x6a3a7a, 0x9a6a1a];
  const label = appearance ? (SCROLLS.get(appearance)?.label ?? appearance) : 'blank';
  const seal = part(
    new THREE.CylinderGeometry(0.02, 0.02, 0.008, 14),
    surface({ colour: seals[hashOf(label) % seals.length]!, roughness: 0.5 }),
    [0, 0.07, 0.006],
  );
  group.add(seal);
  group.rotation.y = (hashOf(label) % 100) / 30;
  return group;
}

function wand(appearance: string | undefined): THREE.Group {
  const group = new THREE.Group();
  const tint = new THREE.Color(appearance ? (WANDS.get(appearance)?.tint ?? '#d8d0b8') : '#d8d0b8');
  const rod = part(
    taperedTube(
      [new THREE.Vector3(-0.13, 0.012, 0), new THREE.Vector3(0.13, 0.012, 0.01)],
      (t) => 0.009 - t * 0.003,
      6,
      8,
    ),
    surface({ colour: tint.getHex(), roughness: 0.35, metalness: 0.2 }),
  );
  group.add(rod);
  group.add(part(new THREE.SphereGeometry(0.012, 10, 8), brass(), [0.13, 0.012, 0.01]));
  return group;
}

function ring(appearance: string | undefined): THREE.Group {
  const group = new THREE.Group();
  const tint = new THREE.Color(appearance ? (RINGS.get(appearance)?.tint ?? '#c8a040') : '#c8a040');
  const band = part(
    new THREE.TorusGeometry(0.03, 0.008, 8, 24),
    surface({ colour: tint.getHex(), roughness: 0.25, metalness: 0.8 }),
    [0, 0.008, 0],
  );
  band.rotation.x = Math.PI / 2;
  group.add(band);
  group.add(
    part(
      new THREE.IcosahedronGeometry(0.012, 0),
      surface({ colour: 0xd8e8ff, roughness: 0.05, emissive: 0x405060, emissiveIntensity: 0.4 }),
      [0, 0.018, 0.03],
    ),
  );
  return group;
}

function coins(): THREE.Group {
  const group = new THREE.Group();
  const gold = surface({ colour: 0xe0ac38, roughness: 0.3, metalness: 0.9 });
  [
    [0, 0, 0],
    [0.06, 0, 0.03],
    [-0.04, 0, 0.05],
    [0.01, 0.014, 0.01],
    [-0.02, 0.014, -0.03],
    [0.03, 0.028, 0],
  ].forEach(([x, y, z]) =>
    group.add(
      part(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), gold, [x!, 0.006 + y!, z!]),
    ),
  );
  return group;
}

function ration(): THREE.Group {
  const group = new THREE.Group();
  group.add(
    part(
      new RoundedBoxGeometry(0.16, 0.06, 0.11, 2, 0.015),
      surface({ colour: 0xb88a52, roughness: 0.9 }),
      [0, 0.03, 0],
    ),
  );
  for (const x of [-0.04, 0.04])
    group.add(
      part(
        new THREE.BoxGeometry(0.01, 0.062, 0.112),
        surface({ colour: 0xe8d4a8, roughness: 0.9 }),
        [x, 0.031, 0],
      ),
    );
  return group;
}

/** Remains are a small heap of dust and rags, never a body. */
function remains(): THREE.Group {
  const group = new THREE.Group();
  const dust = surface({ colour: 0x6a6258, roughness: 1 });
  const heap = part(
    new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    dust,
    [0, 0, 0],
  );
  heap.scale.set(1.3, 0.45, 1);
  group.add(heap);
  group.add(
    part(
      new RoundedBoxGeometry(0.12, 0.012, 0.08, 2, 0.004),
      surface({ colour: 0x8a7a62, roughness: 1 }),
      [0.05, 0.03, 0.02],
    ),
  );
  return group;
}

function fruit(colour: number): THREE.Group {
  const group = new THREE.Group();
  group.add(
    part(
      new THREE.SphereGeometry(0.045, 14, 10),
      surface({ colour, roughness: 0.55 }),
      [0, 0.045, 0],
    ),
  );
  group.add(part(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 5), wood(), [0, 0.095, 0]));
  return group;
}

function oilFlask(): THREE.Group {
  const group = new THREE.Group();
  group.add(
    part(
      new RoundedBoxGeometry(0.1, 0.13, 0.05, 3, 0.02),
      surface({ colour: 0x3f5a4a, roughness: 0.45, metalness: 0.4 }),
      [0, 0.065, 0],
    ),
  );
  group.add(part(new THREE.CylinderGeometry(0.014, 0.016, 0.03, 12), brass(), [0, 0.14, 0]));
  return group;
}

function blade(length: number): THREE.Group {
  const group = new THREE.Group();
  group.add(
    part(new RoundedBoxGeometry(length, 0.006, 0.03, 1, 0.002), iron(), [length * 0.1, 0.008, 0]),
  );
  group.add(
    part(new RoundedBoxGeometry(0.02, 0.012, 0.07, 1, 0.004), brass(), [-length * 0.4, 0.008, 0]),
  );
  group.add(
    part(
      new THREE.CylinderGeometry(0.01, 0.01, 0.07, 8),
      surface({ colour: 0x3a2218, roughness: 0.7 }),
      [-length * 0.4 - 0.045, 0.01, 0],
    ).rotateZ(Math.PI / 2),
  );
  group.rotation.y = 0.6;
  return group;
}

function arrows(): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 3; i += 1) {
    group.add(
      part(new THREE.CylinderGeometry(0.004, 0.004, 0.26, 5), wood(), [
        0,
        0.006,
        (i - 1) * 0.015,
      ]).rotateZ(Math.PI / 2),
    );
    group.add(
      part(new THREE.ConeGeometry(0.008, 0.02, 4), iron(), [0.14, 0.006, (i - 1) * 0.015]).rotateZ(
        -Math.PI / 2,
      ),
    );
  }
  group.rotation.y = 1.1;
  return group;
}

function folded(colour: number, metallic: boolean): THREE.Group {
  const group = new THREE.Group();
  group.add(
    part(
      new RoundedBoxGeometry(0.2, 0.05, 0.15, 3, 0.02),
      surface({ colour, roughness: metallic ? 0.4 : 0.8, metalness: metallic ? 0.7 : 0 }),
      [0, 0.025, 0],
    ),
  );
  return group;
}

function stone(colour: number, glints: boolean): THREE.Group {
  const group = new THREE.Group();
  group.add(
    part(
      new THREE.IcosahedronGeometry(0.04, 0),
      surface({
        colour,
        roughness: glints ? 0.1 : 0.9,
        emissive: glints ? colour : 0,
        emissiveIntensity: glints ? 0.25 : 0,
      }),
      [0, 0.03, 0],
    ),
  );
  return group;
}

/** A boulder fills most of its tile: you cannot walk past it, only push it. */
function boulder(): THREE.Group {
  const group = new THREE.Group();
  const geometry = new THREE.IcosahedronGeometry(0.4, 2);
  const position = geometry.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i);
    const bump =
      1 + Math.sin(v.x * 9.1 + v.z * 4.3) * 0.06 + Math.cos(v.y * 7.7 - v.x * 3.1) * 0.05;
    v.multiplyScalar(bump);
    v.y *= 0.82;
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  const rock = part(geometry, surface({ colour: 0x6e665c, roughness: 0.95 }), [0, 0.3, 0]);
  rock.castShadow = true;
  group.add(rock);
  return group;
}

/** A small iron-bound chest that keeps food cold. */
function iceChest(): THREE.Group {
  const group = new THREE.Group();
  group.add(
    part(
      new RoundedBoxGeometry(0.26, 0.16, 0.18, 2, 0.02),
      surface({ colour: 0xd8dde0, roughness: 0.5 }),
      [0, 0.08, 0],
    ),
  );
  group.add(
    part(
      new RoundedBoxGeometry(0.27, 0.035, 0.19, 2, 0.01),
      surface({ colour: 0x5a7a96, roughness: 0.45, metalness: 0.3 }),
      [0, 0.17, 0],
    ),
  );
  for (const x of [-0.09, 0.09])
    group.add(part(new THREE.BoxGeometry(0.02, 0.165, 0.185), iron(), [x, 0.083, 0]));
  return group;
}

/** A held prop laid down on its side, at a size that reads on the floor. */
function laidDown(model: THREE.Group, scale: number): THREE.Group {
  const group = new THREE.Group();
  model.scale.setScalar(scale);
  model.rotation.z = Math.PI / 2;
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  group.add(model);
  return group;
}

function amulet(): THREE.Group {
  const group = new THREE.Group();
  const pendant = part(
    lathe(
      [
        [0, -0.02],
        [0.03, -0.01],
        [0.032, 0.0],
        [0.03, 0.01],
        [0, 0.02],
      ],
      16,
    ),
    surface({
      colour: 0xd8b860,
      roughness: 0.2,
      metalness: 0.9,
      emissive: 0x6a4a10,
      emissiveIntensity: 0.5,
    }),
    [0, 0.012, 0],
  );
  pendant.rotation.x = Math.PI / 2;
  group.add(pendant);
  return group;
}

/**
 * The model for an item. `appearance` is this run's look for shuffled classes; leave it out for
 * everything else.
 */
export function itemModel(type: string, appearance?: string): THREE.Group {
  const data = BY_KEY.get(type);
  const name = data?.originalName ?? type;
  const objectClass =
    data?.objectClass ??
    (type.startsWith('tool:flask of oil') ? 'tool' : type === 'gold piece' ? 'gold' : 'rock');
  let model: THREE.Group;
  if (type === 'tool:flask of oil') model = oilFlask();
  else if (type === 'boulder' || type === 'rock:enormous rock') model = boulder();
  else if (type === 'tool:pick-axe') model = laidDown(pickAxe(), 1.1);
  else if (type === 'tool:expensive camera') model = laidDown(camera(), 1.4);
  else if (type === 'tool:ice box') model = iceChest();
  else if (objectClass === 'gold' || type === 'gold piece') model = coins();
  else if (objectClass === 'potion') {
    const look = appearance ? POTIONS.get(appearance) : undefined;
    const bottle = potionBottle(
      look?.shape ?? 'round',
      new THREE.Color(look?.liquid ?? '#9aa0a6').getHex(),
      0.45,
    );
    model = bottle.root;
  } else if (objectClass === 'scroll') model = scroll(appearance);
  else if (objectClass === 'wand') model = wand(appearance);
  else if (objectClass === 'ring') model = ring(appearance);
  else if (objectClass === 'food') {
    if (name.startsWith('dead ')) model = remains();
    else if (name === 'apple') model = fruit(0xa8323a);
    else if (name === 'orange') model = fruit(0xe08a2a);
    else if (name === 'melon') model = fruit(0x6a9a3a);
    else model = ration();
  } else if (objectClass === 'weapon') {
    if (/arrow|dart|crossbow bolt/.test(name)) model = arrows();
    else if (/sword|scimitar|blade/.test(name)) model = blade(0.32);
    else model = blade(0.18);
  } else if (objectClass === 'armour')
    model = folded(
      /mail|plate|helmet|shield/.test(name) ? 0x8a9096 : 0x6a4428,
      /mail|plate|helmet|shield/.test(name),
    );
  else if (objectClass === 'gem') model = stone(0x8ac8e8, true);
  else if (objectClass === 'amulet') model = amulet();
  else if (objectClass === 'tool') model = folded(0x5a4a3a, false);
  else model = stone(0x6a645a, false);
  // Only boulders are big enough for their shadow to matter at gameplay distance.
  if (type !== 'boulder' && type !== 'rock:enormous rock') {
    model.traverse((o) => {
      o.castShadow = false;
    });
  }
  return model;
}
