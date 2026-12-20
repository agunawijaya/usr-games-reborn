import * as THREE from 'three';
import { dice as makeDice } from '../../engine/dice';
import { SANCTUM_CENTRE } from '../../engine/places/maze';
import { HEIGHT, WIDTH, type Floor, type Tile, type Trap } from '../../engine/types';
import { createRng } from '@usr-games/kit';
import type { Look } from '../looks';
import { quality } from '../quality';
import type { Stage } from '../stage';
import { dustMotes, grateShaft, type Motes, type Shaft } from './atmosphere';
import { doorway, hangingBulb, notInMirrors, puddle, updatePuddles } from './cellar-props';
import { dressFloor } from './dress';
import { createMemoryLayer, withMemory, type MemoryLayer } from './memory';
import { mergeStatic } from './merge';
import { BIOME_ROOMS } from './biomes';
import { trapModel } from './place-props';
import {
  buildRoom,
  parseMap,
  wallHeight,
  withCutaway,
  type BuiltRoom,
  type RoomStyle,
  type TileMap,
} from './room';
import { buildCave } from './cave';
import { dressCave } from './cave-dress';

/**
 * A generated floor, built in 3D: walls and tunnels from its tiles, the Old cellar's furniture,
 * doors, stairs, puddles, a broken bulb or two and, in Day, light through the grates. What the
 * hero has never seen stays black; what the hero remembers but cannot see now glows faintly in
 * the memory layer.
 *
 * Hidden doors and corridors look like wall and rock until the engine says they are found; the
 * floor view then rebuilds its tiles.
 */
export interface FloorView {
  root: THREE.Group;
  floor: Floor;
  /** Tell the view what the hero remembers and sees now (row-major tile indices). */
  setKnowledge(remembered: Iterable<number>, visible: ReadonlySet<number>): void;
  setLook(look: Look): void;
  /** Swing a door open (the engine opened it). */
  openDoor(index: number): void;
  /** A hidden door or corridor was found: redraw the tiles. */
  rebuildTiles(): void;
  /** The tile map as drawn now, for the remembered map in the HUD. */
  mapForMinimap(): TileMap;
  /** Found traps, from the floor as it is now (engine floors are replaced every turn). */
  syncTraps(traps: readonly Trap[]): void;
  /** The Wizard's sanctum on the last floor; the game quenches its light at the Amulet moment. */
  sanctum: { quench(t: number): void } | null;
  update(
    time: number,
    dt: number,
    lantern: THREE.Vector3,
    reach: number,
    hero: THREE.Vector3,
  ): void;
  dispose(): void;
}

const OPEN: ReadonlySet<Tile> = new Set([
  'floor',
  'corridor',
  'door',
  'doorway',
  'stairsDown',
  'stairsUp',
]);

/** The floor as the room builder's tile map: rock next to anything open becomes a tunnel wall. */
export function tileMapOf(floor: Floor): TileMap {
  const rows: string[] = [];
  const open = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT && OPEN.has(floor.tiles[y * WIDTH + x]!);
  for (let y = 0; y < HEIGHT; y += 1) {
    let row = '';
    for (let x = 0; x < WIDTH; x += 1) {
      const tile = floor.tiles[y * WIDTH + x]!;
      if (tile === 'floor' || tile === 'pool') row += '.';
      else if (tile === 'corridor') row += '#';
      else if (tile === 'door' || tile === 'doorway') row += '+';
      else if (tile === 'stairsDown') row += '>';
      else if (tile === 'stairsUp') row += '<';
      else {
        let touchesOpen = false;
        for (let dy = -1; dy <= 1 && !touchesOpen; dy += 1)
          for (let dx = -1; dx <= 1; dx += 1) if (open(x + dx, y + dy)) touchesOpen = true;
        row += tile === 'wall' || touchesOpen ? 'w' : ' ';
      }
    }
    rows.push(row);
  }
  return parseMap(rows);
}

/** The sanctum's wall ring and chamber on the last floor (empty elsewhere). */
function sanctumFootprint(floor: Floor): Set<number> {
  const tiles = new Set<number>();
  if (floor.layout !== 'sanctum') return tiles;
  const { x: zx, y: zy } = SANCTUM_CENTRE;
  for (let y = zy - 2; y <= zy + 2; y += 1)
    for (let x = zx - 2; x <= zx + 3; x += 1) tiles.add(y * WIDTH + x);
  return tiles;
}

/** Stairs, doors, pools and the tiles next to them: cave growth keeps off them. */
function keepsClear(floor: Floor, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      const tile = floor.tiles[(y + dy) * WIDTH + (x + dx)];
      if (tile === 'stairsDown' || tile === 'stairsUp' || tile === 'door' || tile === 'doorway')
        return true;
      if (tile === 'pool') return true;
    }
  return false;
}

export function buildFloorView(stage: Stage, floor: Floor): FloorView {
  const root = new THREE.Group();
  const memory: MemoryLayer = createMemoryLayer(WIDTH, HEIGHT);
  memory.setGate(true);
  let map = tileMapOf(floor);
  const style = BIOME_ROOMS[floor.biome] ?? BIOME_ROOMS.oldCellar;
  const rockSeed = floor.depth * 131 + (floor.down?.x ?? 0) * 7 + (floor.up?.y ?? 0);
  // The sanctum's walls are its own masonry: the cave's rock leaves room for them.
  const masonry = sanctumFootprint(floor);
  const build = (
    m: TileMap,
    s: RoomStyle,
  ): BuiltRoom & { topAt?: (x: number, z: number) => number } =>
    s.cave ? buildCave(m, s, rockSeed, (x, z) => masonry.has(z * WIDTH + x)) : buildRoom(m, s);
  let tiles = build(map, style);
  root.add(tiles.group);

  const dice = makeDice(
    createRng(`dress:${floor.depth}:${floor.rooms.length}:${floor.down?.x ?? 0}`),
  );
  const dressing = dressFloor(floor, dice);
  root.add(dressing.group);
  // The hollows' own furniture grows out of the rock: stalagmites, crystals, fungus, the stream.
  if (tiles.topAt) {
    const cave = dressCave(
      floor,
      map,
      tiles.topAt,
      dice,
      (x, y) => keepsClear(floor, x, y) || masonry.has(y * WIDTH + x),
    );
    dressing.group.add(cave.group);
    dressing.glows.push(...cave.glows);
    dressing.ticks.push(...cave.ticks);
  }

  // Things whose materials do not know about the memory layer are shown only on known tiles.
  const gated: { object: THREE.Object3D; indices: number[] }[] = [];
  const gatedAny: { object: THREE.Object3D; indices: number[] }[] = [];
  /** Shown once every tile it covers is known (a puddle must not hang over unexplored dark). */
  const gate = (object: THREE.Object3D, x: number, z: number, rx = 0, rz = 0) => {
    const indices: number[] = [];
    for (let tz = Math.round(z - rz); tz <= Math.round(z + rz); tz += 1)
      for (let tx = Math.round(x - rx); tx <= Math.round(x + rx); tx += 1)
        if (tx >= 0 && tz >= 0 && tx < WIDTH && tz < HEIGHT) indices.push(tz * WIDTH + tx);
    gated.push({ object, indices });
    object.visible = false;
    // Kept out of the static merge, or hiding it would hide nothing.
    object.userData.dynamic = true;
  };

  // Webs hang in corners with no memory glow of their own: they appear once their corner is known.
  const corner = new THREE.Vector3();
  dressing.group.updateMatrixWorld(true);
  dressing.group.traverse((object) => {
    if (object.name !== 'cobweb') return;
    object.getWorldPosition(corner);
    gate(
      object,
      THREE.MathUtils.clamp(corner.x, 0, WIDTH - 1),
      THREE.MathUtils.clamp(corner.z, 0, HEIGHT - 1),
    );
  });

  // Door frames are cut with the walls around them, so a frame never stands alone at full height
  // beside a wall the camera has cut down.
  const cutCopies = new Map<THREE.Material, THREE.Material>();
  const cutCopy = (material: THREE.Material) => {
    let copy = cutCopies.get(material);
    if (!copy) {
      const clone = (material as THREE.MeshStandardMaterial).clone();
      clone.userData.memory = false;
      copy = withCutaway(withMemory(clone));
      cutCopies.set(material, copy);
    }
    return copy;
  };

  const doors = new Map<number, THREE.Object3D>();
  floor.tiles.forEach((tile, i) => {
    if (tile !== 'door' && tile !== 'doorway') return;
    // The sanctum's door is part of its own carved doorway.
    if (masonry.has(i)) {
      const leaf = dressing.sanctum?.doorLeaf;
      if (leaf) {
        doors.set(i, leaf);
        if (!floor.closedDoors.includes(i)) leaf.rotation.y = -1.25;
      }
      return;
    }
    const x = i % WIDTH;
    const y = Math.floor(i / WIDTH);
    const alongX = map.at(x - 1, y) === 'w' && map.at(x + 1, y) === 'w';
    const cut =
      map.isOpen(x, y - 1) && map.isOpen(x, y + 1) && alongX && wallHeight(map, x - 1, y) < 1
        ? wallHeight(map, x - 1, y)
        : undefined;
    const frame = doorway(alongX, cut, floor.closedDoors.includes(i));
    frame.position.set(x, 0, y);
    root.add(frame);
    frame.traverse((o) => {
      if (o.name === 'door-leaf') doors.set(i, o);
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial)
        mesh.material = cutCopy(mesh.material as THREE.Material);
    });
  });

  // Puddles: the one nearest the way in is the floor's mirror; the rest are glossy.
  const entrance = floor.up ?? floor.down ?? { x: WIDTH / 2, y: HEIGHT / 2 };
  const sorted = [...dressing.puddles].sort(
    (a, b) =>
      Math.hypot(a.x - entrance.x, a.z - entrance.y) -
      Math.hypot(b.x - entrance.x, b.z - entrance.y),
  );
  sorted.forEach((p, i) => {
    const pool = puddle(p.rx, p.rz, p.seed, i === 0 && quality.reflections);
    pool.position.set(p.x, pool.position.y, p.z);
    root.add(pool);
    gate(pool, p.x, p.z, p.rx * 0.8, p.rz * 0.8);
  });

  // Swamp water: each pool tile gets a still, dark surface of its own.
  floor.tiles.forEach((tile, i) => {
    if (tile !== 'pool' || masonry.has(i)) return;
    const x = i % WIDTH;
    const z = Math.floor(i / WIDTH);
    const water = puddle(0.56, 0.56, i % 50, false);
    water.position.set(x, water.position.y, z);
    root.add(water);
    gate(water, x, z);
  });

  // Bulbs: each hangs where it is, but only the nearest one to the hero carries the light.
  const bulbs = dressing.bulbs.map((at) => {
    const bulb = hangingBulb(0.65, true);
    bulb.group.position.copy(at);
    bulb.group.userData.dynamic = true;
    root.add(bulb.group);
    gate(bulb.group, at.x, at.z);
    return { ...bulb, at };
  });
  const bulbLight = new THREE.PointLight(0xffd8a0, 0, 4.5, 2);
  bulbLight.castShadow = false;
  root.add(bulbLight);
  // Glowing things below the cellar (lamps, moss, fungus, crystals): real lights at the nearest
  // known ones (two in the hollows, where they are the cave's only light); the rest glow by their
  // own material.
  const glowLights = Array.from({ length: style.cave ? 2 : 1 }, () => {
    const light = new THREE.PointLight(0xffffff, 0, 4, 2);
    light.castShadow = false;
    root.add(light);
    return light;
  });
  for (const g of dressing.glows) gate(g.object, g.at.x, g.at.z);
  // The sanctum's stone shows itself through the memory layer; its light shows once any part of
  // it has been seen, a beacon across the last maze.
  if (dressing.sanctum) {
    dressing.sanctum.beacon.visible = false;
    dressing.sanctum.beacon.userData.dynamic = true;
    gatedAny.push({ object: dressing.sanctum.beacon, indices: [...masonry] });
  }
  const glowKnown = (g: (typeof dressing.glows)[number]) =>
    known[Math.round(g.at.z) * WIDTH + Math.round(g.at.x)] === 1;

  const shafts: Shaft[] = dressing.grates.map((g) => {
    const shaft = grateShaft(g.at, g.target, 0);
    shaft.group.userData.dynamic = true;
    root.add(shaft.group);
    gate(shaft.group, g.target.x, g.target.z);
    return shaft;
  });

  const motes: Motes = dustMotes(
    900,
    new THREE.Box3(new THREE.Vector3(-6, 0, -5), new THREE.Vector3(6, 2.2, 5)),
  );
  root.add(motes.points);
  notInMirrors.add(motes.points);

  mergeStatic(root);
  stage.scene.add(root);

  let look: Look | null = null;
  let flicker = 0;
  let bulbOn = true;
  const lanternColour = new THREE.Color();
  const trapModels = new Map<string, THREE.Object3D>();
  const known = new Uint8Array(WIDTH * HEIGHT);

  return {
    root,
    floor,
    setKnowledge(remembered, visible) {
      known.fill(0);
      const seen = new Uint8Array(WIDTH * HEIGHT);
      for (const i of remembered) seen[i] = 1;
      for (const i of visible) seen[i] = 1;
      // A wall or tunnel face is known when an open tile beside it has been seen. Seen walls do
      // not spread knowledge: what lies behind a wall stays unknown until reached.
      for (let y = 0; y < HEIGHT; y += 1) {
        for (let x = 0; x < WIDTH; x += 1) {
          const i = y * WIDTH + x;
          if (seen[i]) {
            known[i] = 1;
            continue;
          }
          for (let dy = -1; dy <= 1 && !known[i]; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
              const nx = x + dx;
              const ny = y + dy;
              const n = ny * WIDTH + nx;
              if (
                nx >= 0 &&
                ny >= 0 &&
                nx < WIDTH &&
                ny < HEIGHT &&
                seen[n] &&
                OPEN.has(floor.tiles[n]!)
              )
                known[i] = 1;
            }
          }
        }
      }
      for (let y = 0; y < HEIGHT; y += 1) {
        for (let x = 0; x < WIDTH; x += 1) {
          const i = y * WIDTH + x;
          // Everything known keeps a dim cool memory tone; what is in view keeps less of it, and
          // the lantern's warm light lays over that. Only the never-seen stays black.
          memory.setTile(x, y, known[i] === 1 ? (visible.has(i) ? 0.45 : 1) : 0, known[i] === 1);
        }
      }
      memory.commit();
      for (const { object, indices } of gated)
        object.visible = indices.every((i) => known[i] === 1);
      for (const { object, indices } of gatedAny)
        object.visible = indices.some((i) => known[i] === 1);
    },
    setLook(next) {
      look = next;
      memory.setLook(next.memory.tint, next.memory.strength);
      for (const shaft of shafts)
        shaft.setStrength(next.shaft.intensity, next.shaft.beam, next.shaft.colour);
      const u = motes.points.userData.uniforms as Record<string, { value: number }>;
      u.uShaft!.value = 0;
    },
    openDoor(index) {
      const leaf = doors.get(index);
      if (leaf) leaf.rotation.y = -1.25;
    },
    mapForMinimap: () => map,
    rebuildTiles() {
      root.remove(tiles.group);
      map = tileMapOf(floor);
      tiles = build(map, style);
      root.add(tiles.group);
    },
    sanctum: dressing.sanctum ?? null,
    syncTraps(traps) {
      const present = new Set<string>();
      for (const trap of traps) {
        if (!trap.seen) continue;
        const key = `${trap.x},${trap.y},${trap.kind}`;
        present.add(key);
        if (trapModels.has(key)) continue;
        const model = trapModel(trap.kind);
        model.position.set(trap.x, 0, trap.y);
        root.add(model);
        trapModels.set(key, model);
      }
      for (const [key, model] of trapModels)
        if (!present.has(key)) {
          root.remove(model);
          trapModels.delete(key);
        }
    },
    update(time, dt, lantern, reach, hero) {
      for (const tick of dressing.ticks) tick(stage.reducedMotion ? 0 : time);
      const near = dressing.glows
        .filter((g) => glowKnown(g) && Math.hypot(g.at.x - hero.x, g.at.z - hero.z) < 7)
        .sort(
          (a, b) =>
            Math.hypot(a.at.x - hero.x, a.at.z - hero.z) -
            Math.hypot(b.at.x - hero.x, b.at.z - hero.z),
        );
      glowLights.forEach((light, i) => {
        const g = near[i];
        light.visible = g !== undefined;
        if (!g) return;
        light.position.copy(g.at);
        light.color.setHex(g.colour);
        light.distance = g.reach;
        // Living light breathes slowly; a lamp holds steady.
        light.intensity =
          g.intensity * (stage.reducedMotion ? 1 : 0.9 + Math.sin(time * 1.3 + i) * 0.1);
      });
      updatePuddles(
        lantern,
        lanternColour.setHex(look?.lantern.colour ?? 0xffa04a),
        stage.camera.position,
        time,
      );
      motes.points.position.set(Math.round(hero.x), 0, Math.round(hero.z));
      motes.update(time, lantern, reach * 0.55);
      // Only the nearest known bulb within reach carries a light: every light costs every pixel.
      let nearest: (typeof bulbs)[number] | null = null;
      let best = 9;
      for (const bulb of bulbs) {
        const d = Math.hypot(bulb.at.x - hero.x, bulb.at.z - hero.z);
        if (bulb.group.visible && d < best) {
          best = d;
          nearest = bulb;
        }
      }
      flicker -= dt;
      if (flicker <= 0) {
        bulbOn = !bulbOn;
        flicker = bulbOn
          ? 0.6 + Math.abs(Math.sin(time * 3.1)) * 2.4
          : 0.05 + Math.abs(Math.sin(time * 7.7)) * 0.2;
      }
      const glow = stage.reducedMotion ? 1 : bulbOn ? 0.92 + Math.sin(time * 61) * 0.08 : 0;
      bulbLight.visible = nearest !== null;
      if (nearest) {
        bulbLight.position.set(nearest.at.x, nearest.at.y - 0.75, nearest.at.z);
        bulbLight.intensity = (look?.bulb ?? 1) * glow;
      }
      for (const bulb of bulbs) {
        const lit = bulb === nearest ? glow : 0;
        bulb.glass.emissiveIntensity = 0.9 * lit;
        bulb.filament.color.setHex(lit > 0 ? 0xffc070 : 0x2a1a10);
      }
    },
    dispose() {
      stage.scene.remove(root);
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      notInMirrors.delete(motes.points);
    },
  };
}
