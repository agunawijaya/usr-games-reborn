import { Vector3 } from 'three';
import { AdventurerFigure } from '../../src/actors/adventurer/figure';
import type { RingId } from '../../src/engine/types';
import { ringFor } from '../../src/scenes/ring-for';
import type { SceneSpec } from '../../src/scenes/layouts';
import { CameraRig } from '../../src/stage/camera-rig';
import { QUALITY } from '../../src/stage/stage';
import { wind } from '../../src/world/wind';
import { createRng } from '@usr-games/kit';
import {
  buildOverturnedCart,
  buildTradingPost,
  CART_OWNER_SPOT,
  TIMBER_DAY,
  TRADER_SPOT,
} from '../../src/world/trading-post';
import { defaultLook } from '../../src/actors/adventurer/look';
import type { ComposeFrame } from './composition';
import { SHOWCASE_LOOKS } from './lineup';

/**
 * A seeded scene as play will build it, for judging the composers: `?ring=heartland|ember-wood`
 * and `?seed=` pick the scene; the hero stands where it walked in from the south.
 */
export const seeded: ComposeFrame = ({ stage, appearance, params }) => {
  const ringId = (params.get('ring') ?? 'heartland') as RingId;
  const seed = params.get('seed') ?? 'trial';
  const spec: SceneSpec = {
    seed: `${seed}:scene:${ringId}`,
    ring: ringId,
    landmarks: [
      ...(params.has('post') ? [{ kind: 'trading-post' as const, x: 5, z: 6 }] : []),
      ...(params.has('cart') ? [{ kind: 'cart' as const, x: -6, z: 8 }] : []),
    ],
    creatures: [{ id: 'one', monster: 34, x: -7, z: -10 }],
    arrival: { x: 0, z: 18 },
    exits: { north: true, south: true, east: true, west: true },
  };
  const context = { quality: QUALITY.high, appearance };
  const ring = ringFor(spec, context);
  const people: AdventurerFigure[] = [];
  for (const landmark of spec.landmarks) {
    const rng = createRng(`${spec.seed}:${landmark.kind}`);
    const prop =
      landmark.kind === 'trading-post'
        ? buildTradingPost(TIMBER_DAY, rng)
        : buildOverturnedCart(TIMBER_DAY, rng);
    prop.position.set(landmark.x, ring.groundAt(landmark.x, landmark.z) - 0.05, landmark.z);
    prop.rotation.y = landmark.kind === 'cart' ? 0.6 : -0.25;
    ring.scene.add(prop);
    const spot = (landmark.kind === 'trading-post' ? TRADER_SPOT : CART_OWNER_SPOT)
      .clone()
      .applyAxisAngle(new Vector3(0, 1, 0), prop.rotation.y)
      .add(prop.position);
    const person = new AdventurerFigure(
      defaultLook(landmark.kind === 'cart' ? 'halfling' : 'fighter', {
        seed: `${spec.seed}:${landmark.kind}:person`,
      }),
      { bare: true },
    );
    person.placeAt(
      spot.x,
      ring.groundAt(spot.x, spot.z),
      spot.z,
      prop.rotation.y + (landmark.kind === 'cart' ? Math.PI * 0.8 : 0),
    );
    if (landmark.kind === 'cart') person.setStance('kneel');
    ring.scene.add(person.root);
    people.push(person);
  }
  const hero = new AdventurerFigure(SHOWCASE_LOOKS.fighter);
  hero.placeAt(
    spec.arrival.x,
    ring.groundAt(spec.arrival.x, spec.arrival.z),
    spec.arrival.z,
    Math.PI,
  );
  ring.scene.add(hero.root);
  const rig = new CameraRig(stage.camera);
  rig.sway = false;
  rig.setGoal({ yaw: 0.25, pitch: 0.24, distance: 11, lookHeight: 1.6 });
  rig.focus.copy(hero.position);
  rig.snap();
  return {
    ring,
    settle: 2,
    update(now, delta) {
      wind.uTime.value = now;
      wind.uHero.value.copy(hero.position);
      hero.update(now, delta);
      for (const person of people) person.update(now, delta);
      ring.update(now, delta, hero.position);
      rig.focus.copy(hero.position);
      rig.update(now, delta);
      ring.aimFill(stage.camera.position, hero.position);
    },
  };
};
