import { type Material, Mesh, type Object3D, Vector3 } from 'three';
import { createRng } from '@usr-games/kit';
import { AdventurerFigure } from '../actors/adventurer/figure';
import { defaultLook } from '../actors/adventurer/look';
import type { LandmarkKind, SceneContents } from '../engine/types';
import type { PointOfInterest } from '../input/ground-cursor';
import type { Appearance, Ring } from '../rings/ring';
import { ThroneHill } from '../rings/throne-hill';
import { sceneSpec, toScene, type ScenePoint } from '../scenes/layouts';
import { ringFor } from '../scenes/ring-for';
import type { QualityBudget } from '../stage/stage';
import {
  buildOverturnedCart,
  buildTradingPost,
  CART_OWNER_SPOT,
  TIMBER_DAY,
  TRADER_SPOT,
} from '../world/trading-post';
import { HERMIT_SEAT, HERMIT_SEAT_TURN, HermitHut, hutPaintFor } from '../world/hermit-hut';
import { creatureActor, type Actor } from './creatures';

/** A built scene: the painted ring, its creatures by id, its landmarks and the people at them. */
export interface BuiltScene {
  ring: Ring;
  contents: SceneContents;
  creatures: Map<string, Actor>;
  landmarks: { kind: LandmarkKind; at: ScenePoint; name: string }[];
  people: AdventurerFigure[];
  /** Lamps and fires on the landmarks, lit when the look turns to night. */
  setNight(night: boolean): void;
  dispose(): void;
}

const LANDMARK_NAMES: Record<LandmarkKind, string> = {
  'throne-hill': 'The Throne Hill',
  'trading-post': 'The trading post',
  waymarker: 'The waymarker',
  'hermit-hut': 'The hermit’s hut',
  'boundary-stones': 'The boundary stones',
  cart: 'An overturned cart',
};

/** Where to stand to use a landmark: in front of it, on the side the camera sees. */
export function standingSpot(kind: LandmarkKind, at: ScenePoint): ScenePoint {
  // At the counter's right end, clear of the line from the dialog camera to the keeper's face.
  if (kind === 'trading-post') return { x: at.x + 2.8, z: at.z + 1.9 };
  if (kind === 'cart') return { x: at.x + 2.6, z: at.z + 2.6 };
  if (kind === 'waymarker') return { x: at.x + 1.2, z: at.z + 1.0 };
  // Before the door on the far side from the bench, so the hermit and the hut share the frame.
  if (kind === 'hermit-hut') return { x: at.x + 1.3, z: at.z + 3.0 };
  return { x: at.x, z: at.z + 2 };
}

export function buildScene(
  contents: SceneContents,
  arrival: { u: number; v: number },
  cleared: readonly string[],
  context: { quality: QualityBudget; appearance: Appearance; reducedMotion: boolean },
): BuiltScene {
  const spec = sceneSpec(contents, arrival);
  const throne = contents.landmarks.some((l) => l.kind === 'throne-hill');
  const ring: Ring = throne ? new ThroneHill(context) : ringFor(spec, context);

  const landmarks: BuiltScene['landmarks'] = [];
  const people: AdventurerFigure[] = [];
  const nightly: { setNight(night: boolean): void }[] = [];
  const night = context.appearance === 'dark';
  for (const landmark of spec.landmarks) {
    landmarks.push({
      kind: landmark.kind,
      at: { x: landmark.x, z: landmark.z },
      name: LANDMARK_NAMES[landmark.kind],
    });
    const person = placeLandmark(
      ring,
      landmark.kind,
      landmark,
      `${spec.seed}:${landmark.kind}`,
      cleared,
      night,
      nightly,
    );
    if (person) people.push(person);
  }

  const creatures = new Map<string, Actor>();
  for (const creature of contents.creatures) {
    if (cleared.includes(creature.id)) continue;
    const actor = creatureActor(creature.monster);
    const at = toScene(creature.u, creature.v);
    // Creatures face the way the hero is likely to come from: towards the middle of the scene.
    actor.position.set(at.x, ring.groundAt(at.x, at.z), at.z);
    actor.facing = Math.atan2(-at.x, -at.z) + createRng(creature.id).float(-0.6, 0.6);
    ring.scene.add(actor.root);
    creatures.set(creature.id, actor);
  }

  const named: PointOfInterest[] = landmarks.map((l) => ({
    id: l.kind,
    name: l.name,
    at: standingSpot(l.kind, l.at),
  }));
  // The ring's own named spots stay, and every landmark becomes one: Tab cycles through them.
  (ring as { points: PointOfInterest[] }).points = [
    ...named,
    ...ring.points.filter((p) => !named.some((n) => n.id === p.id)),
  ];

  return {
    ring,
    contents,
    creatures,
    landmarks,
    people,
    setNight: (dark) => {
      for (const lit of nightly) lit.setNight(dark);
    },
    dispose: () => disposeScene(ring.scene),
  };
}

/** The prop for a landmark, and the person who keeps it if it has one. */
function placeLandmark(
  ring: Ring,
  kind: LandmarkKind,
  at: ScenePoint,
  seed: string,
  cleared: readonly string[],
  night: boolean,
  nightly: { setNight(night: boolean): void }[],
): AdventurerFigure | null {
  const rng = createRng(seed);
  if (kind === 'trading-post') {
    const post = buildTradingPost(TIMBER_DAY, rng);
    post.position.set(at.x, ring.groundAt(at.x, at.z) - 0.05, at.z);
    post.rotation.y = rng.float(-0.2, 0.2);
    ring.scene.add(post);
    const trader = townsfolk('fighter', `${seed}:trader`);
    const spot = TRADER_SPOT.clone()
      .applyAxisAngle(new Vector3(0, 1, 0), post.rotation.y)
      .add(post.position);
    trader.placeAt(spot.x, ring.groundAt(spot.x, spot.z), spot.z, post.rotation.y);
    ring.scene.add(trader.root);
    return trader;
  }
  if (kind === 'hermit-hut') {
    const hut = new HermitHut(hutPaintFor(ring.id), seed);
    hut.group.position.set(at.x, ring.groundAt(at.x, at.z) - 0.04, at.z);
    hut.group.rotation.y = rng.float(-0.25, 0.25);
    hut.setNight(night);
    ring.scene.add(hut.group);
    nightly.push(hut);
    const hermit = hermitFigure(`${seed}:hermit`);
    const seat = HERMIT_SEAT.clone().applyAxisAngle(new Vector3(0, 1, 0), hut.group.rotation.y).add(hut.group.position);
    hermit.placeAt(seat.x, hut.group.position.y + 0.02, seat.z, hut.group.rotation.y + HERMIT_SEAT_TURN);
    hermit.setStance('seated');
    ring.scene.add(hermit.root);
    return hermit;
  }
  if (kind === 'cart' && !cleared.some((id) => id.endsWith(':cart'))) {
    const cart = buildOverturnedCart(TIMBER_DAY, rng);
    cart.position.set(at.x, ring.groundAt(at.x, at.z) - 0.05, at.z);
    cart.rotation.y = rng.float(0.2, 1.0);
    ring.scene.add(cart);
    const carter = townsfolk('halfling', `${seed}:carter`);
    const spot = CART_OWNER_SPOT.clone()
      .applyAxisAngle(new Vector3(0, 1, 0), cart.rotation.y)
      .add(cart.position);
    carter.placeAt(spot.x, ring.groundAt(spot.x, spot.z), spot.z, cart.rotation.y + Math.PI * 0.8);
    carter.setStance('kneel');
    ring.scene.add(carter.root);
    return carter;
  }
  return null;
}

/** The hermit: old, grey, hooded in undyed wool, sitting out by the door. */
function hermitFigure(seed: string): AdventurerFigure {
  const rng = createRng(seed);
  const skins = [0xe6c2a0, 0xc89a72, 0x9a6a48, 0x6e4a32];
  return new AdventurerFigure(
    defaultLook('mage', {
      cloak: 0x6e604c,
      lining: 0x4a4034,
      trim: 0xb8a888,
      garment: 0x5a5244,
      skin: skins[rng.int(0, skins.length - 1)]!,
      hair: 0xc8c4bc,
      hairStyle: 'long',
      seed,
    }),
    { bare: true, seatHeight: HERMIT_SEAT.y },
  );
}

/** A trader or a carter: an everyday person with none of an adventurer's gear. */
function townsfolk(classId: 'fighter' | 'halfling', seed: string): AdventurerFigure {
  const rng = createRng(seed);
  const cloaks = [
    { cloak: 0x7a5a3a, lining: 0x4a3524, trim: 0xd1b37a },
    { cloak: 0x5a6a3a, lining: 0x33401f, trim: 0xcab070 },
    { cloak: 0x6a3a3a, lining: 0x3e2121, trim: 0xd3a26a },
  ];
  const skins = [0xf0c8a0, 0xd9a47a, 0xb07a52, 0x8a5a3a, 0x5e3a24];
  return new AdventurerFigure(
    defaultLook(classId, {
      ...cloaks[rng.int(0, cloaks.length - 1)]!,
      skin: skins[rng.int(0, skins.length - 1)]!,
      hair: [0x2a1d14, 0x5a3a22, 0x8a8a80, 0xb08a4a][rng.int(0, 3)]!,
      garment: 0x8a7a5a,
      seed,
    }),
    { bare: true },
  );
}

/** Frees a scene's GPU memory when the hero leaves it. */
function disposeScene(scene: Object3D): void {
  scene.traverse((child) => {
    if (child instanceof Mesh) {
      child.geometry.dispose();
      const materials: Material[] = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const material of materials) material.dispose();
    }
  });
}
