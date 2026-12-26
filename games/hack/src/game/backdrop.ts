import * as THREE from 'three';
import { diceFromSeed } from '../engine/dice';
import { makeFloor } from '../engine/generate/level';
import { cameraRig } from '../render/camera';
import type { Creature } from '../render/creatures/creature';
import { buildRat, syncHalo } from '../render/creatures/cellar-monsters';
import { buildCat, buildDog } from '../render/creatures/pets';
import { buildHero, type Hero } from '../render/hero/hero';
import { DEFAULT_LOOKS, type HeroLook, type RoleId } from '../render/hero/look';
import type { Look } from '../render/looks';
import type { Stage } from '../render/stage';
import { buildFloorView, type FloorView } from '../render/world/floor-view';

/**
 * Behind the game menu: the chosen hero and pet at the top of the cellar steps, lantern lit,
 * the first room fading into the dark. The camera frames them on the right so the menu card
 * on the left never covers a face.
 */
export interface Backdrop {
  setRole(role: RoleId): void;
  /** The hero as the player has dressed them (role, build, skin, hair, coat). */
  setHero(look: HeroLook): void;
  setPet(pet: 'dog' | 'cat'): void;
  setLook(look: Look): void;
  /** The title shows the room; the new-run screen draws in on the hero being dressed. */
  frameFor(screen: 'title' | 'new'): void;
  /** Draw one settled frame (for the attract mode's still and for tests). */
  settle(): void;
  dispose(): void;
}

/**
 * The Hall's attract mode and poster use the same room as a little scene: the hero walks in from
 * the steps, the pet noses the floor, and a pair of red eyes opens at the edge of the light. The
 * hero turns to them, the pet stiffens, the eyes close again, and it begins once more.
 */
export interface Attract {
  /** Seconds into the loop; the poster holds the moment the eyes are open. */
  at(seconds: number): void;
}

const LOOP = 13;
const EYES_OPEN = 6.5;

export function buildBackdrop(
  stage: Stage,
  look: Look,
  seed = 'menu-d',
  options: { attract?: boolean; hero?: HeroLook; pet?: 'dog' | 'cat' } = {},
): Backdrop & { attract: Attract | null } {
  const floor = makeFloor(diceFromSeed(seed), {
    depth: 1,
    biome: 'oldCellar',
    hasUpStairs: true,
    hasDownStairs: true,
    nextId: { value: 1 },
  });
  const view: FloorView = buildFloorView(stage, floor);
  const at = floor.up ?? { x: 10, y: 10 };
  // The room the hero starts in is known; the rest of the cellar is not.
  const room = floor.rooms.find(
    (r) => at.x >= r.lx - 1 && at.x <= r.hx + 1 && at.y >= r.ly - 1 && at.y <= r.hy + 1,
  );
  const known: number[] = [];
  floor.tiles.forEach((_, i) => {
    const x = i % 80;
    const y = Math.floor(i / 80);
    if (room && x >= room.lx - 1 && x <= room.hx + 1 && y >= room.ly - 1 && y <= room.hy + 1)
      known.push(i);
  });
  view.setKnowledge(known, new Set(known));
  // The pet sits on the nearest open floor beside the hero, never inside a wall.
  const petAt =
    [
      [1, 1],
      [1, 0],
      [-1, 1],
      [0, 1],
      [-1, 0],
      [1, -1],
    ]
      .map(([dx, dy]) => ({ x: at.x + dx!, y: at.y + dy! }))
      .find((p) => floor.tiles[p.y * 80 + p.x] === 'floor') ?? at;
  let currentLook = look;
  let hero: Hero = buildHero(options.hero ?? DEFAULT_LOOKS.caver);
  let pet: Creature = options.pet === 'cat' ? buildCat() : buildDog();
  let facing = -0.25;
  const place = () => {
    hero.root.position.set(at.x, 0, at.y);
    hero.root.rotation.y = facing;
    pet.root.position.set(petAt.x, 0, petAt.y);
    pet.root.rotation.y = -0.4;
    hero.lantern.setStrength(currentLook.lantern.intensity, currentLook.lantern.reach);
  };
  stage.scene.add(hero.root, pet.root);
  place();
  stage.watchShadowLight(hero.lantern.light);
  // Aim at the hero and slide the frame left (a film offset), so the hero stands in the right
  // third and the wall cutaway still opens towards them.
  const rig = cameraRig(stage.camera, new THREE.Vector3(at.x + 0.3, 0, at.y + 0.2));
  rig.zoom = 0.15;
  stage.camera.filmOffset = -8;
  stage.camera.updateProjectionMatrix();
  rig.snap();
  view.setLook(look);
  let watcher: THREE.Object3D | null = null;
  const attract = options.attract ? attractScene() : null;
  const lantern = new THREE.Vector3();
  const stopFrames = stage.onFrame((time, dt) => {
    if (attract) attract.at(stage.reducedMotion ? EYES_OPEN + 0.5 : time % LOOP);
    hero.update(time, dt, stage.reducedMotion);
    pet.update(time, dt, stage.reducedMotion);
    hero.lantern.light.getWorldPosition(lantern);
    view.update(time, dt, lantern, hero.lantern.light.distance, hero.root.position);
    rig.update(time, dt, stage.reducedMotion);
  });
  /** The attract loop: a walk in, a sniff, the eyes, all set from the loop's clock. */
  function attractScene(): Attract {
    const open = (x: number, y: number) => floor.tiles[y * 80 + x] === 'floor';
    // The walk comes down or across the screen, never straight up it, so we meet the hero's face.
    const goal =
      (
        [
          [2, 1],
          [-2, 1],
          [1, 2],
          [-1, 2],
          [2, 0],
          [-2, 0],
          [0, 2],
        ] as const
      )
        .map(([dx, dy]) => ({ x: at.x + dx, y: at.y + dy }))
        .find(
          (p) => open(p.x, p.y) && open(Math.round((p.x + at.x) / 2), Math.round((p.y + at.y) / 2)),
        ) ?? at;
    // The watcher waits up the screen from where the hero stops, at the rim of the lantern's light.
    let eyesAt = { x: goal.x - 2, y: goal.y - 2 };
    for (const [dx, dy] of [
      [-2, -3],
      [2, -3],
      [-3, -2],
      [3, -2],
      [-1, -3],
      [1, -3],
      [-3, -1],
      [3, -1],
    ] as const)
      if (open(goal.x + dx, goal.y + dy)) {
        eyesAt = { x: goal.x + dx, y: goal.y + dy };
        break;
      }
    const rat = buildRat();
    watcher = rat.root;
    rat.root.position.set(eyesAt.x, 0, eyesAt.y);
    rat.root.rotation.y = Math.atan2(goal.x - eyesAt.x, goal.y - eyesAt.y);
    stage.scene.add(rat.root);
    rig.zoom = -0.12;
    stage.camera.filmOffset = 0;
    stage.camera.updateProjectionMatrix();
    const from = new THREE.Vector3(at.x, 0, at.y);
    const to = new THREE.Vector3(goal.x, 0, goal.y);
    const petFrom = new THREE.Vector3(petAt.x, 0, petAt.y);
    // The pet ends beside the hero on open floor, never out in the dark beyond a wall.
    const petSpot =
      (
        [
          [1, 1],
          [-1, 1],
          [1, 0],
          [-1, 0],
          [0, 1],
        ] as const
      )
        .map(([dx, dy]) => ({ x: goal.x + dx, y: goal.y + dy }))
        .find((p) => open(p.x, p.y)) ?? petAt;
    const petTo = new THREE.Vector3(petSpot.x - 0.15, 0, petSpot.y - 0.1);
    const ease = (t: number) => t * t * (3 - 2 * t);
    const towardEyes = Math.atan2(eyesAt.x - goal.x, eyesAt.y - goal.y);
    // Cheated towards the camera, as in play, so the face reads.
    const faceEyes = Math.sign(towardEyes) * Math.min(Math.abs(towardEyes), 1.5);
    return {
      at(t) {
        const walking = THREE.MathUtils.clamp((t - 0.5) / 2.5, 0, 1);
        hero.root.position.lerpVectors(from, to, ease(walking));
        pet.root.position.lerpVectors(
          petFrom,
          petTo,
          ease(THREE.MathUtils.clamp((t - 0.9) / 2.5, 0, 1)),
        );
        hero.pose.walk = walking > 0 && walking < 1 ? 1 : 0;
        pet.pose.walk = t > 0.9 && t < 3.4 ? 1 : 0;
        const heading = Math.atan2(to.x - from.x, to.z - from.z);
        const turn =
          THREE.MathUtils.clamp((t - 4.8) / 0.8, 0, 1) *
          (1 - THREE.MathUtils.clamp((t - 10.5) / 1, 0, 1));
        hero.root.rotation.y = walking < 1 ? heading : heading + (faceEyes - heading) * ease(turn);
        pet.pose.sniff = t > 3.2 && t < 4.8 ? 1 : 0;
        pet.pose.alert = t > 4.8 && t < 10 ? 1 : 0;
        hero.pose.brace = 0.45 * turn;
        const eyes =
          THREE.MathUtils.clamp((t - 4.4) / 1, 0, 1) *
          (1 - THREE.MathUtils.clamp((t - 9.2) / 1.2, 0, 1));
        rat.eyeshine.emissiveIntensity = eyes * 9;
        syncHalo(rat.eyeshine);
        rat.root.visible = eyes > 0.01;
        rat.update(t, 1 / 60, stage.reducedMotion);
        // Framed between the hero and the eyes, so both are in the picture.
        rig.target.copy(hero.root.position).lerp(rat.root.position, 0.4);
      },
    };
  }

  const setHero = (heroLook: HeroLook) => {
    stage.scene.remove(hero.root);
    hero = buildHero(heroLook);
    stage.scene.add(hero.root);
    stage.watchShadowLight(hero.lantern.light);
    place();
    stage.invalidateShadows();
  };
  return {
    setRole: (role) => setHero(DEFAULT_LOOKS[role]),
    setHero,
    frameFor(screen) {
      // Closer and turned to the camera, so the face, coat and hair read while they are chosen.
      rig.zoomGoal = screen === 'new' ? -0.55 : 0.15;
      facing = screen === 'new' ? 0.15 : -0.25;
      hero.root.rotation.y = facing;
      stage.camera.filmOffset = screen === 'new' ? -9.5 : -8;
      stage.camera.updateProjectionMatrix();
      if (stage.reducedMotion) rig.snap();
      stage.invalidateShadows();
    },
    setPet(kind) {
      stage.scene.remove(pet.root);
      pet = kind === 'cat' ? buildCat() : buildDog();
      stage.scene.add(pet.root);
      place();
      stage.invalidateShadows();
    },
    setLook(next) {
      currentLook = next;
      view.setLook(next);
      hero.lantern.setStrength(next.lantern.intensity, next.lantern.reach);
    },
    settle() {
      stage.advance(1.5);
      stage.renderOnce();
    },
    attract,
    dispose() {
      stopFrames();
      stage.camera.filmOffset = 0;
      stage.camera.updateProjectionMatrix();
      stage.scene.remove(hero.root, pet.root);
      if (watcher) stage.scene.remove(watcher);
      view.dispose();
    },
  };
}
