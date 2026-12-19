import { Group, Quaternion, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { createRng, type Rng } from '@usr-games/kit';
import { ARM, buildDwarf, type Dwarf } from '../actors/dwarf';
import { cut, v, FOLIO } from '../paper/cut';
import { clamp01, easeIn, easeInOut, easeOut, springUp, FLAT_BACK } from '../paper/hinge';
import type { PaperStock } from '../paper/materials';
import type { CameraRig } from '../stage/camera';
import type { TextPage } from '../ui/page';
import type { Act } from './act';
import type { AxeView } from './carry';
import type { PlacedRoom } from './travel';

/**
 * The dwarf's ambush, on arriving in the cave. A flap behind the boulder lifts (its shadow shows
 * first), the dwarf stands, winds back, and throws; the axe tumbles at the reader, misses by a
 * hair and bites into the near arch with a shake and a burst of paper, then drops to the floor.
 * The dwarf stamps once and folds away. Times are in seconds from the start of the ambush.
 */

const AT = {
  flapLifts: 0,
  stands: 0.4,
  windsBack: 0.8,
  throws: 1.1,
  release: 1.14,
  strikes: 1.5,
  drops: 1.9,
  landed: 2.18,
  stamps: 2.2,
  folds: 2.36,
  gone: 2.8,
};

const LINES = {
  throws: 'A dwarf springs up from behind a boulder and hurls an axe at you!',
  misses: 'It whistles past your ear and bites into the rock.',
  hits: 'It catches you a glancing blow! (In this preview, no harm done.)',
  falls: 'The axe clatters to the floor.',
  leaves: 'The dwarf stamps once, scowls, and slips away into the dark.',
};

/** The dwarf as it stands in the cave: hinged behind its boulder. */
export class DwarfStand {
  readonly base = new Group();
  readonly hinge = new Group();
  readonly puppet: Dwarf;
  readonly home: Vector3;

  constructor(stock: PaperStock, rng: Rng, cave: PlacedRoom) {
    this.puppet = buildDwarf(stock, rng.split('dwarf'));
    this.puppet.root.scale.setScalar(1.12);
    this.home = cave.scene.marks!.dwarf!.clone();
    this.base.position.copy(this.home);
    // Turned to face where the reader stands.
    const eye = cave.scene.framing.eye;
    this.base.rotation.y = Math.atan2(eye.x - this.home.x, eye.z - this.home.z);
    this.hinge.add(this.puppet.root);
    this.base.add(this.hinge);
    cave.scene.group.add(this.base);
    this.reset();
  }

  reset(): void {
    this.base.position.copy(this.home);
    this.hinge.rotation.x = FLAT_BACK;
    this.puppet.root.position.y = 0;
    this.puppet.arm.rotation.z = ARM.rest;
    this.base.visible = false;
  }
}

export interface AmbushContext {
  scene: Scene;
  camera: PerspectiveCamera;
  rig: CameraRig;
  text: TextPage;
  now(): number;
  hit(): boolean;
  reducedMotion(): boolean;
  flashHurt(): void;
  /** Settles the story: the axe now lies on the cave floor. */
  axeLanded(): void;
}

/** Torn bits of card thrown off the arch where the axe bites. */
export function paperBurst(
  stock: PaperStock,
  scene: Scene,
  at: Vector3,
): { group: Group; update(t: number): void } {
  const rng = createRng('paper-burst');
  const group = new Group();
  const bits = Array.from({ length: 26 }, () => {
    const size = rng.float(0.1, 0.24);
    const bit = cut(
      stock,
      rng.chance(0.5) ? 'archNear' : 'dripstone',
      [v(0, 0), v(size, rng.float(-0.03, 0.03)), v(rng.float(0, size), size * rng.float(0.6, 1.1))],
      { thickness: FOLIO, shadows: false },
    );
    group.add(bit);
    return {
      bit,
      velocity: new Vector3(rng.float(-0.6, 2.4), rng.float(0.2, 3.0), rng.float(0.8, 3.2)),
      spin: new Vector3(rng.float(-9, 9), rng.float(-9, 9), rng.float(-9, 9)),
      sway: rng.float(0, Math.PI * 2),
    };
  });
  group.position.copy(at);
  group.visible = false;
  scene.add(group);
  return {
    group,
    update(t) {
      group.visible = t > 0 && t < 1.4;
      for (const { bit, velocity, spin, sway } of bits) {
        // Paper falls slowly: a light gravity, and a side-to-side drift as it flutters.
        bit.position.set(
          velocity.x * t + Math.sin(t * 6 + sway) * 0.08 * t,
          velocity.y * t - 2.6 * t * t,
          velocity.z * t,
        );
        bit.rotation.set(spin.x * t, spin.y * t, spin.z * t);
      }
    },
  };
}

export function ambushAct(
  context: AmbushContext,
  stock: PaperStock,
  cave: PlacedRoom,
  dwarf: DwarfStand,
  axe: AxeView,
): Act {
  const reduced = context.reducedMotion();
  const hit = context.hit();
  const strike = cave.scene.marks!.axeStrike!.clone().add(cave.origin);
  const landing = cave.scene.spots['axe-landing']!;
  const burst = paperBurst(stock, context.scene, strike);
  const said = new Set<keyof typeof LINES>();
  const say = (t: number, at: number, line: keyof typeof LINES) => {
    if (t >= at && !said.has(line)) {
      said.add(line);
      context.text.say(LINES[line], 'event');
    }
  };

  // Where the axe ends up lying, worked out once by resting it there.
  axe.rest(cave, landing, 'lying', 1);
  const floorPosition = axe.spinner.getWorldPosition(new Vector3());
  const floorTurn = axe.spinner.getWorldQuaternion(new Quaternion());
  axe.hide();
  dwarf.puppet.grip.add(axe.spinner);
  axe.spinner.position.set(0.05, 0.15, 0.04);
  axe.spinner.rotation.set(0, 0, Math.PI * 0.9);
  axe.spinner.scale.setScalar(0.8);
  axe.spinner.visible = true;
  dwarf.reset();
  dwarf.base.visible = true;

  let released = false;
  let struck = false;
  let launch = new Vector3();
  let launchTurn = new Quaternion();
  const facing = () => context.camera.quaternion.clone();
  const turnedAbout = (base: Quaternion, angle: number) =>
    base.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle));
  /** The axe's head points left into the arch once it has bitten. */
  const EMBEDDED = 1.9;

  const flightEnd = (): Vector3 => {
    if (!hit) return strike;
    // A hit comes straight at the lens, just off centre.
    const forward = new Vector3(0, 0, -1).applyQuaternion(context.camera.quaternion);
    const left = new Vector3(-1, 0, 0).applyQuaternion(context.camera.quaternion);
    return context.camera.position
      .clone()
      .addScaledVector(forward, 1.1)
      .addScaledVector(left, 0.25);
  };

  const poseDwarf = (t: number) => {
    const hinge = dwarf.hinge;
    if (reduced) {
      hinge.rotation.x = t >= AT.stands && t < AT.gone ? 0 : FLAT_BACK;
      dwarf.base.visible = t >= AT.stands && t < AT.gone;
      dwarf.puppet.arm.rotation.z = t >= AT.throws && t < AT.drops ? ARM.thrown : ARM.rest;
      return;
    }
    if (t < AT.stands) hinge.rotation.x = FLAT_BACK + (-1.05 - FLAT_BACK) * easeOut(t / AT.stands);
    else if (t < AT.folds)
      hinge.rotation.x = -1.05 + 1.05 * springUp(clamp01((t - AT.stands) / 0.24));
    else hinge.rotation.x = FLAT_BACK * easeIn(clamp01((t - AT.folds) / 0.24));
    const arm = dwarf.puppet.arm;
    if (t < AT.windsBack) arm.rotation.z = ARM.rest;
    else if (t < AT.throws)
      arm.rotation.z =
        ARM.rest + (ARM.wound - ARM.rest) * easeOut(clamp01((t - AT.windsBack) / 0.25));
    else if (t < 1.4)
      arm.rotation.z =
        ARM.wound + (ARM.thrown - ARM.wound) * easeIn(clamp01((t - AT.throws) / 0.12));
    // Follow-through: the arm carries on round, the same way, back down to hang at rest.
    else
      arm.rotation.z =
        ARM.thrown + (ARM.rest - 2 * Math.PI - ARM.thrown) * easeInOut(clamp01((t - 1.4) / 0.4));
    // The stamp: a quick hop and a hard landing.
    const stamp = clamp01((t - AT.stamps) / 0.14);
    dwarf.puppet.root.position.y = stamp > 0 && stamp < 1 ? Math.sin(Math.PI * stamp) * 0.16 : 0;
    // Folded flat, it slides off behind the boulder and is gone.
    dwarf.base.position.x = dwarf.home.x + 1.4 * easeIn(clamp01((t - 2.45) / 0.35));
    dwarf.base.visible = t < AT.gone;
  };

  const flyAxe = (t: number) => {
    if (t < AT.release) return;
    if (!released) {
      released = true;
      launch = axe.spinner.getWorldPosition(new Vector3());
      launchTurn = facing();
      axe.lift(context.scene);
      axe.spinner.scale.setScalar(1);
    }
    if (t < AT.strikes) {
      const u = (t - AT.release) / (AT.strikes - AT.release);
      if (reduced) {
        axe.spinner.visible = false;
        return;
      }
      const path = launch.clone().lerp(flightEnd(), easeIn(u) * 0.35 + u * 0.65);
      path.y += Math.sin(Math.PI * u) * 0.8;
      axe.spinner.position.copy(path);
      axe.spinner.quaternion.copy(
        turnedAbout(launchTurn, -u * Math.PI * 6 + (hit ? 0 : EMBEDDED * u)),
      );
      return;
    }
    if (!struck) {
      struck = true;
      if (!reduced)
        context.rig.shakeAt(context.now() - (t - AT.strikes), hit ? 0.55 : 0.16, hit ? 0.75 : 0.45);
      if (hit) context.flashHurt();
    }
    if (t < AT.drops) {
      axe.spinner.visible = !hit && !reduced;
      axe.spinner.position.copy(strike);
      // A last quiver in the wood after it bites.
      const quiver = reduced
        ? 0
        : Math.sin((t - AT.strikes) * 60) * 0.06 * (1 - (t - AT.strikes) / 0.4);
      axe.spinner.quaternion.copy(turnedAbout(facing(), EMBEDDED + Math.max(0, quiver)));
      return;
    }
    // Falling to the floor: from the arch (or, after a hit, from just above the reader's view).
    const from = hit ? floorPosition.clone().add(new Vector3(0.4, 3.2, 1.2)) : strike;
    const u = clamp01((t - AT.drops) / (AT.landed - AT.drops));
    axe.spinner.visible = true;
    const fall = from.clone().lerp(floorPosition, u);
    fall.y = from.y + (floorPosition.y - from.y) * easeIn(u);
    axe.spinner.position.copy(fall);
    axe.spinner.quaternion.copy(turnedAbout(facing(), EMBEDDED)).slerp(floorTurn, easeInOut(u));
  };

  return {
    length: AT.gone + 0.1,
    update(t) {
      poseDwarf(t);
      flyAxe(t);
      if (!reduced && !hit) burst.update(t - AT.strikes);
      say(t, AT.throws, 'throws');
      say(t, AT.strikes + 0.05, hit ? 'hits' : 'misses');
      say(t, AT.drops + 0.05, 'falls');
      say(t, AT.stamps + 0.1, 'leaves');
    },
    finish() {
      burst.group.removeFromParent();
      dwarf.reset();
      axe.rest(cave, landing, 'lying', 1);
      context.axeLanded();
    },
  };
}
