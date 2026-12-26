import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Dice } from '../../engine/dice';
import type { Floor, Room } from '../../engine/types';
import { WIDTH } from '../../engine/types';
import { oldWood } from '../textures/surfaces';
import {
  bicycleWheel,
  boxHeap,
  brickPile,
  broom,
  brokenChair,
  bucket,
  cardboardBox,
  cobweb,
  crate,
  jarShelf,
  joist,
  leaningPlanks,
  mattress,
  oldBottles,
  paintTins,
  pipeRun,
  puddle,
  ropeCoil,
  rubble,
  sack,
  trunk,
} from './cellar-props';
import { envSurface, mesh } from './materials';
import {
  cagedLamp,
  catwalkGrate,
  coalHeap,
  coldBoiler,
  girder,
  lockers,
  oilDrum,
  steamLeak,
  valveManifold,
} from './boiler-props';
import {
  candleStand,
  wallRoots,
  glowMoss,
  hoodedStatue,
  nicheWall,
  sarcophagus,
  urn,
} from './catacomb-props';
import { SANCTUM_CENTRE } from '../../engine/places/maze';
import { boulder, wetStalagmites } from './hollow-props';
import { sanctumChamber, type Sanctum } from './sanctum';
import {
  gravestone,
  honeycomb,
  reeds,
  counterLamp,
  shopCounter,
  shopShelf,
  shopSign,
  straw,
  vaultHoard,
} from './place-props';

/**
 * Furnishes a generated floor in the Old cellar's style. Junk hugs the walls (half a tile from
 * the face at most), so the middle of every tile stays clear for whatever stands there; nothing
 * goes in front of a doorway or on the stairs. All placement comes from the floor's own dice,
 * so a floor always looks the same when you come back to it.
 */
/** A light source the floor view may light for real (only the nearest one is). */
export interface Glow {
  at: THREE.Vector3;
  colour: number;
  intensity: number;
  reach: number;
  material: THREE.MeshStandardMaterial;
  /** The glowing prop, shown only once its tile is known (it has no memory shading of its own). */
  object: THREE.Object3D;
}

export interface Dressing {
  group: THREE.Group;
  /** Glowing things below the cellar: lamps, moss, fungus, crystals. */
  glows: Glow[];
  /** Things that move on their own clock (steam). */
  ticks: ((time: number) => void)[];
  /** The Wizard's sanctum on the last floor, if this is it. */
  sanctum?: Sanctum;
  /** Centres of puddles, so the floor view can pick one to be the room's mirror. */
  puddles: { x: number; z: number; rx: number; rz: number; seed: number }[];
  /** Where broken bulbs hang. */
  bulbs: THREE.Vector3[];
  /** Grates high in north walls, where Day's light comes in. */
  grates: { at: THREE.Vector3; target: THREE.Vector3 }[];
}

type Side = 'north' | 'west' | 'east';

/** Rotation that turns a prop built against a north wall to stand against this wall. */
const FACING: Record<Side, number> = { north: 0, west: Math.PI / 2, east: -Math.PI / 2 };

const NORTH_PROPS = [
  () => mattress(),
  (dice: Dice) => jarShelf(1.3 + dice.rn2(3) * 0.15),
  () => leaningPlanks(),
  (dice: Dice) => boxHeap(dice.rn2(100)),
  () => crate(0.55),
  () => trunk(),
  () => bucket(),
];
const SIDE_PROPS = [
  () => bicycleWheel(),
  () => broom(),
  (dice: Dice) => sack(dice.rn2(100)),
  () => paintTins(),
  (dice: Dice) => oldBottles(dice.rn2(10)),
  (dice: Dice) => cardboardBox(0.42, 0.34, 0.36, dice.rn2(100)),
  () => brokenChair(),
  () => ropeCoil(),
];

export function dressFloor(floor: Floor, dice: Dice): Dressing {
  const group = new THREE.Group();
  const puddles: Dressing['puddles'] = [];
  const bulbs: THREE.Vector3[] = [];
  const grates: Dressing['grates'] = [];
  const glows: Glow[] = [];
  const ticks: Dressing['ticks'] = [];
  let sanctumSet: Dressing['sanctum'];
  const blocked = blockedTiles(floor);
  const place = (object: THREE.Object3D, x: number, z: number, rotation: number) => {
    object.position.set(x, object.position.y, z);
    object.rotation.y += rotation;
    group.add(object);
    return object;
  };

  const amulet = floor.items.find((e) => e.item.type === 'amulet:amulet of Yendor');
  floor.rooms.forEach((room, index) => {
    if (
      amulet &&
      amulet.x >= room.lx &&
      amulet.x <= room.hx &&
      amulet.y >= room.ly &&
      amulet.y <= room.hy
    ) {
      dressSanctum(room, amulet);
      return;
    }
    if (room.kind && room.kind !== 'zoo') {
      dressSpecialRoom(room);
      return;
    }
    if (room.kind === 'zoo')
      for (let i = 0; i < 3; i += 1)
        place(
          straw(dice),
          room.lx + dice.rn2(room.hx - room.lx + 1),
          room.ly + dice.rn2(room.hy - room.ly + 1),
          0,
        );
    if (floor.biome === 'boilerWorks') dressBoilerRoom(room);
    else if (floor.biome === 'catacomb') dressCatacombRoom(room);
    else if (floor.biome === 'deepHollows') dressHollowRoom(room);
    else dressRoom(room, index);
  });
  // The last floor's maze keeps the Amulet in a walled chamber, not a room: dress it there.
  if (floor.layout === 'sanctum' && !sanctumSet) {
    const { x: zx, y: zy } = SANCTUM_CENTRE;
    const causeway = floor.tiles[zy * WIDTH + zx + 3] !== 'pool';
    sanctumSet = sanctumChamber({ causeway, walls: true });
    place(sanctumSet.group, zx + 0.5, zy, 0);
    const set = sanctumSet;
    ticks.push((time) => set.tick(time));
    // Coming back for a second look after the Amulet is gone: the light stays dead.
    if (!amulet) set.quench(1);
  }

  /** Things that go along the north wall: one per stretch, skipping doors and stairs. */
  function alongNorth(room: Room, make: (span: number) => THREE.Object3D | null, chance = 3): void {
    let x = room.lx;
    while (x <= room.hx) {
      const span = dice.rn2(3) === 0 ? 2 : 1;
      if (free(x, room.ly) && (span === 1 || free(x + 1, room.ly)) && dice.rn2(chance) > 0) {
        const object = make(span);
        if (object)
          place(object, x + (span - 1) / 2, room.ly - 0.5 + 0.3, (dice.rn2(9) - 4) * 0.03);
        x += span + dice.rn2(2);
      } else x += 1;
    }
  }
  function alongSides(room: Room, make: () => THREE.Object3D, chance = 3): void {
    for (const side of ['west', 'east'] as const) {
      const wx = side === 'west' ? room.lx : room.hx;
      const faceX = side === 'west' ? room.lx - 0.5 + 0.3 : room.hx + 0.5 - 0.3;
      for (let y = room.ly + 1; y <= room.hy; y += 1)
        if (free(wx, y) && dice.rn2(chance) === 0) place(make(), faceX, y, FACING[side]);
    }
  }

  function dressBoilerRoom(room: Room): void {
    const width = room.hx - room.lx + 1;
    // A boiler dominates the bigger rooms; valves, coal and lockers fill the rest of the wall.
    let boilerPlaced = width < 4 || dice.rn2(3) === 0;
    alongNorth(room, (span) => {
      if (!boilerPlaced && span === 2) {
        boilerPlaced = true;
        const b = coldBoiler();
        b.position.z = 0.25;
        return b;
      }
      const pick = dice.rn2(4);
      if (pick === 0) return valveManifold(dice);
      if (pick === 1) return coalHeap(dice);
      if (pick === 2) return lockers();
      return oilDrum(dice);
    });
    alongSides(room, () => (dice.rn2(2) ? oilDrum(dice) : coalHeap(dice)), 4);
    if (width >= 3)
      place(
        pipeRun(width + 0.8, 0.07, true),
        (room.lx + room.hx) / 2,
        room.ly - 0.5 + 0.16,
        0,
      ).position.y = 2.05;
    // Iron overhead stays on the north wall: anything spanning the room would bar the camera's view.
    place(
      girder(width + 1, dice.rn2(2) === 0),
      (room.lx + room.hx) / 2,
      room.ly - 0.5 + 0.12,
      0,
    ).position.y = 2.3;
    if (dice.rn2(2) === 0) {
      const leak = steamLeak();
      place(leak, room.lx + 0.5 + dice.rn2(Math.max(1, width - 1)), room.ly - 0.5 + 0.1, 0);
      ticks.push(leak.userData.tick as (time: number) => void);
    }
    place(
      rubble(8 + width * 2, Math.min(width, 3) * 0.9, dice.rn2(100)),
      (room.lx + room.hx) / 2,
      (room.ly + room.hy) / 2,
      0,
    );
    if (dice.rn2(2) === 0) {
      const lamp = cagedLamp();
      const at = new THREE.Vector3((room.lx + room.hx) / 2, 2.1, room.ly - 0.2);
      place(lamp.group, at.x, at.z, 0).position.y = at.y;
      glows.push({
        at,
        colour: 0xffb050,
        intensity: 2.6,
        reach: 4.5,
        material: lamp.glass,
        object: lamp.group,
      });
    }
    // The upper works still have grates to the yard above: Day finds its way in.
    if (width >= 3 && dice.rn2(3) === 0) {
      const gx = room.lx + 1 + dice.rn2(Math.max(1, width - 2));
      grates.push({
        at: new THREE.Vector3(gx, 1.5, room.ly - 0.44),
        target: new THREE.Vector3(gx + 0.5, 0, room.ly + 2),
      });
    }
  }

  function dressCatacombRoom(room: Room): void {
    const width = room.hx - room.lx + 1;
    const depth = room.hy - room.ly + 1;
    // Niches along the whole north wall, where no door is.
    let x = room.lx;
    while (x <= room.hx) {
      let run = 0;
      while (x + run <= room.hx && free(x + run, room.ly)) run += 1;
      if (run > 0) place(nicheWall(dice, run - 0.2), x + (run - 1) / 2, room.ly - 0.5 + 0.06, 0);
      x += run + 1;
    }
    alongSides(
      room,
      () => {
        const pick = dice.rn2(4);
        if (pick === 0) return hoodedStatue();
        if (pick === 1) return candleStand(dice);
        const g = new THREE.Group();
        for (let i = 0; i < 2 + dice.rn2(2); i += 1)
          g.add(
            urn(dice, 0.9 + dice.rn2(3) * 0.2)
              .translateX(i * 0.18 - 0.15)
              .translateZ(dice.rn2(3) * 0.05),
          );
        return g;
      },
      3,
    );
    // A sarcophagus in the middle of the larger chambers, end on to the camera.
    if (width >= 4 && depth >= 3 && dice.rn2(2) === 0) {
      const cx = Math.round((room.lx + room.hx) / 2);
      const cy = Math.round((room.ly + room.hy) / 2);
      if (free(cx, cy) && free(cx, cy - 1)) place(sarcophagus(), cx, cy - 0.5, 0);
    }
    // Roots break through the top of the north wall and trail down between the niches.
    for (let i = 0; i < Math.max(1, Math.floor(width / 3)); i += 1)
      place(
        wallRoots(dice, 0.6 + dice.rn2(4) * 0.15),
        room.lx + dice.rn2(width),
        room.ly - 0.5 + 0.005,
        0,
      );
    place(
      rubble(6 + width, Math.min(width, depth) * 0.8, dice.rn2(100)),
      (room.lx + room.hx) / 2,
      (room.ly + room.hy) / 2,
      0,
    );
    if (dice.rn2(2) === 0) {
      const moss = glowMoss();
      const at = new THREE.Vector3(room.lx + dice.rn2(width), 0.02, room.hy - 0.2);
      place(moss.group, at.x, at.z, 0);
      glows.push({
        at: at.clone().setY(0.4),
        colour: 0x5ad0b0,
        intensity: 1.1,
        reach: 3.2,
        material: moss.glow,
        object: moss.group,
      });
    }
  }

  /**
   * A cave room: boulders and rubble on the floor. The rock's own growth (stalagmites, crystals,
   * fungus, the stream) comes from the cave dressing, which follows the rock rather than rooms.
   */
  function dressHollowRoom(room: Room): void {
    const width = room.hx - room.lx + 1;
    const depth = room.hy - room.ly + 1;
    alongNorth(room, () => (dice.rn2(3) ? null : boulder(dice, 0.25 + dice.rn2(5) * 0.05)), 2);
    place(
      rubble(10 + width * 2, Math.min(width, depth) * 0.9, dice.rn2(100)),
      (room.lx + room.hx) / 2,
      (room.ly + room.hy) / 2,
      0,
    );
  }

  /** Shops, the vault, a beehive, a morgue, a swamp: their own furniture whatever the biome. */
  function dressSpecialRoom(room: Room): void {
    const width = room.hx - room.lx + 1;
    const depth = room.hy - room.ly + 1;
    if (room.kind === 'shop') {
      const kind = room.shopKind ?? 'general';
      // Shelves on every free stretch of wall; the counter just inside the door; a sign outside.
      alongNorth(room, (span) => shopShelf(kind, dice, span === 2 ? 1.6 : 0.85), 50);
      alongSides(room, () => shopShelf(kind, dice, 0.85), 1);
      const door = room.doors?.[0];
      if (door) {
        // The keeper keeps their post on the tile just inside the door. The counter stands beside
        // that post on the camera's side when it can (a side wall), so the keeper is seen behind
        // it; by a north or south door it runs along the wall next to the post. Either way it
        // hugs the wall, leaving the middle of every tile for the stock.
        const inside = {
          x: Math.min(room.hx, Math.max(room.lx, door.x)),
          y: Math.min(room.hy, Math.max(room.ly, door.y)),
        };
        const sideWall = door.x < room.lx || door.x > room.hx;
        const wallward = sideWall ? Math.sign(door.x - inside.x) : Math.sign(door.y - inside.y);
        const counter = shopCounter();
        const at = sideWall
          ? { x: inside.x + wallward * 0.31, z: inside.y + 0.74, turn: Math.PI / 2 }
          : {
              x: inside.x + (inside.x < room.hx ? 0.72 : -0.72),
              z: inside.y + wallward * 0.26,
              turn: 0,
            };
        place(counter, at.x, at.z, at.turn);
        // The shop's lamp stands on the counter, in front of the keeper, so their face is lit.
        const lamp = counterLamp();
        // At the counter's +x end: north, towards the keeper, when the counter is turned.
        const lampAt = sideWall
          ? new THREE.Vector3(at.x, 0.54, at.z - 0.36)
          : new THREE.Vector3(at.x + 0.36, 0.54, at.z);
        place(lamp.group, lampAt.x, lampAt.z, 0).position.y = lampAt.y;
        // Its light is placed a little above and room-wards of the flame: soft on the keeper's
        // face, and enough to find the shelves at the back.
        const lightAt = lampAt.clone();
        lightAt.y = 1.4;
        lightAt.x += sideWall ? -wallward * 0.35 : 0;
        lightAt.z += sideWall ? 0 : -wallward * 0.35;
        glows.push({
          at: lightAt,
          colour: 0xffc27a,
          intensity: 3.2,
          reach: 7.5,
          material: lamp.glass,
          object: lamp.group,
        });
        // The board stands just outside the door, low, facing the way in.
        const outward = { x: Math.sign(door.x - inside.x), y: Math.sign(door.y - inside.y) };
        const sideways = outward.x === 0 ? { x: 0.28, y: 0 } : { x: 0, y: 0.28 };
        place(
          shopSign(kind),
          door.x + outward.x * 0.75 + sideways.x,
          door.y + outward.y * 0.75 + sideways.y,
          outward.x === 0 ? 0 : Math.PI / 2,
        );
      }
      return;
    }
    if (room.kind === 'vault') {
      place(vaultHoard(dice), (room.lx + room.hx) / 2, (room.ly + room.hy) / 2, 0);
      return;
    }
    if (room.kind === 'beehive') {
      alongNorth(room, () => honeycomb(dice), 50);
      alongSides(room, () => honeycomb(dice), 2);
      return;
    }
    if (room.kind === 'morgue') {
      for (let y = room.ly; y <= room.hy; y += 2)
        for (let x = room.lx; x <= room.hx; x += 2)
          if (free(x, y) && dice.rn2(3) > 0) place(gravestone(dice), x, y - 0.3, 0);
      return;
    }
    if (room.kind === 'swamp') {
      for (let i = 0; i < Math.max(2, Math.floor((width * depth) / 4)); i += 1) {
        const px = room.lx + dice.rn2(width);
        const pz = room.ly + dice.rn2(depth);
        puddles.push({ x: px, z: pz, rx: 0.4 + dice.rn2(3) * 0.1, rz: 0.35, seed: dice.rn2(50) });
        if (dice.rn2(2)) place(reeds(dice), px + 0.4, pz + 0.2, 0);
      }
    }
  }

  /** A room that holds the Amulet: the sanctum's light and sigil, the room's own walls round it. */
  function dressSanctum(room: Room, at: { x: number; y: number }): void {
    sanctumSet = sanctumChamber({ causeway: false, walls: false });
    place(sanctumSet.group, at.x, at.y, 0);
    ticks.push((time) => sanctumSet!.tick(time));
    alongSides(room, () => wetStalagmites(dice, 0.5), 4);
  }

  function free(x: number, y: number): boolean {
    return !blocked.has(y * WIDTH + x);
  }

  function dressRoom(room: Room, index: number): void {
    const width = room.hx - room.lx + 1;
    const depth = room.hy - room.ly + 1;
    const northZ = room.ly - 0.5;
    // North wall: pipes high up, a run of joist ends, larger furniture against the bricks.
    if (width >= 3)
      place(
        pipeRun(width + 0.8, 0.065, dice.rn2(2) === 0),
        (room.lx + room.hx) / 2,
        northZ + 0.16,
        0,
      ).position.y = 1.9;
    for (let x = room.lx + 0.2; x <= room.hx; x += 1.3) {
      const end = place(joist(0.7), x, northZ + 0.38, Math.PI / 2);
      end.position.y = 2.34;
    }
    place(joist(width + 1), (room.lx + room.hx) / 2, northZ + 0.08, 0).position.y = 2.36;
    let x = room.lx;
    while (x <= room.hx) {
      const span = dice.rn2(3) === 0 ? 2 : 1;
      if (free(x, room.ly) && (span === 1 || free(x + 1, room.ly)) && dice.rn2(3) > 0) {
        const make = NORTH_PROPS[dice.rn2(NORTH_PROPS.length)]!;
        place(make(dice), x + (span - 1) / 2, northZ + 0.22, (dice.rn2(9) - 4) * 0.03);
        x += span + dice.rn2(2);
      } else {
        x += 1;
      }
    }
    // Side walls: smaller junk, now and then.
    for (const side of ['west', 'east'] as const) {
      const wx = side === 'west' ? room.lx : room.hx;
      const faceX = side === 'west' ? room.lx - 0.5 + 0.28 : room.hx + 0.5 - 0.28;
      for (let y = room.ly + 1; y <= room.hy; y += 1) {
        if (!free(wx, y) || dice.rn2(3) !== 0) continue;
        const make = SIDE_PROPS[dice.rn2(SIDE_PROPS.length)]!;
        place(make(dice), faceX, y, FACING[side]);
      }
    }
    // Webs high in the north corners, above head height, and sometimes low in a south corner;
    // never over a staircase, where the hero always stands and a web would veil their face.
    const stairsAt = (x: number, y: number) =>
      [floor.up, floor.down].some((s) => s?.x === x && s.y === y);
    const westSize = 0.7 + dice.rn2(4) * 0.1;
    const eastSize = 0.6 + dice.rn2(4) * 0.1;
    const southWeb = dice.rn2(2) === 0;
    if (!stairsAt(room.lx, room.ly))
      place(cobweb(westSize, 1, 1, index * 7 + 1), room.lx - 0.48, room.ly - 0.48, 0).position.y =
        1.75;
    if (!stairsAt(room.hx, room.ly))
      place(cobweb(eastSize, -1, 1, index * 7 + 2), room.hx + 0.48, room.ly - 0.48, 0).position.y =
        1.75;
    if (southWeb && !stairsAt(room.lx, room.hy))
      place(cobweb(0.5, 1, -1, index * 7 + 3), room.lx - 0.48, room.hy + 0.46, 0).position.y = 0.8;
    // A pool or two, and grit everywhere.
    const pools = width * depth > 16 ? 1 + dice.rn2(2) : dice.rn2(2);
    for (let p = 0; p < pools; p += 1) {
      const px = room.lx + 0.5 + dice.rn2(Math.max(1, width - 1));
      const pz = room.ly + 0.5 + dice.rn2(Math.max(1, depth - 1));
      puddles.push({
        x: px,
        z: pz,
        rx: 0.3 + dice.rn2(4) * 0.08,
        rz: 0.2 + dice.rn2(3) * 0.06,
        seed: dice.rn2(50),
      });
    }
    place(
      rubble(10 + width * depth, Math.min(width, depth) * 0.9, dice.rn2(100)),
      (room.lx + room.hx) / 2,
      (room.ly + room.hy) / 2,
      0,
    );
    if (dice.rn2(3) === 0) place(brickPile(dice.rn2(100)), room.lx + 0.15, room.hy + 0.2, 0);
    // A broken bulb hangs in some rooms; a grate lets Day in high in most north walls.
    if (dice.rn2(3) === 0)
      bulbs.push(new THREE.Vector3((room.lx + room.hx) / 2, 2.7, (room.ly + room.hy) / 2));
    if (width >= 3 && dice.rn2(4) > 0) {
      const gx = room.lx + 1 + dice.rn2(Math.max(1, width - 2));
      grates.push({
        at: new THREE.Vector3(gx, 1.5, room.ly - 0.44),
        target: new THREE.Vector3(gx + 0.6, 0, room.ly + Math.min(depth, 4) * 0.6),
      });
    }
  }

  // Corridors: grit, the odd puddle, a web where a passage turns.
  floor.tiles.forEach((tile, i) => {
    if (tile !== 'corridor') return;
    const cx = i % WIDTH;
    const cy = Math.floor(i / WIDTH);
    if (floor.biome === 'boilerWorks') {
      // Catwalks: the works' passages are grating over the dark.
      const alongX = floor.tiles[i - 1] !== 'rock' || floor.tiles[i + 1] !== 'rock';
      place(catwalkGrate(alongX), cx, cy, 0);
      return;
    }
    if (dice.rn2(7) === 0) place(rubble(5, 0.6, dice.rn2(100)), cx, cy, 0);
    if (floor.biome !== 'catacomb' && dice.rn2(30) === 0)
      puddles.push({ x: cx, z: cy, rx: 0.3, rz: 0.22, seed: dice.rn2(50) });
  });

  // Doors and stairs.
  floor.tiles.forEach((tile, i) => {
    const tx = i % WIDTH;
    const ty = Math.floor(i / WIDTH);
    if (tile === 'stairsDown') place(stairsDown(), tx, ty, 0);
    if (tile === 'stairsUp') place(stairsUp(), tx, ty, 0);
  });

  if (floor.biome !== 'oldCellar') bulbs.length = 0;
  return {
    group,
    puddles,
    bulbs,
    grates,
    glows,
    ticks,
    ...(sanctumSet ? { sanctum: sanctumSet } : {}),
  };
}

/** Doorways, the tiles just inside them, and stairs: nothing is put there. */
function blockedTiles(floor: Floor): Set<number> {
  const blocked = new Set<number>();
  floor.tiles.forEach((tile, i) => {
    if (
      tile === 'door' ||
      tile === 'doorway' ||
      tile === 'hiddenDoor' ||
      tile === 'stairsDown' ||
      tile === 'stairsUp'
    ) {
      for (let dy = -1; dy <= 1; dy += 1)
        for (let dx = -1; dx <= 1; dx += 1) blocked.add(i + dy * WIDTH + dx);
    }
  });
  return blocked;
}

/** A square hole in the floor with stone steps going down into the dark. */
export function stairsDown(): THREE.Group {
  const group = new THREE.Group();
  const stone = envSurface({ colour: 0x5a554e, roughness: 0.95 });
  const rim = envSurface({ maps: oldWood('dark'), roughness: 0.9 });
  group.add(
    mesh(
      new THREE.BoxGeometry(0.9, 0.02, 0.9),
      new THREE.MeshBasicMaterial({ color: 0x000000 }),
      [0, 0.004, 0],
      [0, 0, 0],
      { cast: false },
    ),
  );
  for (let i = 0; i < 4; i += 1) {
    group.add(
      mesh(
        new RoundedBoxGeometry(0.8, 0.08, 0.22, 2, 0.015),
        stone,
        [0, -0.08 - i * 0.15, -0.3 + i * 0.2],
        [0, 0, 0],
        { cast: false },
      ),
    );
  }
  // A worn wooden frame round the hole, so it reads as a way down and not a pit.
  for (const [x, z, w, d] of [
    [0, -0.46, 0.98, 0.08],
    [0, 0.46, 0.98, 0.08],
    [-0.46, 0, 0.08, 0.98],
    [0.46, 0, 0.08, 0.98],
  ] as const) {
    group.add(mesh(new RoundedBoxGeometry(w, 0.05, d, 2, 0.01), rim, [x, 0.02, z]));
  }
  return group;
}

/** Wooden steps climbing to a trapdoor in the ceiling we never draw. */
/**
 * The way back up: a wooden ladder against the north side of its tile, rising to the hatch the
 * hero came down through. It stands behind whoever is on the tile, so it never hides them from a
 * camera that looks north.
 */
export function stairsUp(): THREE.Group {
  const group = new THREE.Group();
  const wood = envSurface({ maps: oldWood('pale'), roughness: 0.85 });
  const rope = envSurface({ colour: 0x8a7a5a, roughness: 0.95 });
  const lean = 0.12;
  const height = 2.5;
  for (const side of [-1, 1]) {
    group.add(
      mesh(
        new RoundedBoxGeometry(0.06, height, 0.07, 2, 0.012),
        wood,
        [side * 0.24, height / 2, -0.4 - (lean * height) / 2],
        [-lean, 0, 0],
      ),
    );
  }
  for (let y = 0.26; y < height - 0.1; y += 0.3) {
    const z = -0.4 - lean * y;
    group.add(
      mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 8), wood, [0, y, z], [0, 0, Math.PI / 2]),
    );
    // Rope lashings where each rung meets a rail.
    for (const side of [-1, 1])
      group.add(
        mesh(
          new THREE.TorusGeometry(0.036, 0.009, 5, 10),
          rope,
          [side * 0.24, y, z],
          [0, Math.PI / 2, 0],
        ),
      );
  }
  // A worn sack at the foot, where boots have scuffed the floor.
  group.add(
    mesh(
      new RoundedBoxGeometry(0.5, 0.02, 0.3, 2, 0.008),
      envSurface({ colour: 0x5a4a36, roughness: 1 }),
      [0, 0.01, -0.18],
    ),
  );
  return group;
}

export { puddle };
