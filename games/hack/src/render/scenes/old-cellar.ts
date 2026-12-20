import * as THREE from 'three';
import type { Creature } from '../creatures/creature';
import type { Hero } from '../hero/hero';
import type { Look } from '../looks';
import { quality } from '../quality';
import type { Stage } from '../stage';
import { dustMotes, grateShaft, type Motes, type Shaft } from '../world/atmosphere';
import {
  bicycleWheel,
  boxHeap,
  brokenChair,
  cobweb,
  crate,
  doorway,
  hangingBulb,
  jarShelf,
  mattress,
  oldBottles,
  paintTins,
  pipeRun,
  puddle,
  brickPile,
  broom,
  bucket,
  cardboardBox,
  joist,
  leaningPlanks,
  ropeCoil,
  rubble,
  sack,
  trunk,
  notInMirrors,
  updatePuddles,
} from '../world/cellar-props';
import { createMemoryLayer, type MemoryLayer } from '../world/memory';
import { mergeStatic } from '../world/merge';
import { buildRoom, parseMap, wallHeight, type TileMap } from '../world/room';

/**
 * The Old cellar set used by the hero frames and the vertical slice's first floor: a junk-filled
 * room with a corridor east to a second, darker room. The set owns its lights other than the
 * lantern (the broken bulb, the daylight grate) and knows how to switch between Night and Day.
 */
export const OLD_CELLAR_MAP = [
  'wwwwwwwwww            ',
  'w........w            ',
  'w........w            ',
  'w........+#######     ',
  'w........w      #     ',
  'w........w   www+wwww ',
  'wwww+wwwww   w......w ',
  '    #        w......w ',
  '    #        w......w ',
  '             wwwwwwww ',
] as const;

export interface CellarSet {
  map: TileMap;
  memory: MemoryLayer;
  root: THREE.Group;
  setLook(look: Look): void;
  /** Marks which tiles are remembered (seen before, not lit now). */
  remember(predicate: (x: number, z: number) => boolean): void;
  update(time: number, dt: number, lanternPosition: THREE.Vector3, lanternReach: number): void;
}

export function buildOldCellar(stage: Stage): CellarSet {
  const map = parseMap(OLD_CELLAR_MAP);
  const root = new THREE.Group();
  const room = buildRoom(map);
  root.add(room.group);
  const memory = createMemoryLayer(map.width, map.depth);

  const place = (object: THREE.Object3D, x: number, z: number, rotation = 0) => {
    object.position.set(x, object.position.y, z);
    object.rotation.y += rotation;
    root.add(object);
    return object;
  };

  // North wall: pipes, the mattress, the shelf of jars, planks, and webs in the high corners.
  place(pipeRun(8.6, 0.07, true), 4.5, 0.66).position.y = 1.95;
  place(pipeRun(6, 0.045, false), 3.6, 0.62).position.y = 1.72;
  place(mattress(), 3.3, 0.7);
  place(jarShelf(1.6), 6.9, 0.72);
  place(leaningPlanks(), 8.15, 0.62);
  place(bucket(), 5.55, 1.0, 0.4);
  // Webs where the camera can see them: corners at head height, the shelf's top corner, the
  // gap above the mattress, and low across the junk corner.
  place(cobweb(1.0, 1, 1, 3), 0.52, 0.52).position.y = 1.4;
  place(cobweb(0.9, -1, 1, 8), 8.48, 0.52).position.y = 1.4;
  place(cobweb(0.55, 1, 1, 21), 6.12, 0.6).position.y = 1.32;
  place(cobweb(0.5, -1, 1, 17), 7.68, 0.6).position.y = 1.32;
  place(cobweb(0.65, 1, 1, 27), 2.0, 0.55).position.y = 1.22;
  place(cobweb(0.6, -1, 1, 31), 4.0, 0.55).position.y = 1.2;

  // The ceiling's joists: their ends stand out of the north wall at the top of the frame, so the
  // room has a lid without a beam ever crossing the view of the floor.
  for (let x = 1.1; x < 8.5; x += 1.25) {
    const end = place(joist(0.75), x, 0.88);
    end.position.y = 2.34;
    end.rotation.y = Math.PI / 2;
  }
  place(joist(8.8), 4.5, 0.58).position.y = 2.36;

  // The west end is the junk corner; the east side has the chair, the bottles and more boxes.
  place(boxHeap(1), 1.5, 1.5, 0.2);
  place(crate(0.6), 2.55, 1.2, 0.3);
  place(sack(2), 1.2, 2.55);
  place(sack(5), 1.62, 2.82, 0.8);
  place(bicycleWheel(), 0.82, 3.5, Math.PI / 2);
  place(broom(), 0.68, 4.55, 0.3);
  place(trunk(), 2.2, 4.85, 0.25);
  place(brickPile(4), 3.1, 5.25);
  place(brokenChair(), 7.4, 2.9, -0.6);
  place(paintTins(), 1.45, 4.0, 0.4);
  place(oldBottles(2), 7.55, 4.95, -0.3);
  place(ropeCoil(), 6.45, 5.05);
  place(cardboardBox(0.42, 0.34, 0.36, 9), 8.25, 4.1, 0.2);
  place(cardboardBox(0.34, 0.28, 0.3, 11, true), 8.3, 4.62, -0.3);
  place(crate(0.5), 8.2, 1.9, 0.1);
  place(rubble(40, 7, 4), 4.5, 3);
  // The camera-side wall: a low pipe along it gives the foreground depth and a frame.
  place(pipeRun(8.2, 0.06, false), 4.5, 5.6).position.y = 0.4;
  for (const [x, z, alongX] of [
    [4, 6, true],
    [9, 3, false],
    [16, 5, true],
  ] as const) {
    // A door in a wall cut away for the camera is cut down with it.
    const height =
      map.isOpen(x, z - 1) && map.isOpen(x, z + 1) && wallHeight(map, x - 1, z) < 1
        ? wallHeight(map, x - 1, z)
        : undefined;
    place(doorway(alongX, height), x, z);
  }
  place(puddle(0.6, 0.36, 2, quality.reflections), 4.75, 4.35);
  // One mirror per room is the budget; the smaller pools are glossy only.
  place(puddle(0.34, 0.22, 5, false), 6.0, 1.8);

  // The broken bulb hangs from a ceiling we never draw.
  const bulb = hangingBulb(0.65, true);
  bulb.group.position.set(5.9, 2.7, 2.5);
  root.add(bulb.group);
  const bulbLight = new THREE.PointLight(0xffd8a0, 0, 4.5, 2);
  bulbLight.position.set(5.9, 1.95, 2.5);
  // The bulb lights; it does not cast. One shadowed point light (the lantern) is the budget.
  bulbLight.castShadow = false;
  bulbLight.shadow.mapSize.set(512, 512);
  root.add(bulbLight);

  // Two grates high in the north wall, set low enough that their light's source is in view.
  const shafts: Shaft[] = [
    grateShaft(new THREE.Vector3(2.3, 1.42, 0.56), new THREE.Vector3(3.3, 0, 3.3), 0),
    grateShaft(new THREE.Vector3(5.1, 1.5, 0.56), new THREE.Vector3(5.7, 0, 3.0), 0),
  ];
  for (const shaft of shafts) root.add(shaft.group);

  const motes: Motes = dustMotes(
    1400,
    new THREE.Box3(new THREE.Vector3(0.6, 0, 0.6), new THREE.Vector3(8.4, 2.2, 5.4)),
  );
  root.add(motes.points);
  notInMirrors.add(motes.points);
  onlyLargePropsCast(root);
  mergeStatic(root);
  stage.scene.add(root);

  let look: Look | null = null;
  const lanternColour = new THREE.Color();
  let bulbOn = true;
  let bulbTimer = 0;
  let dripY = 0;
  const drips: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name === 'drip') drips.push(o);
  });

  return {
    map,
    memory,
    root,
    setLook(next) {
      look = next;
      memory.setLook(next.memory.tint, next.memory.strength);
      for (const shaft of shafts)
        shaft.setStrength(next.shaft.intensity, next.shaft.beam, next.shaft.colour);
      const u = motes.points.userData.uniforms as Record<string, { value: THREE.Vector3 | number }>;
      u.uShaft!.value = next.shaft.beam > 0 ? 1 : 0;
      (u.uShaftFrom!.value as THREE.Vector3).copy(shafts[0]!.from);
      (u.uShaftDir!.value as THREE.Vector3).copy(shafts[0]!.direction);
      (u.uShaftFrom2!.value as THREE.Vector3).copy(shafts[1]!.from);
      (u.uShaftDir2!.value as THREE.Vector3).copy(shafts[1]!.direction);
    },
    remember(predicate) {
      for (let z = 0; z < map.depth; z += 1)
        for (let x = 0; x < map.width; x += 1) memory.setTile(x, z, predicate(x, z));
      memory.commit();
    },
    update(time, dt, lanternPosition, reach) {
      updatePuddles(
        lanternPosition,
        lanternColour.setHex(look?.lantern.colour ?? 0xffa04a),
        stage.camera.position,
        time,
      );
      motes.update(time, lanternPosition, reach * 0.55);
      if (!look) return;
      // The bulb stutters: long stretches on, short dark gaps, now and then a quick double blink.
      bulbTimer -= dt;
      if (bulbTimer <= 0) {
        bulbOn = !bulbOn;
        bulbTimer = bulbOn
          ? 0.6 + Math.abs(Math.sin(time * 3.1)) * 2.4
          : 0.05 + Math.abs(Math.sin(time * 7.7)) * 0.2;
      }
      const glow = stage.reducedMotion ? 1 : bulbOn ? 0.92 + Math.sin(time * 61) * 0.08 : 0;
      bulbLight.intensity = look.bulb * glow;
      bulb.glass.emissiveIntensity = 0.9 * glow;
      bulb.filament.color.setHex(glow > 0 ? 0xffc070 : 0x2a1a10);
      // Water gathers under the flange and falls.
      dripY = (dripY + dt * 0.35) % 1;
      for (const drip of drips) {
        drip.scale.setScalar(0.4 + dripY * 0.8);
        drip.visible = !stage.reducedMotion || dripY < 0.5;
      }
    },
  };
}

/** Places a hero or creature on a tile, facing a direction in radians (0 faces the camera). */
export function stand(
  object: { root: THREE.Object3D } | Hero | Creature,
  x: number,
  z: number,
  facing: number,
): void {
  object.root.position.set(x, 0, z);
  object.root.rotation.y = facing;
}

/**
 * Shadows from pebbles, bottles and jar lids cost a full cube-map pass each and nobody sees
 * them at gameplay distance; only props larger than a hand cast.
 */
function onlyLargePropsCast(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.castShadow) return;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const scale = mesh.getWorldScale(new THREE.Vector3()).x;
    if ((mesh.geometry.boundingSphere?.radius ?? 0) * scale < 0.14) mesh.castShadow = false;
  });
}
